"""The workflow lifecycle: which states are stored, which are derived, and the one function that decides.

The workflow row's ``status`` is a **control** state — what a person or a policy decided: draft, validated,
running, paused, blocked (a person's own "on hold"), completed, abandoned. The work's progress is Kanban's, and
Kanban changes it without telling us (the dispatcher and the workers run elsewhere; a real board emits no event
we receive). Writing "the work is done" into our row on every board change would need a writer that is always
running — or a model call per status change — and would still be a copy that can drift.

So the states a person needs to *see* are derived at read time from the stored control state and a board read
(:func:`derive`), and never stored:

* ``reviewing`` — every task node of the head plan has a card and every card is done on the board. Not
  ``completed``: an agent's "done" is not proof the result is right (REQUIREMENTS.md § 13). The workflow waits
  for acceptance, and the page says so instead of showing ``running`` beside 100 %.
* ``blocked`` — at least one card is blocked on the board.
* ``failed`` — no card is moving and at least one ended failed or cancelled.
* ``waiting`` — cards exist, none is running or blocked, and work is still open (waiting for a dependency, for
  the dispatcher, or for its turn).
* ``running`` — anything else while the stored state is running.

``completed`` and ``abandoned`` are only ever stored by a person's (or a policy's) decision, with the open cards
reported at that moment (``actions.complete_workflow``).
"""

from __future__ import annotations

from typing import Any, Iterable, Mapping

#: What the workflow row may hold — decided, never inferred.
STORED = ("draft", "validated", "running", "paused", "blocked", "completed", "abandoned")
#: What a read may add on top, from the board.
DERIVED = ("reviewing", "waiting", "failed")
#: Every lifecycle state a reader can be shown.
ALL = ("draft", "validated", "running", "waiting", "blocked", "paused", "reviewing", "completed", "failed",
       "abandoned")

_DECIDED = ("draft", "validated", "paused", "completed", "abandoned")


def derive(stored: str | None, *, states: Mapping[str, int], task_nodes: Iterable[str],
           bound_nodes: Iterable[str], board_read: bool) -> dict[str, Any]:
    """The lifecycle state a person should see, with the reason in words.

    ``states`` counts the bound cards by their derived node state (``done``, ``running``, ``blocked``, …) as
    the latest board read projected them; ``task_nodes`` are the head plan's work nodes and ``bound_nodes``
    those that have a card. ``board_read`` says whether the counts come from a board read at all — without one,
    nothing is derived and the stored state is returned as it is.
    """
    status = str(stored or "draft")
    if status in _DECIDED:
        return {"state": status, "stored": status, "derived": False,
                "reason": f"stored: a decision ({status}), not read from the board"}
    tasks = set(task_nodes)
    bound = set(bound_nodes) & tasks if tasks else set(bound_nodes)
    if not board_read or not bound:
        return {"state": status, "stored": status, "derived": False,
                "reason": "stored; no board read covers this workflow's cards yet" if not board_read else
                          "stored; no card exists for this plan yet"}
    total = sum(int(v) for v in states.values())
    done = int(states.get("done", 0))
    unbound = sorted(tasks - set(bound_nodes))
    running = int(states.get("running", 0))
    blocked = int(states.get("blocked", 0))
    ended = int(states.get("failed", 0)) + int(states.get("cancelled", 0))
    if total and done == total and not unbound:
        return {"state": "reviewing", "stored": status, "derived": True,
                "reason": f"all {done} card(s) are done on the board; the result awaits acceptance — an agent's "
                          f"done is not a check, so nothing completes this workflow on its own"}
    if blocked:
        return {"state": "blocked", "stored": status, "derived": True,
                "reason": f"{blocked} card(s) are blocked on the board"}
    if ended and not running:
        return {"state": "failed", "stored": status, "derived": True,
                "reason": f"{ended} card(s) ended failed or cancelled and none is running"}
    if not running:
        open_ = total - done
        parts = [f"{open_} card(s) not started yet" if open_ else "",
                 f"{len(unbound)} step(s) without a card yet" if unbound else ""]
        return {"state": "waiting", "stored": status, "derived": True,
                "reason": "nothing is running: " + "; ".join(p for p in parts if p)}
    return {"state": "running", "stored": status, "derived": True,
            "reason": f"{running} card(s) running on the board"}
