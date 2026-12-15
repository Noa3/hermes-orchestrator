"""The Advisor: one sweep that looks, remembers, and raises Needs Attention (§ 5 C9, § 9, § 11, § 12).

What this module is allowed to do, stated exactly, because everything else on this page would be a
lie:

* **Read** Hermes (through :mod:`orchestrator.kanban_view` and our own log) and **read** our database.
* **Write** four things, all of them ours: ``attention`` rows through
  :func:`orchestrator.actions.open_attention` (so the ``(node, cause-class)`` dedupe in § 12 holds),
  ``attempt`` rows (the Attempt Recorder's history and budget, § 4), ``policy_decision`` audit rows,
  and ``event`` rows in our own log.
* **Never** write to Kanban, never dispatch, never create a task, never nudge the dispatcher, never
  pause. § 10: the advisor is denied on every row. A recovery is therefore a *proposal* — an item with
  the options a human or an agent can execute — and the audit row says so.

Order matters. :func:`run_sweep` calls the Reconciler **first**, so that a restart re-establishes what
the board actually looks like before anything is concluded from it (§ 9, "restart safety"). A detector
that ran on a stale projection would turn a restart into a false alarm, and a false alarm that fires
every sweep is how people stop reading the list.

Bounded recovery (§ 11) is arithmetic, not judgement: at most one automatic recovery per node per cause
class, a global per-workflow budget, and a hard stop that leaves the item open in Needs Attention. The
node-level default is ``max_automatic_retries = 0`` in :class:`orchestrator.model.Node`, so a plan that
never asked for a retry gets no self-healing at all — it gets an attention item that says why.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from typing import Any, Iterable, Mapping

from . import events as events_mod
from . import model
from . import policy as policy_mod
from . import reconcile
from . import store as store_mod
from . import version as version_mod

#: Cause classes this module owns. § 11's table, one row each; the unbound/orphan rows come from
#: :mod:`orchestrator.reconcile` and are carried through unchanged.
CAUSE_STALLED_RUN = "stalled_run"
CAUSE_BLOCKED_TOO_LONG = "blocked_too_long"
CAUSE_FAILED_ATTEMPT = "failed_attempt"
CAUSE_CONTRACT_UNMET = "contract_unmet"
CAUSE_POLICY_BREACH = "policy_breach"
CAUSE_SILENT_DEGRADATION = "silent_degradation"

DETECTORS: tuple[str, ...] = (
    CAUSE_STALLED_RUN, CAUSE_BLOCKED_TOO_LONG, CAUSE_FAILED_ATTEMPT,
    reconcile.CAUSE_UNBOUND_NODE, CAUSE_CONTRACT_UNMET, CAUSE_POLICY_BREACH,
    CAUSE_SILENT_DEGRADATION,
)

# Event vocabulary (§ 6). ``source`` values are the host's words; these are ours.
EVENT_SWEEP = "orchestrator.advisor.sweep"
EVENT_OBSERVED_BLOCKED = "orchestrator.observation.blocked"
EVENT_RECOVERY_PROPOSED = "orchestrator.recovery.proposed"
EVENT_ATTENTION_OPENED = "orchestrator.attention.opened"
EVENT_JOB_ENABLED = "orchestrator.advisor.job_enabled"
EVENT_JOB_REFUSED = "orchestrator.advisor.job_refused"

#: Hook events we already log (§ 6). These are the only proof of activity we have; we do not poll a
#: session for liveness because we have no verified interface that says "this worker is alive".
HOOK_CLAIMED = "kanban.task.claimed"
HOOK_BLOCKED = "kanban.task.blocked"
HOOK_WORKER_EXITED = "kanban.worker.exited"
HOOK_STALE_CLAIM = "kanban.worker.stale_claim"

#: Outcomes that are not a failure, as literal strings from the host's hook payload. Anything else is
#: recorded verbatim, so a word we did not predict shows up as itself rather than as our guess.
_OK_OUTCOMES = frozenset({"ok", "success", "succeeded", "completed", "done", "clean", "none", ""})

#: The cron job name from § 9. Idempotent by name: enabling it twice must not create a second job.
ADVISOR_JOB_NAME = version_mod.CRON_ADVISOR_JOB  # one source of truth (§ version.py)
ADVISOR_JOB_SCHEDULE = "*/15 * * * *"
ADVISOR_JOB_PROMPT = (
    "Hermes Orchestrator advisor check. Call the tool orchestrator_advisor_sweep exactly once. It reads every "
    "plan's board, raises Needs Attention items for what it finds, and tries a stopped step again only where that "
    "plan allows automatic retries — that is all the action this job takes. Then reply with one short summary of "
    "what it reported. Apart from that one call, stay read-only: call no other orchestrator tool that writes. Do not "
    "create, edit, reassign or dispatch Kanban tasks yourself; creating work is a separate, confirmed action."
)


def _parse_ts(value: Any) -> datetime | None:
    """A board or our own timestamp → aware datetime, or ``None``. One reader, in `model`.

    The Kanban columns are epoch seconds, not ISO text: an ISO-only reader ages nothing, and every
    duration in § 8's wording quietly disappeared against a real board (see `model.host_timestamp`).
    """
    return model.host_timestamp(value)


def _age_seconds(ts: Any, now: datetime) -> int | None:
    parsed = _parse_ts(ts)
    if parsed is None:
        return None
    return int((now - parsed).total_seconds())


def _events_by_type(conn: sqlite3.Connection, workflow_id: str, types: Iterable[str]
                    ) -> dict[str, list[sqlite3.Row]]:
    wanted = [t for t in types if t]
    if not wanted:
        return {}
    placeholders = ",".join("?" for _ in wanted)
    rows = conn.execute(
        f"SELECT * FROM event WHERE workflow_id = ? AND type IN ({placeholders}) ORDER BY id ASC",
        (workflow_id, *wanted)).fetchall()
    out: dict[str, list[sqlite3.Row]] = {t: [] for t in wanted}
    for row in rows:
        out.setdefault(row["type"], []).append(row)
    return out


def _latest(rows: list[sqlite3.Row]) -> sqlite3.Row | None:
    return rows[-1] if rows else None


def _earliest(rows: list[sqlite3.Row]) -> sqlite3.Row | None:
    return rows[0] if rows else None


def _payload(row: sqlite3.Row | None) -> dict[str, Any]:
    if row is None:
        return {}
    try:
        data = json.loads(row["payload"] or "{}")
    except (TypeError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _finding(*, cause_class: str, node_id: str | None, kanban_task_id: str | None, problem: str,
             observed_cause: str, tried: Iterable[str] = (), options: Iterable[str] = (),
             recommendation: str, evidence: Mapping[str, Any]) -> dict[str, Any]:
    """The § 12 item shape, minus the fields the table adds. Same shape as the Reconciler's findings."""
    return {"cause_class": cause_class, "node_id": node_id, "kanban_task_id": kanban_task_id,
            "problem": problem, "observed_cause": observed_cause, "tried": list(tried),
            "options": list(options), "recommendation": recommendation, "evidence": dict(evidence)}


# -------------------------------------------------------------------------- budgets (§ 11)

def recovery_budget(conn: sqlite3.Connection, workflow_id: str, *,
                    limits: policy_mod.Limits) -> dict[str, Any]:
    """How much automatic recovery is left, measured from our own ``attempt`` history.

    The cause class lives in ``attempt.evidence`` because the table predates it; counting in Python
    over a table this small is cheaper than a migration and honest about what the number means.
    """
    rows = conn.execute(
        "SELECT node_id, evidence FROM attempt WHERE workflow_id = ? AND recovery = 1",
        (workflow_id,)).fetchall()
    per_node: dict[str, int] = {}
    per_cause: dict[str, int] = {}
    for row in rows:
        per_node[row["node_id"]] = per_node.get(row["node_id"], 0) + 1
        try:
            cause = str(json.loads(row["evidence"] or "{}").get("cause_class") or "unspecified")
        except (TypeError, ValueError):
            cause = "unspecified"
        key = f"{row['node_id']}|{cause}"
        per_cause[key] = per_cause.get(key, 0) + 1
    return {"used": len(rows), "per_node": per_node, "per_node_cause": per_cause,
            "workflow_cap": limits.max_automatic_recoveries_per_workflow,
            "node_cap_default": limits.max_automatic_retries}


def recovery_allowance(node: model.Node, budget: Mapping[str, Any], cause_class: str,
                       limits: policy_mod.Limits) -> tuple[bool, str]:
    """May this node get one more automatic recovery for this cause? Arithmetic, not judgement."""
    node_id = node.id
    per_node = int(budget["per_node"].get(node_id, 0))
    per_cause = int(budget["per_node_cause"].get(f"{node_id}|{cause_class}", 0))
    if per_cause >= 1:
        return False, (f"node {node_id} already used its one automatic recovery for cause "
                       f"{cause_class!r} (§ 11: one per node per cause class)")
    cap = node.max_automatic_retries
    if cap is None or cap > limits.max_automatic_retries:
        cap = limits.max_automatic_retries
    if cap <= 0:
        return False, (f"node {node_id} declares max_automatic_retries={node.max_automatic_retries}, "
                       f"so nothing is retried automatically; the item stays open for a decision")
    if per_node >= cap:
        return False, (f"node {node_id} is at its retry allowance ({per_node}/{cap}); the item stays "
                       f"open for a decision")
    if int(budget["used"]) >= int(budget["workflow_cap"]):
        return False, (f"the workflow's global recovery budget is spent "
                       f"({budget['used']}/{budget['workflow_cap']}); § 11's hard stop into Needs "
                       f"Attention")
    return True, (f"within budget ({per_node}/{cap} for this node, {budget['used']}/"
                  f"{budget['workflow_cap']} for the workflow), counted from our own `attempt` rows marked"
                  f" recovery=1 — the rows retry_step writes when it tries a parked step again")


# -------------------------------------------------------------------------- detectors

def detect_stalled_runs(facts: dict[str, Any]) -> list[dict[str, Any]]:
    """§ 11 row 1: "running" with no live lease and no recent activity from our log."""
    out: list[dict[str, Any]] = []
    for node_id, projection in facts["projection"].items():
        if projection.get("derived_state") != "running":
            continue
        lease = projection.get("lease_state")
        stale = [e for e in facts["events"].get(HOOK_STALE_CLAIM, [])
                 if e["kanban_task_id"] == projection.get("kanban_task_id")]
        # ``unknown`` (no ``claim_expires`` at all) is not on its own evidence of a stall: a task can
        # sit in that state because the host never set a deadline. An *expired* lease is evidence; a
        # stale-claim hook from the host is evidence; the two together are what this row is about.
        if lease != "expired" and not stale:
            continue
        claimed = [e for e in facts["events"].get(HOOK_CLAIMED, [])
                   if e["kanban_task_id"] == projection.get("kanban_task_id")]
        last_seen = _latest(claimed)
        age = _age_seconds(last_seen["ts"] if last_seen else projection.get("seen_at"), facts["now"])
        out.append(_finding(
            cause_class=CAUSE_STALLED_RUN, node_id=node_id,
            kanban_task_id=projection.get("kanban_task_id"),
            problem="The board says this task is running, but its lease is not held any more.",
            observed_cause=(f"lease_state={lease!r} from the board read; "
                            + (f"{len(stale)} stale-claim hook(s) in our log, newest at "
                               f"{stale[-1]['ts']}" if stale else
                               "the claim we logged is older than the lease we read")),
            tried=["read the board (status, lease)", "read our kanban.task.claimed / stale_claim log"],
            options=["open the Live Session Inspector and read the worker's own output",
                     "orchestrator_handoff to ask the assignee what it is waiting for"],
            recommendation=("look at the session before touching the task: an expired lease is not "
                            "evidence the work failed, only that nobody is renewing the claim"),
            evidence={"lease_state": lease, "kanban_status": projection.get("kanban_status"),
                      "last_claim_event": last_seen["ts"] if last_seen else None,
                      "seconds_since_last_claim": age,
                      "stale_claim_events": len(stale),
                      "seen_at": projection.get("seen_at")}))
    return out


#: What the board's own `block_kind` says about a stopped card: the host's word, one sentence of reading,
#: and the cheapest first move. The four words are the host's (`VALID_BLOCK_KINDS`,
#: ``hermes_cli/kanban_db.py:112``); the sentences are ours. `None` is not "unknown" — the failure breaker
#: parks a card with **no** kind deliberately, "the policy is the supervisor's, not the kernel's"
#: (``hermes_cli/kanban_db.py:3118-3121``), which is why a failed task and a waiting task look identical
#: until the counter is read alongside the kind.
_BLOCK_MEANING: dict[str | None, tuple[str, str]] = {
    "dependency": ("it waits on a parent task that is not finished — that is sequential work, not a "
                   "failure", "look at the parent, not at this card"),
    # Both readings of this word are the host's, and both were seen live: it means a person is needed,
    # and a `dependency` claim with no open parent is re-kinded to it so `recompute_ready` cannot respawn
    # the card context-free (`kanban_db.py:3096-3099`). Either way a reply is what moves it.
    "needs_input": ("a person is needed — or a dependency claim turned out to have nothing open behind "
                    "it, which the host files under this same word",
                    "answer it on the task with orchestrator_reply_attention"),
    "capability": ("the assignee's profile could not do what the card asks",
                   "decide who can do it before it is retried"),
    "transient": ("a failure the host counts toward its own loop breaker and expects to retry",
                  "let the host retry before intervening"),
}
_BREAKER_PARKED = ("the host's failure breaker stopped this card — no block kind, failures recorded — so "
                   "nobody asked a question, the run ended badly",
                   "read the worker's session output before deciding anything")
_NO_EVIDENCE = ("the card carries no block kind and no failure counter, so the board does not say why it "
                "stopped", "read the task's blocker in the Live Session Inspector")


def _since_text(row: Mapping[str, Any], now: datetime) -> str:
    """How long the parent has been where it is, from the timestamps the board gives us.

    ``tasks`` has no per-status timestamp (`kanban_view` reads `created_at`/`started_at`/`completed_at`
    and nothing else), so a running card is measured from when it started and anything else from when it
    was created — and the word says which one it is, rather than implying a status age we cannot read.
    """
    status = str(row.get("status") or "")
    started = _parse_ts(row.get("started_at"))
    created = _parse_ts(row.get("created_at"))
    if status == "running" and started is not None:
        age = _age_seconds(started.isoformat(), now)
        return f" (running for {_human_age(age)})" if age is not None else ""
    stamp = started or created
    if stamp is None:
        return ""
    age = _age_seconds(stamp.isoformat(), now)
    # `tasks` gives us no per-status timestamp, so when there is no start time the honest word is about
    # the card's age, not about how long it has held the status it happens to have.
    return f" (on the board for {_human_age(age)})" if age is not None else ""


def _waiting_on(facts: dict[str, Any], task_id: str | None) -> str:
    """What the board's own `task_links` say this card waits on, or why we cannot say.

    The links come from the Reconciler's single read, so this is the board's truth and not the plan's
    claim: an unlink on the board would show up here as *fewer* parents than the graph has, which is the
    `dependency_drift` finding's job to raise — here it just stops us inventing a blocker.
    """
    if not facts.get("parents_read_ok", True):
        return ("the board's dependency links could not be read this sweep, so what this card waits on "
                "is unknown rather than absent")
    parents = [str(t) for t in ((facts.get("parents") or {}).get(task_id or "") or [])]
    if not parents:
        return ("the board shows no parent for this card, so nothing upstream is gating it — whatever is "
                "keeping it stopped is on the card itself")
    rows = facts.get("task_rows") or {}
    # `bindings()` maps node → binding row (§ 5 C9), so the task id has to be read out of the row.
    by_task = {str((row or {}).get("kanban_task_id")): str(node_id)
               for node_id, row in (facts.get("bindings") or {}).items()
               if (row or {}).get("kanban_task_id")}
    bits = []
    for parent in parents[:3]:
        row = rows.get(parent)
        if row is None:
            bits.append(f"{parent}, which is not a task of this workflow, so we do not read its state — "
                        f"it belongs to another workflow or profile on this board")
            continue
        status = str(row.get("status") or "unknown")
        ours = by_task.get(parent)
        bits.append(f"{parent}, which is {status}{_since_text(row, facts['now'])}"
                    + (f", node {ours!r} of this workflow" if ours else
                       ", a task of another workflow on this board"))
    more = f", plus {len(parents) - 3} more" if len(parents) > 3 else ""
    return "it waits on " + "; ".join(bits) + more


def _stopped_meaning(kind: str | None, failures: int) -> tuple[str, str]:
    """Read the host's word, or the two facts that stand in for it when there is no word."""
    if kind in _BLOCK_MEANING:
        return _BLOCK_MEANING[kind]
    if kind is None and failures:
        return _BREAKER_PARKED
    return _NO_EVIDENCE


def detect_blocked_too_long(facts: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    """§ 11 row 2: blocked, and blocked for longer than the policy window.

    We do not own a status timestamp — ``tasks`` gives us created/started/completed only, and reading
    more columns is not on our allow-list. So the clock starts at the first sweep that *observed* the
    task blocked, which we write ourselves (``orchestrator.observation.blocked``). Before that window
    elapses the honest answer is "newly observed", and nothing is raised.
    """
    findings: list[dict[str, Any]] = []
    observations = 0
    window = int(facts["limits"].blocked_attention_window_s or 0)
    for node_id, projection in facts["projection"].items():
        if projection.get("kanban_status") != "blocked":
            continue
        task_id = projection.get("kanban_task_id")
        observed = [e for e in facts["events"].get(EVENT_OBSERVED_BLOCKED, [])
                    if e["kanban_task_id"] == task_id]
        first = _earliest(observed)
        blocked = [e for e in facts["events"].get(HOOK_BLOCKED, []) if e["kanban_task_id"] == task_id]
        quote = str((_latest(blocked) and _payload(_latest(blocked)).get("reason")) or "").strip()
        kind_info = (facts.get("block_kinds") or {}).get(task_id or "") or {}
        kind = str(kind_info.get("kind") or "").strip() or None
        recurrences = int(kind_info.get("recurrences") or 0)
        failures = int((facts.get("failure_counts") or {}).get(task_id or "", 0) or 0)
        meaning, first_move = _stopped_meaning(kind, failures)
        first_parent = str(((facts.get("parents") or {}).get(task_id or "") or [""])[0])
        first_parent_ours = first_parent in {str((row or {}).get("kanban_task_id"))
                                             for row in (facts.get("bindings") or {}).values()}
        has_parents = bool((facts.get("parents") or {}).get(task_id or ""))
        # Named whenever there is a gate or we cannot rule one out: a card that waits on something is a
        # different conversation whatever word the board used for why it stopped.
        # Named whenever there is a gate, whenever the board's word claims one (`dependency`), and
        # whenever we cannot rule one out — a card that waits on something is a different conversation
        # whatever word the board used for why it stopped.
        waiting = (_waiting_on(facts, task_id)
                   if has_parents or kind == "dependency" or not facts.get("parents_read_ok", True)
                   else "")
        if first is None:
            observations += 1
            continue
        age = _age_seconds(first["ts"], facts["now"])
        if age is None:
            findings.append(_finding(
                cause_class=CAUSE_BLOCKED_TOO_LONG, node_id=node_id, kanban_task_id=task_id,
                problem="This task is blocked and we cannot tell for how long.",
                observed_cause="the first observation we logged carries a timestamp we could not parse",
                tried=["read our observation log for this task"],
                options=["read the task's blocker in the Live Session Inspector"],
                recommendation="the age is unknown, so this is treated as urgent rather than assumed young",
                evidence={"first_observed_at": first["ts"], "seen_at": projection.get("seen_at")}))
            continue
        if age < window:
            continue
        findings.append(_finding(
            cause_class=CAUSE_BLOCKED_TOO_LONG, node_id=node_id, kanban_task_id=task_id,
            problem=f"This task has been blocked for {_human_age(age)} without moving.",
            observed_cause=(f"blocked since {first['ts']} (our first observation); the board says "
                            f"block_kind={kind!r} — {meaning}"
                            + (f"; blocker as the host reported it: {quote!r}" if quote else
                               "; no blocker text reached us on the kanban_task_blocked hook")
                            + (f"; {waiting}" if waiting else "")),
            tried=["read the board (status, block_kind, consecutive_failures)",
                   "read our observation log", "read the kanban_task_blocked hook payload"],
            options=(([f"the gate is {first_parent}, a task of this workflow: see what is holding it up "
                       f"before touching this card"] if first_parent_ours else
                      [f"the gate is {first_parent}, which is not a task of this workflow: ask whoever "
                       f"owns it rather than changing it here"] if first_parent else [])
                     + [first_move]
                     + ["orchestrator_handoff to route the question to the right profile"]),
            recommendation=(f"{meaning}: {first_move}"),
            evidence={"blocked_seconds": age, "window_seconds": window,
                      "first_observed_at": first["ts"], "hook_events": len(blocked),
                      "block_kind": kind, "block_recurrences": recurrences,
                      "consecutive_failures": failures,
                      # Structured, so the pane does not have to parse the sentence above to show what a
                      # card waits on, and so `parents_read_ok: false` reads as "unknown" rather than
                      # "nothing gates this card".
                      "parents": [str(t) for t in ((facts.get("parents") or {}).get(task_id or "") or [])],
                      "parents_read_ok": bool(facts.get("parents_read_ok", True))}))
    return findings, observations


def detect_failed_attempts(facts: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """§ 11 row 3: a failed attempt, bounded by the retry budget — and never retried by us.

    Two independent proofs, and we say which one fired: the board's own consecutive-failure counter
    (which is also Hermes' dispatcher breaker, § 4: we align to it, we do not replace it) and the
    ``on_kanban_worker_exited`` hook we log, whose ``outcome`` is quoted verbatim.
    """
    findings: list[dict[str, Any]] = []
    attempts: list[dict[str, Any]] = []
    seen_runs = facts["recorded_runs"]
    for node_id, projection in facts["projection"].items():
        task_id = projection.get("kanban_task_id")
        exits = [e for e in facts["events"].get(HOOK_WORKER_EXITED, [])
                 if e["kanban_task_id"] == task_id]
        failing = [e for e in exits
                   if str(_payload(e).get("outcome") or "").strip().lower() not in _OK_OUTCOMES
                   or (isinstance(_payload(e).get("exit_code"), int)
                       and _payload(e)["exit_code"] not in (0, None))]
        for event in failing:
            payload = _payload(event)
            run_id = event["run_id"] or str(payload.get("run_id") or "") or None
            if run_id and run_id in seen_runs:
                continue
            if run_id:
                seen_runs.add(run_id)
            attempts.append({"workflow_id": facts["workflow_id"], "node_id": node_id,
                             "kanban_task_id": task_id, "run_id": run_id,
                             "outcome": str(payload.get("outcome") or "unknown"),
                             "reason": str(event["reason"] or payload.get("outcome") or "") or None,
                             "evidence": {"source_event_id": event["id"], "exit_kind": payload.get("exit_code"),
                                          "retry_status": payload.get("retry_status"),
                                          "observed_from": HOOK_WORKER_EXITED},
                             "observed_at": event["ts"]})
        breaker = int((facts.get("failure_counts") or {}).get(task_id or "", 0) or 0)
        if projection.get("derived_state") != "failed" and not failing:
            continue
        node = facts["nodes"].get(node_id)
        if node is None:
            continue
        allowed, why = recovery_allowance(node, facts["budget"], CAUSE_FAILED_ATTEMPT, facts["limits"])
        findings.append(_finding(
            cause_class=CAUSE_FAILED_ATTEMPT, node_id=node_id, kanban_task_id=task_id,
            problem="An attempt at this node ended in failure.",
            observed_cause=(f"board counter consecutive_failures={breaker} (Hermes' own breaker limit "
                            f"is {reconcile.FAILURE_LIMIT}); {len(failing)} failing worker exit(s) in "
                            f"our log, last outcome "
                            f"{str(_payload(_latest(failing)).get('outcome') or 'unreported')!r}"),
            tried=["read the board (status, consecutive_failures)", "read our worker-exit log"],
            options=(["orchestrator_create_tasks for one recovery node under this node"]
                     if allowed else [])
            + ["read the worker's session output before deciding",
               "orchestrator_handoff to ask the assignee what it needs"],
            recommendation=(f"{why}; the advisor records the proposal and does not create the task — "
                            f"creating is a separate verb through a door a human can see (§ 10)"),
            evidence={"consecutive_failures": breaker, "failure_limit": reconcile.FAILURE_LIMIT,
                      "failing_exits": len(failing), "recovery_allowed": allowed,
                      "budget": dict(facts["budget"])},
        ))
    return findings, attempts


def detect_contract_unmet(facts: dict[str, Any]) -> list[dict[str, Any]]:
    """§ 11 row 5: the node declared acceptance criteria and nothing in our log evidences them."""
    out: list[dict[str, Any]] = []
    for node_id, node in facts["nodes"].items():
        criteria = [str(c) for c in (node.metadata.get("acceptance") or []) if str(c).strip()]
        if not criteria:
            continue
        projection = facts["projection"].get(node_id) or {}
        if projection.get("kanban_status") not in ("done", "review", "archived"):
            continue
        haystack = " ".join(str(_payload(e).get("summary") or "")
                            for e in facts["events"].get("kanban.task.completed", [])
                            if e["kanban_task_id"] == projection.get("kanban_task_id"))
        missing = [c for c in criteria if c.lower() not in haystack.lower()]
        if not missing:
            continue
        out.append(_finding(
            cause_class=CAUSE_CONTRACT_UNMET, node_id=node_id,
            kanban_task_id=projection.get("kanban_task_id"),
            problem="This node is finished, but its declared acceptance criteria are unevidenced.",
            observed_cause=(f"{len(missing)} of {len(criteria)} criteria appear nowhere in the "
                            f"completion summary we received: {missing[0]!r}"
                            + (f" (and {len(missing) - 1} more)" if len(missing) > 1 else "")),
            tried=["read the board (status)", "read the kanban_task_completed summary in our log"],
            options=["orchestrator_handoff with kind=review to put a reviewer on the task",
                     "edit the revision so the criteria are checkable by a reader"],
            recommendation=("ask for a review rather than trusting the status: we cannot read a task "
                            "body through our own allow-list, so a completed summary is all the "
                            "evidence we have"),
            evidence={"criteria": criteria, "missing": missing,
                      "kanban_status": projection.get("kanban_status"),
                      "completion_summary": haystack[:400] or None}))
    return out


def detect_policy_breach(facts: dict[str, Any]) -> list[dict[str, Any]]:
    """§ 11 row 6: a limit is crossed *mid-flight*, so the next step would be denied anyway.

    Only two of the policy's limits are observable from a read: how many of this workflow's tasks are
    running, and how many distinct assignees are running them. Tokens, cost and wall-clock are not
    observable to us at all, and that is stated in the sweep's gaps rather than estimated.
    """
    limits = facts["limits"]
    running = [(node_id, p) for node_id, p in facts["projection"].items()
               if p.get("derived_state") == "running"]
    usage = {"parallel_tasks": len(running),
             "active_agents": len({(facts["nodes"].get(n).assignee if facts["nodes"].get(n) else None)
                                   or p.get("kanban_task_id") for n, p in running})}
    crossed = limits.breaches(usage)
    if not crossed:
        return []
    decision = policy_mod.check(policy_mod.ACTION_START_SESSION, mode=facts["mode"], limits=limits,
                               caller=policy_mod.ADVISOR_CALLER, context=usage)
    return [_finding(
        cause_class=CAUSE_POLICY_BREACH, node_id=None, kanban_task_id=None,
        problem=f"{' and '.join(crossed)} is past the policy limit while the workflow runs.",
        observed_cause=(f"observed {usage['parallel_tasks']} running task(s) against "
                        f"max_parallel_tasks={limits.max_parallel_tasks}, "
                        f"{usage['active_agents']} distinct assignee(s) against "
                        f"max_agents={limits.max_agents}"),
        tried=["counted running tasks from the reconciled board read",
               "counted distinct assignees among them"],
        options=["cancel or skip a node (the user's call, never ours)",
                 "raise the limit in the policy if the workflow really needs it"],
        recommendation=(f"the next start is already denied: {decision.reason} — the audit row for "
                        f"this sweep carries that decision"),
        evidence={"usage": usage, "breached": crossed, "mode": facts["mode"],
                  "next_start_denied": not decision.allowed})]


def detect_silent_degradation(conn: sqlite3.Connection, facts: dict[str, Any]
                              ) -> list[dict[str, Any]]:
    """§ 11 row 7: a probe is not green, so the fallback is what is actually running."""
    rows = conn.execute(
        "SELECT * FROM preflight WHERE status <> 'ok' ORDER BY id").fetchall()
    if not rows:
        return []
    named = [f"{r['id']}={r['status']} ({r['fallback'] or 'no fallback recorded'})" for r in rows]
    return [_finding(
        cause_class=CAUSE_SILENT_DEGRADATION, node_id=None, kanban_task_id=None,
        problem=f"{len(rows)} capability probe(s) are not green, so a fallback is in use.",
        observed_cause="; ".join(named[:6]) + ("" if len(named) <= 6 else f" (+{len(named) - 6} more)"),
        tried=["read the preflight rows written by the last probe run"],
        options=["open the preflight panel and read each row's evidence",
                 "install or enable the missing piece, then re-run preflight"],
        recommendation=("degradation is only safe while it is visible: these rows are the reason this "
                        "sweep may be running as gateway-lifetime reads rather than on a clock"),
        evidence={"checks": {r["id"]: r["status"] for r in rows},
                  "checked_at": {r["id"]: r["checked_at"] for r in rows}})]


def _human_age(seconds: int) -> str:
    if seconds < 5400:
        return f"{max(1, round(seconds / 60))} minute(s)"
    if seconds < 172800:
        return f"{round(seconds / 3600)} hour(s)"
    return f"{round(seconds / 86400)} day(s)"


# -------------------------------------------------------------------------- the sweep

def _facts(conn: sqlite3.Connection, workflow_id: str, now: datetime, trigger: str
           ) -> dict[str, Any]:
    wf = store_mod.get_workflow(conn, workflow_id) or {}
    stored = store_mod.get_policy(conn, workflow_id)
    node_info = reconcile.task_nodes(conn, workflow_id)
    recorded = {str(r["run_id"]) for r in conn.execute(
        "SELECT run_id FROM attempt WHERE workflow_id = ? AND run_id IS NOT NULL",
        (workflow_id,)).fetchall() if r["run_id"]}
    return {"workflow_id": workflow_id, "workflow": wf, "board": wf.get("board"),
            "trigger": trigger,
            "mode": str(stored.get("mode") or policy_mod.MANUAL),
            "unattended": bool(stored.get("unattended")),
            "limits": policy_mod.Limits.from_json(stored.get("limits") or {}),
            "nodes": {n.id: n for n in node_info["nodes"]},
            "head_revision": node_info.get("head_revision"),
            "bindings": reconcile.bindings(conn, workflow_id),
            "projection": {}, "events": {}, "budget": {}, "recorded_runs": recorded,
            "failure_counts": {}, "block_kinds": {}, "parents": {}, "parents_read_ok": True,
            "task_rows": {}, "now": now}


def _project(facts: dict[str, Any], recon: Mapping[str, Any]) -> None:
    facts["projection"] = {p["node_id"]: p for p in recon.get("projections") or []}
    # The board's dependency edges, carried from the Reconciler's single `task_links` read (step 6
    # added that read for `dependency_drift`). If that read failed we say nothing about parents rather
    # than repeating the plan's edges as if the board had confirmed them.
    facts["parents"] = {str(k): [str(t) for t in v]
                        for k, v in (recon.get("board_parents") or {}).items()}
    facts["parents_read_ok"] = bool(recon.get("parents_read_ok", True))
    # The board's breaker counter is not in the projection row; it came from the same read, so it is
    # carried here instead of paying for a second board query.
    for task in (recon.get("found_tasks") or []):
        facts["failure_counts"][str(task["id"])] = int(task.get("consecutive_failures") or 0)
        facts["block_kinds"][str(task["id"])] = {
            "kind": task.get("block_kind"),
            "recurrences": int(task.get("block_recurrences") or 0),
        }
        # The row as read, for one reason: a card that waits on a parent is a different conversation
        # when we can name the parent and say what it is doing. No extra query — this is the same
        # snapshot the breaker counter and the block kind came from.
        facts["task_rows"][str(task["id"])] = task


def _record_observations(conn: sqlite3.Connection, facts: dict[str, Any], task_ids: list[str]) -> int:
    """Mark the first sight of a blocked task, so the next sweep can measure the window (§ 11)."""
    written = 0
    for task_id in task_ids:
        exists = conn.execute(
            "SELECT id FROM event WHERE workflow_id = ? AND kanban_task_id = ? AND type = ? LIMIT 1",
            (facts["workflow_id"], task_id, EVENT_OBSERVED_BLOCKED)).fetchone()
        if exists:
            continue
        events_mod.append_event(
            conn, source=facts["trigger"], type=EVENT_OBSERVED_BLOCKED, source_ref="advisor_sweep",
            ts=facts["now"].isoformat(),
            workflow_id=facts["workflow_id"], kanban_task_id=task_id, board=facts["board"],
            actor=policy_mod.ADVISOR_CALLER,
            payload={"status": "blocked", "first_observed": True},
            honesty=model.Honesty.build(
                evidence=("the board read in this sweep returned this task with status blocked",),
                gaps=["we do not own a status timestamp; the window starts here, at our first "
                      "observation, not at the moment the task actually became blocked"],
                confidence="read"))
        written += 1
    return written


def sweep_one(conn: sqlite3.Connection, workflow_id: str, *, apply: bool = False,
              now: datetime | None = None, index_cache: dict[Any, dict[str, Any]] | None = None,
              cost: dict[str, int] | None = None, trigger: str = "cron") -> dict[str, Any]:
    """One workflow: reconcile first, then every detector, then the writes ``apply`` permits.

    ``apply=True`` writes to our own tables only, and carries the same contract as
    :func:`orchestrator.reconcile.sweep`: the caller must own the write transaction
    (``db.with_write``), so a reconciliation and the items it justifies land atomically.
    :func:`sweep_now` is the version that owns its own transaction.
    """
    now = now or datetime.now(timezone.utc)
    cost = cost if cost is not None else {"board_reads": 0, "our_reads": 0, "our_writes": 0}
    index_cache = index_cache if index_cache is not None else {}
    facts = _facts(conn, workflow_id, now, trigger)
    if not facts["nodes"]:
        return {"workflow_id": workflow_id, "findings": [], "items": [], "proposals": [],
                "observations": 0, "attempts": 0, "mode": facts["mode"], "skipped": "no task nodes"}

    # § 9 restart safety: the board is re-read and the projection rebuilt before we conclude anything.
    recon = reconcile.sweep_workflow(conn, workflow_id, apply=apply, board=facts["board"],
                                     index_cache=index_cache, cost=cost)
    _project(facts, recon)
    facts["events"] = _events_by_type(conn, workflow_id, (
        HOOK_CLAIMED, HOOK_BLOCKED, HOOK_WORKER_EXITED, HOOK_STALE_CLAIM,
        EVENT_OBSERVED_BLOCKED, "kanban.task.completed"))
    facts["budget"] = recovery_budget(conn, workflow_id, limits=facts["limits"])

    findings: list[dict[str, Any]] = list(recon.get("findings") or [])
    blocked_findings, _newly_blocked = detect_blocked_too_long(facts)
    failed_findings, attempts = detect_failed_attempts(facts)
    findings.extend(failed_findings)
    findings.extend(blocked_findings)
    findings.extend(detect_stalled_runs(facts))
    findings.extend(detect_contract_unmet(facts))
    findings.extend(detect_policy_breach(facts))
    findings.extend(detect_silent_degradation(conn, facts))

    items: list[dict[str, Any]] = []
    proposals: list[dict[str, Any]] = []
    tally = {"observations": 0, "attempts": 0}

    if apply:
        # Late import: :mod:`orchestrator.actions` owns the write-transaction conventions, and a
        # module-level import would make the dependency cycle visible at load time for no reason.
        from . import actions  # only open_attention is used: § 12's one door for items

        def write_body(tx: sqlite3.Connection) -> None:
            for attempt in attempts:
                tx.execute(
                    "INSERT INTO attempt (workflow_id, node_id, kanban_task_id, run_id, outcome,"
                    " reason, recovery, evidence, observed_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)",
                    (attempt["workflow_id"], attempt["node_id"], attempt["kanban_task_id"],
                     attempt["run_id"], attempt["outcome"], attempt["reason"],
                     model.canonical_json(attempt["evidence"]), attempt["observed_at"]))
                tally["attempts"] += 1
            tally["observations"] = _record_observations(tx, facts, [
                str(p.get("kanban_task_id")) for p in facts["projection"].values()
                if p.get("kanban_status") == "blocked" and p.get("kanban_task_id")])
            mode_context = (f"mode={facts['mode']}; advisor sweep; recovery budget "
                            f"{facts['budget'].get('used', 0)}/{facts['budget'].get('workflow_cap')}")
            for finding in findings:
                attention_id, opened = actions.open_attention(
                    tx, workflow_id=workflow_id, node_id=finding["node_id"],
                    kanban_task_id=finding["kanban_task_id"], cause_class=finding["cause_class"],
                    problem=finding["problem"], observed_cause=finding["observed_cause"],
                    tried=finding["tried"], options=finding["options"],
                    recommendation=finding["recommendation"], mode_context=mode_context)
                items.append({"id": attention_id, "opened": opened,
                              "cause_class": finding["cause_class"], "node_id": finding["node_id"]})
                if opened:
                    events_mod.append_event(
                        tx, source=facts["trigger"], type=EVENT_ATTENTION_OPENED, source_ref="advisor_sweep",
                        workflow_id=workflow_id, node_id=finding["node_id"],
                        kanban_task_id=finding["kanban_task_id"], board=facts["board"],
                        actor=policy_mod.ADVISOR_CALLER, reason=finding["observed_cause"],
                        payload={"cause_class": finding["cause_class"], "attention_id": attention_id,
                                 "options": finding["options"]})
            # A proposal is tied to an item, not to a sweep. Proposing on every sweep is what a budget
            # that can never be spent produces: with a 15-minute cron job one stuck node writes this
            # event and a policy_decision row 96 times a day, for a decision nobody has been asked to
            # make yet. An audit log has to be readable, and a "decision" recorded without a door that
            # asks is not evidence of a decision. If the person resolves the item and the failure is
            # still there, the next sweep opens a fresh item and proposes once more — that is the loop.
            opened_now = {str(i["node_id"] or "") for i in items if i.get("opened")}
            for finding in findings:
                if finding["cause_class"] != CAUSE_FAILED_ATTEMPT:
                    continue
                allowed = bool(finding["evidence"].get("recovery_allowed"))
                if not opened_now:
                    continue
                decision = policy_mod.check(
                    policy_mod.ACTION_CREATE_RECOVERY, mode=facts["mode"], limits=facts["limits"],
                    caller=policy_mod.ADVISOR_CALLER,
                    context={"retries": int(facts["budget"].get("per_node", {}).get(
                        str(finding["node_id"]), 0)) + 1,
                        "automatic_recoveries": int(facts["budget"].get("used", 0)) + 1})
                unmet = policy_mod.unmet_requires(decision, door=policy_mod.DOOR_TOOL,
                                                  facts={"confirmed": False})
                if unmet:
                    decision = policy_mod.Decision(
                        decision.action, decision.mode, False,
                        f"{decision.reason} — unmet: {', '.join(unmet)}", decision.requires,
                        decision.limits_breached)
                store_mod.record_decision(tx, decision, workflow_id=workflow_id, context={
                    "node_id": finding["node_id"], "kanban_task_id": finding["kanban_task_id"],
                    "cause_class": CAUSE_FAILED_ATTEMPT,
                    "executed_by_advisor": False,
                    "why_not": ("the advisor proposes; the task is created by the user or by an agent "
                                "through orchestrator_create_tasks (§ 10)")})
                if allowed and str(finding["node_id"] or "") in opened_now:
                    events_mod.append_event(
                        tx, source=facts["trigger"], type=EVENT_RECOVERY_PROPOSED, source_ref="advisor_sweep",
                        workflow_id=workflow_id, node_id=finding["node_id"],
                        kanban_task_id=finding["kanban_task_id"], board=facts["board"],
                        actor=policy_mod.ADVISOR_CALLER,
                        payload={"cause_class": CAUSE_FAILED_ATTEMPT, "allowed_by_policy": True,
                                 "executed": False, "recommendation": finding["recommendation"],
                                 "attention_id": next((i["id"] for i in items
                                                       if str(i["node_id"] or "")
                                                       == str(finding["node_id"] or "")), None)})
                    proposals.append({"node_id": finding["node_id"],
                                      "kanban_task_id": finding["kanban_task_id"],
                                      "action": policy_mod.ACTION_CREATE_RECOVERY,
                                      "executed": False})

        write_body(conn)

    return {"workflow_id": workflow_id, "mode": facts["mode"], "board": facts["board"],
            "head_revision": facts["head_revision"], "findings": findings, "items": items,
            "proposals": proposals, "observations": tally["observations"],
            "attempts": tally["attempts"],
            "budget": facts["budget"],
            "reconcile": {"repairs": recon.get("repairs") or [],
                          "nodes": recon.get("nodes"), "bound": recon.get("bound"),
                          "found": recon.get("found"), "missing": recon.get("missing") or [],
                          "gaps": recon.get("gaps") or []}}


def run_sweep(conn: sqlite3.Connection, *, workflow_id: str | None = None, apply: bool = False,
              now: datetime | None = None, trigger: str = "cron", log: bool = True) -> dict[str, Any]:
    """Sweep one workflow, or every workflow with a head revision. Reads unless ``apply``.

    ``trigger`` becomes the events' ``source`` (§ 6), because "the named cron job woke us" and "a
    person pressed look-now" are different facts and the log should not flatten them.

    ``apply=True`` keeps :func:`sweep_one`'s contract: the caller owns the write transaction, and
    the sweep's own cost event lands in the same transaction as the rows it describes.
    """
    now = now or datetime.now(timezone.utc)
    index_cache: dict[Any, dict[str, Any]] = {}
    cost = {"board_reads": 0, "our_reads": 0, "our_writes": 0}
    if workflow_id:
        ids = [workflow_id]
    else:
        ids = [w["id"] for w in store_mod.list_workflows(conn) if w.get("head_revision")]
    results = [sweep_one(conn, wid, apply=apply, now=now, index_cache=index_cache, cost=cost,
                         trigger=trigger) for wid in ids]
    findings = [dict(f, workflow_id=r["workflow_id"]) for r in results for f in r["findings"]]
    proposals = [dict(p, workflow_id=r["workflow_id"]) for r in results for p in r["proposals"]]
    items = [dict(i, workflow_id=r["workflow_id"]) for r in results for i in r["items"]]
    gaps = [
        "tokens, cost and wall-clock are not observable through our read allow-list, so no limit of "
        "those kinds is measured here — only running-task and assignee counts are",
        "blocked age is measured from this plugin's first observation, not from the moment the task "
        "became blocked, because we do not own a status timestamp",
        "a sweep never creates, edits or reassigns tasks; the only thing it may perform is trying a parked step "
        "again, and only where the plan allows it (auto_recover)",
    ]
    if not apply:
        gaps = gaps + ["read-only sweep: nothing was written, so counts below are predictions"]
    summary = {"workflows": len(results), "findings": len(findings),
               "items_opened": sum(1 for i in items if i.get("opened")),
               "items_existing": sum(1 for i in items if not i.get("opened")),
               "proposals": len(proposals), "observations": sum(r["observations"] for r in results),
               "attempts_recorded": sum(r["attempts"] for r in results)}
    out = {"applied": bool(apply), "read_at": now.isoformat(), "workflow_ids": ids,
           "workflows": results, "findings": findings, "items": items, "proposals": proposals,
           "summary": summary, "cost": cost, "gaps": gaps,
           "honesty": model.Honesty.build(
               evidence=("the Reconciler's board read for each workflow",
                         "this plugin's own event log (hooks recorded by the host)",
                         "the preflight rows from the last probe run"),
               gaps=gaps, confidence="read").to_dict()}
    if apply and log:
        log_sweep(conn, out, trigger=trigger)
    return out


def log_sweep(tx: sqlite3.Connection, out: Mapping[str, Any], *, trigger: str) -> None:
    """The sweep's one event: what it cost and what it found — and, once :func:`auto_recover` ran, what it did."""
    events_mod.append_event(
        tx, source=trigger, type=EVENT_SWEEP, source_ref="advisor_sweep",
        board=None, actor=policy_mod.ADVISOR_CALLER,
        payload={"cost": out.get("cost"), "summary": out.get("summary"),
                 "workflow_ids": out.get("workflow_ids"), "apply": True},
        honesty=model.Honesty.build(
            evidence=("one sweep over the workflows listed here",),
            gaps=list(out.get("gaps") or []), confidence="read"))


def sweep_now(*, workflow_id: str | None = None, trigger: str = "ui", recover: bool = True) -> dict[str, Any]:
    """One applying sweep, owning its transaction (§ 15: one writer at a time) — then the recoveries it allows.

    This is what a host-triggered wake-up calls — the named cron job of § 9, or a "look now" request.
    Nothing calls it at plugin load, and it never dispatches: a plugin that installed its own clock
    would be the second scheduler § 9 forbids. The recoveries (:func:`auto_recover`) run *after* the
    sweep's transaction committed: a Kanban call is never made while we hold the database's write lock.
    """
    from . import db as db_mod

    out = db_mod.with_write(lambda tx: run_sweep(tx, workflow_id=workflow_id, apply=True,
                                                  trigger=trigger, log=False))
    if recover:
        out["recoveries"] = auto_recover(out.get("workflow_ids") or [], trigger=trigger)
        out["summary"]["recoveries_performed"] = sum(1 for r in out["recoveries"] if r["performed"])
        out["summary"]["recoveries_held"] = sum(1 for r in out["recoveries"] if not r["performed"])
    # Logged after the recoveries, so "the last check" says what it did, not only what it found.
    db_mod.with_write(lambda tx: log_sweep(tx, out, trigger=trigger))
    return out


def sweep_answer(out: Mapping[str, Any], *, action: str) -> dict[str, Any]:
    """A sweep's result in the shape every write answers in (``ok``, ``action``, ``reason``, ``effect``), with the
    sweep's own fields kept: what was found, what was done, and what was left to a person, in one sentence."""
    summary = dict(out.get("summary") or {})
    recoveries = list(out.get("recoveries") or [])
    performed = sum(1 for r in recoveries if r.get("performed"))
    held = sum(1 for r in recoveries if not r.get("performed"))
    reason = (f"checked {summary.get('workflows', 0)} plan(s): {summary.get('findings', 0)} finding(s), "
              f"{summary.get('items_opened', 0)} new item(s), {performed} step(s) tried again, {held} left to a person")
    return {**out, "ok": True, "action": action, "reason": reason,
            "effect": {"summary": summary, "recoveries": recoveries,
                       "kanban_writes": f"{performed} kanban_unblock call(s)"}}


#: Workflow states in which the advisor may act at all: work is out and nobody stopped it.
_RECOVER_IN = ("running", "blocked")


def auto_recover(workflow_ids: Iterable[str], *, trigger: str) -> list[dict[str, Any]]:
    """Perform the recovery the policy allows, and escalate the rest (§ 11 steps 6-11; A14).

    For every step whose card Hermes' failure breaker parked (blocked, no block kind, or ``transient``): when the
    workflow is not in Manual mode and :func:`recovery_allowance` says the step may get one more automatic
    recovery — the step declares ``max_automatic_retries``, it has not had one for this cause, the plan's cap is
    not spent — the card is tried again through the same door a person uses (``actions.retry_step`` with the
    advisor's origin: policy decision, one op key per recovery, ``kanban_unblock``, counted as
    ``attempt.recovery = 1``, the open item resolved, audited with ``actor = advisor``). Otherwise nothing is
    written to Kanban and the step's Needs Attention item says why the advisor did not act — opened once, not on
    every sweep. A card that waits for an answer, another card or a capability is never retried here.

    One board read per workflow that has bound cards, none for the rest; no model call anywhere.
    """
    from . import actions as actions_mod  # the doors live there; this sweep is their client
    from . import db as db_mod
    from . import kanban_view

    out: list[dict[str, Any]] = []
    for wid in workflow_ids:
        with db_mod.db() as conn:
            wf = store_mod.get_workflow(conn, wid) or {}
            stored = store_mod.get_policy(conn, wid)
            nodes = reconcile.task_nodes(conn, wid)["nodes"]
            bound = reconcile.bindings(conn, wid)
        if str(wf.get("status") or "") not in _RECOVER_IN or not bound:
            continue
        mode = str(stored.get("mode") or policy_mod.MANUAL)
        limits = policy_mod.Limits.from_json(stored.get("limits") or {})
        task_of = {n.id: str((bound.get(n.id) or {}).get("kanban_task_id") or "") for n in nodes}
        snapshot = kanban_view.tasks_snapshot([t for t in task_of.values() if t], board=wf.get("board"))
        cards = snapshot.get("tasks") or {}
        for node in nodes:
            task_id = task_of.get(node.id) or ""
            card = cards.get(task_id) if task_id else None
            if not card or str(card.get("status") or "") != "blocked" or card.get("block_kind") in actions_mod.RETRY_NOT_FOR:
                continue
            with db_mod.db() as conn:
                budget = recovery_budget(conn, wid, limits=limits)
            if mode == policy_mod.MANUAL:
                allowed, why = False, ("Manual mode: the advisor never acts on its own here — a person decides "
                                       "(Needs Attention ▸ Try again)")
            else:
                allowed, why = recovery_allowance(node, budget, CAUSE_FAILED_ATTEMPT, limits)
            row = {"workflow_id": wid, "node_id": node.id, "kanban_task_id": task_id, "action": "retry_step"}
            if allowed:
                done = actions_mod.retry_step(wid, origin=actions_mod.Origin.advisor(trigger=trigger), node_id=node.id)
                out.append(dict(row, performed=bool(done.get("ok")), reason=str(done.get("reason") or "")))
                if done.get("ok"):
                    continue
                why = str(done.get("reason") or why)
            else:
                out.append(dict(row, performed=False, reason=why))
            failures = card.get("consecutive_failures")

            def escalate(tx: sqlite3.Connection, node=node, task_id=task_id, why=why, failures=failures) -> int:
                item_id, opened = actions_mod.open_attention(
                    tx, workflow_id=wid, node_id=node.id, kanban_task_id=task_id, cause_class=CAUSE_FAILED_ATTEMPT,
                    problem=(f"Hermes stopped step {node.title or node.id} (card {task_id}) after repeated failed "
                             f"attempts"),
                    observed_cause=f"card blocked by Hermes' failure breaker (consecutive_failures={failures})",
                    tried=[f"the advisor looked at it during a {trigger} sweep and did not retry it"],
                    options=["Try again — one confirmed click in Needs Attention",
                             "change the step or its bot, then start it again",
                             "allow automatic retries for this step (max_automatic_retries) in the plan"],
                    recommendation=f"the advisor did not retry: {why}",
                    mode_context=f"mode={mode}; automatic recovery")
                if opened:
                    events_mod.append_event(
                        tx, source=trigger, type=EVENT_ATTENTION_OPENED, source_ref="advisor_recovery",
                        workflow_id=wid, node_id=node.id, kanban_task_id=task_id, board=wf.get("board"),
                        actor=policy_mod.ADVISOR_CALLER, reason=why,
                        payload={"cause_class": CAUSE_FAILED_ATTEMPT, "attention_id": item_id, "escalated": True})
                return item_id

            out[-1]["attention_id"] = db_mod.with_write(escalate)
    return out


# -------------------------------------------------------------------------- the cron door (§ 9)

def probe_cron_door() -> dict[str, Any]:
    """Can we even ask Hermes for a named cron job? Report the truth, including the parts we lack.

    ``agent_scheduling_allowed`` is read because it is the host's own gate on scheduling, but it
    governs whether a *cron run* may schedule further jobs — it is not the same question as whether a
    plugin may create one. Both readings are reported separately rather than collapsed into one green.
    """
    out: dict[str, Any] = {"available": False, "ensure_named_job": False,
                           "agent_scheduling_allowed": None, "detail": "", "gaps": []}
    try:
        from cron import plugin_api as cron_api  # allow-listed host import (§ 3)
    except Exception as exc:
        out["detail"] = f"cron.plugin_api is not importable here ({type(exc).__name__}: {exc})"
        out["gaps"] = ["without cron.plugin_api the advisor cannot be put on a clock; it still runs as "
                       "gateway-lifetime reads, which is the Standalone path"]
        return out
    out["available"] = True
    fn = getattr(cron_api, "ensure_named_job", None)
    out["ensure_named_job"] = callable(fn)
    if not out["ensure_named_job"]:
        out["gaps"] = ["cron.plugin_api has no ensure_named_job, so an idempotent-by-name job cannot "
                       "be created; we do not fall back to a non-idempotent scheduler call"]
    allowed = None
    try:
        allowed = bool(cron_api.agent_scheduling_allowed())
    except Exception as exc:
        out["gaps"] = (out["gaps"] or []) + [
            f"cron.plugin_api.agent_scheduling_allowed() raised {type(exc).__name__}, so the host's "
            f"scheduling gate is unknown, not permitted"]
    out["agent_scheduling_allowed"] = allowed
    out["detail"] = (f"cron.plugin_api importable; ensure_named_job={'present' if out['ensure_named_job'] else 'absent'}; "
                     f"agent_scheduling_allowed={allowed}")
    return out


def _flat_row(row: Any) -> list[str]:
    """Flatten a host row to ``field=value`` strings, so redaction cannot swallow it.

    ``events.redact`` keeps scalars and lists and reduces an unknown object to its field names. A
    half-created cron row is exactly the thing an operator needs to find, so it goes out as text.
    """
    items = row.items() if isinstance(row, Mapping) else (getattr(row, "__dict__", None) or [])
    return [f"{key}={value}" for key, value in list(items)[:20]]


def describe_job() -> dict[str, Any]:
    """The exact job we would install, shown before anyone is asked to confirm it (§ 9)."""
    return {"name": ADVISOR_JOB_NAME, "schedule": ADVISOR_JOB_SCHEDULE, "prompt": ADVISOR_JOB_PROMPT,
            "toolsets": ["hermes-orchestrator"],
            "meaning": ("one job, idempotent by name: enabling it twice updates nothing and creates "
                        "nothing. Each run is one agent turn that calls orchestrator_advisor_sweep once: the "
                        "boards are read, items raised, and a stopped step is tried again only where its plan "
                        "allows automatic retries. It is never the plugin's own loop — the plugin never serves "
                        "or schedules by itself (§ 3). A job created by an earlier version keeps its old, "
                        "read-only prompt: remove it in Hermes and turn it on again to get this one."),
            "not_done": ["it does not dispatch, and it does not replace Hermes' dispatcher (§ 9)",
                         "it does not edit a workflow definition (Unattended never does, § 10)",
                         "it does not answer a human's attention reply on their behalf (§ 10)"]}


def enable_job(conn: sqlite3.Connection, *, confirmed: bool, mode: str,
               limits: policy_mod.Limits | None = None, door: str = "ui") -> dict[str, Any]:
    """Ask the host to install the one named advisor job — the user's decision, never the plugin's.

    Nothing here runs at plugin load: § 9 says the Unattended path is one named job that the user
    enables, and a plugin that installs its own clock is exactly the second scheduler § 9 forbids.

    Like every applying entry point here, this writes through the caller's transaction: the caller
    owns it (``db.with_write``), so a refusal and its audit row land in the same commit.
    """
    decision = policy_mod.check(policy_mod.ACTION_SCHEDULE_ADVISOR, mode=mode, limits=limits,
                                caller=policy_mod.USER_CALLER)
    unmet = policy_mod.unmet_requires(decision, door=door, facts={"confirmed": bool(confirmed)})
    if unmet:
        decision = policy_mod.Decision(decision.action, decision.mode, False,
                                       f"{decision.reason} — unmet: {', '.join(unmet)}",
                                       decision.requires, decision.limits_breached)
    workflow_id = "global"
    store_mod.record_decision(conn, decision, workflow_id=workflow_id,
                              context={"confirmed": bool(confirmed), "door": door,
                                       "job": ADVISOR_JOB_NAME})
    if not decision.allowed or unmet:
        events_mod.append_event(conn, source="ui", type=EVENT_JOB_REFUSED, source_ref="enable_job",
                                actor=policy_mod.USER_CALLER, workflow_id=workflow_id,
                                reason=decision.reason,
                                payload={"job": ADVISOR_JOB_NAME, "requires": list(decision.requires),
                                         "unmet": unmet, "job_spec": describe_job()})
        return {"ok": False, "created": False, "decision": decision.to_dict(),
                "job": describe_job(), "gaps": ["no cron job was created"]}

    door_state = probe_cron_door()
    if not door_state["available"] or not door_state["ensure_named_job"]:
        events_mod.append_event(conn, source="ui", type=EVENT_JOB_REFUSED, source_ref="enable_job",
                                actor=policy_mod.USER_CALLER, workflow_id=workflow_id,
                                reason=door_state["detail"],
                                payload={"job": ADVISOR_JOB_NAME, "probe": door_state})
        return {"ok": False, "created": False, "decision": decision.to_dict(),
                "job": describe_job(), "probe": door_state,
                "gaps": door_state["gaps"] or ["the cron door is open but the job API is not"]}

    from cron import plugin_api as cron_api  # verified present by the probe above

    try:
        job = cron_api.ensure_named_job(ADVISOR_JOB_NAME, prompt=ADVISOR_JOB_PROMPT,
                                        schedule=ADVISOR_JOB_SCHEDULE,
                                        enabled_toolsets=["hermes-orchestrator"])
    except Exception as exc:
        # CronSchedulerRegistrationError carries ``.job`` (the row it failed to register); quoting the
        # type and the job id is honest, swallowing the exception is not.
        held = getattr(exc, "job", None)
        events_mod.append_event(conn, source="ui", type=EVENT_JOB_REFUSED, source_ref="enable_job",
                                actor=policy_mod.USER_CALLER, workflow_id=workflow_id,
                                reason=f"{type(exc).__name__}: {exc}",
                                payload={"job": ADVISOR_JOB_NAME,
                                         "registered_row": _flat_row(held)})
        return {"ok": False, "created": False, "decision": decision.to_dict(),
                "job": describe_job(), "probe": door_state,
                "gaps": [f"{type(exc).__name__} from ensure_named_job: {exc}",
                         "the plugin keeps running as gateway-lifetime reads; nothing was half-created"]}

    created = bool(job.get("created")) if isinstance(job, dict) else None
    events_mod.append_event(conn, source="ui", type=EVENT_JOB_ENABLED, source_ref="enable_job",
                            actor=policy_mod.USER_CALLER, workflow_id=workflow_id,
                            payload={"job": ADVISOR_JOB_NAME, "created": created,
                                     "job_id": job.get("id") if isinstance(job, dict) else None,
                                     "schedule": ADVISOR_JOB_SCHEDULE})
    return {"ok": True, "created": created, "decision": decision.to_dict(), "job": describe_job(),
            "job_row": job, "probe": door_state, "gaps": [
                "ensure_named_job does not update the prompt or schedule of a job that already "
                "exists, so an existing job keeps whatever it was created with"]}
