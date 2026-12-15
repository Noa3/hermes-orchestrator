"""The Reconciler: one fresh read of Kanban before anything is concluded (ARCHITECTURE.md § 4, § 7, § 8, § 9).

Kanban is the truth about tasks; our database is the truth about *our* mapping onto it. Between the two
sits this module. It answers one question — *for each task node in the head revision, what does Kanban
say right now?* — and writes back only the two things it owns:

* ``node_task_binding`` repair. A create whose reply we lost is not a lost task: the create-intent
  row (§ 7) recorded the deterministic title, so a single exact title match on the board is enough to
  bind instead of creating a duplicate. Ambiguity is never resolved by guessing — it becomes a finding.
* ``projection`` refresh (§ 8). Each node gets a derived state, the lease label, and the ``basis`` that
  says whether this came from a read or from an inference. That column is what lets the UI colour a
  transition differently when no event explains it.

It writes nothing to Kanban, claims nothing, dispatches nothing (I2, I3). ``sweep(apply=False)`` is a
pure read and is what the Advisor runs first: § 9 requires the Reconciler to read Kanban *before* the
Advisor acts, so a state we already repaired is never proposed as a problem.

What this module cannot see is stated in ``honesty.gaps`` rather than assumed away: our column
allow-list excludes ``tasks.body`` on purpose (``kanban_view.EXCLUDED_COLUMNS``), so the reconciliation
marker written into the task body is *not* readable here — the re-bind rests on the intent's recorded
title, and the finding says so.
"""

from __future__ import annotations

import json
import sqlite3
from typing import Any, Iterable

from . import kanban_view, store
from . import model
from .model import Honesty

# Verified against the host, not assumed: the status column under the default workflow is exactly
# these nine values (``hermes_cli/kanban_workflow.py:114-127`` for the columns, ``:142`` for
# ``DEFAULT_STATUSES = frozenset(DEFAULT_WORKFLOW.keys()) | {ARCHIVED}``).
KANBAN_STATUSES: tuple[str, ...] = (
    "triage", "todo", "scheduled", "ready", "running", "blocked", "review", "done", "archived",
)

# ``hermes_cli/kanban_db_dispatch.py:38`` — ``DEFAULT_FAILURE_LIMIT = 2``. We align to it (§ 11) and
# never raise it; a plugin that out-retries the native breaker is a second scheduler in disguise.
FAILURE_LIMIT = 2

# Cause classes for what only the Reconciler can see (§ 11, row "Unbound node / orphan task").
CAUSE_TASK_GONE = "task_gone"
CAUSE_UNBOUND_NODE = "unbound_node"
CAUSE_INTENT_NOT_LANDED = "intent_not_landed"
CAUSE_INTENT_AMBIGUOUS = "intent_ambiguous"
CAUSE_ORPHAN_TASK = "orphan_task"
CAUSE_DEPENDENCY_DRIFT = "dependency_drift"
# § 11, row "Silent degradation": when the board cannot be opened, the honest output is that sentence —
# not a list of twelve nodes that merely look like their tasks vanished.
CAUSE_BOARD_UNREACHABLE = "board_unreachable"

#: The one gap ``kanban_view`` adds on a *successful* read. Anything else in ``gaps`` is a real failure.
_BENIGN_BOARD_GAP = "state is a read, not a subscription; the next render reads again"

_INTENT_OPEN = ("planned", "created")

# § 8 node machine, as a total function over the nine real statuses plus our contract on top.
_STATUS_STATE = {
    "triage": "planned", "todo": "planned", "scheduled": "planned",
    "ready": "ready", "running": "running", "blocked": "blocked",
    "review": "review", "done": "done",
    # Kanban has no ``cancelled`` column; ``archived`` is the only terminal non-success it offers, so
    # our contract outcome for it is ``cancelled`` and the basis says we inferred that.
    "archived": "cancelled",
}


#: How a run ends when the WORKER ended it (kanban_db.py: block, complete, review, schedule). Any other recorded
#: outcome — ``gave_up``, ``timed_out``, ``crashed``, ``spawn_failed``, ``stale``, ``reclaimed`` — is the host's.
WORKER_OUTCOMES = ("blocked", "completed", "review_requested", "changes_requested", "scheduled")


def _ended_by_host(task: dict[str, Any]) -> bool:
    """Whether the card's latest run was ended by Hermes rather than by its worker (needs the run record)."""
    outcome = (task.get("run") or {}).get("outcome")
    return bool(outcome) and str(outcome) not in WORKER_OUTCOMES


def derive(task: dict[str, Any] | None, *, open_attention: bool = False
           ) -> tuple[str | None, str | None, str]:
    """Derive ``(state, lease_state, basis)`` for one task as read, per § 8.

    ``basis`` is ``read`` when Kanban's own column decided it and ``inferred`` when our contract did —
    an open attention item or the failure counter. Nothing here pretends a projection is an event.
    """
    if task is None:
        return None, None, "read"
    status = str(task.get("status") or "")
    lease = str((task.get("lease") or {}).get("state") or "none")
    state = _STATUS_STATE.get(status)
    if state is None:
        # An unknown column value means the board's workflow is not the default one. Say so rather
        # than mapping it onto the nearest familiar word.
        return "unknown", lease, "inferred"
    basis = "read"
    failures = int(task.get("consecutive_failures") or 0)
    if state not in ("done", "cancelled") and failures >= FAILURE_LIMIT:
        # The native breaker has tripped (§ 11 "Failed attempt"); that is our ``failed`` outcome.
        state, basis = "failed", "inferred"
    elif state == "blocked" and failures and task.get("block_kind") is None and _ended_by_host(task):
        # A15: Hermes gave up on the card below the breaker count — a force-trip on its own bounded policy
        # (timeout, iteration budget) parks it at one failure. Blocked, no kind, and the last run ended by the
        # host, not by the worker's own block: a failure, not a wait.
        state, basis = "failed", "inferred"
    if open_attention and state not in ("done", "cancelled", "failed"):
        state, basis = "blocked", "inferred"
    return state, lease, basis


def task_nodes(conn: sqlite3.Connection, workflow_id: str) -> dict[str, Any]:
    """The task-bearing nodes of the head revision, or ``{"nodes": []}`` when there is no revision."""
    head = store.head_revision(conn, workflow_id)
    if head <= 0:
        return {"nodes": [], "head_revision": 0, "content_hash": None,
                "graph": model.Graph((), ())}
    row = conn.execute(
        "SELECT graph, content_hash FROM workflow_revision WHERE workflow_id = ? AND revision = ?",
        (workflow_id, head)).fetchone()
    if row is None:
        return {"nodes": [], "head_revision": head, "content_hash": None,
                "graph": model.Graph((), ())}
    try:
        graph = model.Graph.from_dict(json.loads(row["graph"]))
    except (ValueError, TypeError, KeyError):
        return {"nodes": [], "head_revision": head, "content_hash": row["content_hash"],
                "graph": model.Graph((), ()),
                "error": "head revision could not be parsed"}
    return {"nodes": [n for n in graph.nodes if n.type in model.TASK_NODE_TYPES],
            "head_revision": head, "content_hash": row["content_hash"], "graph": graph}


def _bindings(conn: sqlite3.Connection, workflow_id: str) -> dict[str, dict[str, Any]]:
    rows = conn.execute("SELECT * FROM node_task_binding WHERE workflow_id = ?", (workflow_id,)).fetchall()
    return {r["node_id"]: dict(r) for r in rows}


def _open_intents(conn: sqlite3.Connection, workflow_id: str) -> dict[str, dict[str, Any]]:
    placeholders = ", ".join("?" * len(_INTENT_OPEN))
    rows = conn.execute(
        f"SELECT * FROM node_task_intent WHERE workflow_id = ? AND status IN ({placeholders})"
        " ORDER BY created_at ASC", (workflow_id, *_INTENT_OPEN)).fetchall()
    out: dict[str, dict[str, Any]] = {}
    for row in rows:  # newest intent for a node wins; the table is keyed by op_id
        out[row["node_id"]] = dict(row)
    return out


def _open_attention_nodes(conn: sqlite3.Connection, workflow_id: str) -> set[str]:
    rows = conn.execute(
        "SELECT DISTINCT node_id FROM attention WHERE workflow_id = ? AND state = 'open'"
        " AND node_id IS NOT NULL", (workflow_id,)).fetchall()
    return {r["node_id"] for r in rows}


def _real_gaps(gaps: Iterable[str | None]) -> list[str]:
    """The gaps that mean something went wrong, not the standing "this is a read" note."""
    return [str(g) for g in gaps if g and str(g) != _BENIGN_BOARD_GAP]


def _title_index(board: str | None, index_cache: dict[Any, dict[str, Any]], cost: dict[str, int]
                 ) -> dict[str, Any]:
    """One bounded board read per board, reused across the nodes and workflows on that board."""
    key = board or ""
    if key not in index_cache:
        listed = kanban_view.task_list(board=board, limit=500)
        by_title: dict[str, list[dict[str, Any]]] = {}
        for task in listed.get("tasks") or []:
            by_title.setdefault(str(task.get("title") or ""), []).append(task)
        cost["board_reads"] += 1
        total, returned = int(listed.get("total") or 0), len(listed.get("tasks") or [])
        gaps = list(listed.get("gaps") or [])
        entry: dict[str, Any] = {"by_title": by_title, "gaps": gaps, "total": total,
                                 "returned": returned, "unreadable": bool(_real_gaps(gaps))}
        if not entry["unreadable"] and returned < total:
            entry["gaps"] = gaps + [f"the board listing covered {returned} of {total} tasks, so an "
                                    f"unmatched title may exist beyond the page we read"]
        index_cache[key] = entry
    return index_cache[key]


_EMPTY_INDEX: dict[str, Any] = {"by_title": {}, "gaps": [], "total": 0, "returned": 0,
                                "unreadable": False}


def _finding(*, cause_class: str, node_id: str | None, kanban_task_id: str | None, problem: str,
             observed_cause: str, tried: Iterable[str] = (), options: Iterable[str] = (),
             recommendation: str, evidence: dict[str, Any]) -> dict[str, Any]:
    return {"cause_class": cause_class, "node_id": node_id, "kanban_task_id": kanban_task_id,
            "problem": problem, "observed_cause": observed_cause, "tried": list(tried),
            "options": list(options), "recommendation": recommendation, "evidence": evidence}


def _upsert_projection(conn: sqlite3.Connection, *, workflow_id: str, node_id: str,
                       kanban_task_id: str | None, kanban_status: str | None, lease_state: str | None,
                       derived_state: str, basis: str, seen_at: str) -> None:
    conn.execute(
        "INSERT INTO projection (workflow_id, node_id, kanban_task_id, kanban_status, lease_state,"
        " derived_state, basis, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        " ON CONFLICT(workflow_id, node_id) DO UPDATE SET kanban_task_id = excluded.kanban_task_id,"
        " kanban_status = excluded.kanban_status, lease_state = excluded.lease_state,"
        " derived_state = excluded.derived_state, basis = excluded.basis, seen_at = excluded.seen_at",
        (workflow_id, node_id, kanban_task_id, kanban_status, lease_state, derived_state, basis, seen_at))


def _repair_binding(conn: sqlite3.Connection, *, workflow_id: str, node_id: str, task_id: str,
                    board: str | None, intent: dict[str, Any], op_id: str) -> None:
    conn.execute(
        "INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id, bound_at)"
        " VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(workflow_id, node_id) DO UPDATE SET"
        " kanban_task_id = excluded.kanban_task_id, board = excluded.board,"
        " op_id = excluded.op_id, bound_at = excluded.bound_at",
        (workflow_id, node_id, task_id, board, op_id, model.utc_now()))
    conn.execute("UPDATE node_task_intent SET status = 'bound', kanban_task_id = ?, updated_at = ?"
                 " WHERE op_id = ?", (task_id, model.utc_now(), intent["op_id"]))


def bindings(conn: sqlite3.Connection, workflow_id: str) -> dict[str, dict[str, Any]]:
    """The current node → task bindings of one workflow, public for the Advisor (§ 5 C9)."""
    return _bindings(conn, workflow_id)


def record_projections(conn: sqlite3.Connection, workflow_id: str, rows: Iterable[dict[str, Any]]) -> int:
    """Write projection rows a caller has just read from the board, inside the caller's transaction.

    For a confirmed write that decides on the board's state (``complete_workflow``): what it read becomes
    what we recorded, so the next read and the decision agree. Returns how many rows were written.
    """
    written = 0
    for row in rows:
        _upsert_projection(conn, workflow_id=workflow_id, node_id=str(row["node_id"]),
                           kanban_task_id=row.get("kanban_task_id"), kanban_status=row.get("kanban_status"),
                           lease_state=row.get("lease_state"),
                           derived_state=str(row.get("derived_state") or "unknown"),
                           basis=str(row.get("basis") or "read"), seen_at=str(row.get("seen_at") or ""))
        written += 1
    return written


def sweep_workflow(conn: sqlite3.Connection, workflow_id: str, *, apply: bool = False,
                   board: str | None = None, index_cache: dict[Any, dict[str, Any]] | None = None,
                   cost: dict[str, int] | None = None) -> dict[str, Any]:
    """Reconcile one workflow against its board. Findings only; ``apply`` also repairs and projects."""
    cost = cost if cost is not None else {"board_reads": 0, "our_queries": 0}
    index_cache = index_cache if index_cache is not None else {}
    wf = store.get_workflow(conn, workflow_id)
    if wf is None:
        # Same key set as a real sweep, plus the error. A caller that indexes ``repairs`` must never
        # get a KeyError because a workflow id was mistyped — that is how a typo turns into a 500.
        return {"workflow_id": workflow_id, "error": f"workflow {workflow_id} does not exist",
                "board": board, "head_revision": 0, "nodes": 0, "bound": 0, "found": 0,
                "missing": [], "found_tasks": [], "repairs": [], "projections": [], "findings": [],
                "read_at": model.utc_now(), "gaps": [f"workflow {workflow_id} is unknown to this plugin"],
                "applied": False}
    board = board or wf.get("board")
    nodes_info = task_nodes(conn, workflow_id)
    nodes = nodes_info["nodes"]
    bindings = _bindings(conn, workflow_id)
    intents = _open_intents(conn, workflow_id)
    attention_nodes = _open_attention_nodes(conn, workflow_id)

    bound_ids = sorted({b["kanban_task_id"] for b in bindings.values()})
    index = _title_index(board, index_cache, cost) if nodes else dict(_EMPTY_INDEX)
    snapshot = (kanban_view.tasks_snapshot(bound_ids, board=board) if bound_ids
                else {"tasks": {}, "found": [], "missing": [], "read_at": model.utc_now(), "gaps": []})
    cost["board_reads"] += 1 if bound_ids else 0
    tasks: dict[str, Any] = snapshot.get("tasks") or {}
    read_at = str(snapshot.get("read_at") or model.utc_now())
    snapshot_failures = _real_gaps(snapshot.get("gaps") or [])
    gaps = sorted(set(snapshot_failures) | set(_real_gaps(index["gaps"])))

    findings: list[dict[str, Any]] = []
    repairs: list[dict[str, Any]] = []
    projections: list[dict[str, Any]] = []

    # A board we cannot open tells us nothing about the tasks on it. Say that once, here, instead of
    # reporting twelve nodes as twelve vanished tasks (§ 11, row "Silent degradation").
    board_down = bool(index["unreadable"] or snapshot_failures)

    # The plan's dependency structure is only a claim until it is compared with the board's own links.
    # Kanban gates a card on `task_links`, so an unlink on the board — deliberate, or the result of an
    # archive — silently turns sequential work into parallel work. One extra read-only query per sweep,
    # counted, because the Advisor's cost budget is the reason budgets exist.
    graph = nodes_info.get("graph") or model.Graph((), ())
    board_parents: dict[str, list[str]] = {}
    parents_read_ok = True
    if bound_ids and not board_down:
        links = kanban_view.parents_by_child(bound_ids, board=board)
        cost["board_reads"] += 1
        link_gaps = _real_gaps(links.get("gaps") or [])
        if link_gaps:
            parents_read_ok = False
            gaps = sorted(set(gaps) | set(link_gaps))
        else:
            board_parents = {str(k): [str(t) for t in v]
                             for k, v in (links.get("parents") or {}).items()}

    if board_down and (nodes or bound_ids):
        findings.append(_finding(
            cause_class=CAUSE_BOARD_UNREACHABLE, node_id=None, kanban_task_id=None,
            problem="The board this workflow pins could not be read, so nothing could be reconciled.",
            observed_cause="; ".join(gaps) or "the board read returned nothing usable",
            tried=["kanban_view.task_list", "kanban_view.tasks_snapshot"],
            options=["check the board name and that the Kanban database exists",
                     "re-run the sweep once the board answers"],
            recommendation=("no node state from this sweep is a conclusion: without a board read, "
                            "absence is not evidence that a task was deleted"),
            evidence={"board": board, "bound_tasks": bound_ids, "read_at": read_at}))

    for node in nodes:
        binding = bindings.get(node.id)
        if binding and binding["kanban_task_id"] in tasks:
            task = tasks[binding["kanban_task_id"]]
            state, lease, basis = derive(task, open_attention=node.id in attention_nodes)
            projections.append({"node_id": node.id, "kanban_task_id": task["id"],
                                "kanban_status": task.get("status"), "lease_state": lease,
                                "derived_state": state or "unknown",
                                "basis": basis, "seen_at": read_at})
            if parents_read_ok:
                ancestors = graph.task_ancestors(node.id)
                expected = sorted({bindings[n]["kanban_task_id"] for n in ancestors if n in bindings})
                actual = sorted(board_parents.get(task["id"], []))
                if expected and actual != expected:
                    findings.append(_finding(
                        cause_class=CAUSE_DEPENDENCY_DRIFT, node_id=node.id,
                        kanban_task_id=task["id"],
                        problem="This card is not gated the way the plan gates it.",
                        observed_cause=(f"the plan waits for {expected} through its task ancestors;"
                                        f" the board links it to {actual or 'nothing'}"),
                        tried=["read the plan's task ancestors through its control nodes",
                               "read task_links for the bound task"],
                        options=["link the missing parents on the board (kanban_link) so the gate exists",
                                 "if the board is right, store a revision that describes that order"],
                        recommendation=("a card missing a planned parent can be dispatched before the work"
                                        " it waits for is finished; extra links are informational and"
                                        " never removed by this plugin"),
                        evidence={"plan_ancestors": list(ancestors), "expected_parents": expected,
                                  "board_parents": actual,
                                  "missing_from_board": sorted(set(expected) - set(actual)),
                                  "extra_on_board": sorted(set(actual) - set(expected)),
                                  "board": board, "read_at": read_at}))
            continue
        if binding:
            if board_down:
                projections.append({"node_id": node.id, "kanban_task_id": binding["kanban_task_id"],
                                    "kanban_status": None, "lease_state": None,
                                    "derived_state": "unknown", "basis": "inferred",
                                    "seen_at": read_at})
                continue
            findings.append(_finding(
                cause_class=CAUSE_TASK_GONE, node_id=node.id,
                kanban_task_id=binding["kanban_task_id"],
                problem="A node is bound to a Kanban task that is no longer on the board.",
                observed_cause=(f"binding {binding['op_id']} points at "
                                f"{binding['kanban_task_id']}; the board read did not return it"),
                tried=["read the board for the bound id"],
                options=["re-create the node with orchestrator_create_tasks",
                         "leave the node unbound and edit the revision"],
                recommendation=("the binding is stale, not the task: check whether the task was "
                                "archived or the board changed before creating a replacement"),
                evidence={"board": board, "bound_at": binding.get("bound_at"),
                          "missing": snapshot.get("missing") or [], "read_at": read_at}))
            projections.append({"node_id": node.id, "kanban_task_id": binding["kanban_task_id"],
                                "kanban_status": None, "lease_state": None,
                                "derived_state": "unknown", "basis": "read", "seen_at": read_at})
            continue

        intent = intents.get(node.id)
        if intent is None:
            findings.append(_finding(
                cause_class=CAUSE_UNBOUND_NODE, node_id=node.id, kanban_task_id=None,
                problem="A task node in the head revision has no Kanban task.",
                observed_cause=f"no binding and no create-intent for node {node.id}",
                tried=["read node_task_binding", "read node_task_intent"],
                options=["orchestrator_create_tasks (materialises unbound nodes)",
                         "remove the node from the revision"],
                recommendation="create the task through the plugin so the binding and the marker exist",
                evidence={"head_revision": nodes_info["head_revision"], "board": board,
                          "node_type": node.type}))
            continue

        if board_down:
            # The intent may well have landed; we simply cannot see the board to tell.
            continue
        matches = index["by_title"].get(str(intent["deterministic_title"])[:200], [])
        if len(matches) == 1:
            task = matches[0]
            state, lease, basis = derive(task, open_attention=node.id in attention_nodes)
            repairs.append({"node_id": node.id, "kanban_task_id": task["id"], "op_id": intent["op_id"],
                            "intent_status": intent["status"], "board": board,
                            "matched_title": task.get("title")})
            projections.append({"node_id": node.id, "kanban_task_id": task["id"],
                                "kanban_status": task.get("status"), "lease_state": lease,
                                "derived_state": state or "unknown", "basis": "inferred",
                                "seen_at": read_at})
            continue
        if len(matches) > 1:
            findings.append(_finding(
                cause_class=CAUSE_INTENT_AMBIGUOUS, node_id=node.id, kanban_task_id=None,
                problem="The create-intent matches several tasks, so re-binding would be a guess.",
                observed_cause=(f"{len(matches)} tasks on board {board or 'default'} carry the intent "
                                f"title {intent['deterministic_title']!r}"),
                tried=["matched the intent's deterministic title against the board"],
                options=["bind the intended task by editing the binding row deliberately",
                         "archive the duplicates on the board and re-run reconcile"],
                recommendation=("no automatic re-bind: the marker lives in the task body, which our "
                                "column allow-list does not read, so title equality alone cannot "
                                "single out one task"),
                evidence={"intent_op_id": intent["op_id"],
                          "candidates": [t.get("id") for t in matches], "board": board}))
            continue
        findings.append(_finding(
            cause_class=CAUSE_INTENT_NOT_LANDED, node_id=node.id, kanban_task_id=None,
            problem="A create was claimed and no task with that intent's title exists on the board.",
            observed_cause=(f"intent {intent['op_id']} is status "
                            f"{intent['status']!r}; no exact title match on board {board or 'default'}"),
            tried=["claimed the op", "asked kanban_create", "read the board for the recorded title"],
            options=["retry orchestrator_create_tasks with the same idempotency key",
                     "mark the node unbound and edit the revision"],
            recommendation=("the create did not land, or landed on another board: the intent row keeps "
                            "the op id so a retry cannot double-create"),
            evidence={"intent_op_id": intent["op_id"], "intent_status": intent["status"],
                      "board": board, "marker": intent["marker"]}))

    node_ids = {n.id for n in nodes}
    for binding in bindings.values():
        if binding["node_id"] in node_ids:
            continue
        task = tasks.get(binding["kanban_task_id"])
        findings.append(_finding(
            cause_class=CAUSE_ORPHAN_TASK, node_id=binding["node_id"],
            kanban_task_id=binding["kanban_task_id"],
            problem="A bound Kanban task is no longer part of the head revision.",
            observed_cause=(f"binding for node {binding['node_id']} survives while the head revision "
                            f"({nodes_info['head_revision']}) has no such node"),
            tried=["compared bindings with the head revision's task nodes"],
            options=["let it finish and review it on the board",
                     "re-add the node in a new revision if it is still needed"],
            recommendation=("nothing is deleted here: the task is the host's, the revision is ours, and "
                            "the honest state is 'this task is outside the current plan'"),
            evidence={"board": board, "task_status": (task or {}).get("status"),
                      "bound_at": binding.get("bound_at")}))

    if apply:
        from . import events  # late import: the log writer needs no extra door
        tx = conn
        for repair in repairs:
            intent = intents[repair["node_id"]]
            _repair_binding(tx, workflow_id=workflow_id, node_id=repair["node_id"],
                            task_id=repair["kanban_task_id"], board=repair["board"],
                            intent=intent, op_id=repair["op_id"])
            events.append_event(tx, source="reconciler", type="orchestrator.binding.repaired",
                                source_ref=repair["op_id"], workflow_id=workflow_id,
                                node_id=repair["node_id"], kanban_task_id=repair["kanban_task_id"],
                                board=board, actor="advisor",
                                reason="re-bound from the create-intent title (§ 7); no task was created",
                                payload={"matched_title": repair["matched_title"]},
                                honesty=Honesty.build(
                                    evidence=(f"intent {repair['op_id']}", f"board read {read_at}"),
                                    gaps=["tasks.body is not readable through our column allow-list, "
                                          "so the marker itself was not verified"],
                                    confidence="inferred"))
        for row in projections:
            _upsert_projection(tx, workflow_id=workflow_id, **row)

    return {"workflow_id": workflow_id, "board": board, "head_revision": nodes_info["head_revision"],
            "nodes": len(nodes), "bound": len(bindings), "found": len(snapshot.get("found") or []),
            "missing": list(snapshot.get("missing") or []), "repairs": repairs,
            # The task rows themselves, carried to the Advisor so the breaker counter can be read
            # without paying for a second board query in the same sweep.
            "found_tasks": sorted(tasks.values(), key=lambda t: str(t.get("id") or "")),
            # Same argument as `found_tasks` directly above: `task_links` was read once for the drift
            # check, so the Advisor gets the board's real dependency edges from this return instead of
            # paying for a second query in the same sweep.
            "board_parents": {k: list(v) for k, v in board_parents.items()},
            "parents_read_ok": parents_read_ok,
            "projections": projections, "findings": findings, "read_at": read_at,
            "gaps": gaps, "applied": bool(apply)}


_PROJECTION_FIELDS = ("node_id", "kanban_task_id", "kanban_status", "lease_state", "derived_state", "basis",
                      "seen_at")


def board_projection(conn: sqlite3.Connection, workflow_id: str, *, index_cache: dict[Any, Any] | None = None,
                     cost: dict[str, int] | None = None) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """The stored projection with a fresh, read-only board read laid over it — what the board says *now*.

    The stored rows are written only by an applying sweep: the opt-in advisor job, a confirmed click, or our
    own Kanban hooks. In a real install the dispatcher and the worker run in other processes and profiles,
    so those hooks never see the card move; read alone, the stored rows said "nothing happened" for a card
    the worker had finished (seen live, 0.5.3). So every read that shows state asks the board itself, with
    the Reconciler's own derivation and without writing anything (``sweep_workflow(apply=False)``).

    When the board cannot be read, the stored rows stand, and the second value says so — a stale "done" is
    shown as stale, never upgraded or erased. Returns ``(rows, {"read_at", "gaps"})``; ``read_at`` is
    ``None`` unless the board answered.
    """
    stored = [dict(r) for r in conn.execute(
        "SELECT node_id, kanban_task_id, kanban_status, lease_state, derived_state, basis, seen_at"
        " FROM projection WHERE workflow_id = ? ORDER BY node_id", (workflow_id,)).fetchall()]
    if conn.execute("SELECT 1 FROM node_task_binding WHERE workflow_id = ? LIMIT 1",
                    (workflow_id,)).fetchone() is None:
        return stored, {"read_at": None, "gaps": []}
    swept = sweep_workflow(conn, workflow_id, apply=False, index_cache=index_cache, cost=cost)
    if swept.get("error") or any(f.get("cause_class") == CAUSE_BOARD_UNREACHABLE
                                 for f in swept.get("findings") or []):
        reason = "; ".join(swept.get("gaps") or []) or str(swept.get("error") or "no answer")
        return stored, {"read_at": None,
                        "gaps": [f"the board could not be read just now ({reason}); the states shown are the"
                                 f" last ones recorded"]}
    by_node = {str(r["node_id"]): r for r in stored}
    for row in swept.get("projections") or []:
        by_node[str(row["node_id"])] = {k: row.get(k) for k in _PROJECTION_FIELDS}
    return [by_node[k] for k in sorted(by_node)], {"read_at": swept.get("read_at"), "gaps": []}


def sweep(conn: sqlite3.Connection, *, workflow_id: str | None = None, apply: bool = False,
          board: str | None = None) -> dict[str, Any]:
    """Reconcile one workflow, or every workflow that has a head revision.

    Cheap by construction: one bounded board read per board, one snapshot for the bound ids, and no
    per-node board query. The counts come back in ``cost`` because a sweep that reads the world has to
    say what it read (§ 10: every Advisor sweep logs its own cost). ``apply=True`` writes to our own
    database, so the caller owns the transaction (``db.write_tx``).
    """
    cost = {"board_reads": 0}
    index_cache: dict[Any, dict[str, Any]] = {}
    if workflow_id:
        ids = [workflow_id]
    else:
        ids = [w["id"] for w in store.list_workflows(conn, limit=50) if w.get("head_revision")]
    results = [sweep_workflow(conn, wid, apply=apply, board=board, index_cache=index_cache, cost=cost)
               for wid in ids]
    findings = [dict(f, workflow_id=r["workflow_id"]) for r in results for f in r["findings"]]
    repairs = [dict(r, workflow_id=wid) for wid, r in zip(ids, results) for r in r["repairs"]]
    gaps = sorted({g for r in results for g in r.get("gaps") or []}
                  | {g for entry in index_cache.values() for g in _real_gaps(entry.get("gaps") or [])})
    return {
        "workflows": results, "workflow_ids": ids, "findings": findings, "repairs": repairs,
        # A mistyped id is reported, not swallowed: the view turns this into a 404.
        "errors": [r["error"] for r in results if r.get("error")],
        "counts": {
            "workflows": len(ids),
            "nodes": sum(r["nodes"] for r in results),
            "bound": sum(r["bound"] for r in results),
            "repaired": len(repairs),
            "findings": len(findings),
        },
        "applied": bool(apply),
        "cost": {"board_reads": cost["board_reads"],
                 "board_listings": len(index_cache),
                 "tasks_snapshot": sum(1 for r in results if r["bound"])},
        "read_at": max((r["read_at"] for r in results), default=model.utc_now()),
        "gaps": gaps,
        "honesty": Honesty.build(
            evidence=("our database (node_task_binding, node_task_intent, workflow_revision)",
                      "kanban_view.tasks_snapshot / task_list, read-only"),
            gaps=tuple(gaps) + ("tasks.body is excluded by kanban_view.EXCLUDED_COLUMNS, so a "
                                "re-bind is grounded on the intent's deterministic title, not on "
                                "the marker text",
                                "the board listing is capped at 500 tasks; beyond that a missing "
                                "match means 'not in the page we read'"),
            confidence="read").to_dict(),
    }
