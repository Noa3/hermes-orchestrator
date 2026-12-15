"""The mutation door: the only place this plugin changes anything outside its own tables.

Everything here goes through Hermes' own Kanban tools via ``ctx.dispatch_tool`` — the door documented
tool by tool in ``COMPATIBILITY.md`` ("The mutation door, tool by tool"). We never open Kanban's
database for writing, never touch ``tasks.status``/``claim_lock``/``claim_expires``/``worker_pid``, and
never call ``claim_task`` or a spawn helper (ARCHITECTURE.md § 2 I2, § 9). If a change is not
expressible as one of the verified tools — ``kanban_create``, ``kanban_link``, ``kanban_comment``,
``kanban_request_review``, ``kanban_unblock`` — this product does not offer that change.

The order of operations is the product, not plumbing:

1. **Read the facts** — our own rows, plus one fresh read of the board where the answer matters.
2. **Gate** on our control-plane state: a paused workflow performs no mutation (§ 8, § 9).
3. **Validate** the head revision with the same validator that guards ``store.put_revision`` (§ 7).
4. **Decide** with :mod:`orchestrator.policy`, write the audit row — denials included (I5) — and then
   ask :func:`orchestrator.policy.unmet_requires` which requirement this call cannot honestly
   evidence. A requirement is satisfied by evidence we hold, not by a model asserting it.
5. **Claim** an idempotency key, and for creates also write the ``node_task_intent`` row, *before*
   the effect (§ 7: a lost reply must still be findable).
6. **Dispatch** with an explicit ``task_id`` and an explicit ``board`` slug (I7: never whatever board
   the process happened to have current), and for creates a node-scoped ``idempotency_key``
   (:func:`kanban_create_key`) — per node and plan content, not per request.
7. **Interpret** the reply: ``registry.dispatch`` returns failures as values, so a reply we cannot
   parse counts as a failed mutation, never as a success.
8. **Settle**: binding row, event, and the ledger's ``done``/``failed`` state. A refusal or a failure
   raises a Needs Attention item (§ 12) instead of disappearing.

Why the claim and the effect are *separate* transactions: ``idempotency.begin`` documents that it
should commit together with the effect, which is right for a local effect. Ours is a tool call that may
start a worker, so holding ``BEGIN IMMEDIATE`` across it would block the host's own writers for as long
as that takes. The crash window that opens is closed three times over: Kanban dedupes on the
``idempotency_key`` we pass — scoped to the node and the plan content, so a retry after a crash finds the
card even when it comes with a new op id or a different assignee — the intent row plus the marker in the
task body make an orphan findable, and a claim left ``started`` by a crash is reclaimed rather than
wedging the button forever (:data:`STALE_CLAIM_S`).
"""

from __future__ import annotations

import json
import os
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Mapping

from . import db as db_mod
from . import events as events_mod
from . import idempotency
from . import kanban_view
from . import model
from . import policy as policy_mod
from . import reconcile as reconcile_mod
from . import registry as registry_mod
from . import settings as settings_mod
from . import store as store_mod
from . import validate as validate_mod
from . import views as views_mod
from .version import PLUGIN_ID, VERSION

logger = logging.getLogger(__name__)

# Verified tool names (tools/toolsets.py:48-53; _TOOLS at tools/kanban_tools.py:1332-1348). Argument
# names below are the declared schema properties, because _kanban_handler rejects an undeclared one.
KANBAN_CREATE = "kanban_create"
KANBAN_LINK = "kanban_link"
KANBAN_COMMENT = "kanban_comment"
KANBAN_REVIEW = "kanban_request_review"
KANBAN_UNBLOCK = "kanban_unblock"
KANBAN_LIST = "kanban_list"
MUTATION_TOOLS: tuple[str, ...] = (KANBAN_CREATE, KANBAN_LINK, KANBAN_COMMENT, KANBAN_REVIEW,
                                   KANBAN_UNBLOCK)
HANDOFF_KINDS: tuple[str, ...] = ("comment", "link", "review", "unblock")
#: The one event every new Needs Attention item leaves (open_attention).
EVENT_ATTENTION_OPENED = "orchestrator.attention.opened"

# ``workflow.status = 'paused'`` stops *us*, and the sentence the UI shows says what it does not stop.
# Owned by policy.py so the engine and every pane quote the same sentence; kept here because callers
# of this module read it off the action they just called.
PAUSE_SCOPE = policy_mod.PAUSE_SCOPE
PAUSE_GATE = "the workflow is paused: no Kanban work is created or changed until it is resumed"

# A claim older than this with no settle is treated as a crashed attempt and reclaimed. The point is
# only that a crash must never require a database edit to clear the button.
STALE_CLAIM_S = 900
# How long a create in flight holds its node against a create under ANOTHER op key (:func:`_node_reservation`).
# A live create is one local host call — seconds, at most the host's lock waits; past this, the attempt is taken
# for dead as far as the node is concerned, and the next create finds its card through the node-scoped host key.
# Shorter than STALE_CLAIM_S on purpose: a live attempt and one that died a moment ago look the same, and a person
# retrying after a crash should wait two minutes, not fifteen. The same op key keeps the longer window.
RESERVATION_LEASE_S = 120

#: Crash injection for the real-process crash test (desktop/e2e/orchestrator.crash.e2e.ts) — set only in that
#: test's sandbox, never by the plugin. At the named point the process ends the way a power cut or an OOM kill
#: ends it: at once, without unwinding, without committing anything still open.
FAULT_ENV = "HERMES_ORCHESTRATOR_FAULT"


def _fault(point: str) -> None:
    if os.environ.get(FAULT_ENV) == point:
        os._exit(86)

_DISPATCH: Callable[[str, dict[str, Any]], Any] | None = None

#: Why a mutation cannot leave this process. Reported verbatim by the preflight row, the refusal and
#: ``handle_status()``, because "the door is shut here" is a fact the operator is owed, not a stack trace.
_HANDLE_NOTE = ("no mutation handle is bound in this process (register(ctx) has not run, or the "
                "plugin was unloaded)")


# --- the handle, injected by the gateway adapter --------------------------------

def set_handles(*, dispatch: Callable[[str, dict[str, Any]], Any] | None = None) -> None:
    """Bind ``ctx.dispatch_tool`` for this process.

    Module-level, because our handlers are reached from three doors (tool handler, RPC, HTTP) inside
    one process, and because the plugin half may not keep ``ctx`` alive past its own registration
    (ARCHITECTURE.md § 3). Only ``dispatch`` is bindable: there is no verified way for a plugin to
    push into another profile's session, so no seam for one is offered here — the Kanban comment *is*
    the routing channel, and it is the host that wakes the worker.
    """
    global _DISPATCH
    if dispatch is not None:
        _DISPATCH = dispatch


def clear_handles() -> None:
    """Unload path: afterwards every mutation refuses with the reason instead of pretending."""
    global _DISPATCH
    _DISPATCH = None


def handle_status() -> dict[str, Any]:
    """Reported by the preflight table, so "the door is shut here" stays a visible fact."""
    return {"dispatch_bound": _DISPATCH is not None,
            "note": "ctx.dispatch_tool bound" if _DISPATCH is not None else _HANDLE_NOTE}


def probe_mutation_door() -> dict[str, Any]:
    """Read-only probe: does ``kanban_list`` answer in *this* process?

    ``kanban_list`` has no required argument, is orchestrator-only, and only reads, so it answers the
    one question that matters — was the Kanban tool module loaded here at all. ``limit: 1`` keeps the
    probe cheap enough to run inside a preflight report; nothing is written, so ``preflight.report()``
    keeps its promise of being side-effect free.
    """
    if _DISPATCH is None:
        return {"ok": False, "status": "missing", "detail": _HANDLE_NOTE,
                "evidence": "orchestrator.actions.handle_status()"}
    result = _call(KANBAN_LIST, {"limit": 1})
    # The write tools answer through the host's `_ok(**fields)`, which is what `_call` keys on; kanban_list
    # answers with the task page itself and no "ok" key (tools/kanban_tools.py `_handle_list`). A page
    # without an "error" is the answer the probe asked for.
    raw = result.get("raw")
    paged = isinstance(raw, dict) and isinstance(raw.get("tasks"), list) and not raw.get("error")
    if result.get("ok") or paged:
        return {"ok": True, "status": "ok",
                "detail": f"{KANBAN_LIST} answered through ctx.dispatch_tool, so the mutation tools "
                          f"are reachable from this process",
                "evidence": f"dispatch_tool({KANBAN_LIST!r}, {{\"limit\": 1}}) -> a task page"}
    error = str(result.get("error") or "no reason given")
    status = "missing" if "nknown tool" in error else "degraded"
    return {"ok": False, "status": status, "detail": f"{KANBAN_LIST} refused: {error[:300]}",
            "evidence": f"dispatch_tool({KANBAN_LIST!r}, {{\"limit\": 1}}) -> {error[:160]}"}


# --- origin --------------------------------------------------------------------

@dataclass(frozen=True)
class Origin:
    """Who is asking, through which door, and what a person demonstrably confirmed.

    ``confirmed`` is set only by :meth:`ui`, i.e. by an RPC the desktop page sent after a human clicked
    the button that said what it does. :meth:`tool` cannot set it, which is the whole design: a model
    writing "the user confirmed" into its arguments is not evidence (§ 10).
    """

    door: str = policy_mod.DOOR_UI
    caller: str = policy_mod.USER_CALLER
    actor: str = "user"
    source_ref: str = ""
    confirmed: bool = False
    advisor_reason: str | None = None
    session_id: str | None = None

    @classmethod
    def ui(cls, *, rpc: str, actor: str = "user", confirmed: bool = False,
           advisor_reason: str | None = None,
           session_id: str | None = None) -> "Origin":
        return cls(policy_mod.DOOR_UI, policy_mod.USER_CALLER, actor or "user", f"rpc:{rpc}",
                   bool(confirmed), advisor_reason, str(session_id) if session_id else None)

    @classmethod
    def advisor(cls, *, trigger: str) -> "Origin":
        """The advisor's own sweep acting within the policy (§ 11): never a person, so never confirmed, and
        bounded like an agent — by the step's declared allowance and the plan's recovery budget."""
        return cls(policy_mod.DOOR_TOOL, policy_mod.ADVISOR_CALLER, "advisor", f"advisor:{trigger}",
                   False, None, None)

    @classmethod
    def tool(cls, *, tool: str, actor: str = "agent", session_id: str | None = None) -> "Origin":
        # ``session_id`` is the calling agent's session as Hermes hands it to a plugin tool (tool_executor.py:
        # ``session_id=agent.session_id``): what ties a planning agent's calls to the project it was started for.
        return cls(policy_mod.DOOR_TOOL, policy_mod.AGENT_CALLER, actor or "agent", f"tool:{tool}",
                   False, None, str(session_id) if session_id else None)

    @property
    def event_source(self) -> str:
        """The § 6 ``source`` column value for anything this call writes."""
        return "ui" if self.door == policy_mod.DOOR_UI else "tool"


# --- plumbing ------------------------------------------------------------------

def _call(tool: str, args: Mapping[str, Any]) -> dict[str, Any]:
    """One tool dispatch, always answering ``{"ok": bool, ...}``.

    ``registry.dispatch`` never raises: an unknown tool, a rejected argument and a handler exception all
    come back as ``{"error": …}`` text. Trusting "the call returned" would report mutations that did
    not happen, so the payload is parsed and ``ok`` must be literally ``True``.
    """
    if _DISPATCH is None:
        return {"ok": False, "error": f"{_HANDLE_NOTE}; nothing was sent to {tool}"}
    payload = {k: v for k, v in dict(args).items() if v is not None}
    try:
        raw = _DISPATCH(tool, payload)
    except Exception as exc:  # defensive: dispatch is documented not to raise; a plugin must not crash
        logger.warning("%s dispatch raised %s", tool, type(exc).__name__)
        return {"ok": False, "unparsed": True,
                "error": f"{tool} raised {type(exc).__name__}: {exc}; outcome unknown"}
    if isinstance(raw, (bytes, bytearray)):
        raw = raw.decode("utf-8", "replace")
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError:
            return {"ok": False, "unparsed": True,
                    "error": f"{tool} replied with text that is not JSON ({raw[:160]!r}); treated as a "
                             f"failed mutation because the outcome is unknown"}
    if not isinstance(raw, dict):
        return {"ok": False, "unparsed": True,
                "error": f"{tool} replied with {type(raw).__name__}, expected a JSON object"}
    if raw.get("ok") is not True:
        reason = raw.get("error") or raw.get("message") or f"{tool} refused without giving a reason"
        return {"ok": False, "error": str(reason), "raw": raw}
    return {"ok": True, "data": raw}


def _result(origin: Origin, action: str, *, ok: bool, reason: str, workflow_id: str | None = None,
            decision: policy_mod.Decision | None = None, effect: Mapping[str, Any] | None = None,
            gaps: tuple[str, ...] | list[str] = (), **extra: Any) -> dict[str, Any]:
    """Uniform mutation answer for all three doors: the decision, the effect, what is unknown."""
    gap_list = list(dict.fromkeys(str(g) for g in gaps))
    out: dict[str, Any] = {
        "ok": bool(ok),
        "action": action,
        "plugin_id": PLUGIN_ID,
        "plugin_version": VERSION,
        "door": origin.door,
        "actor": origin.actor,
        "reason": reason,
        "workflow_id": workflow_id,
        "gaps": gap_list,
        "honesty": model.Honesty.build(
            evidence=("policy decision audited in policy_decision",
                      "effect read back from the Kanban tool's own reply"),
            gaps=tuple(gap_list), confidence="observed" if ok else "inferred").to_dict(),
    }
    if decision is not None:
        out["policy"] = decision.to_dict()
    if effect is not None:
        out["effect"] = dict(effect)
    out.update({k: v for k, v in extra.items() if v is not None})
    # A host's error can quote a credential ("401: invalid key sk-…"); the answer is shown and logged, so it goes.
    return events_mod.scrub(out)


def _deny(origin: Origin, action: str, decision: policy_mod.Decision, *, workflow_id: str | None,
          unmet: tuple[str, ...] | list[str] = (), gaps: tuple[str, ...] | list[str] = (),
          **extra: Any) -> dict[str, Any]:
    """A refusal the UI shows verbatim: the policy sentence plus the requirement that was missing."""
    reason = decision.reason
    if unmet:
        reason = f"{decision.reason} — unmet requirement: {', '.join(unmet)}"
    return _result(origin, action, ok=False, reason=reason, workflow_id=workflow_id,
                   decision=decision, gaps=list(gaps) + [f"requirement: {u}" for u in unmet], **extra)


def _decide(origin: Origin, action: str, *, workflow_id: str, usage: dict[str, Any],
            context: dict[str, Any]) -> policy_mod.Decision:
    """Decide against the workflow's own mode and write the audit row (denials included, I5)."""
    def run(conn):
        pol = store_mod.get_policy(conn, workflow_id)
        limits = policy_mod.Limits.from_json(pol.get("limits"))
        decision = policy_mod.check(action, mode=pol["mode"], limits=limits, caller=origin.caller,
                                    context=usage)
        store_mod.record_decision(conn, decision, workflow_id=workflow_id,
                                  context={"door": origin.door, "source_ref": origin.source_ref,
                                           "mode_source": pol["source"],
                                           **({"session": origin.session_id} if origin.session_id
                                              else {}), **context})
        return decision
    return db_mod.with_write(run)


def _blocked(origin: Origin, action: str, *, workflow_id: str, usage: dict[str, Any],
             facts: dict[str, Any], context: dict[str, Any]
             ) -> tuple[policy_mod.Decision, list[str], dict[str, Any] | None]:
    """The decision plus this call's unmet requirements, or a refusal object ready to return."""
    decision = _decide(origin, action, workflow_id=workflow_id, usage=usage, context=context)
    unmet = policy_mod.unmet_requires(decision, door=origin.door, facts=facts)
    if not decision.allowed or unmet:
        return decision, unmet, {}
    return decision, unmet, None


def open_attention(conn, *, workflow_id: str, node_id: str | None, kanban_task_id: str | None,
                   cause_class: str, problem: str, observed_cause: str, tried: Any = (),
                   options: Any = (), recommendation: str | None = None,
                   mode_context: str | None = None, source: str = "orchestrator", actor: str | None = None,
                   source_ref: str | None = None, board: str | None = None,
                   payload: Mapping[str, Any] | None = None) -> tuple[int, bool]:
    """Raise a Needs Attention item, or find the open one (§ 12).

    The partial unique index on ``(workflow_id, node_id, cause_class) WHERE state='open'`` means a
    repeating failure does not spam the list — the existing item is returned, and the caller says so.
    A new item leaves one ``orchestrator.attention.opened`` event in the same transaction, whoever raised it: the
    page follows the event cursor, so the item (and the header's attention pill) shows without a board poll.
    """
    row = conn.execute(
        "SELECT id FROM attention WHERE workflow_id = ? AND IFNULL(node_id,'') = ?"
        " AND cause_class = ? AND state = 'open'",
        (workflow_id, node_id or "", cause_class)).fetchone()
    if row:
        return int(row["id"]), False
    cur = conn.execute(
        "INSERT INTO attention (workflow_id, node_id, kanban_task_id, cause_class, problem,"
        " observed_cause, tried, options, recommendation, mode_context, state, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)",
        (workflow_id, node_id, kanban_task_id, cause_class, events_mod.scrub_text(problem),
         events_mod.scrub_text(observed_cause),
         model.canonical_json([events_mod.scrub_text(str(t)) for t in tried]),
         model.canonical_json([events_mod.scrub_text(str(o)) for o in options]),
         events_mod.scrub_text(recommendation) if recommendation else recommendation,
         events_mod.scrub_text(mode_context) if mode_context else mode_context,
         model.utc_now()))
    item_id = int(cur.lastrowid or 0)
    events_mod.append_event(
        conn, source=source, type=EVENT_ATTENTION_OPENED, source_ref=source_ref or f"attention:{cause_class}",
        workflow_id=workflow_id, node_id=node_id, kanban_task_id=kanban_task_id, board=board,
        actor=actor or "orchestrator", reason=observed_cause[:500] if observed_cause else problem[:500],
        payload={"cause_class": cause_class, "attention_id": item_id, **dict(payload or {})})
    return item_id, True


def attention_row(conn, attention_id: int) -> dict[str, Any] | None:
    """One attention item, decoded for the UI and for :func:`reply_attention`."""
    row = conn.execute("SELECT * FROM attention WHERE id = ?", (int(attention_id),)).fetchone()
    if row is None:
        return None
    out = dict(row)
    for key in ("tried", "options"):
        try:
            out[key] = json.loads(out.get(key) or "[]")
        except ValueError:
            out[key] = []
    return out


def _read_context(workflow_id: str) -> dict[str, Any]:
    """Everything a mutation needs about a workflow, read in one transaction. ``{}`` if absent."""
    with db_mod.db() as conn:
        row = store_mod.get_workflow(conn, workflow_id)
        if row is None:
            return {}
        head = row.get("head_revision")
        graph = model.Graph.from_dict(row["head_graph"]) if head else model.Graph((), ())
        rows = conn.execute(
            "SELECT node_id, kanban_task_id, board FROM node_task_binding WHERE workflow_id = ?",
            (workflow_id,)).fetchall()
        bindings = {b["node_id"]: str(b["kanban_task_id"]) for b in rows}
        binding_boards = sorted({str(b["board"]) for b in rows if b["board"]})
        pol = store_mod.get_policy(conn, workflow_id)
        mode = pol["mode"]
        limits = pol.get("limits")
        board = row.get("board")
        status = row.get("status")
        choices = {a["node_id"]: a for a in store_mod.list_assignments(
            conn, workflow_id, state=store_mod.CHOICE_ACTIVE)}
    return {"row": row, "head": head, "head_revision": int(head["revision"]) if head else 0,
            "content_hash": str(head["content_hash"]) if head else "", "graph": graph,
            "bindings": bindings, "binding_boards": binding_boards, "mode": mode, "limits": limits,
            "board": board, "status": status, "choices": choices}


def _pin_board(workflow_id: str, ctx: dict[str, Any]) -> tuple[str | None, list[str]]:
    """The board slug this workflow's mutations will name explicitly (I7).

    A workflow created without a board still has to act somewhere. We resolve it through the host's own
    resolver rather than guessing, and if the host cannot tell us we refuse to act at all instead of
    letting the call land on "whatever board is current".
    """
    if ctx.get("board"):
        return str(ctx["board"]), []
    # Unpinned but with cards (written before the first card pinned the board): the cards decide, never the
    # host's current selection, which may have moved since.
    on = list(ctx.get("binding_boards") or [])
    if len(on) == 1:
        return on[0], [f"the workflow carries no board of its own; its cards are on {on[0]!r}, so that is used"]
    if len(on) > 1:
        return None, [f"this workflow's cards are on more than one board ({', '.join(map(repr, on))}); "
                      f"no further card is created until that is resolved (I7)"]
    slug, gaps = kanban_view.current_board()
    if slug:
        return slug, [f"the workflow carries no board of its own; mutations are pinned to the board "
                      f"the host currently resolves ({slug!r})"]
    return None, gaps + ["no board could be resolved, so no mutation is attempted (I7)"]


def _topo(graph: model.Graph) -> list[model.Node]:
    """Deterministic parent-before-child order, ties broken by id, so two runs agree."""
    by_id = {n.id: n for n in graph.nodes}
    indeg = {n.id: len(graph.incoming(n.id)) for n in graph.nodes}
    ready = sorted([n for n in graph.nodes if indeg[n.id] == 0], key=lambda n: n.id)
    order: list[model.Node] = []
    while ready:
        node = ready.pop(0)
        order.append(node)
        for edge in graph.outgoing(node.id):
            if edge.target not in indeg:
                continue
            indeg[edge.target] -= 1
            if indeg[edge.target] == 0:
                ready.append(by_id[edge.target])
        ready.sort(key=lambda n: n.id)
    placed = {n.id for n in order}
    order.extend(by_id[i] for i in sorted(indeg) if i not in placed)  # a cycle: the validator said so
    return order


def _marker(workflow_id: str, node_id: str, content_hash: str) -> str:
    return f"{PLUGIN_ID}:{workflow_id}:{node_id}:{(content_hash or '')[:12]}"


def kanban_create_key(workflow_id: str, node_id: str, content_hash: str) -> str:
    """The ``idempotency_key`` the host sees for creating one node's card.

    Scoped to *what* is created — this node of this plan content — and deliberately not to *who asked*:
    not the ledger's op id, not the assignee, not the caller's own op id. The host returns an existing
    non-archived card for a known key instead of creating another (``kanban_db.create_task``), so with a
    node-scoped key every retry for the same node lands on the same card: after a crash that lost our
    binding, a person who clicks again — even choosing a different assignee — gets the card that already
    exists, never a second one. Our own ledger keeps per-request op ids; only the host key is per node.
    """
    return f"{PLUGIN_ID}:create:{idempotency.derive_op_id('kanban_create', workflow_id, node_id, content_hash)}"


def _earlier_unknown_attempts(workflow_id: str, node_id: str) -> list[dict[str, Any]]:
    """Earlier creates for this node whose outcome nobody knows.

    An intent marked ``orphaned`` (the host's reply could not be read), or still ``planned`` while its
    ledger claim is ``started`` — a process that died between the host call and our settle. Either may
    have left a card on the board. A refused create is ``planned`` with a ``failed`` claim and is *not*
    unknown: the host said no.
    """
    with db_mod.db() as conn:
        rows = conn.execute(
            "SELECT i.op_id, i.status, i.created_at, k.state AS claim FROM node_task_intent i"
            " LEFT JOIN idempotency_key k ON k.op_id = i.op_id"
            " WHERE i.workflow_id = ? AND i.node_id = ?"
            " AND (i.status = 'orphaned' OR (i.status = 'planned' AND k.state = 'started'))"
            " ORDER BY i.created_at", (workflow_id, node_id)).fetchall()
    return [dict(r) for r in rows]


def _body_with_marker(node: model.Node, *, workflow_id: str, content_hash: str) -> str:
    """Task body plus the reconciliation marker (§ 7: a create whose reply we lost is findable)."""
    marker = _marker(workflow_id, node.id, content_hash)
    body = (node.prompt or "").strip()
    footer = (f"\n\n---\n`{marker}`\n"
              f"Created by the {PLUGIN_ID} plugin from revision {(content_hash or '')[:12]}. Kanban "
              f"owns this task; the plugin mirrors it and never writes its status.")
    return (body + footer).strip()


def _stale(created_at: Any, seconds: int = STALE_CLAIM_S) -> bool:
    """True when a claim is old enough to be a crashed attempt rather than a live one."""
    if not created_at:
        return False
    try:
        ts = datetime.fromisoformat(str(created_at).replace("Z", "+00:00"))
    except ValueError:
        return False
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) - ts > timedelta(seconds=seconds)


def _node_reservation(conn, workflow_id: str, node_id: str) -> dict[str, Any] | None:
    """Who already holds the create of this node, as a refusal — or ``None`` when it is free.

    Held means: the node is bound to a card (``bound``, with that card, so the caller's gating can use it), or
    another create of it is in flight — an intent still ``planned`` whose ledger claim is ``started`` and
    younger than :data:`RESERVATION_LEASE_S` (``node_in_flight``). An older one belongs to a process that died;
    it does not hold the node, and the next create finds the card such an attempt may have left through the
    node-scoped host key (and says so: :func:`_earlier_unknown_attempts`).
    """
    bound = conn.execute("SELECT kanban_task_id FROM node_task_binding WHERE workflow_id = ? AND node_id = ?",
                         (workflow_id, node_id)).fetchone()
    if bound is not None and bound["kanban_task_id"]:
        return {"ok": False, "kind": "bound", "task_id": str(bound["kanban_task_id"]),
                "reason": f"node {node_id} is already bound to task {bound['kanban_task_id']}"}
    rows = conn.execute(
        "SELECT i.op_id, k.created_at FROM node_task_intent i JOIN idempotency_key k ON k.op_id = i.op_id"
        " WHERE i.workflow_id = ? AND i.node_id = ? AND i.status = 'planned' AND k.state = 'started'",
        (workflow_id, node_id)).fetchall()
    live = [r for r in rows if not _stale(r["created_at"], RESERVATION_LEASE_S)]
    if live:
        return {"ok": False, "kind": "node_in_flight",
                "reason": f"another create of node {node_id} is in flight (started {live[0]['created_at']}); "
                          f"it decides this node's card — nothing was sent. If that attempt died, this node is free "
                          f"again {RESERVATION_LEASE_S} s after it started"}
    return None


def _next_generation(base: str, limit: int = 1000) -> str:
    """The key for the next *intent* with this content: the first generation whose claim is not settled ``done``.

    A handoff keyed by its content alone made every deliberate repeat — unblocking a card that blocked again, the
    same instruction sent twice — a "replay" that wrote nothing. Generation 1 is the bare content key (so ledger
    rows written before 1.0.1 still count as the first), generation n > 1 is ``derive(base, n)``. A claim that is
    ``started`` keeps its generation: a double submit is refused as in flight, and a dead attempt is reclaimed
    and checked against the board exactly as before. A ``failed`` claim is retried under its own key."""
    with db_mod.db() as conn:
        op, generation = base, 1
        while generation < limit:
            row = idempotency.peek(conn, op[:128])
            if row is None or row["state"] != "done":
                return op
            generation += 1
            op = idempotency.derive_op_id(base, str(generation))
    return op


def _claim(op: str, *, caller: str, request: Mapping[str, Any], intent: Mapping[str, Any] | None,
           admit: Callable[[Any], dict[str, Any] | None] | None = None) -> dict[str, Any]:
    """Claim the idempotency key, and for creates write the intent row in the same transaction.

    ``admit(conn)`` is a check that must hold together with the reservation (Cards at once): it runs inside the
    same write transaction and returns a refusal, or ``None``.

    Returns ``{"ok": True, "replay": …}`` when the mutation must not be attempted again, or
    ``{"ok": False, "kind": …, "reason": …}`` when something else owns the key.
    """
    def run(conn):
        reclaimed_from: str | None = None
        if intent and idempotency.peek(conn, op) is None:
            # The node's reservation, decided in this BEGIN IMMEDIATE transaction so that two processes cannot
            # both pass it. The host's idempotency_key does not close this race: kanban_db.create_task looks the
            # key up before its own write transaction ("a concurrent-create race may insert twice"). So a second
            # create of the same node — another click, an agent's tool call, a different op key — must not reach
            # the host while the first is out there, and must find the binding once the first settled.
            held = _node_reservation(conn, str(intent["workflow_id"]), str(intent["node_id"]))
            if held is not None:
                return held
            refused = admit(conn) if admit else None
            if refused is not None:
                return refused
        try:
            begun = idempotency.begin(conn, op_id=op, caller=caller, request=request)
        except idempotency.ConflictError as exc:
            return {"ok": False, "kind": "conflict", "reason": str(exc)}
        except idempotency.InFlightError:
            row = idempotency.peek(conn, op)
            started = row["created_at"] if row else None
            if row and row["state"] == "started" and _stale(started):
                idempotency.fail(conn, op, f"reclaimed: this claim sat unresolved for more than "
                                           f"{STALE_CLAIM_S}s, so the attempt that took it never came "
                                           f"back")
                begun = idempotency.begin(conn, op_id=op, caller=caller, request=request)
                # Said out loud, with the moment it was taken: whether the dead attempt's effect landed
                # is a question only the caller can put to the host (see _comment_after_crash). `begin`
                # stamped the new attempt with the current time, so it does not look stale itself.
                reclaimed_from = str(started)
            else:
                return {"ok": False, "kind": "in_flight",
                        "reason": f"an earlier attempt at this exact mutation is still in flight "
                                  f"(started {started})"}
        if begun.get("replay") is not None:
            return {"ok": True, "replay": begun["replay"]}
        if intent:
            now = model.utc_now()
            conn.execute(
                "INSERT OR REPLACE INTO node_task_intent (op_id, workflow_id, node_id,"
                " deterministic_title, marker, status, kanban_task_id, created_at, updated_at)"
                " VALUES (?, ?, ?, ?, ?, 'planned', NULL, ?, ?)",
                (op, intent["workflow_id"], intent["node_id"], intent["title"], intent["marker"],
                 now, now))
        return {"ok": True, "replay": None, **({"reclaimed_from": reclaimed_from} if reclaimed_from else {})}
    return db_mod.with_write(run)


def _comment_after_crash(claim: Mapping[str, Any], *, op: str, task_id: str, body: str,
                         board: str | None) -> dict[str, Any] | None:
    """For a comment whose earlier attempt died before it was recorded: what the board says happened.

    The host's ``kanban_comment`` has no idempotency key, so the ledger is the only guard, and a claim
    reclaimed after :data:`STALE_CLAIM_S` would otherwise post the same text again. Returns ``None`` for
    an ordinary post (no dead attempt in question), else one of:

    * ``{"posted": True, "gap": …}`` — the text is on the task since the dead attempt: do not post again;
    * ``{"posted": False, "gap": …}`` — it is not: the attempt never landed, post it now;
    * ``{"unknown": True, "reason": …}`` — the board could not be read. Nothing may be posted, and the
      claim is put back exactly as the crash left it, so the next try asks the same question instead of
      taking the ordinary path.
    """
    since_iso = claim.get("reclaimed_from")
    if not since_iso:
        return None
    try:
        since = datetime.fromisoformat(str(since_iso).replace("Z", "+00:00"))
        if since.tzinfo is None:
            since = since.replace(tzinfo=timezone.utc)
        since_epoch = int(since.timestamp()) - 60  # the host stamps comments with its own clock
    except ValueError:
        since_epoch = 0
    present, check_gaps = kanban_view.comment_present(task_id, body, since_epoch=since_epoch, board=board)
    if present is None:
        db_mod.with_write(lambda conn: conn.execute(
            "UPDATE idempotency_key SET created_at = ? WHERE op_id = ? AND state = 'started'",
            (since_iso, op)))
        return {"unknown": True,
                "reason": (f"an earlier attempt to post this comment on task {task_id} did not finish"
                           f" (claimed {since_iso}), and the board could not be read to check whether it"
                           f" landed ({'; '.join(check_gaps) or 'no reason given'}). Nothing was posted, so"
                           f" it cannot appear twice; try again once the board is readable")}
    if present:
        return {"posted": True,
                "gap": (f"an earlier attempt (claimed {since_iso}) already posted this exact comment on"
                        f" task {task_id} but died before recording it; it was recorded now and not posted"
                        f" again")}
    return {"posted": False,
            "gap": (f"an earlier attempt (claimed {since_iso}) did not finish; the board shows no such"
                    f" comment on task {task_id} since then, so it was posted now")}


def _settle(op: str, *, ok: bool, result: Mapping[str, Any] | None = None, error: str | None = None,
            binding: Mapping[str, Any] | None = None, event: Mapping[str, Any] | None = None,
            intent_status: str | None = None, intent_task_id: str | None = None,
            attention: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """Close the ledger and record what the tool actually did, in one transaction.

    A successful create that binds a node also closes every *other* open attempt for that node in the
    same transaction: their intents become ``superseded`` (so the reconciler stops looking for their
    card) and a claim a dead process left ``started`` is failed with the reason, instead of lingering.
    """
    def run(conn):
        if ok:
            if intent_status:
                conn.execute("UPDATE node_task_intent SET status=?, kanban_task_id=IFNULL(?, kanban_task_id),"
                             " updated_at=? WHERE op_id=?",
                             (intent_status, intent_task_id, model.utc_now(), op))
            if binding:
                conn.execute(
                    "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id, kanban_task_id,"
                    " board, op_id, bound_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (binding["workflow_id"], binding["node_id"], binding["kanban_task_id"],
                     binding.get("board"), op, model.utc_now()))
                older = [str(r["op_id"]) for r in conn.execute(
                    "SELECT op_id FROM node_task_intent WHERE workflow_id = ? AND node_id = ? AND op_id != ?"
                    " AND status IN ('planned', 'created', 'orphaned')",
                    (binding["workflow_id"], binding["node_id"], op)).fetchall()]
                for old in older:
                    conn.execute("UPDATE node_task_intent SET status = 'superseded', updated_at = ?"
                                 " WHERE op_id = ?", (model.utc_now(), old))
                    conn.execute("UPDATE idempotency_key SET state = 'failed', error = ?, completed_at = ?"
                                 " WHERE op_id = ? AND state = 'started'",
                                 (f"superseded: op {op} bound node {binding['node_id']} to task"
                                  f" {binding['kanban_task_id']}", model.utc_now(), old))
            if event:
                events_mod.append_event(conn, source=event["source"], type=event["type"],
                                        source_ref=event.get("source_ref"),
                                        payload=event.get("payload"),
                                        **{k: v for k, v in event.items()
                                           if k in ("workflow_id", "node_id", "kanban_task_id", "board",
                                                    "actor", "reason", "session_id", "profile", "host",
                                                    "run_id")})
            try:
                idempotency.complete(conn, op, result or {})
            except idempotency.UnknownOperation:
                logger.warning("%s settled without a claim to close", op)
            return {"settled": "done"}
        if intent_status:
            conn.execute("UPDATE node_task_intent SET status=?, updated_at=? WHERE op_id=?",
                         (intent_status, model.utc_now(), op))
        att_id: int | None = None
        created = False
        if attention:
            att_id, created = open_attention(conn, **attention)
        if event:
            # Recorded whether or not the failure also raised a Needs Attention item. A refused write
            # that leaves no event is a write the audit log denies happening, and the reply path — the
            # one place a person answers a worker — failed exactly like that.
            events_mod.append_event(conn, source=event["source"], type=event["type"],
                                    source_ref=event.get("source_ref"),
                                    payload=dict(event.get("payload") or {})
                                    | ({"attention_id": att_id} if att_id is not None else {}),
                                    **{k: v for k, v in event.items()
                                       if k in ("workflow_id", "node_id", "kanban_task_id", "board",
                                                "actor", "reason")})
        if attention:
            try:
                idempotency.fail(conn, op, error or "failed")
            except idempotency.UnknownOperation:
                logger.warning("%s failed without a claim to close", op)
            return {"settled": "failed", "attention_id": att_id, "attention_created": created}
        try:
            idempotency.fail(conn, op, error or "failed")
        except idempotency.UnknownOperation:
            logger.warning("%s failed without a claim to close", op)
        return {"settled": "failed"}
    return db_mod.with_write(run)


# --- 1. author a workflow ------------------------------------------------------

#: What a caller may set on a node, verbatim from :class:`orchestrator.model.Node`. A field outside
#: this list is *dropped and named* rather than passed through: a dataclass would raise a TypeError
#: that looks like our bug, and silently keeping an invented field ("priority": "high") would show
#: the user a node that looks configured and is ignored by every engine read.
_NODE_FIELDS: tuple[str, ...] = ("id", "type", "title", "assignee", "board", "prompt",
                                 "max_automatic_retries", "limits", "metadata",
                                 "phase", "summary", "acceptance", "expected_result")
#: How much of a step's readable text is kept (1.0.0 R2): enough for a person, never a document.
PHASE_MAX = 80
SUMMARY_MAX = 600
RESULT_MAX = 600
CRITERION_MAX = 300
ACCEPTANCE_MAX = 12
_EDGE_FIELDS: tuple[str, ...] = ("source", "target", "kind", "condition")

#: The sentence every definition-write carries. It is the whole point of this door: nothing here
#: touches Kanban, so the honest description of the effect is "our rows only".
_DEFINITION_EFFECT: dict[str, str] = {
    "kanban_writes": "none — a definition is our own row; no task is created, linked or commented on",
}


def _readable_fields(entry: Mapping[str, Any], node_id: str, gaps: list[str]) -> dict[str, Any]:
    """The step's readable fields, checked: text where text belongs, a list of short criteria, cut to size — and
    every loss named in ``gaps`` (a dropped or cut field is reported, never silently rewritten)."""
    out: dict[str, Any] = {}
    for key, limit in (("phase", PHASE_MAX), ("summary", SUMMARY_MAX), ("expected_result", RESULT_MAX)):
        value = entry.get(key)
        if value is None or value == "":
            continue
        if not isinstance(value, str):
            gaps.append(f"node {node_id} had {key} {value!r}, which must be text; dropped")
            continue
        text = " ".join(value.split()) if key == "phase" else value.strip()
        if len(text) > limit:
            gaps.append(f"node {node_id}: {key} cut to {limit} characters")
            text = text[:limit].rstrip()
        if text:
            out[key] = text
    criteria = entry.get("acceptance")
    if criteria is not None and criteria != []:
        if not isinstance(criteria, list) or not all(isinstance(c, str) for c in criteria):
            gaps.append(f"node {node_id} had acceptance {criteria!r}, which must be a list of short texts; dropped")
        else:
            kept = [c.strip()[:CRITERION_MAX] for c in criteria if c.strip()]
            if any(len(c.strip()) > CRITERION_MAX for c in criteria):
                gaps.append(f"node {node_id}: an acceptance criterion was cut to {CRITERION_MAX} characters")
            if len(kept) > ACCEPTANCE_MAX:
                gaps.append(f"node {node_id}: acceptance cut to its first {ACCEPTANCE_MAX} criteria")
                kept = kept[:ACCEPTANCE_MAX]
            if kept:
                out["acceptance"] = tuple(kept)
    return out


def _graph_from_payload(raw: Mapping[str, Any]
                        ) -> tuple[model.Graph | None, list[str], list[str]]:
    """Parse an authored graph into typed nodes and edges, or say precisely why it cannot be parsed.

    Two failure shapes are kept apart on purpose. *errors* are structural ("node 3 has no id"), so
    nothing can be stored and the caller is told what to fix. *gaps* are losses we accepted: an
    unknown field was ignored, a retry count was not a number and became 0. Both are reported,
    because a plan is a contract and a silently rewritten plan is a lie about the contract.
    """
    gaps: list[str] = []
    errors: list[str] = []
    if not isinstance(raw, Mapping):
        return None, [], ["graph must be an object with a \"nodes\" list"]
    raw_nodes = raw.get("nodes")
    if not isinstance(raw_nodes, list):
        return None, [], ["graph.nodes is required and must be a list of node objects"]
    nodes: list[model.Node] = []
    for index, entry in enumerate(raw_nodes):
        if not isinstance(entry, Mapping):
            errors.append(f"node {index} is not an object")
            continue
        extra = sorted(str(k) for k in entry if k not in _NODE_FIELDS)
        if extra:
            gaps.append(f"node {entry.get('id') or index} carried {extra}, which the engine does not"
                        f" read; ignored rather than stored")
        node_id = str(entry.get("id") or "").strip()
        node_type = str(entry.get("type") or "").strip()
        if not node_id or not node_type:
            errors.append(f"node {index} needs both an id and a type")
            continue
        retries = entry.get("max_automatic_retries", 0)
        try:
            retries_int = int(retries) if retries is not None else 0
        except (TypeError, ValueError):
            retries_int = 0
            gaps.append(f"node {node_id} had max_automatic_retries {retries!r}; stored as 0")
        if retries_int < 0:
            gaps.append(f"node {node_id} had a negative max_automatic_retries; stored as 0")
            retries_int = 0
        readable = _readable_fields(entry, node_id, gaps)
        containers: dict[str, dict[str, Any]] = {}
        for key in ("limits", "metadata"):
            value = entry.get(key)
            if value is None:
                containers[key] = {}
            elif isinstance(value, Mapping):
                containers[key] = dict(value)
            else:
                containers[key] = {}
                gaps.append(f"node {node_id} had {key} {value!r}, which must be an object; stored"
                            f" empty")
        nodes.append(model.Node(
            id=node_id, type=node_type, title=str(entry.get("title") or "").strip(),
            assignee=(str(entry["assignee"]).strip() or None) if entry.get("assignee") else None,
            board=(str(entry["board"]).strip() or None) if entry.get("board") else None,
            prompt=(str(entry["prompt"]) or None) if entry.get("prompt") else None,
            max_automatic_retries=retries_int, limits=containers["limits"],
            metadata=containers["metadata"], **readable))
    edges: list[model.Edge] = []
    raw_edges = raw.get("edges") or []
    if not isinstance(raw_edges, list):
        errors.append("graph.edges, when given, must be a list of edge objects")
        raw_edges = []
    for index, entry in enumerate(raw_edges):
        if not isinstance(entry, Mapping):
            errors.append(f"edge {index} is not an object")
            continue
        extra = sorted(str(k) for k in entry if k not in _EDGE_FIELDS)
        if extra:
            gaps.append(f"edge {index} carried {extra}, which the engine does not read; ignored")
        source = str(entry.get("source") or "").strip()
        target = str(entry.get("target") or "").strip()
        if not source or not target:
            errors.append(f"edge {index} needs both source and target")
            continue
        edges.append(model.Edge(source=source, target=target,
                                kind=str(entry.get("kind") or "finish_to_start"),
                                condition=(str(entry["condition"]) if entry.get("condition")
                                           else None)))
    if errors:
        return None, gaps, errors
    return model.Graph(nodes=tuple(nodes), edges=tuple(edges)), gaps, errors


def _audit_attempt(decision: policy_mod.Decision, *, wid: str | None,
                   context: Mapping[str, Any]) -> None:
    """Write one decision row outside the caller's transaction.

    A refused write still happened: someone asked, policy answered, and the answer must survive the
    rollback or the log quietly loses the attempts that mattered. An attempt that never reached policy
    (a malformed payload) has nothing to audit, and this is not called for it.
    """
    try:
        db_mod.with_write(lambda conn: store_mod.record_decision(
            conn, decision, workflow_id=wid or store_mod.GLOBAL_POLICY, context=dict(context)))
    except Exception:  # noqa: BLE001 - a broken trail must not turn into a false refusal
        pass


def _file_under_project(conn: Any, origin: Origin, *, project_id: str, workflow_id: str, created: bool) -> None:
    """Link a defined plan to its project, inside the definition's own transaction.

    A NEW workflow also gets the autonomy the person configured for that project (setting
    ``default_autonomy``, project override -> global -> default). An existing workflow is never re-moded
    here: a settings change must not silently widen what an already-running plan may do — that is
    ``policy_set``'s job, behind its own confirmation. The mode is applied *from* the person's setting, so
    the audit names that setting as the source instead of the agent that happened to call the door.
    """
    from . import settings as settings_mod  # local: settings imports store, and store is imported here

    already = project_id in store_mod.projects_for_workflow(conn, workflow_id)
    store_mod.link_workflow(conn, project_id, workflow_id)
    if not already:
        events_mod.append_event(conn, source=origin.event_source, type="project.workflow_linked",
                                source_ref=project_id, actor=origin.actor,
                                payload={"workflow_id": workflow_id, "door": origin.door,
                                         "via": "define_workflow"})
    if not created:
        return
    chosen = settings_mod.effective(conn, project_id)["default_autonomy"]
    before = store_mod.get_policy(conn, workflow_id)
    store_mod.set_policy(conn, workflow_id, mode=chosen["value"], limits=before.get("limits"),
                         actor=f"settings:default_autonomy ({chosen['source']})")
    events_mod.append_event(conn, source=origin.event_source, type="policy.applied_from_settings",
                            source_ref=workflow_id, actor=origin.actor,
                            payload={"workflow_id": workflow_id, "project_id": project_id,
                                     "mode": chosen["value"], "setting_source": chosen["source"],
                                     "previous_mode": before.get("mode")})


#: Said with every refusal of the project binding below.
PROJECT_BINDING_NOTE = ("a planning agent the orchestrator started is bound to the project it was started for: "
                        "the pane records the session that received the brief (project_run), and Hermes hands that "
                        "session to every tool the agent calls")


def _planner_project(origin: Origin) -> str | None:
    """The project a planning agent was started for, when this call comes from one of our planning sessions;
    ``None`` for the pane, for an ordinary chat and for a Kanban worker (they are not narrowed by this)."""
    if origin.door != policy_mod.DOOR_TOOL or not origin.session_id:
        return None
    with db_mod.db() as conn:
        row = conn.execute("SELECT project_id FROM project_run WHERE session_id = ? ORDER BY created_at DESC LIMIT 1",
                           (origin.session_id,)).fetchone()
    return str(row["project_id"]) if row else None


#: The worker's card, as Hermes' dispatcher sets it in the worker's interpreter after verifying the claim
#: (``gateway/session_kanban.py`` ``bind_worker_context``); and the marker Hermes leaves in a process a delegated
#: child started (``agent/delegation_context.py``), read directly only where Hermes' public API is absent (CI).
WORKER_TASK_ENV = "HERMES_KANBAN_TASK"
DELEGATED_CHILD_ENV = "HERMES_DELEGATED_CHILD_CONTEXT"


def _calling_agent(origin: Origin) -> tuple[str, str | None]:
    """Which kind of agent session is calling a tool: ``("worker", card)`` for a Kanban worker the dispatcher started
    (``card`` is ``None`` when the session says it is one but names no card), ``("delegate", None)`` for an agent
    another agent started, ``("session", None)`` for an ordinary agent session, ``("person", None)`` for the page.

    Hermes' public plugin API answers the first two questions (``hermes_cli.plugin_session.session_source`` and
    ``in_delegated_child``, both in ``hermes_cli/data/plugin_api.json``); the card is the worker's own variable.
    Every doubt resolves to the narrower answer."""
    if origin.door != policy_mod.DOOR_TOOL:
        return "person", None
    try:
        from hermes_cli.plugin_session import in_delegated_child, session_source  # public plugin API
        child = bool(in_delegated_child(include_subprocesses=True))
        kanban_session = session_source() == "kanban"
    except Exception:  # no Hermes in this process (CI): Hermes' own marker, read directly
        child = bool(os.environ.get(DELEGATED_CHILD_ENV))
        kanban_session = False
    if child:
        return "delegate", None
    task = (os.environ.get(WORKER_TASK_ENV) or "").strip()
    if task:
        return "worker", task
    if kanban_session:
        return "worker", None
    return "session", None


def _worker_workflows(task_id: str) -> list[str]:
    """The plans a worker's card is bound to (normally one)."""
    with db_mod.db() as conn:
        return [str(r[0]) for r in conn.execute(
            "SELECT DISTINCT workflow_id FROM node_task_binding WHERE kanban_task_id = ?", (task_id,)).fetchall()]


def _outside_own_scope(origin: Origin, action: str, *, workflow_id: str | None = None,
                       new_workflow: bool = False) -> dict[str, Any] | None:
    """A refusal when a Kanban worker or a delegated child reaches past what it may touch; ``None`` otherwise.

    A worker acts only inside the plan its card belongs to: text it read must not steer it into another project.
    A delegated child answers its parent and carries no project of its own, so it may read but not act."""
    kind, task = _calling_agent(origin)
    if kind == "delegate":
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason="an agent another agent started answers its parent and may read this plugin's plans "
                              "but not change them; the agent that started it, or a person, can; nothing was changed",
                       gaps=[WORKER_SCOPE_NOTE])
    if kind != "worker":
        return None
    own = _worker_workflows(str(task)) if task else []
    if task is None:
        why = "the session is a Kanban worker's but names no card, so it may read but not act"
    elif not own:
        why = f"no plan of this plugin bound card {task!r}, so its worker may read but not act"
    elif new_workflow:
        why = f"a worker acts inside its own plan ({', '.join(own)}) and does not start new ones"
    elif workflow_id and workflow_id not in own:
        why = f"its card belongs to {', '.join(own)}, not to {workflow_id!r}"
    else:
        return None
    return _result(origin, action, ok=False, workflow_id=workflow_id,
                   reason=f"this call comes from a Kanban worker on card {task!r}: {why}; nothing was changed",
                   gaps=[WORKER_SCOPE_NOTE])


#: Said with every refusal of the worker and delegated-child scope above.
WORKER_SCOPE_NOTE = ("Hermes marks a Kanban worker's session with the card it owns and an agent another agent started "
                     "as a delegated child (hermes_cli.plugin_session); this plugin narrows both, so text a worker read "
                     "cannot steer it into another plan")


def _outside_own_project(origin: Origin, action: str, *, workflow_id: str | None = None,
                         project_id: str | None = None) -> dict[str, Any] | None:
    """A refusal when a planning agent reaches past its own project, or a worker or delegated child past its scope;
    ``None`` when it may go on."""
    scoped = _outside_own_scope(origin, action, workflow_id=workflow_id)
    if scoped is not None:
        return scoped
    own = _planner_project(origin)
    if own is None:
        return None
    if project_id and project_id != own:
        target = f"project {project_id!r}"
    elif workflow_id:
        with db_mod.db() as conn:
            linked = [str(r[0]) for r in conn.execute(
                "SELECT project_id FROM project_workflow WHERE workflow_id = ?", (workflow_id,)).fetchall()]
        if own in linked:
            return None
        target = (f"workflow {workflow_id!r}, which belongs to "
                  f"{'project ' + ', '.join(repr(p) for p in linked) if linked else 'no project'}")
    else:
        return None
    return _result(origin, action, ok=False, workflow_id=workflow_id,
                   reason=f"this planning agent was started for project {own!r} and works only there, so it may "
                          f"not touch {target}; nothing was changed",
                   gaps=[PROJECT_BINDING_NOTE])


def define_workflow(*, origin: Origin, key: str, graph: Mapping[str, Any],
                    title: str | None = None, board: str | None = None,
                    base_revision: int | None = None, note: str | None = None,
                    project_id: str | None = None) -> dict[str, Any]:
    """Store a workflow definition as a revision of a workflow *we* own. Creating is just the case
    where the workflow does not exist yet, so one door serves both and neither can invent a Kanban
    task.

    Why this exists: `import_board` and `create_tasks` both need a workflow with a revision, and until
    now nothing in the product could produce one outside the test suite. A definition is the cheap
    half of orchestration — it is our own row, reviewed by the same Validator that guards
    :func:`orchestrator.store.put_revision`, decided by the § 10 row ``edit_workflow_definition``, and
    audited either way (I5). Turning it into tasks is a *separate* door
    (:func:`create_tasks`, action ``apply_revision``) with its own confirmation, because "we agreed on
    a plan" and "the board now has work" are two different claims.

    What it deliberately refuses rather than improvises:

    * a graph the Validator rejects — nothing is stored, and the findings come back verbatim;
    * a board change under an existing workflow — its bound tasks would stay on the old board (I7);
    * a second revision when the content hash already is the head — an identical revision would be
      revision noise in the very log the product is built on (§ 6);
    * a stale ``base_revision`` — :class:`orchestrator.store.StaleRevisionError`, because two editors
      must not both win (I1).
    """
    action = "define_workflow"
    key = str(key or "").strip()
    if not key:
        return _result(origin, action, ok=False,
                       reason="a workflow key is required: it is what makes the next call update the"
                              " same workflow instead of creating a second one",
                       effect=dict(_DEFINITION_EFFECT))
    parsed, gaps, errors = _graph_from_payload(graph)
    if parsed is None or errors:
        return _result(origin, action, ok=False,
                       reason="the definition was not stored: " + "; ".join(errors[:5]),
                       gaps=gaps, effect=dict(_DEFINITION_EFFECT))
    if not parsed.nodes:
        return _result(origin, action, ok=False,
                       reason="a workflow with no nodes has nothing to run and nothing to report, so"
                              " nothing was stored",
                       gaps=gaps, effect=dict(_DEFINITION_EFFECT))
    slug = str(board or "").strip() or None
    with db_mod.db() as conn:
        named = conn.execute("SELECT id FROM workflow WHERE key = ?", (key,)).fetchone()
    scoped = _outside_own_scope(origin, action, workflow_id=str(named["id"]) if named else None,
                                new_workflow=named is None)
    if scoped is not None:
        return scoped
    # A planning agent we started stores plans in its own project only: a plan without a project lands there, a
    # different project is refused, and a key that already names another project's plan gets no revision from it.
    own = _planner_project(origin)
    if own is not None:
        refused = _outside_own_project(origin, action, project_id=project_id)
        if refused:
            return refused
        with db_mod.db() as conn:
            existing = conn.execute("SELECT id FROM workflow WHERE key = ?", (key,)).fetchone()
        if existing is not None:
            refused = _outside_own_project(origin, action, workflow_id=str(existing["id"]))
            if refused:
                return refused
        project_id = project_id or own

    def lookup(conn):
        row = conn.execute("SELECT id, board, status FROM workflow WHERE key = ?", (key,)).fetchone()
        wid = str(row["id"]) if row else None
        pol = store_mod.get_policy(conn, wid or store_mod.GLOBAL_POLICY)
        return {"wid": wid, "board": str(row["board"]) if row and row["board"] else None,
                "status": str(row["status"]) if row else None, "policy": pol,
                "project_known": (store_mod.get_project(conn, project_id) is not None) if project_id else None}

    with db_mod.db() as conn:
        before = lookup(conn)
    if project_id and not before["project_known"]:
        return _result(origin, action, ok=False,
                       reason=f"no project {project_id!r} in this plugin's database, so nothing was stored:"
                              f" a plan must not be filed under a project that does not exist",
                       gaps=gaps, effect=dict(_DEFINITION_EFFECT))
    wid = before["wid"]
    pol = before["policy"]
    limits = policy_mod.Limits.from_json(pol.get("limits"))
    decision = policy_mod.check(policy_mod.ACTION_EDIT_DEFINITION, mode=pol["mode"], limits=limits,
                                caller=origin.caller)
    unmet = policy_mod.unmet_requires(decision, door=origin.door, facts={"confirmed": origin.confirmed})
    audit_context = {"door": origin.door, "source_ref": origin.source_ref, "key": key,
                     "mode_source": pol["source"],
                     **({"session": origin.session_id} if origin.session_id else {})}

    def audit_only(conn):
        return store_mod.record_decision(conn, decision, workflow_id=wid or store_mod.GLOBAL_POLICY,
                                         context=audit_context)

    if not decision.allowed or unmet:
        db_mod.with_write(audit_only)
        return _deny(origin, action, decision, workflow_id=wid, unmet=unmet,
                     gaps=gaps, effect=dict(_DEFINITION_EFFECT))

    effective_board = slug or before["board"]
    if slug and before["board"] and slug != before["board"]:
        db_mod.with_write(audit_only)
        return _result(origin, action, ok=False,
                       reason=f"workflow {wid} is pinned to board {before['board']!r}; a definition"
                              f" will not move it to {slug!r} while its bound tasks stay where they"
                              f" are — create a separate workflow for the other board",
                       workflow_id=wid, decision=decision, gaps=gaps,
                       effect=dict(_DEFINITION_EFFECT))
    if before["status"] in ("completed", "abandoned"):
        gaps.append(f"this workflow is marked {before['status']}: a new revision is stored, but"
                    f" nothing here reopens it")

    probe = registry_mod.registry()
    if not probe.get("ok"):
        gaps.append(f"Registry probe incomplete: {probe.get('gaps')} — assignee existence (V6) is a"
                    f" warning here, not a check")
    boards, board_gaps = kanban_view.list_boards()
    gaps += board_gaps
    with db_mod.db() as conn:
        allowed = settings_mod.allowed_agents(conn, workflow_id=wid, project_id=project_id)
    report = validate_mod.validate_graph(parsed, registry=probe, boards=boards or None,
                                         workflow_board=effective_board, caller=origin.caller,
                                         mode=pol["mode"], limits=limits, allowed_assignees=allowed)
    if not report.ok:
        db_mod.with_write(audit_only)
        return _result(origin, action, ok=False,
                       reason="the Validator refused this definition, so nothing was stored: "
                              + "; ".join(f"{f.rule}: {f.message}" for f in report.errors[:5]),
                       workflow_id=wid, decision=decision,
                       gaps=list(report.gaps) + gaps, validation=report.to_dict(),
                       effect=dict(_DEFINITION_EFFECT))

    try:
        def run(conn):
            wf = store_mod.ensure_workflow(conn, key=key, title=(title or key)[:140], board=slug,
                                           actor=origin.actor)
            new_id = str(wf["id"])
            created = before["wid"] is None
            if slug and not before["board"] and not created:
                conn.execute("UPDATE workflow SET board = ?, updated_at = ? WHERE id = ?",
                             (slug, model.utc_now(), new_id))
            store_mod.record_decision(conn, decision, workflow_id=new_id,
                                      context={**audit_context, "created_workflow": created})
            if project_id:
                _file_under_project(conn, origin, project_id=project_id, workflow_id=new_id, created=created)
            head_row = conn.execute(
                "SELECT revision, content_hash FROM workflow_revision WHERE workflow_id = ?"
                " ORDER BY revision DESC LIMIT 1", (new_id,)).fetchone()
            head = int(head_row["revision"]) if head_row else 0
            base = head if base_revision is None else int(base_revision)
            if head_row and str(head_row["content_hash"]) == parsed.content_hash():
                return {"unchanged": True, "workflow_id": new_id, "created": created,
                        "revision": head, "content_hash": str(head_row["content_hash"]),
                        "board": slug or before["board"]}
            rev = store_mod.put_revision(conn, new_id, parsed, base_revision=base,
                                         actor=origin.actor, validation=report)
            cursor = events_mod.append_event(
                conn, source=origin.event_source, source_ref=origin.source_ref,
                type="orchestrator.workflow.defined", workflow_id=new_id,
                board=slug or before["board"], actor=origin.actor,
                reason=(note or f"stored revision {rev['revision']} of {key}: {len(parsed.nodes)}"
                                f" node(s), {len(parsed.edges)} edge(s)"),
                payload={"key": key, "revision": rev["revision"], "base_revision": base,
                         "content_hash": rev["content_hash"], "nodes": len(parsed.nodes),
                         "edges": len(parsed.edges), "created_workflow": created,
                         "title": (title or key)[:140]})
            return {"workflow_id": new_id, "created": created, "revision": rev["revision"],
                    "content_hash": rev["content_hash"], "cursor": cursor,
                    "board": slug or before["board"]}
        done: Any = db_mod.with_write(run)
    except store_mod.StaleRevisionError as exc:
        # The transaction rolled back, and with it the decision row it held. A lost race is exactly the
        # moment a trail exists for, so it is audited on its own terms (I5).
        _audit_attempt(decision, wid=wid, context={**audit_context, "outcome": "stale_revision"})
        return _result(origin, action, ok=False,
                       reason=f"this workflow changed while the definition was being written: {exc}",
                       workflow_id=wid, decision=decision, gaps=gaps,
                       validation=report.to_dict(), effect=dict(_DEFINITION_EFFECT))
    except store_mod.InvalidGraphError as exc:
        _audit_attempt(decision, wid=wid, context={**audit_context, "outcome": "invalid_graph"})
        return _result(origin, action, ok=False, reason=str(exc), workflow_id=wid,
                       decision=decision, gaps=gaps, validation=report.to_dict(),
                       effect=dict(_DEFINITION_EFFECT))

    if done.get("unchanged"):
        return _result(origin, action, ok=True,
                       reason=f"revision {done['revision']} of {done['workflow_id']} already has"
                              f" exactly this content, so no new revision was written",
                       workflow_id=done["workflow_id"], decision=decision, gaps=gaps,
                       revision=done["revision"], content_hash=done["content_hash"],
                       nodes=len(parsed.nodes), edges=len(parsed.edges), unchanged=True,
                       created_workflow=done["created"], validation=report.to_dict(),
                       effect={**_DEFINITION_EFFECT, "our_writes": "none — identical to the head"})
    return _result(origin, action, ok=True,
                   reason=f"stored revision {done['revision']} of {done['workflow_id']}"
                          f" ({'new workflow' if done['created'] else 'new revision'}):"
                          f" {len(parsed.nodes)} node(s), {len(parsed.edges)} edge(s)",
                   workflow_id=done["workflow_id"], decision=decision, gaps=gaps,
                   revision=done["revision"], content_hash=done["content_hash"],
                   nodes=len(parsed.nodes), edges=len(parsed.edges), board=done["board"],
                   created_workflow=done["created"], validation=report.to_dict(),
                   effect={**_DEFINITION_EFFECT,
                           "our_writes": f"{'workflow row + ' if done['created'] else ''}revision"
                                         f" {done['revision']}, event {done['cursor']}"})


# --- 1b. validate the revision a door just stored --------------------------------

#: One sentence, kept here so the read surface and the write door answer with the same words about the
#: same table row.
VALIDATION_NOTE = (
    "validation is a read: it stores nothing, creates no task and touches no board; the only row it may"
    " write is the policy_decision that records the question being asked"
)


def validate_workflow(*, origin: Origin, workflow_id: str,
                      caller: str | None = None) -> dict[str, Any]:
    """Validate a stored head revision, and leave a trail that the question was asked.

    The report comes from :func:`orchestrator.views.validate_head` — the very function the GET route
    answers from — so a person's page, a model's tool call and an RPC client cannot be shown three
    different verdicts about one revision (invariant I3). What this wrapper adds is the audit row
    (invariant I5): *"could a revision like this be applied right now, for this caller"* is a policy
    question, and a policy question nobody recorded is how a read surface quietly becomes a way to rehearse
    a refusal and then claim it never happened.

    The HTTP route deliberately does **not** come through here. The pane polls, and a poll that wrote a
    decision row every few seconds would turn the audit table into a poll counter and bury the attempts the
    table exists for (`api.py`: handlers are read-only by design, not by phase). The answer is identical
    either way; only the side effect differs, and `tests/test_phase4_surface.py` asserts both halves.
    """
    asked = (caller
             or (policy_mod.USER_CALLER if origin.door == policy_mod.DOOR_UI
                 else policy_mod.AGENT_CALLER))
    out = views_mod.validate_head(workflow_id, caller=asked)
    if not out.get("ok", True) and (out.get("bad_request") or out.get("unknown_workflow")):
        # Nothing was decided: we never got as far as a mode or a plan, so there is no answer to audit.
        return out

    # Recomputed rather than handed back by the view. policy.check is pure over (action, mode, limits,
    # caller), so this cannot disagree with what the view reported a moment ago; keeping the decision
    # object here is what lets it be recorded at all.
    with db_mod.db() as conn:
        pol = store_mod.get_policy(conn, workflow_id if store_mod.get_workflow(conn, workflow_id)
                                   else store_mod.GLOBAL_POLICY)
        limits = policy_mod.Limits.from_json(pol["limits"])
    decision = policy_mod.check(policy_mod.ACTION_APPLY_REVISION, mode=pol["mode"], limits=limits,
                               caller=asked)
    _audit_attempt(decision, wid=workflow_id, context={
        "via": f"{origin.door}:{origin.source_ref or 'validate'}",
        "asked_as": asked,
        "revision": out.get("revision"),
        "content_hash": out.get("content_hash"),
        "plan_ok": bool(out.get("ok")),
        "errors": len(out.get("errors") or []),
        "warnings": len(out.get("warnings") or []),
        "note": VALIDATION_NOTE,
    })
    return out


# --- 1c. choose who works on one node ------------------------------------------

#: The sentence every assignment answer carries, because the host has no re-assign API and a plan that
#: names somebody new while the board still shows somebody else is the drift we report, never cause.
ASSIGN_LIMIT = ("an assignment chooses who works the node when its task is created; it never edits a"
                " Kanban task that already exists, because Hermes has no re-assign tool")


def assign_agent(*, origin: Origin, workflow_id: str, node_id: str, assignee: str,
                 reason: str | None = None, expected_revision: int | None = None) -> dict[str, Any]:
    """Record that *this* caller named *that* agent for *this* node.

    Before this verb existed, an agent could only be named twice: inside the graph payload when the plan
    was authored, or as an argument at the moment tasks were created. Nothing in the product could say
    "this node belongs to mica" and have that survive as a decision — which is why the walkthrough step
    *"agents are selected"* had no door at all (finding A11), even though § 10 already had a policy row
    for it.

    What it refuses, and why each refusal is the honest one:

    * **a node that is already bound to a Kanban task.** Hermes fixes the assignee at creation and has no
      re-assign tool (`COMPATIBILITY.md`, "What does not exist"), and we never write `tasks.*`. Changing
      the plan while the board keeps the old name would manufacture the exact drift the Reconciler exists
      to report, so the person changes it where the work lives.
    * **a control node.** `split`/`merge`/`branch`/`parallel`/`barrier`/`terminal`/`dependency` are graph
      geometry, not work; V4 refuses an assignee on them, and a choice nobody could carry out is not a
      choice.
    * **an agent the Registry probe cannot see, in Unattended mode.** The policy table denies it outright
      (P8); in Manual it is allowed with the gap named out loud, because a profile that has never touched
      this board may still be the right person, and pretending otherwise would give the probe more
      authority than it has.
    * **a tool door in Manual mode.** `user_choice` is satisfied only by the UI door: a model that types a
      colleague's name into its arguments has not asked a person anything. There is deliberately no agent
      tool for this verb, so nobody is offered a door that can only ever be refused.

    The choice is stored as its own row, not as a graph edit: the plan's content hash stays what the plan
    *is*, and who the human picked stays a dated decision about a specific revision — which is also what
    lets :func:`create_tasks` honour it as evidence instead of asking the person to choose twice.

    **Bound to the revision that was checked.** ``expected_revision`` is the revision the caller looked at; a
    head that moved since is refused. And the checks above read the plan in one transaction while the row is
    written in another, so the write re-reads the head and the binding *inside* its own transaction and refuses
    when either changed: a decision checked against revision 3 is never stored against revision 4.
    """
    action = "assign_agent"
    wid = str(workflow_id or "").strip()
    who = str(assignee or "").strip()
    node_id = str(node_id or "").strip()
    if not wid or not node_id or not who:
        return {"ok": False, "action": action, "workflow_id": wid or None,
                "error": "workflow_id, node_id and assignee are all required: an assignment with no"
                         " subject or no name is not a decision anyone can check afterwards"}

    with db_mod.db() as conn:
        row = store_mod.get_workflow(conn, wid)
        if row is None:
            return {"ok": False, "action": action, "workflow_id": None,
                    "error": f"unknown workflow {wid!r}: nothing was chosen and nothing was recorded"}
        bound = conn.execute(
            "SELECT kanban_task_id FROM node_task_binding WHERE workflow_id = ? AND node_id = ?",
            (wid, node_id)).fetchone()
        current = store_mod.active_assignment(conn, wid, node_id)
        head = row.get("head_revision") or {}
        graph = model.Graph.from_dict(row["head_graph"]) if row.get("head_graph") else model.Graph((), ())
        board = row.get("board")
        status = row.get("status")
    checked_revision = head.get("revision")
    if expected_revision is not None and checked_revision != int(expected_revision):
        return {"ok": False, "action": action, "workflow_id": wid,
                "error": f"you chose for revision {int(expected_revision)}, but the plan is now at revision "
                         f"{checked_revision}: look at the current plan and choose again — nothing was recorded"}

    node = next((n for n in graph.nodes if n.id == node_id), None)
    if node is None:
        return {"ok": False, "action": action, "workflow_id": wid,
                "error": f"node {node_id!r} is not in revision {head.get('revision')} of {wid}. This"
                         f" revision has: {', '.join(n.id for n in graph.nodes) or '(no nodes)'}"}
    if node.type not in model.TASK_NODE_TYPES:
        return {"ok": False, "action": action, "workflow_id": wid,
                "error": f"node {node_id} is a {node.type} node: it is graph geometry, not work, so there"
                         f" is nobody to assign (V4 says the same about the definition)"}
    if str(status or "") in ("completed", "abandoned"):
        return {"ok": False, "action": action, "workflow_id": wid,
                "error": f"this workflow is {status}: choosing who would have worked it now rewrites"
                         f" history rather than deciding anything"}
    if bound:
        return {"ok": False, "action": action, "workflow_id": wid,
                "error": f"node {node_id} is already Kanban task {bound['kanban_task_id']}, and Hermes"
                         f" has no re-assign tool — {ASSIGN_LIMIT}. Change it where the work lives, on"
                         f" the board; this plugin never writes tasks.*"}

    with db_mod.db() as conn:
        allowed = settings_mod.allowed_agents(conn, workflow_id=wid)
    if allowed and who not in allowed:
        return {"ok": False, "action": action, "workflow_id": wid,
                "error": f"{who!r} is not among the allowed agents ({', '.join(allowed)}; Settings ▸ allowed agents), so"
                         f" nothing was chosen and nothing was recorded"}

    probe = registry_mod.assignee_probe(board=board)
    known = validate_mod.probe_assignees(probe) or set()
    confirmed = who in known
    gaps = list(probe.get("gaps") or [])
    if not known:
        gaps.append("neither the host's profile list nor this board could name anyone, so the choice was"
                    " recorded without confirming that this agent exists (P8); the V6 check runs when the"
                    " plan is validated")

    decision, unmet, blocked = _blocked(
        origin, action, workflow_id=wid,
        usage={"registry_confirmed": confirmed, "assignee": who},
        # `assignee_chosen` is true here because this call *is* the choice — the requirement is met by
        # the door it arrives through, and unmet_requires denies it to every door but the page's.
        facts={"confirmed": origin.confirmed, "assignee_chosen": True,
               "advisor_reason": origin.advisor_reason, "registry_confirmed": confirmed},
        context={"node_id": node_id, "board": board, "assignee": who,
                 "replaces": (current or {}).get("assignee"), "revision": head.get("revision")})
    if blocked is not None:
        return _deny(origin, action, decision, workflow_id=wid, unmet=unmet, gaps=gaps)
    if not confirmed:
        gaps.append(f"{who} is not in the current Registry probe for board {board or 'unknown'}")

    def write(conn):
        # Time of check, time of use: everything above was decided on `checked_revision` and an unbound node,
        # read in another transaction. Re-read both here, where the row is written, and refuse on any change.
        head_now = store_mod.head_revision(conn, wid)
        if head_now != checked_revision:
            return {"refused": f"the plan changed while this choice was being checked (revision {checked_revision}"
                               f" → {head_now}): nothing was recorded — look at the current plan and choose again"}
        bound_now = conn.execute("SELECT kanban_task_id FROM node_task_binding WHERE workflow_id = ? AND node_id = ?",
                                 (wid, node_id)).fetchone()
        if bound_now:
            return {"refused": f"node {node_id} became Kanban task {bound_now['kanban_task_id']} while this choice "
                               f"was being checked, and Hermes has no re-assign tool — {ASSIGN_LIMIT}"}
        return _record_assignment(
            conn, origin=origin, workflow_id=wid, node_id=node_id, who=who, head_now=head_now,
            current=store_mod.active_assignment(conn, wid, node_id), reason=reason, node_type=node.type,
            confirmed=confirmed)

    recorded = db_mod.with_write(write)
    if recorded.get("refused"):
        return {"ok": False, "action": action, "workflow_id": wid, "error": recorded["refused"]}
    head_now = checked_revision

    return _result(origin, action, ok=True,
                   reason=f"{who} now works node {node_id} of {wid} from revision {head_now} onwards"
                          f"; the next create_tasks for that node may use this choice",
                   workflow_id=wid, decision=decision, gaps=gaps,
                   assignment={"node_id": node_id, "node_type": node.type, "assignee": who,
                               "replaces": (current or {}).get("assignee") if current else None,
                               "revision": head_now, "chosen_by": origin.actor,
                               "registry_confirmed": confirmed,
                               "choice_id": recorded["id"],
                               "candidates": sorted(known)[:12] if not confirmed else [],
                               "candidates_are": "the assignees this board's task rows revealed"
                                                 if not confirmed else None},
                   effect={"created": [], "skipped": [],
                           "kanban_writes": "none — a choice is our row",
                           "limit": ASSIGN_LIMIT,
                           "our_writes": (
                               f"assignment_choice {recorded['id']}"
                               + (f", superseded {recorded['replaced']['id']}"
                                  if recorded["replaced"] else "")
                               + ", event orchestrator.agent.assigned")})


def _record_assignment(conn, *, origin: Origin, workflow_id: str, node_id: str, who: str,
                       head_now: int, current: dict[str, Any] | None, reason: str | None,
                       node_type: str, confirmed: bool) -> dict[str, Any]:
    """One transaction: supersede the old choice, record the new one, log it (I5's trail is the row *and* the event)."""
    recorded = store_mod.record_assignment(
        conn, workflow_id=workflow_id, node_id=node_id, assignee=who, revision=head_now,
        chosen_by=origin.actor, door=origin.door, source_ref=origin.source_ref or "")
    events_mod.append_event(
        conn, source=origin.event_source, source_ref=origin.source_ref,
        type="orchestrator.agent.assigned", workflow_id=workflow_id, board=None, actor=origin.actor,
        reason=(reason or f"{origin.actor} chose {who} for node {node_id}"),
        payload={"node_id": node_id, "node_type": node_type, "assignee": who,
                 "replaces": (current or {}).get("assignee") if current else None,
                 "revision": head_now, "choice_id": recorded["id"],
                 "registry_confirmed": bool(confirmed)})
    return recorded


# --- 2. import a board as a workflow -------------------------------------------

def import_board(*, origin: Origin, board: str | None = None, title: str | None = None,
                 status: str | None = None, assignee: str | None = None, limit: int = 200,
                 add_terminal: bool = True) -> dict[str, Any]:
    """Turn the read-only board view into a workflow we can act on.

    Nothing is written to Kanban: ``tasks`` and ``task_links`` are read with ``mode=ro`` and only our
    own rows appear — a revision, plus a binding from each imported node to the task that already
    exists. Without this step there is no workflow to apply anything to, which is why this is a
    mutation of ours and not a button that opens an editor. Node ids come from
    :func:`orchestrator.views._safe_node_id`, the same helper the board view's ``import_preview`` uses,
    so what the preview promised and what the import stored are the same nodes.
    """
    page = kanban_view.task_list(board=board, status=status, assignee=assignee, limit=limit)
    gaps = list(page["gaps"])
    tasks = [t for t in page["tasks"] if t.get("id")]
    slug = str(page.get("board") or "") or None
    if not slug:
        slug, resolve_gaps = kanban_view.current_board()
        gaps += resolve_gaps
    if not tasks:
        return _result(origin, "import_board", ok=False,
                       reason=f"nothing to import: {gaps[0] if gaps else 'the board is empty'}",
                       gaps=gaps)

    links = kanban_view.parents_by_child([str(t["id"]) for t in tasks], board=board)
    gaps += links["gaps"]
    parents = links["parents"]

    graph, built_gaps, added_terminal = views_mod._import_graph(tasks, parents, board=slug, read_at=page["read_at"],
                                                               add_terminal=add_terminal)
    gaps += built_gaps

    probe = registry_mod.registry()
    if not probe.get("ok"):
        gaps.append(f"Registry probe incomplete: {probe.get('gaps')} — assignee existence (V6) is a "
                    f"warning here, not a check")
    boards, board_gaps = kanban_view.list_boards()
    gaps += board_gaps
    report = validate_mod.validate_graph(
        graph, registry=probe, boards=boards or None, workflow_board=slug, caller=origin.caller)
    if not report.ok:
        return _result(origin, "import_board", ok=False,
                       reason="the Validator refused this import, so nothing was stored: "
                              + "; ".join(f"{f.rule}: {f.message}" for f in report.errors[:5]),
                       gaps=list(report.gaps) + gaps, validation=report.to_dict(),
                       effect={"kanban_writes": "none", "our_writes": "none"})

    try:
        def run(conn):
            wf = store_mod.ensure_workflow(conn, key=f"board:{slug or 'current'}",
                                           title=title or f"Kanban board {slug or 'current'}",
                                           board=slug, actor=origin.actor)
            wid = wf["id"]
            rev = store_mod.put_revision(conn, wid, graph,
                                         base_revision=store_mod.head_revision(conn, wid),
                                         actor=origin.actor, validation=report)
            bound = 0
            for node in graph.nodes:
                tid = str(node.metadata.get("kanban_task_id") or "")
                if not tid:
                    continue
                if conn.execute("SELECT 1 FROM node_task_binding WHERE workflow_id=? AND node_id=?",
                                (wid, node.id)).fetchone():
                    continue
                conn.execute(
                    "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id, kanban_task_id,"
                    " board, op_id, bound_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (wid, node.id, tid, slug,
                     idempotency.derive_op_id("import", wid, node.id, tid), model.utc_now()))
                bound += 1
            cursor = events_mod.append_event(
                conn, source=origin.event_source, source_ref=origin.source_ref,
                type="orchestrator.board.imported", workflow_id=wid, board=slug, actor=origin.actor,
                reason=f"imported {len(tasks)} task(s) from board {slug!r} as revision {rev['revision']}",
                payload={"board": slug, "revision": rev["revision"],
                         "content_hash": rev["content_hash"], "nodes": len(graph.nodes),
                         "edges": len(graph.edges), "bound": bound, "total_on_board": page["total"],
                         "read_at": page["read_at"], "terminal_added": added_terminal})
            return {"workflow_id": wid, "revision": rev, "bound": bound, "cursor": cursor}
        done: Any = db_mod.with_write(run)
    except store_mod.StaleRevisionError as exc:
        return _result(origin, "import_board", ok=False,
                       reason=f"this workflow changed between the read and the write: {exc}",
                       gaps=gaps, effect={"kanban_writes": "none", "our_writes": "none"})
    except store_mod.InvalidGraphError as exc:
        return _result(origin, "import_board", ok=False, reason=str(exc), gaps=gaps,
                       validation=report.to_dict(),
                       effect={"kanban_writes": "none", "our_writes": "none"})

    rev = done["revision"]
    return _result(origin, "import_board", ok=True,
                   reason=f"imported {len(tasks)} board task(s) as revision {rev['revision']} of "
                          f"{done['workflow_id']}; {done['bound']} node(s) bound to tasks that already "
                          f"exist",
                   workflow_id=done["workflow_id"], gaps=gaps,
                   effect={"kanban_writes": "none — tasks and task_links were read with uri mode=ro",
                           "our_writes": f"workflow row, revision {rev['revision']}, "
                                         f"{done['bound']} binding row(s), event {done['cursor']}",
                           "terminal_node_added": added_terminal},
                   revision=rev["revision"], content_hash=rev["content_hash"],
                   nodes=len(graph.nodes), edges=len(graph.edges), bound=done["bound"],
                   validation=report.to_dict())


# --- 3. create the tasks a revision describes ----------------------------------

def create_tasks(workflow_id: str, *, origin: Origin, node_ids: list[str] | None = None,
                 assignees: Mapping[str, str] | None = None, op_id: str | None = None
                 ) -> dict[str, Any]:
    """Materialise unbound task nodes as Kanban tasks, through ``kanban_create``.

    This is "assign an agent" in the only sense Hermes supports it: the assignee is fixed at creation,
    because there is no re-assign tool (COMPATIBILITY.md, "What does not exist"). Nodes are created in
    parent-first order and only once their parents are bound, so a dependency is never released ungated;
    one failed create stops the batch instead of letting the rest of the graph lose its gating.

    ``assignees`` is the dialog's explicit choice per node. Passing it is what satisfies
    ``user_choice`` in Manual mode — an assignee that merely happens to sit in the definition is not a
    pick the user made just now, so we say so rather than pretending.
    """
    refused = _outside_own_project(origin, "create_tasks", workflow_id=workflow_id)
    if refused:
        return refused
    ctx = _read_context(workflow_id)
    if not ctx:
        return _result(origin, "create_tasks", ok=False,
                       reason=f"workflow {workflow_id!r} does not exist", workflow_id=workflow_id)
    gaps: list[str] = []
    graph: model.Graph = ctx["graph"]
    if not ctx["head"]:
        return _result(origin, "create_tasks", ok=False,
                       reason="this workflow has no revision yet: import a board or store a definition "
                              "first", workflow_id=workflow_id)

    order = [n for n in _topo(graph) if n.is_task]
    wanted = [str(n) for n in (node_ids or [])]
    unknown = sorted(set(wanted) - {n.id for n in graph.nodes})
    if unknown:
        return _result(origin, "create_tasks", ok=False,
                       reason=f"revision {ctx['head_revision']} has no node(s): {', '.join(unknown)}",
                       workflow_id=workflow_id)
    selected = [n for n in order if (not wanted or n.id in set(wanted))
                and n.id not in ctx["bindings"]]
    if not selected:
        return _result(origin, "create_tasks", ok=False,
                       reason="nothing to create: every selected task node is already bound to a "
                              "Kanban task", workflow_id=workflow_id,
                       effect={"created": [], "skipped": [], "bindings": len(ctx["bindings"])})

    gated = _paused(origin, policy_mod.ACTION_APPLY_REVISION, ctx=ctx, workflow_id=workflow_id,
                    usage={"width": len(selected)}, context={"nodes": [n.id for n in selected]})
    if gated:
        gated["gaps"] = gaps + list(gated["gaps"])
        gated["effect"] = dict(gated.get("effect") or {}) | {"created": [], "skipped": []}
        return gated

    board, board_gaps = _pin_board(workflow_id, ctx)
    gaps += board_gaps
    if board is None:
        return _result(origin, "create_tasks", ok=False, reason="no board could be resolved, so "
                                                                "nothing was created",
                       workflow_id=workflow_id, gaps=gaps)

    # Handing the Validator `[board]` as the list of known boards would certify the very value under
    # check, so the list is read from the host instead. When it cannot be read the board is still used as
    # named — Standalone has no boards at all — but the gap says it was never verified.
    live_boards, live_board_gaps = kanban_view.list_boards()
    if live_boards:
        known_boards: list[str] | None = live_boards
    else:
        known_boards = None
        gaps.append(f"board {board!r} was not checked against the host's boards"
                    f" ({'; '.join(live_board_gaps) or 'no boards listed'}); it is used as named")

    probe = registry_mod.registry()
    if not probe.get("ok"):
        probe = kanban_view.assignee_probe(board=board)
    if not validate_mod.probe_assignees(probe):
        gaps.append(f"no Registry probe of assignees ({probe.get('gaps')}), so Autonomous assignment "
                    f"cannot be justified and V6 is a warning only")
    known = validate_mod.probe_assignees(probe) or set()

    # A choice a person made through the assignment door counts as their pick — but only while it is
    # about the revision we are applying. Silence here would be a lie, so the stale ones are said out loud.
    choices = ctx.get("choices") or {}
    head_rev = ctx["head_revision"]
    with db_mod.db() as conn:
        # Settings ▸ allowed agents, for this plan's project: checked against each card's resolved assignee below.
        allowed = settings_mod.allowed_agents(conn, workflow_id=workflow_id)
    stale_choices = sorted(n for n, a in choices.items()
                           if int(a.get("revision") or 0) != head_rev)
    if stale_choices:
        gaps.append(f"the stored agent choice for {', '.join(stale_choices)} was made against an"
                    f" earlier revision than {head_rev}, so it is not treated as a choice about this one")

    planned = [n.id for n in selected]
    decision = _decide(origin, policy_mod.ACTION_APPLY_REVISION, workflow_id=workflow_id,
                       usage={"width": len(selected)},
                       context={"nodes": planned, "board": board, "door": origin.door,
                                "mode": ctx["mode"]})
    unmet = policy_mod.unmet_requires(decision, door=origin.door, facts={
        "confirmed": origin.confirmed, "advisor_reason": origin.advisor_reason})
    if not decision.allowed or unmet:
        return _deny(origin, "create_tasks", decision, workflow_id=workflow_id, unmet=unmet, gaps=gaps,
                     effect={"planned": planned, "created": [], "skipped": []})

    report = validate_mod.validate_graph(
        graph, limits=policy_mod.Limits.from_json(ctx["limits"]), mode=ctx["mode"], registry=probe,
        bindings=dict(ctx["bindings"]), boards=known_boards, workflow_board=board,
        caller=origin.caller)
    if not report.ok:
        errors = [f"{f.rule}: {f.message}" for f in report.errors]
        # A refusal is the one moment the person most needs a record, so the item is raised here rather
        # than left to the caller — through the helper that exists, inside its own write transaction.
        att_id, att_created = db_mod.with_write(lambda conn: open_attention(
            conn, workflow_id=workflow_id, node_id=None, kanban_task_id=None,
            cause_class="apply_refused_by_validator",
            problem=f"applying revision {ctx['head_revision']} was refused",
            observed_cause="; ".join(errors)[:500],
            tried=["validate the head revision against the current Registry probe before any "
                   "Kanban call"],
            options=["fix the definition and store a new revision",
                     "import a board that already has the missing links"],
            recommendation="the Validator is the gate; nothing is created until it agrees",
            mode_context=f"{ctx['mode']} via {origin.door}"))
        return _result(origin, "create_tasks", ok=False,
                       reason="the Validator refused this revision, so no Kanban task was created: "
                              + "; ".join(errors[:5]),
                       workflow_id=workflow_id, gaps=gaps + list(report.gaps),
                       validation=report.to_dict(),
                       attention_id=att_id, attention_created=att_created,
                       effect={"created": [], "skipped": [], "kanban_writes": "none",
                               "attention_id": att_id})

    bindings = dict(ctx["bindings"])
    created: list[dict[str, Any]] = []
    skipped: list[dict[str, Any]] = []
    notes: list[str] = []  # facts the person should know about cards that were made (V15 with one bot)
    # Cards at once (max_parallel_tasks): a card is made only while the plan's unfinished cards, it included,
    # cannot run more at the same time than the limit allows (validate.parallel_width). Finished means what the
    # board says now; a card whose state cannot be read counts as unfinished.
    cap = policy_mod.Limits.from_json(ctx["limits"]).max_parallel_tasks
    finished: set[str] = set()
    if bindings and cap is not None:
        with db_mod.db() as conn:
            live_rows, live = reconcile_mod.board_projection(conn, workflow_id)
        finished = {str(r["node_id"]) for r in live_rows if r.get("derived_state") in ("done", "cancelled")}
        if live.get("gaps"):
            gaps.append("Cards at once: the board could not be read just now, so every existing card of this plan "
                        "counts as unfinished")
    for node in selected:
        # Named through the control nodes, because a merge has no card of its own to wait on.
        ancestors = graph.task_ancestors(node.id)
        gated = [n for n in ancestors if n not in bindings]
        parent_tasks = sorted({bindings[n] for n in ancestors if n in bindings}) or None
        if gated:
            skipped.append({"node_id": node.id, "reason": f"task node(s) {gated} stand between this card"
                                                          f" and the work it depends on and are not bound"
                                                          f" to a Kanban task yet, so it would be created"
                                                          f" with nothing gating it"})
            continue

        # Three sources of an assignee, in the order a person's authority outruns a file's: named in
        # this call, chosen on this revision through the assignment door, or whatever the definition
        # happens to say. Only the first two are a choice someone made, which is what `user_choice` asks
        # for (§ 10) — and a stored choice counts only while it is about *this* revision, because a pick
        # made against revision 3 says nothing about revision 7.
        picked_now = str((assignees or {}).get(node.id) or "").strip()
        stored = (choices or {}).get(node.id)
        picked_here = stored if stored and int(stored.get("revision") or 0) == head_rev else None
        assignee = (picked_now or (picked_here or {}).get("assignee")
                    or str(node.assignee or "")).strip()
        if not assignee:
            skipped.append({"node_id": node.id,
                            "reason": "no assignee was chosen and the node has none; Kanban never "
                                      "dispatches an unassigned task"})
            continue
        if node.type == "review":
            # V15 at the moment it matters: the assignees the reviewed work really has, however they were chosen.
            def resolved(nid: str) -> str:
                other = next((n for n in graph.nodes if n.id == nid), None)
                stored_other = (choices or {}).get(nid)
                here = stored_other if stored_other and int(stored_other.get("revision") or 0) == head_rev else None
                return (str((assignees or {}).get(nid) or "").strip() or (here or {}).get("assignee")
                        or str(getattr(other, "assignee", "") or "")).strip()
            authors = [w for w in validate_mod.reviewed_work(graph, node.id) if resolved(w) == assignee]
            others = (set(allowed) if allowed else set(known)) - {assignee}
            if authors and others:
                skipped.append({"node_id": node.id, "assignee": assignee,
                                "reason": f"{assignee!r} also does {', '.join(authors)}: a review must be independent "
                                          f"of the work it checks (V15); choose another reviewer "
                                          f"({', '.join(sorted(others))})"})
                continue
            if authors:
                notes.append(f"review {node.id} by {assignee!r} is not independent: {assignee!r} also does "
                             f"{', '.join(authors)} and is the only bot available (V15)")
        if allowed and assignee not in allowed:
            skipped.append({"node_id": node.id, "assignee": assignee,
                            "reason": f"{assignee!r} is not among the allowed agents ({', '.join(allowed)}; "
                                      f"Settings ▸ allowed agents); no card was made for this node"})
            continue

        node_decision = _decide(origin, policy_mod.ACTION_ASSIGN_AGENT, workflow_id=workflow_id,
                               usage={"registry_confirmed": assignee in known, "assignee": assignee},
                               context={"node_id": node.id, "board": board,
                                        "assignee_source": (
                                            "chosen in this call" if picked_now else
                                            f"chosen earlier by {(picked_here or {}).get('chosen_by')}"
                                            f" on revision {(picked_here or {}).get('revision')}"
                                            if picked_here else "the definition, nobody chose it")})
        node_unmet = policy_mod.unmet_requires(node_decision, door=origin.door, facts={
            "confirmed": origin.confirmed,
            "assignee_chosen": bool(picked_now or picked_here),
            "advisor_reason": origin.advisor_reason,
            "registry_confirmed": assignee in known})
        if not node_decision.allowed or node_unmet:
            skipped.append({"node_id": node.id, "assignee": assignee,
                            "reason": (node_decision.reason
                                       + (f" — unmet: {', '.join(node_unmet)}" if node_unmet else "")),
                            "policy": node_decision.to_dict()})
            continue

        if cap is not None:
            width = validate_mod.parallel_width(graph, [*(n for n in bindings if n not in finished), node.id])
            if width > cap:
                skipped.append({"node_id": node.id, "assignee": assignee, "limit": "max_parallel_tasks",
                                "reason": validate_mod.held_by_parallel_limit(width, cap)})
                continue

        op = (f"{op_id}:{node.id}" if op_id else
              idempotency.derive_op_id("create", workflow_id, str(ctx["head_revision"]), node.id,
                                       assignee))[:128]
        marker = _marker(workflow_id, node.id, ctx["content_hash"])
        request = {"tool": KANBAN_CREATE, "title": node.title, "assignee": assignee, "board": board,
                   "parents": list(parent_tasks or []), "marker": marker}
        # Read before the claim: our own claim writes a 'planned' intent for this op, which must not be
        # mistaken for somebody else's unfinished attempt.
        earlier = _earlier_unknown_attempts(workflow_id, node.id)

        def within_cards_at_once(conn, node_id: str = node.id) -> dict[str, Any] | None:
            # Again inside the reservation's transaction: what another process bound or holds in flight since
            # the check above counts too, so two starts of different steps cannot both take the last place.
            if cap is None:
                return None
            bound = {str(r["node_id"]) for r in conn.execute(
                "SELECT node_id FROM node_task_binding WHERE workflow_id = ?", (workflow_id,))}
            flying = {str(r["node_id"]) for r in conn.execute(
                "SELECT i.node_id, k.created_at FROM node_task_intent i JOIN idempotency_key k ON k.op_id = i.op_id"
                " WHERE i.workflow_id = ? AND i.status = 'planned' AND k.state = 'started'", (workflow_id,))
                      if not _stale(r["created_at"], RESERVATION_LEASE_S)}
            width = validate_mod.parallel_width(graph, [*((bound | flying) - finished - {node_id}), node_id])
            if width > cap:
                return {"ok": False, "kind": "cards_at_once", "limit": "max_parallel_tasks",
                        "reason": validate_mod.held_by_parallel_limit(width, cap)}
            return None

        claim = _claim(op, caller=origin.caller, request=request,
                       intent={"workflow_id": workflow_id, "node_id": node.id,
                               "title": node.title[:200], "marker": marker},
                       admit=within_cards_at_once)
        if not claim.get("ok"):
            if claim.get("kind") == "bound":
                bindings[node.id] = str(claim["task_id"])
            skipped.append({"node_id": node.id, "reason": claim["reason"], "kind": claim["kind"],
                            **({"limit": claim["limit"]} if claim.get("limit") else {})})
            continue
        if claim.get("replay") is not None:
            replay = claim["replay"]
            if isinstance(replay, dict) and replay.get("task_id"):
                bindings[node.id] = str(replay["task_id"])
            skipped.append({"node_id": node.id,
                            "reason": f"replayed: this exact create already produced task "
                                      f"{replay.get('task_id') if isinstance(replay, dict) else replay}",
                            "kind": "replay"})
            continue

        args = {"title": node.title[:200], "assignee": assignee, "board": board,
                "body": _body_with_marker(node, workflow_id=workflow_id,
                                          content_hash=ctx["content_hash"]),
                "idempotency_key": kanban_create_key(workflow_id, node.id, ctx["content_hash"]),
                "parents": parent_tasks}
        outcome = _call(KANBAN_CREATE, args)
        data = outcome.get("data") or {}
        task_id = str(data.get("task_id") or "") if outcome.get("ok") else ""
        if task_id:
            # The window this plugin exists to survive: the card is on the board, our binding is not committed.
            _fault("after_kanban_create")
        event = {"source": origin.event_source, "source_ref": origin.source_ref,
                 "workflow_id": workflow_id, "node_id": node.id, "board": board,
                 "actor": origin.actor, "kanban_task_id": task_id or None}
        if not outcome.get("ok") or not task_id:
            error = outcome.get("error") or f"{KANBAN_CREATE} returned ok without a task_id"
            event.update({"type": "orchestrator.task.create_failed", "reason": error[:500],
                          "payload": {"attempted_args": {k: v for k, v in args.items()
                                                         if k != "body"},
                                      "outcome_unknown": bool(outcome.get("unparsed"))}})
            settled = _settle(op, ok=False, error=error,
                              intent_status="orphaned" if outcome.get("unparsed") else "planned",
                              event=event,
                              attention={"workflow_id": workflow_id, "node_id": node.id,
                                         "kanban_task_id": None,
                                         "cause_class": f"create_failed:{node.id}",
                                         "problem": f"node {node.id} could not be created as a Kanban "
                                                    f"task",
                                         "observed_cause": error[:500],
                                         "tried": [f"dispatch_tool({KANBAN_CREATE}) with the board "
                                                   f"pinned to {board!r} and a node-scoped idempotency_key"],
                                         "options": ["fix the cause and press Apply again — the claim "
                                                     "is replayable once it failed",
                                                     "create the task on the board yourself and import "
                                                     "the board so the node binds to it"],
                                         "recommendation": ("the reply from kanban_create is quoted "
                                                            "verbatim; nothing was retried automatically"),
                                         "mode_context": f"{ctx['mode']} via {origin.door}"})
            skipped.append({"node_id": node.id, "reason": error[:300], "kind": "tool_refused",
                            "attention_id": settled.get("attention_id")})
            break  # children of this node would be created without their parent's gating

        bindings[node.id] = task_id
        if earlier:
            # The host returns the card an unfinished earlier attempt may have created, rather than a
            # second one — which is the point, but it means this card may not be what this click chose.
            gaps.append(f"node {node.id}: an earlier attempt to create this task did not finish"
                        f" ({len(earlier)} unresolved, first claimed {earlier[0].get('created_at')}); Hermes"
                        f" returns the card such an attempt created instead of making a second one, so"
                        f" {task_id} may be that card and carry that attempt's assignee rather than"
                        f" {assignee!r} — check it on the board")
        event.update({"type": "orchestrator.task.created",
                      "reason": f"created {task_id} for node {node.id} on board {board!r}",
                      "payload": {"assignee": assignee, "status": data.get("status"),
                                  "gated": data.get("gated"), "gated_by": data.get("gated_by"),
                                  "board": board, "revision": ctx["head_revision"],
                                  "content_hash": ctx["content_hash"], "op_id": op,
                                  "marker": marker, "kanban_key": args["idempotency_key"],
                                  "earlier_unresolved_attempts": [e["op_id"] for e in earlier]}})
        _settle(op, ok=True, result={"task_id": task_id, "status": data.get("status")},
                intent_status="bound", intent_task_id=task_id,
                binding={"workflow_id": workflow_id, "node_id": node.id, "kanban_task_id": task_id,
                         "board": board},
                event=event)
        created.append({"node_id": node.id, "task_id": task_id, "assignee": assignee,
                        "status": data.get("status"), "gated": data.get("gated")})

    if created and not ctx.get("board"):
        # The first card decides where this workflow lives; every later call reads the pin (I7).
        db_mod.with_write(lambda conn: store_mod.pin_board(
            conn, workflow_id, board, reason=f"first Kanban task created on {board!r} through {origin.source_ref}",
            actor=origin.actor, source=origin.event_source))

    if created and ctx["status"] == "draft":
        # The first task that exists is the moment this workflow is running, and we say so once.
        db_mod.with_write(lambda conn: store_mod.set_status(
            conn, workflow_id, "running",
            reason=f"first Kanban task created through {origin.source_ref}",
            actor=origin.actor, source=origin.event_source))

    ok = bool(created)
    reason = (f"created {len(created)} Kanban task(s) on board {board!r}"
              + (f"; {len(skipped)} node(s) not created" if skipped else "")
              + "".join(f"; {note}" for note in notes)
              if ok else
              (f"nothing was created: {skipped[0]['reason'] if skipped else 'no node was selected'}"))
    return _result(origin, "create_tasks", ok=ok, reason=reason, workflow_id=workflow_id,
                   decision=decision, gaps=gaps,
                   effect={"tool": KANBAN_CREATE, "board": board, "created": created,
                           "skipped": skipped, "notes": notes, "bindings_now": len(bindings),
                           "kanban_writes": f"{len(created)} kanban_create call(s); no status column "
                                            f"was written by us"},
                   created=created, skipped=skipped)


# --- 4. handoffs ----------------------------------------------------------------

def _paused(origin: Origin, action: str, *, ctx: dict[str, Any], workflow_id: str,
            usage: dict[str, Any], context: dict[str, Any]) -> dict[str, Any] | None:
    """The control-plane gate every mutation passes (§ 8, § 9).

    A paused workflow performs no mutation — that is what the pause button is *for*, since this plugin
    has no authority to stop Hermes' dispatcher. Returns ``None`` when the call may continue.
    """
    if str(ctx.get("status")) != "paused":
        return None
    decision = _decide(origin, action, workflow_id=workflow_id, usage=usage,
                       context={"gate": "paused", **context})
    return _result(origin, action, ok=False, reason=PAUSE_GATE, workflow_id=workflow_id,
                   decision=decision, gaps=[PAUSE_SCOPE],
                   effect={"paused": True, "kanban_writes": "none",
                           "resume_with": f"rpc {RPC_HINT_PAUSE}"})


RPC_HINT_PAUSE = "orchestrator.pause (paused: false)"


def _resolve_task(ctx: dict[str, Any], *, task_id: str | None, node_id: str | None
                  ) -> tuple[str | None, bool, str | None]:
    """A Kanban task for this workflow, whether it is bound, and why it could not be resolved.

    ``why`` is only about *resolving* a target (nothing named, or a node this revision does not have).
    An unbound task is reported as ``bound=False`` rather than refused here, because refusing it is the
    caller's message to give: an unbound task belongs to whoever created it, and we will not comment on
    it, link it, move it to review or unblock it whatever the autonomy mode says. That is what
    ``task_bound_to_workflow`` means in § 10.
    """
    bound = set(ctx["bindings"].values())
    if task_id:
        tid = str(task_id)
        return tid, tid in bound, None
    if node_id:
        tid = ctx["bindings"].get(str(node_id))
        if not tid:
            return None, False, (f"node {node_id} is not bound to a Kanban task, so there is nothing "
                                 f"to hand off to")
        return tid, True, None
    return None, False, "name the node (node_id) or the Kanban task (task_id) this handoff targets"


def handoff(workflow_id: str, *, origin: Origin, kind: str, node_id: str | None = None,
            task_id: str | None = None, parent_node_id: str | None = None,
            parent_task_id: str | None = None, child_node_id: str | None = None,
            child_task_id: str | None = None, body: str | None = None, summary: str | None = None,
            reviewer: str | None = None, op_id: str | None = None) -> dict[str, Any]:
    """Write to a bound task, using only the four verified verbs.

    ``comment`` is the handoff channel the host itself documents for cross-task writing; ``link`` adds a
    dependency edge after the fact; ``review`` moves a task to review and — the only sanctioned change
    of owner — reassigns it to ``reviewer``; ``unblock`` is the only wake from ``blocked``. There is no
    fifth: no re-assign, no archive, no status edit (COMPATIBILITY.md).
    """
    if kind not in HANDOFF_KINDS:
        return _result(origin, "handoff", ok=False,
                       reason=f"unknown handoff kind {kind!r}; this product offers "
                              f"{', '.join(HANDOFF_KINDS)}", workflow_id=workflow_id)
    refused = _outside_own_project(origin, "handoff", workflow_id=workflow_id)
    if refused:
        return refused
    ctx = _read_context(workflow_id)
    if not ctx:
        return _result(origin, "handoff", ok=False, reason=f"workflow {workflow_id!r} does not exist",
                       workflow_id=workflow_id)
    gaps: list[str] = []
    gated = _paused(origin, policy_mod.ACTION_HANDOFF, ctx=ctx, workflow_id=workflow_id,
                    usage={"task_bound_to_workflow": True, "kind": kind}, context={"kind": kind})
    if gated:
        return gated

    board, board_gaps = _pin_board(workflow_id, ctx)
    gaps += board_gaps
    if board is None:
        return _result(origin, "handoff", ok=False,
                       reason="no board could be resolved, so nothing was written to Kanban; a "
                              "mutation without an explicit board would land on whatever the process "
                              "has current (I7)", workflow_id=workflow_id, gaps=gaps)

    if kind == "link":
        parent, parent_bound, why = _resolve_task(ctx, task_id=parent_task_id, node_id=parent_node_id)
        if why:
            return _result(origin, "handoff", ok=False, reason=why, workflow_id=workflow_id, gaps=gaps)
        child, child_bound, why = _resolve_task(ctx, task_id=child_task_id, node_id=child_node_id)
        if why:
            return _result(origin, "handoff", ok=False, reason=why, workflow_id=workflow_id, gaps=gaps)
        target, bound = child, bool(parent_bound and child_bound)
        unbound_reason = (f"task {parent if not parent_bound else child} is not bound to this workflow, "
                          f"so it belongs to whoever created it and we do not link against it")
    else:
        target, bound, why = _resolve_task(ctx, task_id=task_id, node_id=node_id)
        if why:
            return _result(origin, "handoff", ok=False, reason=why, workflow_id=workflow_id, gaps=gaps)
        unbound_reason = (f"task {target} is not bound to this workflow, so it belongs to whoever "
                          f"created it and we do not write to it")
    if not bound:
        # Structural, not a matter of mode: § 2 ownership says another profile's task is not ours to
        # change, whatever the autonomy setting says.
        return _result(origin, "handoff", ok=False, reason=unbound_reason, workflow_id=workflow_id,
                       gaps=gaps + [f"import the board or bind the task to a workflow first"])

    node_for_target = next((n for n, t in ctx["bindings"].items() if t == target), None)

    if kind == "comment" and not (body or "").strip():
        return _result(origin, "handoff", ok=False,
                       reason="a comment handoff needs the text to write; nothing was sent",
                       workflow_id=workflow_id, gaps=gaps)
    if kind == "review" and not (summary or "").strip():
        return _result(origin, "handoff", ok=False,
                       reason="kanban_request_review needs a summary of what was done; nothing was sent",
                       workflow_id=workflow_id, gaps=gaps)

    usage = {"task_bound_to_workflow": bound, "kind": kind}
    decision = _decide(origin, policy_mod.ACTION_HANDOFF, workflow_id=workflow_id, usage=usage,
                       context={"target_task": target, "board": board, "kind": kind})
    unmet = policy_mod.unmet_requires(decision, door=origin.door, facts={
        "confirmed": origin.confirmed, "task_bound_to_workflow": bound,
        "advisor_reason": origin.advisor_reason})
    if not decision.allowed or unmet:
        return _deny(origin, "handoff", decision, workflow_id=workflow_id, unmet=unmet,
                     gaps=gaps, effect={"target_task": target, "kanban_writes": "none"})

    args: dict[str, Any] = {"board": board}
    tool = {"comment": KANBAN_COMMENT, "link": KANBAN_LINK, "review": KANBAN_REVIEW,
            "unblock": KANBAN_UNBLOCK}[kind]
    if kind == "comment":
        args.update({"task_id": target, "body": body.strip()})
    elif kind == "link":
        args.update({"parent_id": parent, "child_id": child})
    elif kind == "review":
        args.update({"task_id": target, "summary": summary.strip()})
        if reviewer:
            args["reviewer"] = reviewer
            gaps.append(f"kanban_request_review reassigns the task to {reviewer!r} before review "
                        f"dispatch — that is the host's own reassignment, not ours")
    else:
        args.update({"task_id": target})

    payload_for_hash = {k: v for k, v in args.items() if k != "body"} | {
        "body": args.get("body") or args.get("summary") or ""}
    op = (op_id or _next_generation(idempotency.derive_op_id("handoff", workflow_id, kind, str(target),
                                                             str(payload_for_hash))))[:128]
    claim = _claim(op, caller=origin.caller, request={"tool": tool, **payload_for_hash}, intent=None)
    if not claim.get("ok"):
        return _result(origin, "handoff", ok=False, reason=claim["reason"], workflow_id=workflow_id,
                       decision=decision, gaps=gaps, effect={"kanban_writes": "none"})
    if claim.get("replay") is not None:
        return _result(origin, "handoff", ok=True,
                       reason="this identical handoff was already performed; nothing was written twice",
                       workflow_id=workflow_id, decision=decision, gaps=gaps,
                       effect={"replay": claim["replay"], "kanban_writes": "none this call"})

    # A comment is the one handoff the host cannot dedupe (kanban_link is INSERT OR IGNORE, review and
    # unblock are state changes). After a dead attempt, ask the board before posting again.
    crash = (_comment_after_crash(claim, op=op, task_id=str(target), body=str(args.get("body") or ""),
                                  board=board) if tool == KANBAN_COMMENT else None)
    if crash and crash.get("unknown"):
        return _result(origin, "handoff", ok=False, reason=crash["reason"], workflow_id=workflow_id,
                       decision=decision, gaps=gaps, effect={"kanban_writes": "none"})
    if crash:
        gaps.append(crash["gap"])
    outcome = ({"ok": True, "data": {"task_id": target, "recovered": True}} if crash and crash.get("posted")
               else _call(tool, args))
    event = {"source": origin.event_source, "source_ref": origin.source_ref,
             "workflow_id": workflow_id, "node_id": node_for_target, "kanban_task_id": target,
             "board": board, "actor": origin.actor, "profile": reviewer,
             "type": f"orchestrator.handoff.{kind}",
             "payload": {"tool": tool, "args": {k: v for k, v in args.items() if k != "body"},
                         "reply": outcome.get("data") if outcome.get("ok") else None}}
    if not outcome.get("ok"):
        error = str(outcome.get("error"))
        # The log is append-only and read by people, so the type has to carry the outcome: five
        # `orchestrator.handoff.review` rows of which two were refusals would tell a reader that five
        # handovers happened. Same convention as `orchestrator.task.create_failed`, attention.reply.failed.
        event["type"] = f"orchestrator.handoff.{kind}.failed"
        event["reason"] = error[:500]
        settled = _settle(op, ok=False, error=error, event=event,
                          attention={"workflow_id": workflow_id, "node_id": node_for_target,
                                     "kanban_task_id": target,
                                     "cause_class": f"handoff_failed:{kind}",
                                     "problem": f"the {kind} handoff on task {target} was refused",
                                     "observed_cause": error[:500],
                                     "tried": [f"dispatch_tool({tool}) with task_id and board explicit"],
                                     "options": ["correct the text or the target and try again",
                                                 "let the profile that owns the task decide"],
                                     "recommendation": "the host's refusal is quoted verbatim",
                                     "mode_context": f"{ctx['mode']} via {origin.door}"})
        return _result(origin, "handoff", ok=False,
                       reason=f"{tool} refused: {error[:300]}", workflow_id=workflow_id,
                       decision=decision, gaps=gaps,
                       effect={"target_task": target, "kanban_writes": "none accepted",
                               "attention_id": settled.get("attention_id")})

    data = outcome.get("data") or {}
    event["reason"] = f"{kind} handoff written on task {target}"
    _settle(op, ok=True, result={k: v for k, v in data.items() if isinstance(v, (str, int, float, bool))},
            event=event)
    effect_note = {"comment": f"comment {data.get('comment_id') or '(id not returned)'} on task {target}",
                   "link": f"{args.get('parent_id')} → {args.get('child_id')} dependency added",
                   "review": f"task {target} moved to review (status read back: {data.get('status')})",
                   "unblock": f"task {target} unblocked (status read back: {data.get('status') or data.get('new_status')})"}[kind]
    return _result(origin, "handoff", ok=True,
                   reason=f"{kind} handoff written: {effect_note}", workflow_id=workflow_id,
                   decision=decision, gaps=gaps,
                   effect={"tool": tool, "target_task": target, "board": board,
                           "kanban_writes": effect_note, "reply": data})


# --- 5. Needs Attention replies -------------------------------------------------

def reply_attention(attention_id: int, *, origin: Origin, text: str, resolve: bool = True
                    ) -> dict[str, Any]:
    """Answer a Needs Attention item on the task that raised it (§ 12).

    The reply is a ``kanban_comment`` on the attention item's own task, which is the routing: the host
    feeds comments into the next worker's context, and the host — not we — decides who wakes up. The
    author identity is derived by the host from the process (#19713), so we never claim to sign it as a
    person; we sign the *text* with the workflow and node it came from so a reader can trace it. If the
    item is not bound to a task, the policy denies the reply and the item stays open: an answer that
    goes nowhere is worse than none.
    """
    with db_mod.db() as conn:
        item = attention_row(conn, attention_id)
        workflow_id = item["workflow_id"] if item else None
    if item is None:
        return _result(origin, "reply_attention", ok=False,
                       reason=f"attention item {attention_id} does not exist",
                       workflow_id=None)
    refused = _outside_own_project(origin, "reply_attention", workflow_id=str(workflow_id))
    if refused:
        return refused
    ctx = _read_context(str(workflow_id))
    gaps: list[str] = []
    if not ctx:
        return _result(origin, "reply_attention", ok=False,
                       reason=f"workflow {workflow_id!r} does not exist", workflow_id=str(workflow_id))
    if not ctx.get("board"):
        pinned, board_gaps = _pin_board(str(workflow_id), ctx)
        gaps += board_gaps
        ctx["board"] = pinned
    task_id = (str(item.get("kanban_task_id") or "")
               or ctx["bindings"].get(str(item.get("node_id") or "")) or None)
    if task_id:
        # Answer something that is still there: an archived task would swallow the reply silently.
        read = kanban_view.tasks_snapshot([task_id], board=ctx.get("board"))
        gaps += read["gaps"]
        if read["missing"]:
            gaps.append(f"task {task_id} is not on the board any more, so a comment there would be "
                        f"dropped; the item stays open")
            task_id = None
    routes_to_task = bool(task_id)
    if not routes_to_task:
        gaps.append("this item has no Kanban task we can read, so there is nowhere to route a reply "
                    "and nothing was sent (§ 12: an item without a task is answered by a human on the "
                    "board, not by us)")

    if not (text or "").strip():
        return _result(origin, "reply_attention", ok=False,
                       reason="the reply is empty; the attention item is unchanged",
                       workflow_id=str(workflow_id), gaps=gaps)

    decision = _decide(origin, policy_mod.ACTION_REPLY_ATTENTION, workflow_id=str(workflow_id),
                       usage={"routes_to_task": routes_to_task},
                       context={"attention_id": int(attention_id), "task": task_id})
    unmet = policy_mod.unmet_requires(decision, door=origin.door,
                                      facts={"routes_to_task": routes_to_task,
                                             "confirmed": origin.confirmed})
    if not decision.allowed or unmet:
        return _deny(origin, "reply_attention", decision, workflow_id=str(workflow_id),
                     unmet=unmet, gaps=gaps,
                     effect={"attention_id": int(attention_id), "state": item["state"],
                             "kanban_writes": "none"})

    if not ctx.get("board"):
        return _result(origin, "reply_attention", ok=False,
                       reason="no board could be resolved for this workflow, so the reply would go to "
                              "whatever board the process happens to have current — refused (I7)",
                       workflow_id=str(workflow_id), decision=decision, gaps=gaps,
                       effect={"attention_id": int(attention_id), "state": item["state"],
                               "kanban_writes": "none"})
    footer = (f"\n\n— reply from the {PLUGIN_ID} plugin for workflow {workflow_id}"
              + (f", node {item['node_id']}" if item.get("node_id") else "")
              + f", attention item {attention_id}. The plugin wrote this text on the user's behalf; "
                f"the author identity is the host's.")
    args = {"task_id": task_id, "body": text.strip() + footer, "board": ctx.get("board")}
    op = idempotency.derive_op_id("attention_reply", str(attention_id), text.strip())
    claim = _claim(op, caller=origin.caller, request={"tool": KANBAN_COMMENT, **args}, intent=None)
    if not claim.get("ok"):
        return _result(origin, "reply_attention", ok=False, reason=claim["reason"],
                       workflow_id=str(workflow_id), decision=decision, gaps=gaps)
    if claim.get("replay") is not None:
        return _result(origin, "reply_attention", ok=True,
                       reason="this exact reply was already posted; it was not posted twice",
                       workflow_id=str(workflow_id), decision=decision, gaps=gaps,
                       effect={"replay": claim["replay"], "attention_id": int(attention_id)})

    # The reply is a kanban_comment, which the host cannot dedupe: after a dead attempt, ask the board
    # whether the signed text is already on the task before posting it again.
    crash = _comment_after_crash(claim, op=op, task_id=str(task_id), body=args["body"],
                                 board=ctx.get("board"))
    if crash and crash.get("unknown"):
        return _result(origin, "reply_attention", ok=False, reason=crash["reason"] + " — the attention item"
                       " stays open", workflow_id=str(workflow_id), decision=decision, gaps=gaps,
                       effect={"attention_id": int(attention_id), "state": "open", "kanban_writes": "none"})
    if crash:
        gaps.append(crash["gap"])
    outcome = ({"ok": True, "data": {"task_id": task_id, "recovered": True}} if crash and crash.get("posted")
               else _call(KANBAN_COMMENT, args))
    session_id = None
    if task_id:
        snap = kanban_view.tasks_snapshot([task_id], board=ctx.get("board"))
        session_id = (snap["tasks"].get(task_id) or {}).get("session_id")
        gaps += snap["gaps"]
    event = {"source": origin.event_source, "source_ref": origin.source_ref,
             "workflow_id": str(workflow_id), "node_id": item.get("node_id"),
             "kanban_task_id": task_id, "board": ctx.get("board"), "actor": origin.actor,
             "session_id": session_id,
             "type": "attention.reply.sent" if outcome.get("ok") else "attention.reply.failed",
             "payload": {"attention_id": int(attention_id), "resolved": bool(resolve),
                         "comment_id": (outcome.get("data") or {}).get("comment_id"),
                         "routed_to_session": bool(session_id)}}
    if not outcome.get("ok"):
        error = str(outcome.get("error"))
        event["reason"] = error[:500]
        _settle(op, ok=False, error=error, event=event)
        return _result(origin, "reply_attention", ok=False,
                       reason=f"{KANBAN_COMMENT} refused: {error[:300]} — the attention item stays "
                              f"open",
                       workflow_id=str(workflow_id), decision=decision, gaps=gaps,
                       effect={"attention_id": int(attention_id), "state": "open",
                               "kanban_writes": "none accepted", "task_id": task_id})

    comment_id = (outcome.get("data") or {}).get("comment_id")

    # A card the worker stopped as `needs_input` stays blocked "until a human unblocks" (hermes_cli/kanban_db.py,
    # block routing): the comment alone would leave the answer lying there. A person's confirmed answer therefore
    # lets the card continue — not a recovery, nothing is counted against the budget. An agent's answer to a
    # person's question does not release it (M102-13).
    continued: bool | None = None
    now = kanban_view.tasks_snapshot([str(task_id)], board=ctx.get("board"))
    card = now["tasks"].get(str(task_id)) or {}
    if card.get("status") == "blocked" and card.get("block_kind") == "needs_input":
        if origin.door == policy_mod.DOOR_UI and origin.confirmed:
            continue_op = idempotency.derive_op_id("attention_continue", str(attention_id), op)
            unblock_args = {"task_id": task_id, "board": ctx.get("board")}
            continue_claim = _claim(continue_op, caller=origin.caller, request={"tool": KANBAN_UNBLOCK, **unblock_args},
                                    intent=None)
            if continue_claim.get("ok") and continue_claim.get("replay") is not None:
                continued = True
            elif not continue_claim.get("ok"):
                continued = False
                gaps.append(f"the answer is on card {task_id}, but letting it continue was not tried: "
                            f"{continue_claim.get('reason')}")
            else:
                released = _call(KANBAN_UNBLOCK, unblock_args)
                continued = bool(released.get("ok"))
                continue_event = {**event, "type": ("attention.reply.continued" if continued
                                                     else "attention.reply.continue_failed"),
                                  "reason": (f"card {task_id} let continue after the answer" if continued
                                             else str(released.get("error"))[:500]),
                                  "payload": {"attention_id": int(attention_id), "tool": KANBAN_UNBLOCK}}
                if continued:
                    _settle(continue_op, ok=True, result={"task_id": task_id}, event=continue_event)
                else:
                    _settle(continue_op, ok=False, error=str(released.get("error")), event=continue_event)
                    gaps.append(f"the answer is on card {task_id}, but {KANBAN_UNBLOCK} refused to let it continue: "
                                f"{str(released.get('error'))[:300]} — the item stays open; unblock the card from the "
                                f"inspector once that is fixed")
        else:
            continued = False
            gaps.append(f"card {task_id} waits for a person (needs_input): an agent's answer is on the card, but it "
                        f"does not release a person's question — a person lets it continue here or with unblock")
        if not continued:
            resolve = False

    resolution = (f"replied on task {task_id}"
                  + (f" (comment {comment_id})" if comment_id else "")
                  + ("; the card continues" if continued else "")
                  + ("" if resolve else "; item left open"))
    event["reason"] = resolution

    def settle(conn):
        if resolve:
            conn.execute("UPDATE attention SET state='resolved', resolved_at=?, resolution=?"
                         " WHERE id=? AND state='open'",
                         (model.utc_now(), resolution, int(attention_id)))
        events_mod.append_event(conn, source=event["source"], type=event["type"],
                                source_ref=event["source_ref"], payload=event["payload"],
                                workflow_id=event["workflow_id"], node_id=event["node_id"],
                                kanban_task_id=event["kanban_task_id"], board=event["board"],
                                session_id=event["session_id"], actor=event["actor"],
                                reason=event["reason"])
        try:
            idempotency.complete(conn, op, {"comment_id": comment_id, "task_id": task_id})
        except idempotency.UnknownOperation:
            logger.warning("%s settled without a claim to close", op)
    db_mod.with_write(settle)

    return _result(origin, "reply_attention", ok=True,
                   reason=f"reply written on task {task_id}; "
                          f"{'item resolved' if resolve else 'item left open'}",
                   workflow_id=str(workflow_id), decision=decision,
                   gaps=gaps + ([] if session_id else
                                ["the bound task carries no session_id right now, so the reply is on "
                                 "the task only — the next worker reads it there; no session deep link "
                                 "is claimed"]),
                   effect={"tool": KANBAN_COMMENT, "task_id": task_id, "comment_id": comment_id,
                           "session_id": session_id, "board": ctx.get("board"),
                           "attention_state": "resolved" if resolve else item["state"],
                           "continued": continued,
                           "kanban_writes": (f"one comment on task {task_id} and one unblock" if continued
                                             else f"one comment on task {task_id}"),
                           "routing_note": "comments are how the host hands context to the next worker; "
                                           "we do not wake sessions or push into them"})


def answer_question(workflow_id: str, node_id: str, *, origin: Origin, text: str) -> dict[str, Any]:
    """Answer a worker's question that the board shows and no item records yet (MASTER_ROADMAP M102-13).

    The question is what ``views.attention`` lists under ``questions``: the step's card blocked as ``needs_input``,
    read from the board just now. The answer records it as a Needs Attention item first (so it has a history like
    every other), then goes through :func:`reply_attention`: the comment on the card and — for a person's confirmed
    answer — the unblock that lets the card continue. Nothing is written when nothing asks.
    """
    refused = _outside_own_project(origin, "answer_question", workflow_id=workflow_id)
    if refused:
        return refused
    if origin.door == policy_mod.DOOR_UI and not origin.confirmed:
        return _result(origin, "answer_question", ok=False, workflow_id=workflow_id,
                       reason="an answer is sent only with explicit confirmation; nothing was sent")
    if not (text or "").strip():
        return _result(origin, "answer_question", ok=False, workflow_id=workflow_id,
                       reason="the answer is empty; nothing was sent")
    with db_mod.db() as conn:
        row = store_mod.get_workflow(conn, workflow_id)
        bound = conn.execute("SELECT kanban_task_id FROM node_task_binding WHERE workflow_id = ? AND node_id = ?",
                             (workflow_id, node_id)).fetchone()
    if row is None:
        return _result(origin, "answer_question", ok=False, workflow_id=workflow_id,
                       reason=f"workflow {workflow_id!r} does not exist")
    task_id = str(bound["kanban_task_id"]) if bound and bound["kanban_task_id"] else None
    if not task_id:
        return _result(origin, "answer_question", ok=False, workflow_id=workflow_id,
                       reason=f"step {node_id} has no card, so nothing there can ask; nothing was sent")
    snap = kanban_view.tasks_snapshot([task_id], board=row.get("board") or None)
    card = snap["tasks"].get(task_id)
    if not card or card.get("status") != "blocked" or card.get("block_kind") != "needs_input":
        state = "gone from the board" if not card else f"{card.get('status')} ({card.get('block_kind') or 'no kind'})"
        return _result(origin, "answer_question", ok=False, workflow_id=workflow_id, gaps=list(snap.get("gaps") or []),
                       reason=f"nothing asks on step {node_id} now: card {task_id} is {state}; nothing was sent")

    def record(conn) -> int:
        existing = conn.execute("SELECT id FROM attention WHERE workflow_id = ? AND node_id = ? AND state = 'open'"
                                " ORDER BY id LIMIT 1", (workflow_id, node_id)).fetchone()
        if existing:
            return int(existing["id"])
        asked = conn.execute("SELECT reason FROM event WHERE type = 'kanban.task.blocked' AND kanban_task_id = ?"
                             " ORDER BY id DESC LIMIT 1", (task_id,)).fetchone()
        question = str(asked["reason"]).strip() if asked and asked["reason"] else ""
        item_id, _ = open_attention(
            conn, workflow_id=workflow_id, node_id=node_id, kanban_task_id=task_id, cause_class="needs_input",
            problem=(f"step {node_id} asks: {question}" if question else f"step {node_id} waits for an answer"),
            observed_cause=(f"the board shows card {task_id} blocked as needs_input — its worker asked a person"
                            + ("" if question else "; the question itself is on the card")),
            tried=["read the card from the board"],
            options=["answer: it goes to the card as a comment, and the card continues"],
            source=origin.event_source, actor=origin.actor, source_ref=origin.source_ref, board=row.get("board"))
        return item_id

    item_id = db_mod.with_write(record)
    out = reply_attention(item_id, origin=origin, text=text, resolve=True)
    out["attention_id"] = item_id
    return out


# --- 6. pause / resume the control plane ---------------------------------------

#: Block kinds a retry cannot help: the card waits for something else (Hermes' own words, kanban_db.py:112).
RETRY_NOT_FOR = {"needs_input": "it waits for an answer: reply in Needs Attention instead",
                 "dependency": "it waits for another card to finish",
                 "capability": "the worker lacks a capability; another bot or a change of plan is needed"}
RETRY_CAUSE = "failed_attempt"  # advisor.CAUSE_FAILED_ATTEMPT; the budget counts recoveries per cause


def retry_step(workflow_id: str, *, origin: Origin, node_id: str) -> dict[str, Any]:
    """Try a parked step again (REQUIREMENTS 38.16): ``kanban_unblock`` on the step's card, which Hermes moves back
    to ready with its failure counter reset, so its dispatcher tries again.

    Only for a card Hermes' failure breaker parked (blocked, no block kind) or one blocked as ``transient``; a card
    that is still being tried, finished, or waits for an answer gets the reason instead. Agents (and later the
    automatic recovery) are bounded by the recovery budget — one per step and cause, and a cap per plan — and get
    a refusal that says so when it is spent: that is the escalation to a person. A person's confirmed click is
    always allowed, because the person is where it escalates to. Either way it is counted as a recovery
    (``attempt.recovery = 1``), resolves the step's open failure item, and is audited.
    """
    from . import advisor as advisor_mod  # local: advisor's sweep is a client of this module's doors

    action = "retry_step"
    refused = _outside_own_project(origin, action, workflow_id=workflow_id)
    if refused:
        return refused
    ctx = _read_context(workflow_id)
    if not ctx:
        return _result(origin, action, ok=False, reason=f"workflow {workflow_id!r} does not exist",
                       workflow_id=workflow_id)
    gated = _paused(origin, policy_mod.ACTION_CREATE_RECOVERY, ctx=ctx, workflow_id=workflow_id,
                    usage={"task_bound_to_workflow": True}, context={"node_id": node_id})
    if gated:
        return gated
    task_id = ctx["bindings"].get(str(node_id))
    if not task_id:
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason=f"step {node_id} has no card yet, so there is nothing to try again")
    board, gaps = _pin_board(workflow_id, ctx)
    if board is None:
        return _result(origin, action, ok=False, workflow_id=workflow_id, gaps=gaps,
                       reason="no board could be resolved, so nothing was written to Kanban (I7)")
    snapshot = kanban_view.tasks_snapshot([task_id], board=board)
    card = (snapshot.get("tasks") or {}).get(task_id)
    if card is None:
        return _result(origin, action, ok=False, workflow_id=workflow_id, gaps=gaps + list(snapshot.get("gaps") or []),
                       reason=f"card {task_id} could not be read on board {board!r}; nothing was retried")
    status, kind = str(card.get("status") or ""), card.get("block_kind")
    if status != "blocked":
        why = {"done": "it is done", "ready": "Hermes' dispatcher will pick it up on its own",
               "running": "a worker is on it right now", "todo": "it waits for the steps before it"}.get(
            status, "only a blocked card can be tried again")
        return _result(origin, action, ok=False, workflow_id=workflow_id, gaps=gaps,
                       reason=f"card {task_id} is {status}: {why}; nothing was retried")
    if kind in RETRY_NOT_FOR:
        return _result(origin, action, ok=False, workflow_id=workflow_id, gaps=gaps,
                       reason=f"card {task_id} is blocked as {kind}: {RETRY_NOT_FOR[kind]}; nothing was retried")

    node = next((n for n in ctx["graph"].nodes if n.id == str(node_id)), None)
    limits = policy_mod.Limits.from_json(ctx["limits"])
    with db_mod.db() as conn:
        budget = advisor_mod.recovery_budget(conn, workflow_id, limits=limits)
    person = origin.door == policy_mod.DOOR_UI
    if not person:
        if node is None:
            return _result(origin, action, ok=False, workflow_id=workflow_id,
                           reason=f"step {node_id} is not in the current revision; a person decides")
        allowed, why = advisor_mod.recovery_allowance(node, budget, RETRY_CAUSE, limits)
        if not allowed:
            return _result(origin, action, ok=False, workflow_id=workflow_id, gaps=gaps,
                           reason=f"{why}; nothing was retried, and it stays for a person to decide",
                           effect={"budget": budget, "kanban_writes": "none"})
    used_here = int(budget["per_node"].get(str(node_id), 0))
    decision = _decide(origin, policy_mod.ACTION_CREATE_RECOVERY, workflow_id=workflow_id,
                       usage={"retries": None if person else used_here + 1, "task_bound_to_workflow": True},
                       context={"node_id": node_id, "task_id": task_id, "board": board,
                                "consecutive_failures": card.get("consecutive_failures")})
    unmet = policy_mod.unmet_requires(decision, door=origin.door, facts={
        "confirmed": origin.confirmed, "task_bound_to_workflow": True, "advisor_reason": origin.advisor_reason})
    if not decision.allowed or unmet:
        return _deny(origin, action, decision, workflow_id=workflow_id, unmet=unmet, gaps=gaps,
                     effect={"target_task": task_id, "kanban_writes": "none"})

    # One op per recovery: the n-th retry of this step has its own key, so a repeated click (or a crash and a
    # retry of the call) cannot unblock twice, while a later, legitimate retry is not mistaken for a replay.
    op = idempotency.derive_op_id(action, workflow_id, str(node_id), task_id, str(used_here + 1))[:128]
    args = {"board": board, "task_id": task_id}
    claim = _claim(op, caller=origin.caller, request={"tool": KANBAN_UNBLOCK, **args}, intent=None)
    if not claim.get("ok"):
        return _result(origin, action, ok=False, reason=claim["reason"], workflow_id=workflow_id,
                       decision=decision, gaps=gaps, effect={"kanban_writes": "none"})
    if claim.get("replay") is not None:
        return _result(origin, action, ok=True, workflow_id=workflow_id, decision=decision, gaps=gaps,
                       reason="this retry was already performed; nothing was written twice",
                       effect={"replay": claim["replay"], "kanban_writes": "none this call"})

    # Reserve the recovery where the budget counts it, in one write transaction that reads the budget again: two
    # sweeps on different steps used to see the plan's last recovery free at the same time and both retry
    # (tests/test_recovery_concurrency.py). A failed call frees the reservation; a crash after Hermes' unblock leaves
    # it counted — the card may have been retried, so the budget says so.
    def reserve(conn):
        now = advisor_mod.recovery_budget(conn, workflow_id, limits=limits)
        if not person:
            allowed_now, why_now = advisor_mod.recovery_allowance(node, now, RETRY_CAUSE, limits)
            if not allowed_now:
                return {"ok": False, "why": why_now, "budget": now}
        cur = conn.execute(
            "INSERT INTO attempt (workflow_id, node_id, kanban_task_id, run_id, outcome, reason, recovery, evidence,"
            " observed_at) VALUES (?, ?, ?, NULL, 'retrying', ?, 1, ?, ?)",
            (workflow_id, str(node_id), task_id, f"step {node_id}: {KANBAN_UNBLOCK} in flight",
             model.canonical_json({"cause_class": RETRY_CAUSE, "op_id": op, "by": "person" if person else origin.caller}),
             model.utc_now()))
        return {"ok": True, "attempt_id": int(cur.lastrowid or 0)}

    reserved = db_mod.with_write(reserve)
    if not reserved["ok"]:
        _settle(op, ok=False, error=f"recovery budget spent meanwhile: {reserved['why']}")
        return _result(origin, action, ok=False, workflow_id=workflow_id, decision=decision, gaps=gaps,
                       reason=f"{reserved['why']}; another recovery took the plan's budget while this one was "
                              f"prepared, so nothing was retried and it stays for a person to decide",
                       effect={"budget": reserved["budget"], "kanban_writes": "none"})
    attempt_id = reserved["attempt_id"]
    outcome = _call(KANBAN_UNBLOCK, args)
    event = {"source": origin.event_source, "source_ref": origin.source_ref, "workflow_id": workflow_id,
             "node_id": str(node_id), "kanban_task_id": task_id, "board": board, "actor": origin.actor,
             "type": "orchestrator.recovery.retried",
             "payload": {"tool": KANBAN_UNBLOCK, "recovery": used_here + 1, "by": "person" if person else origin.caller,
                         "consecutive_failures": card.get("consecutive_failures")}}
    if not outcome.get("ok"):
        error = str(outcome.get("error"))
        event["type"] = "orchestrator.recovery.retry_failed"
        event["reason"] = error[:500]
        _settle(op, ok=False, error=error, event=event)
        db_mod.with_write(lambda conn: conn.execute("DELETE FROM attempt WHERE id = ? AND outcome = 'retrying'",
                                                    (attempt_id,)))
        return _result(origin, action, ok=False, workflow_id=workflow_id, decision=decision, gaps=gaps,
                       reason=f"{KANBAN_UNBLOCK} refused: {error[:300]}; the recovery budget is unchanged",
                       effect={"target_task": task_id, "kanban_writes": "none accepted"})
    data = outcome.get("data") or {}
    event["reason"] = f"step {node_id} tried again: card {task_id} unblocked (recovery {used_here + 1})"
    _settle(op, ok=True, result={k: v for k, v in data.items() if isinstance(v, (str, int, float, bool))}, event=event)

    def book(conn):
        # The reservation becomes the record: counted where the budget reads it since before the call.
        conn.execute("UPDATE attempt SET outcome = 'retried', reason = ?, observed_at = ? WHERE id = ?",
                     (event["reason"], model.utc_now(), attempt_id))
        return conn.execute("UPDATE attention SET state = 'resolved', resolved_at = ?, resolution = ?"
                            " WHERE workflow_id = ? AND node_id = ? AND state = 'open' AND cause_class IN (?, ?)",
                            (model.utc_now(), f"tried again (recovery {used_here + 1}): card {task_id} unblocked",
                             workflow_id, str(node_id), RETRY_CAUSE, "blocked_too_long")).rowcount
    resolved = db_mod.with_write(book)
    return _result(origin, action, ok=True, workflow_id=workflow_id, decision=decision,
                   gaps=gaps + ["Hermes resets the card's failure counter on unblock, so its breaker allows another "
                                f"{reconcile_mod.FAILURE_LIMIT} attempts before it parks the card again"],
                   reason=(f"step {node_id} is tried again: card {task_id} unblocked (status now "
                           f"{data.get('status') or 'unknown'}); recovery {used_here + 1} for this step"),
                   effect={"target_task": task_id, "recovery": used_here + 1, "attention_resolved": resolved,
                           "kanban_writes": f"1 {KANBAN_UNBLOCK} call"})


def set_pause(workflow_id: str, *, origin: Origin, paused: bool, reason: str = "") -> dict[str, Any]:
    """Pause or resume *our* next step, and say out loud what that does not stop.

    This writes our own ``workflow.status`` and nothing else. There is deliberately no Kanban call
    here: ``kanban_block`` and ``kanban_schedule`` are run-lifecycle tools belonging to the worker that
    holds the run, and forging a blocker on another profile's card would be both a lie and a second
    scheduler (§ 9, COMPATIBILITY.md "Pause/resume"). Tasks that are already ``ready`` keep being
    dispatched by Hermes; the UI states that, and the policy refuses to run this at all unless the
    caller says it understood it.
    """
    ctx = _read_context(workflow_id)
    if not ctx:
        return _result(origin, "pause_resume", ok=False,
                       reason=f"workflow {workflow_id!r} does not exist", workflow_id=workflow_id)
    current = str(ctx["status"])
    if paused and current in CLOSED_STATUSES:
        # Pausing a finished plan would set it to "paused" and so reopen it (it would count as open again,
        # also for the emergency stop): there is nothing left in it to stop.
        return _result(origin, "pause_resume", ok=False,
                       reason=f"this workflow is {current}; there is nothing left in it to pause",
                       workflow_id=workflow_id, effect={"status": current, "kanban_writes": "none"})
    if paused and current == "paused":
        return _result(origin, "pause_resume", ok=False,
                       reason="already paused; nothing changed", workflow_id=workflow_id,
                       effect={"status": current, "kanban_writes": "none"})
    if not paused and current != "paused":
        return _result(origin, "pause_resume", ok=False,
                       reason=f"this workflow is not paused (status {current!r}), so there is nothing "
                              f"to resume", workflow_id=workflow_id,
                       effect={"status": current, "kanban_writes": "none"})

    decision = _decide(origin, policy_mod.ACTION_PAUSE_RESUME, workflow_id=workflow_id,
                       usage={"user_understands_board_keeps_running": origin.confirmed,
                              "paused": bool(paused)},
                       context={"from_status": current})
    unmet = policy_mod.unmet_requires(decision, door=origin.door,
                                      facts={"understands_board_scope": origin.confirmed,
                                             "confirmed": origin.confirmed})
    if not decision.allowed or unmet:
        return _deny(origin, "pause_resume", decision, workflow_id=workflow_id, unmet=unmet,
                     gaps=[PAUSE_SCOPE], effect={"status": current, "kanban_writes": "none"})

    text = (reason or ("paused from the desktop control" if paused
                       else "resumed from the desktop control"))[:400]

    def run(conn):
        # What to resume *to*, decided from a fact rather than from the shape of the plan. The previous
        # line read "running if there is a head revision", which announced work in a workflow that has
        # never created a card: define a plan, pause it, resume it, and the list said `running` over zero
        # tasks. Whether a card exists is readable, and it is the only part of the old guess that means
        # anything; we still do not pretend to remember the exact status the pause interrupted.
        started = conn.execute("SELECT 1 FROM node_task_binding WHERE workflow_id = ? LIMIT 1",
                               (workflow_id,)).fetchone() is not None
        remembered = None
        prior = conn.execute(
            "SELECT payload FROM event WHERE workflow_id = ? AND type = ? ORDER BY id DESC LIMIT 1",
            (workflow_id, "orchestrator.control.paused")).fetchone()
        if prior:
            try:
                candidate = str(json.loads(prior["payload"] or "{}").get("from_status") or "")
            except (TypeError, ValueError):
                candidate = ""
            remembered = candidate if candidate in model.WORKFLOW_STATUSES else None
        to = "paused" if paused else (remembered or ("running" if started else "draft"))
        basis = (f"the status the pause recorded: {remembered}" if remembered else
                 f"no readable pause record, so derived from whether this workflow ever created a "
                 f"card: {started}")
        result = store_mod.set_status(conn, workflow_id, to, reason=text, actor=origin.actor,
                                      source=origin.event_source)
        cursor = events_mod.append_event(
            conn, source=origin.event_source, source_ref=origin.source_ref,
            type="orchestrator.control.paused" if paused else "orchestrator.control.resumed",
            workflow_id=workflow_id, board=ctx["board"], actor=origin.actor, reason=text,
            payload={"from_status": current, "to_status": to, "scope": PAUSE_SCOPE,
                     "kanban_writes": "none", "board_still_dispatches": True,
                     "resume_basis": None if paused else basis})
        return {"status_row": result, "cursor": cursor, "status": to, "basis_note": basis}
    done: Any = db_mod.with_write(run)
    to = done["status"]

    return _result(origin, "pause_resume", ok=True,
                   reason=f"{'paused' if paused else 'resumed'} our control plane for {workflow_id}"
                          f" (status {current!r} → {to!r}); {PAUSE_SCOPE}",
                   workflow_id=workflow_id, decision=decision, gaps=[PAUSE_SCOPE],
                   effect={"status": to, "previous_status": current,
                           "kanban_writes": "none — this writes our workflow row only",
                           "board_still_dispatches": True, "event_id": done["cursor"],
                           "restore_note": "resuming returns the status the pause recorded; with no "
                                          "readable pause record it falls back to `running` when a card "
                                          "exists and `draft` when none does. Kanban remains the source "
                                          f"of truth for the work itself (I7); this resume used: "
                                          f"{done['basis_note']}"})


#: The reason an emergency stop writes on every plan it pauses — how "resume all" finds exactly those again.
EMERGENCY_REASON = "emergency stop: every open plan paused at once"
#: What the emergency stop does not stop, said wherever it is offered.
EMERGENCY_SCOPE = ("Workers that are already running finish their current turn — to stop one now, open its session "
                   "from the node inspector and stop it there.")
CLOSED_STATUSES = ("completed", "abandoned")


def emergency_counts(conn: Any) -> dict[str, int]:
    """How many plans an emergency stop would pause, and how many it holds right now."""
    open_ = conn.execute(f"SELECT COUNT(*) FROM workflow WHERE status NOT IN ('paused', "
                         f"{', '.join(repr(s) for s in CLOSED_STATUSES)})").fetchone()[0]
    return {"open": int(open_), "held_by_stop": len(_held_by_stop(conn))}


def _held_by_stop(conn: Any) -> list[str]:
    """Paused plans whose latest pause is the emergency stop's — not the ones a person paused on purpose."""
    held = []
    for row in conn.execute("SELECT id FROM workflow WHERE status = 'paused' ORDER BY id").fetchall():
        last = conn.execute("SELECT reason FROM event WHERE workflow_id = ? AND type = 'orchestrator.control.paused'"
                            " ORDER BY id DESC LIMIT 1", (row["id"],)).fetchone()
        if last is not None and last["reason"] == EMERGENCY_REASON:
            held.append(str(row["id"]))
    return held


def pause_all(*, origin: Origin, paused: bool) -> dict[str, Any]:
    """The emergency stop for our control plane: pause every open plan at once — or resume exactly the plans
    it paused, each to the status its pause recorded. Every plan goes through ``set_pause`` (the same policy
    row, audit event and restore rule as a single pause); a plan a person had paused on purpose before is
    neither counted nor resumed."""
    action = "pause_all"
    if not origin.confirmed:
        return _result(origin, action, ok=False,
                       reason="the emergency stop needs a ticked acknowledgement of what it does not stop "
                              "(confirmed must be true)", gaps=[PAUSE_SCOPE, EMERGENCY_SCOPE])
    conn = db_mod.connect()
    try:
        if paused:
            targets = [str(r["id"]) for r in conn.execute(
                f"SELECT id FROM workflow WHERE status NOT IN ('paused', "
                f"{', '.join(repr(s) for s in CLOSED_STATUSES)}) ORDER BY id").fetchall()]
        else:
            targets = _held_by_stop(conn)
    finally:
        conn.close()
    if not targets:
        return _result(origin, action, ok=False,
                       reason=("nothing to stop: every plan is paused or finished" if paused else
                               "nothing to resume: no plan is held by the emergency stop"),
                       effect={"changed": [], "refused": []}, gaps=[PAUSE_SCOPE])
    changed: list[dict[str, Any]] = []
    refused: list[dict[str, Any]] = []
    for workflow_id in targets:
        out = set_pause(workflow_id, origin=origin, paused=paused,
                        reason=EMERGENCY_REASON if paused else "resumed after the emergency stop")
        row = {"workflow_id": workflow_id, "status": (out.get("effect") or {}).get("status"),
               "previous_status": (out.get("effect") or {}).get("previous_status"), "reason": out.get("reason")}
        (changed if out.get("ok") else refused).append(row)
    verb = "paused" if paused else "resumed"
    reason = f"{verb} {len(changed)} plan(s)"
    if refused:
        reason += f"; {len(refused)} refused (see effect.refused)"
    return _result(origin, action, ok=bool(changed), reason=reason,
                   effect={"changed": changed, "refused": refused, "kanban_writes": "none"},
                   gaps=[PAUSE_SCOPE] + ([EMERGENCY_SCOPE] if paused else []))


def set_policy(*, origin: Origin, workflow_id: str, mode: str,
               limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """Let a person change a workflow's autonomy, and record the mode it changed *from*.

    Before this verb existed, ``store.set_policy`` was written and tested and nothing called it: every
    workflow was Manual with the default limits forever, so a plan with more parallel cards than Manual
    allows could be authored and could never start (finding A13). The only way out was editing SQLite by
    hand — which is not a product.

    Three rules make the door honest, and each is load-bearing:

    * the mode governs every other action, so it must not require the *old* mode's permission — Manual
      has to be releasable in Manual, or nothing is ever releasable;
    * ``policy.check`` still answers, and answers *who*: only the person at the ``ui`` door, never an
      agent and never the scheduled advisor (see ``policy._decide``, ACTION_SET_POLICY);
    * the audit row carries the mode the change came from, so a reader can tell which limits were in
      force when autonomy was widened. The decision is taken in its own transaction before the write,
      because :func:`_decide` opens one and nesting write transactions is how a busy gateway deadlocks.
    """
    if not origin.confirmed:
        denied = policy_mod.Decision(
            action=policy_mod.ACTION_SET_POLICY, mode=policy_mod.MANUAL, allowed=False,
            reason="autonomy changes only after a person ticked the acknowledgement "
                   "(confirmed must be true)",
            requires=(policy_mod.REQ_USER_CONFIRMATION,))
        return _deny(origin, "policy.set", denied, workflow_id=workflow_id,
                     unmet=(policy_mod.REQ_USER_CONFIRMATION,))

    # A refusal for a workflow we do not have must not leave an audit row pointing at nothing, so
    # existence is checked on a read-only connection before anything is decided or written.
    probe = db_mod.connect()
    try:
        known = store_mod.get_workflow(probe, workflow_id) is not None
    finally:
        probe.close()
    if not known:
        denied = policy_mod.Decision(
            action=policy_mod.ACTION_SET_POLICY, mode=policy_mod.MANUAL, allowed=False,
            reason=f"no workflow {workflow_id!r} in this plugin's database")
        return _deny(origin, "policy.set", denied, workflow_id=workflow_id)

    decision = _decide(origin, policy_mod.ACTION_SET_POLICY, workflow_id=workflow_id,
                       usage={"requested_mode": mode},
                       context={"requested_mode": mode})
    unmet = policy_mod.unmet_requires(decision, door=origin.door,
                                      facts={"confirmed": origin.confirmed})
    if not decision.allowed or unmet:
        return _deny(origin, "policy.set", decision, workflow_id=workflow_id, unmet=unmet)

    # Limits a person may set, checked before anything is written (1.0.0 R10); the rest of the plan's limits stay.
    problems = policy_mod.check_settable(dict(limits or {}))
    if problems:
        return _result(origin, "policy.set", ok=False, workflow_id=workflow_id, decision=decision,
                       reason="nothing changed: " + "; ".join(problems))

    def run(conn):
        before = store_mod.get_policy(conn, workflow_id)
        # Merge, never replace: a change names only what it changes, and a mode change alone keeps the limits.
        merged = {**json.loads(policy_mod.Limits.from_json(before.get("limits") or {}).to_json()), **dict(limits or {})}
        try:
            updated = store_mod.set_policy(conn, workflow_id, mode=mode, limits=merged,
                                           actor=origin.actor)
        except ValueError as exc:  # e.g. an unattended flag that contradicts the mode
            return {"ok": False, "reason": f"{type(exc).__name__}: {exc}"}
        events_mod.append_event(conn, source=origin.event_source, type="policy.set",
                                source_ref=workflow_id, actor=origin.actor,
                                payload={"before": before["mode"], "after": updated["mode"],
                                         "limits": updated["limits"],
                                         "limits_before": json.loads(policy_mod.Limits.from_json(
                                             before.get("limits") or {}).to_json()),
                                         "workflow_id": workflow_id})
        return {"before": before["mode"], "after": updated["mode"], "limits": updated["limits"],
                "limits_before": json.loads(policy_mod.Limits.from_json(before.get("limits") or {}).to_json()),
                "unattended": updated["unattended"]}

    done: Any = db_mod.with_write(run)
    if not done.get("ok", True):
        return _result(origin, "policy.set", ok=False, reason=str(done["reason"]),
                       workflow_id=workflow_id, decision=decision)
    # Say what changed and nothing that did not: "assisted to assisted" read like a change that never happened.
    after_limits = json.loads(policy_mod.Limits.from_json(done["limits"] or {}).to_json())
    moved = [f"{key} {done['limits_before'].get(key)} → {value}" for key, value in after_limits.items()
             if done["limits_before"].get(key) != value]
    said = ([f"autonomy changed from {done['before']} to {done['after']}"] if done["before"] != done["after"] else []) \
        + ([f"limits changed: {', '.join(moved)}"] if moved else [])
    return _result(origin, "policy.set", ok=True,
                   reason=f"{'; '.join(said) if said else 'nothing changed: the mode and every limit were already so'}; "
                          f"{decision.reason}",
                   workflow_id=workflow_id, decision=decision,
                   effect={"mode": done["after"], "previous_mode": done["before"],
                           "limits": done["limits"], "unattended": done["unattended"]})


# --- projects -------------------------------------------------------------------
# A project is the person's own filing system, not an orchestration step: autonomy governs what the
# orchestrator may do to *work*, not what a human may do to their own project list. So these verbs do not
# ask the policy table, and they do not get a policy_decision row — they are decided by the door itself
# (only `Origin.ui` can carry `confirmed`) and audited as events, which is where a reader will look for
# "who renamed this, and when".


def _project_deny(origin: Origin, action: str, reason: str, *, project_id: str | None = None
                  ) -> dict[str, Any]:
    decision = policy_mod.Decision(action=action, mode=policy_mod.MANUAL, allowed=False,
                                   reason=reason)
    return _deny(origin, action, decision, workflow_id=None, project_id=project_id)


def create_project(*, origin: Origin, name: str, goal: str | None = None,
                   description: str | None = None, repo_path: str | None = None) -> dict[str, Any]:
    """Open a project. Writes one row of ours; touches no board, no file, no profile."""
    if not origin.confirmed:
        return _project_deny(origin, "project.create",
                             "creating a project needs a ticked acknowledgement "
                             "(confirmed must be true)")
    if not str(name or "").strip():
        return _project_deny(origin, "project.create", "a project needs a name")

    def run(conn):
        project = store_mod.create_project(conn, name=name, goal=goal, description=description,
                                          repo_path=repo_path)
        events_mod.append_event(conn, source=origin.event_source, type="project.created",
                                source_ref=project["project_id"], actor=origin.actor,
                                payload={"name": project["name"], "goal": project["goal"],
                                         "door": origin.door})
        return project

    project: Any = db_mod.with_write(run)
    return _result(origin, "project.create", ok=True,
                   reason=f"project {project['name']!r} created; it holds no workflow yet",
                   effect={"project_id": project["project_id"], "name": project["name"],
                           "status": project["status"]})


def rename_project(*, origin: Origin, project_id: str, name: str) -> dict[str, Any]:
    if not origin.confirmed:
        return _project_deny(origin, "project.rename",
                             "renaming needs a ticked acknowledgement (confirmed must be true)",
                             project_id=project_id)
    if not str(name or "").strip():
        return _project_deny(origin, "project.rename", "a project needs a name", project_id=project_id)

    def run(conn):
        before = store_mod.get_project(conn, project_id)
        if before is None:
            return {"missing": True}
        cur = conn.execute("UPDATE project SET name = ?, last_activity = ? WHERE project_id = ?",
                           (str(name).strip(), model.utc_now(), project_id))
        updated = store_mod.get_project(conn, project_id)
        if updated is None:  # the row vanished between the read and the update
            return {"missing": True}
        events_mod.append_event(conn, source=origin.event_source, type="project.renamed",
                                source_ref=project_id, actor=origin.actor,
                                payload={"before": before["name"], "after": updated["name"],
                                         "door": origin.door})
        return {"missing": False, "before": before["name"], "after": updated["name"],
                "rows": cur.rowcount}

    done: Any = db_mod.with_write(run)
    if done["missing"]:
        return _project_deny(origin, "project.rename",
                             f"no project {project_id!r} in this plugin's database",
                             project_id=project_id)
    return _result(origin, "project.rename", ok=True,
                   reason=f"renamed {done['before']!r} to {done['after']!r}",
                   effect={"project_id": project_id, "name": done["after"]})


def archive_project(*, origin: Origin, project_id: str, reason: str | None = None) -> dict[str, Any]:
    """Archive rather than delete: the preferred verb, and the one the pane offers first."""
    if not origin.confirmed:
        return _project_deny(origin, "project.archive",
                             "archiving needs a ticked acknowledgement (confirmed must be true)",
                             project_id=project_id)

    def run(conn):
        try:
            return store_mod.archive_project(conn, project_id, reason=reason)
        except KeyError:
            return None

    archived: Any = db_mod.with_write(run)
    if archived is None:
        return _project_deny(origin, "project.archive",
                             f"no project {project_id!r} in this plugin's database",
                             project_id=project_id)
    db_mod.with_write(lambda conn: events_mod.append_event(
        conn, source=origin.event_source, type="project.archived", source_ref=project_id,
        actor=origin.actor, payload={"reason": reason, "door": origin.door}))
    return _result(origin, "project.archive", ok=True,
                   reason=f"project archived{' — ' + reason if reason else ''}; nothing was deleted",
                   effect={"project_id": project_id, "status": archived["status"],
                           "archived_at": archived["archived_at"]})


def restore_project(*, origin: Origin, project_id: str) -> dict[str, Any]:
    if not origin.confirmed:
        return _project_deny(origin, "project.restore",
                             "restoring needs a ticked acknowledgement (confirmed must be true)",
                             project_id=project_id)

    def run(conn):
        try:
            return store_mod.restore_project(conn, project_id)
        except KeyError:
            return None

    restored: Any = db_mod.with_write(run)
    if restored is None:
        return _project_deny(origin, "project.restore",
                             f"no project {project_id!r} in this plugin's database",
                             project_id=project_id)
    db_mod.with_write(lambda conn: events_mod.append_event(
        conn, source=origin.event_source, type="project.restored", source_ref=project_id,
        actor=origin.actor, payload={"door": origin.door}))
    return _result(origin, "project.restore", ok=True, reason="project restored",
                   effect={"project_id": project_id, "status": restored["status"]})


def delete_project(*, origin: Origin, project_id: str, intent: str) -> dict[str, Any]:
    """Remove the project and its links. Requires the word ``delete`` as a second lock.

    A tick says "I meant to press this"; ``intent: "delete"`` says "I meant *this*". For the one verb
    that removes rows, both are asked for — and the answer names the workflows it kept, so nobody has to
    wonder whether the plans went with it.
    """
    if not origin.confirmed:
        return _project_deny(origin, "project.delete",
                             "deleting needs a ticked acknowledgement (confirmed must be true)",
                             project_id=project_id)
    if str(intent or "") != "delete":
        return _project_deny(origin, "project.delete",
                             "intent must be the literal string \"delete\": this removes rows, so it is "
                             "not implied by the tick alone", project_id=project_id)

    def run(conn):
        try:
            return store_mod.delete_project(conn, project_id)
        except KeyError:
            return None

    done: Any = db_mod.with_write(run)
    if done is None:
        return _project_deny(origin, "project.delete",
                             f"no project {project_id!r} in this plugin's database",
                             project_id=project_id)
    db_mod.with_write(lambda conn: events_mod.append_event(
        conn, source=origin.event_source, type="project.deleted", source_ref=project_id,
        actor=origin.actor,
        payload={"kept_workflows": done["kept_workflows"], "removed_settings": done["removed_settings"],
                 "removed_runs": done["removed_runs"], "door": origin.door}))
    return _result(origin, "project.delete", ok=True,
                   reason=f"project deleted; {len(done['kept_workflows'])} workflow(s) kept and unlinked,"
                          f" {done['removed_settings']} project setting(s) and {done['removed_runs']}"
                          f" planning run record(s) removed with it",
                   effect={"project_id": project_id, "kept_workflows": done["kept_workflows"],
                           "removed_settings": done["removed_settings"], "removed_runs": done["removed_runs"]})


def project_link(*, origin: Origin, project_id: str, workflow_id: str) -> dict[str, Any]:
    """Put a plan into a project. Both sides must exist; the link itself is idempotent."""
    if not origin.confirmed:
        return _project_deny(origin, "project.link",
                             "linking needs a ticked acknowledgement (confirmed must be true)",
                             project_id=project_id)

    def run(conn):
        if store_mod.get_project(conn, project_id) is None:
            return {"missing": "project"}
        if store_mod.get_workflow(conn, workflow_id) is None:
            return {"missing": "workflow"}
        store_mod.link_workflow(conn, project_id, workflow_id)
        events_mod.append_event(conn, source=origin.event_source, type="project.workflow_linked",
                                source_ref=project_id, actor=origin.actor,
                                payload={"workflow_id": workflow_id, "door": origin.door})
        return {"missing": None}

    done: Any = db_mod.with_write(run)
    if done["missing"] == "project":
        return _project_deny(origin, "project.link",
                             f"no project {project_id!r} in this plugin's database",
                             project_id=project_id)
    if done["missing"] == "workflow":
        return _project_deny(origin, "project.link",
                             f"no workflow {workflow_id!r} in this plugin's database",
                             project_id=project_id)
    return _result(origin, "project.link", ok=True,
                   reason=f"workflow {workflow_id} now belongs to project {project_id}",
                   effect={"project_id": project_id, "workflow_id": workflow_id})


def project_unlink(*, origin: Origin, project_id: str, workflow_id: str) -> dict[str, Any]:
    """Take a plan out of a project. The plan survives; only the link goes."""
    if not origin.confirmed:
        return _project_deny(origin, "project.unlink",
                             "unlinking needs a ticked acknowledgement (confirmed must be true)",
                             project_id=project_id)

    def run(conn):
        if store_mod.get_project(conn, project_id) is None:
            return {"missing": "project"}
        removed = store_mod.unlink_workflow(conn, project_id, workflow_id)
        if not removed:
            return {"missing": "link"}
        events_mod.append_event(conn, source=origin.event_source, type="project.workflow_unlinked",
                                source_ref=project_id, actor=origin.actor,
                                payload={"workflow_id": workflow_id, "door": origin.door})
        return {"missing": None}

    done: Any = db_mod.with_write(run)
    if done["missing"] == "project":
        return _project_deny(origin, "project.unlink",
                             f"no project {project_id!r} in this plugin's database",
                             project_id=project_id)
    if done["missing"] == "link":
        return _project_deny(origin, "project.unlink",
                             f"workflow {workflow_id!r} is not linked to project {project_id!r}, so "
                             f"there was nothing to unlink", project_id=project_id)
    return _result(origin, "project.unlink", ok=True,
                   reason=f"workflow {workflow_id} is no longer linked to {project_id}; the plan itself "
                          f"is untouched",
                   effect={"project_id": project_id, "workflow_id": workflow_id})


NOTE_MAX = 2000


def record_verdict(*, origin: Origin, workflow_id: str, verdict: str, note: str | None = None) -> dict[str, Any]:
    """A person says whether the end result is right (1.0.0 R9, A17): ``accepted``, or ``changes_needed`` with a note.

    Stored as what it is — a human statement about one revision, with who said it and through which door — and
    never inferred from the board. Only the page's door records one: an agent accepting its own work would be no
    check at all, so there is no tool for this verb and the tool door is refused here too."""
    action = "record_verdict"
    if origin.door != policy_mod.DOOR_UI or not origin.confirmed:
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason="only a person records a verdict, with a confirmed click on the page; an agent's say-so "
                              "about its own work is not a check")
    verdict = str(verdict or "").strip()
    text = str(note or "").strip()
    if verdict not in store_mod.VERDICTS:
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason=f"verdict must be one of {', '.join(store_mod.VERDICTS)}; nothing was recorded")
    if verdict == "changes_needed" and not text:
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason="changes needed: say which in the note, so the next round knows what to fix; nothing "
                              "was recorded")
    if len(text) > NOTE_MAX:
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason=f"the note is longer than {NOTE_MAX} characters; nothing was recorded")

    def run(conn):
        row = store_mod.get_workflow(conn, workflow_id)
        if row is None:
            return None
        head = int((row.get("head_revision") or {}).get("revision") or 0)
        recorded = store_mod.record_verdict(conn, workflow_id=workflow_id, verdict=verdict, note=text,
                                            decided_by=origin.actor, door=origin.door, revision=head)
        events_mod.append_event(conn, source=origin.event_source, source_ref=origin.source_ref,
                                type="orchestrator.verdict.recorded", workflow_id=workflow_id, actor=origin.actor,
                                reason=f"{verdict} for revision {head}" + (f": {text[:200]}" if text else ""),
                                payload={"verdict": verdict, "revision": head, "acceptance_id": recorded["id"]})
        return recorded

    recorded = db_mod.with_write(run)
    if recorded is None:
        return _result(origin, action, ok=False, workflow_id=workflow_id,
                       reason=f"no workflow {workflow_id!r} in this plugin's database; nothing was recorded")
    return _result(origin, action, ok=True, workflow_id=workflow_id,
                   reason=(f"recorded: {'accepted' if verdict == 'accepted' else 'changes needed'} for revision "
                           f"{recorded['revision']} — a person's statement, kept as one"),
                   effect={"verdict": recorded, "kanban_writes": "none — a verdict is our row"})


def complete_workflow(*, origin: Origin, workflow_id: str, reason: str | None = None) -> dict[str, Any]:
    """Declare a workflow finished — and say out loud what is unfinished *or unknown*.

    The status column is ours (I2); Kanban stays the truth about the work. So this verb does not claim
    the work is done. It writes ``completed``, and reports three cases separately, because collapsing
    them is how a completion screen lies:

    * a bound card whose last board read is **done** — finished, nothing to say;
    * a bound card whose last read is something else — ``open_cards`` plus a gap naming the state;
    * a bound card that was **never read** — ``never_read`` plus a gap that says the state is unknown.

    The third case matters most: without it, a workflow whose cards were bound but never read completes
    with an empty gap list, which reads exactly like a finished plan. "We never looked" is not "nothing is
    outstanding" (the same rule `/agents` and the provider read follow).

    Deliberately **not** gated on ``paused``: pausing means "stop delegating", completing means "I am
    done". Someone who paused to think and then decides the plan is finished must be able to close it
    without resuming first — the two are not in conflict, and forcing a resume would be a fake ritual.
    """
    if not origin.confirmed:
        return _project_deny(origin, "workflow.complete",
                             "completing needs a ticked acknowledgement (confirmed must be true)")

    def run(conn):
        if store_mod.get_workflow(conn, workflow_id) is None:
            return {"missing": True}
        # Read the board now, not whatever the last sweep left: in a real install nothing of ours sees a
        # card move (the dispatcher and worker run elsewhere), so the stored rows can be hours old — seen
        # live, a finished card was reported as never read. What this read sees is recorded, so the next
        # read agrees with the decision; an unreadable board changes nothing and the gaps below say so.
        fresh, live = reconcile_mod.board_projection(conn, workflow_id)
        if live["read_at"]:
            reconcile_mod.record_projections(conn, workflow_id, fresh)
        # The binding is the authoritative "a card exists for this node"; a projection row is only what we
        # last read about it. Counting projections as if they were cards loses every card nobody read.
        bindings = [dict(r) for r in conn.execute(
            "SELECT node_id, kanban_task_id FROM node_task_binding WHERE workflow_id = ?"
            " ORDER BY node_id", (workflow_id,)).fetchall()]
        reads = {str(r["node_id"]): dict(r) for r in conn.execute(
            "SELECT node_id, kanban_task_id, kanban_status, derived_state, seen_at FROM projection"
            " WHERE workflow_id = ?", (workflow_id,)).fetchall()}
        open_cards: list[dict[str, Any]] = []
        never_read: list[dict[str, Any]] = []
        for bound in bindings:
            seen = reads.get(str(bound["node_id"]))
            if seen is None:
                never_read.append({"node_id": bound["node_id"],
                                   "kanban_task_id": bound["kanban_task_id"]})
            elif str(seen.get("derived_state") or "") != model.DONE_STATE:
                open_cards.append(seen)
        store_mod.set_status(conn, workflow_id, "completed",
                             reason=reason or "completed by a person after reading the open cards",
                             actor=origin.actor, source=origin.event_source)
        return {"missing": False, "open": open_cards, "never_read": never_read,
                "bound": len(bindings), "read": len(reads)}

    done: Any = db_mod.with_write(run)
    if done["missing"]:
        return _project_deny(origin, "workflow.complete",
                             f"no workflow {workflow_id!r} in this plugin's database")
    gaps = [f"card {row.get('kanban_task_id')} on node {row.get('node_id')} was last read as "
            f"{row.get('derived_state')!r} (seen {row.get('seen_at')})" for row in done["open"]]
    gaps += [f"card {card['kanban_task_id']} on node {card['node_id']} was never read, so its state is "
             f"unknown — reconcile this workflow before trusting the completion"
             for card in done["never_read"]]
    reason_text = (f"workflow marked completed; {len(done['open'])} of {done['bound']} bound card(s) "
                   f"still look unfinished, {len(done['never_read'])} were never read (state unknown)")
    return _result(origin, "workflow.complete", ok=True, reason=reason_text,
                   workflow_id=workflow_id, gaps=gaps,
                   effect={"status": "completed", "open_cards": done["open"],
                           "never_read": done["never_read"],
                           "bound_cards": done["bound"], "cards_read": done["read"],
                           # The closing report (HP.15), built from records only — the same read GET serves.
                           "report": views_mod.closing_report(workflow_id)})

