"""Read models. One implementation, three doors.

The agent tools, the plugin RPC methods and the HTTP routes all answer from the same functions here, so
a workflow cannot look different depending on who asked (ARCHITECTURE.md § 2, I3: state is derived, not
duplicated). Every builder is side-effect free unless explicitly asked to persist, and every one returns
``{"ok": false, "error": ...}`` rather than raising, because the caller may be a browser pane, an agent,
or the desktop half — none of which should see a stack trace.
"""

from __future__ import annotations

import json
from typing import Any, Iterable, Mapping

from . import advisor as advisor_mod
from . import db as db_mod
from . import events as events_mod
from . import kanban_view
from . import lifecycle as lifecycle_mod
from . import model
from . import policy as policy_mod
from . import reconcile as reconcile_mod
from . import preflight as preflight_mod
from . import registry as registry_mod
from . import store as store_mod
from . import validate as validate_mod
from .version import (PLUGIN_ID, RPC_ATTENTION_REPLY, RPC_PAUSE, TOOL_REPLY_ATTENTION,
                      VERSION)


def _fail(exc: BaseException, *, gap: str) -> dict[str, Any]:
    return {"ok": False, "error": f"{type(exc).__name__}: {exc}", "gaps": [gap],
            "plugin_version": VERSION}


# --- status -------------------------------------------------------------------

def _bindings(conn, workflow_id: str) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(
        "SELECT node_id, kanban_task_id, board, bound_at FROM node_task_binding"
        " WHERE workflow_id = ? ORDER BY node_id", (workflow_id,)).fetchall()]


def _task_nodes(graph_json: str | None) -> list[str]:
    """The work nodes of a stored revision's canonical graph (control nodes have no card)."""
    if not graph_json:
        return []
    try:
        graph = json.loads(graph_json)
    except (TypeError, ValueError):
        return []
    return [str(n.get("id")) for n in graph.get("nodes") or []
            if isinstance(n, dict) and n.get("type") in model.TASK_NODE_TYPES]


def _verification(board: Any, bindings: list[dict[str, Any]],
                  projection: list[dict[str, Any]]) -> dict[str, Any]:
    """Where a person goes to check what this workflow produced, using only columns we may read.

    The end of a run is a question about content: did the work happen, and where is it now. The answer the
    user wants lives in ``tasks.result``, ``tasks.body`` and ``tasks.workspace_path`` — columns this plugin
    never reads (`kanban_view.EXCLUDED_COLUMNS`), because a worker's output belongs to the profile that
    produced it (§ 2). So the honest offer is the pointer the host itself recorded: which assignee did the
    card, when the host says it finished, and the branch or workspace kind it worked in. The block names
    both lists instead of paraphrasing them, so a change to the allow-list shows up here.
    """
    ids = sorted({str(b["kanban_task_id"]) for b in bindings if b.get("kanban_task_id")})
    if ids:
        snapshot = kanban_view.tasks_snapshot(ids, board=str(board) if board else None)
    else:
        snapshot = {"tasks": {}, "missing": [], "gaps": [], "read_at": None}
    by_task = {str(r.get("kanban_task_id")): r for r in projection if r.get("kanban_task_id")}
    items = []
    for b in bindings:
        task_id = str(b.get("kanban_task_id") or "")
        task = snapshot["tasks"].get(task_id) or {}
        kind = str(task.get("workspace_kind") or "")
        branch = str(task.get("branch_name") or "")
        if branch:
            where = f"the host recorded branch {branch!r} (workspace_kind {kind or 'unrecorded'})"
        elif kind == "scratch":
            # The host's own default for a card nobody provisioned a checkout for: there is no branch to
            # review, so saying "no branch" alone would leave a person looking for one.
            where = ("the host recorded a scratch workspace: there is no branch to review, and the "
                     "output lives where the worker left it")
        elif kind:
            where = f"the host recorded workspace_kind {kind!r} and no branch"
        else:
            where = "the host recorded no branch and no workspace kind for this card"
        completed = model.host_timestamp(task.get("completed_at"))
        started = model.host_timestamp(task.get("started_at"))  # set at the first claim and kept (kanban_db COALESCE)
        items.append({
            "node_id": b["node_id"],
            "kanban_task_id": task_id or None,
            "board_status": task.get("status"),
            # Which kind of stopped, in the host's own word (needs_input, dependency, capability, transient; none when
            # Hermes' failure path parked it) — what the card says when it waits, instead of a bare "blocked".
            "block_kind": task.get("block_kind"),
            "derived_state": by_task.get(task_id, {}).get("derived_state"),
            "assignee": task.get("assignee"),
            # Both forms, because the board's unit is epoch seconds and a pane that prints that number
            # tells the user nothing (`model.host_timestamp`); the raw value stays so nothing is hidden.
            "completed_at": completed.isoformat(timespec="seconds") if completed else None,
            "completed_at_raw": task.get("completed_at"),
            "started_at": started.isoformat(timespec="seconds") if started else None,
            "started_at_raw": task.get("started_at"),
            "workspace_kind": kind or None,
            "branch_name": branch or None,
            "bound_at": b.get("bound_at"),
            # The card's CURRENT run as the board records it (kanban_view._current_runs): status, attempt,
            # heartbeat and the worker's session id — no content, no path, no pid.
            "run": task.get("run"),
            "where_to_check": where + "; open the card in Hermes to read what the worker wrote — this"
                                      " plugin does not read result, body or workspace_path",
        })
    return {
        "items": items,
        "board": board,
        "read_at": snapshot.get("read_at"),
        "missing_tasks": sorted(snapshot.get("missing") or []),
        "gaps": list(snapshot.get("gaps") or []) + list(snapshot.get("run_gaps") or []),
        "columns_read": list(kanban_view.TASK_COLUMNS),
        "columns_never_read": list(kanban_view.EXCLUDED_COLUMNS),
        "basis": "a fresh read of exactly the columns named in columns_read, from the board pinned to"
                 " this workflow; the worker's own summary is not among them",
    }


def _progress(projection: list[dict[str, Any]], *, board_read_at: str | None = None) -> dict[str, Any]:
    """Where the work actually got to, read from the projection — fresh from the board when it answered.

    This exists because ``workflow.status`` is a **control** state — draft, running, paused — and nothing
    in this product ever sets it to ``completed`` or ``abandoned`` (REQUIREMENTS.md A16). Without this
    block a workflow whose every card is finished reads exactly like one that has not started, which is
    the opposite of what § 8's node machine was built to tell a person.

    Derived, never asserted: ``basis`` says where the numbers came from and ``seen_at`` when, so a
    projection that predates a board change reads as stale instead of as truth.
    """
    counts: dict[str, int] = {}
    seen_at = ""
    for row in projection:
        state = str(row.get("derived_state") or "unknown")
        counts[state] = counts.get(state, 0) + 1
        if str(row.get("seen_at") or "") > seen_at:
            seen_at = str(row.get("seen_at") or "")
    projected = len(projection)
    done = counts.get("done", 0)
    return {
        "projected_nodes": projected,
        "states": counts,
        "done": done,
        # Both parts have to hold: something was projected, and every projection is `done` — which also
        # excludes the `unknown` the Reconciler writes when it could not read the task at all.
        "all_done": bool(projected) and done == projected,
        "cancelled_or_failed": counts.get("cancelled", 0) + counts.get("failed", 0),
        "seen_at": seen_at or None,
        "basis": (f"a read-only board read at {board_read_at}, laid over the recorded projection"
                  if board_read_at else
                  "the projection the last sweep wrote; a board change since then is not in these "
                  "numbers — this is a read, not a subscription"),
    }


def status(workflow_id: str | None = None, *, include_preflight: bool = False,
           ctx: Any = None) -> dict[str, Any]:
    """Workflows, their mode, event totals, and a fresh read of the bound Kanban tasks."""
    try:
        with db_mod.db() as conn:
            if workflow_id:
                one = store_mod.get_workflow(conn, workflow_id)
                rows, missing = ([one] if one else []), ([] if one else [workflow_id])
            else:
                rows, missing = store_mod.list_workflows(conn), []
            payloads = []
            board_cache: dict[Any, Any] = {}
            read_cost = {"board_reads": 0, "our_queries": 0}
            live_gaps: list[str] = []
            for row in rows:
                wid = row["id"]
                head_row = conn.execute(
                    "SELECT revision, content_hash, created_at, created_by FROM workflow_revision"
                    " WHERE workflow_id = ? ORDER BY revision DESC LIMIT 1", (wid,)).fetchone()
                projection_rows, live = reconcile_mod.board_projection(conn, wid, index_cache=board_cache, cost=read_cost)
                live_gaps += live["gaps"]
                bindings_now = _bindings(conn, wid)
                progress_now = _progress(projection_rows, board_read_at=live["read_at"])
                head_graph = conn.execute(
                    "SELECT graph FROM workflow_revision WHERE workflow_id = ? ORDER BY revision DESC LIMIT 1",
                    (wid,)).fetchone()
                # The project the plan belongs to (the first it was linked to), named for the header.
                project_row = conn.execute(
                    "SELECT p.project_id AS id, p.name FROM project_workflow l JOIN project p ON p.project_id = l.project_id"
                    " WHERE l.workflow_id = ? ORDER BY l.linked_at LIMIT 1", (wid,)).fetchone()
                payloads.append({
                    "workflow_id": wid,
                    "key": row.get("key"),
                    "title": row.get("title"),
                    "board": row.get("board"),
                    "status": row.get("status"),
                    "updated_at": row.get("updated_at"),
                    "head": dict(head_row) if head_row else None,
                    "policy": {k: store_mod.get_policy(conn, wid)[k]
                               for k in ("mode", "unattended", "source", "limits")},
                    "events": events_mod.counts(conn, workflow_id=wid),
                    "bindings": bindings_now,
                    "projection": projection_rows,
                    "attention": _attention_counts(conn, wid),
                    "progress": progress_now,
                    "project": {"id": project_row["id"], "name": project_row["name"]} if project_row else None,
                    # What a person should see, derived from the stored control state and this read; never
                    # stored (lifecycle.py says which states are which).
                    "lifecycle": lifecycle_mod.derive(
                        row.get("status"), states=progress_now["states"],
                        task_nodes=_task_nodes(head_graph["graph"] if head_graph else None),
                        bound_nodes=[b["node_id"] for b in bindings_now],
                        board_read=bool(live["read_at"]) or bool(projection_rows)),
                })
            totals = events_mod.counts(conn)
            cursor = events_mod.latest(conn)
            attention_totals = _attention_totals(conn)
            from . import actions as actions_mod  # the emergency stop's own counting, one rule for both
            emergency = actions_mod.emergency_counts(conn)
    except Exception as exc:
        return _fail(exc, gap="our own database could not be read; nothing here is inferred")

    task_ids = sorted({b["kanban_task_id"] for w in payloads for b in w["bindings"]
                       if b.get("kanban_task_id")})
    board = kanban_view.tasks_snapshot(task_ids) if task_ids else {
        "tasks": {}, "read_at": None, "gaps": ["no Kanban task is bound yet"]}
    # A worker waiting for a person counts where the person looks first: the header and the Needs Attention tab.
    try:
        with db_mod.db() as conn:
            questions = _worker_questions(conn, [str(w["workflow_id"]) for w in payloads], board["tasks"])
    except Exception:
        questions = []
    for w in payloads:
        w["attention"]["questions"] = sum(1 for q in questions if q["workflow_id"] == w["workflow_id"])
    attention_totals["questions"] = len(questions)
    out: dict[str, Any] = {
        "ok": True,
        "plugin_version": VERSION,
        "workflows": payloads,
        "not_found": missing,
        "event_totals": totals,
        "event_cursor": cursor,
        "attention_totals": attention_totals,
        "emergency": emergency,
        "kanban_now": {"tasks": board["tasks"], "read_at": board.get("read_at"),
                       "gaps": list(board.get("gaps", []))},
        "board_reads": read_cost["board_reads"],
        "honesty": model.Honesty.build(
            evidence=("our own event log, workflow and binding tables",
                      "sqlite read of the board with uri mode=ro"),
            gaps=tuple(board.get("gaps", [])) + tuple(sorted(set(live_gaps))), confidence="observed").to_dict(),
    }
    if include_preflight:
        report = preflight_mod.report(ctx, served_by="views.status")
        out["preflight"] = {"summary": report["summary"], "ready": report["ready"],
                            "problems": [c for c in report["checks"] if c["status"] != preflight_mod.OK]}
    return out


# --- events -------------------------------------------------------------------

def events(after: int = 0, limit: int = events_mod.DEFAULT_PAGE,
           workflow_id: str | None = None, types: list[str] | None = None) -> dict[str, Any]:
    try:
        with db_mod.db() as conn:
            page = events_mod.read_after(conn, after=int(after or 0), limit=int(limit or 0),
                                         workflow_id=workflow_id or None, types=types or None)
    except Exception as exc:
        return _fail(exc, gap="the event log could not be read")
    page["ok"] = True
    page["cursor_semantics"] = "our row id; monotonic, never a clock (§ 6)"
    return page


# --- preflight ----------------------------------------------------------------

def preflight_report(*, persist: bool = False, ctx: Any = None, served_by: str = "api") -> dict[str, Any]:
    report = preflight_mod.report(ctx, served_by=served_by)
    if persist:
        try:
            db_mod.with_write(lambda conn: preflight_mod.save(conn, report))
            report["persisted"] = True
        except Exception as exc:
            report["persisted"] = False
            report["persist_error"] = f"{type(exc).__name__}: {exc}"
    else:
        report["persisted"] = False
    return report


# --- one workflow -------------------------------------------------------------

def workflow_runs(workflow_id: str) -> dict[str, Any]:
    """Every attempt the board recorded for this plan's bound cards, mapped to their nodes and ordered by when
    they began — the replay's source for what happened on the board (REQUIREMENTS 39.2). Times readable and raw
    (the board's unit is epoch seconds). A read: one query on our database, one read-only query on the board."""
    with db_mod.db() as conn:
        row = store_mod.get_workflow(conn, workflow_id)
        if row is None:
            return {"ok": False, "error": f"unknown workflow {workflow_id!r}", "not_found": workflow_id}
        binding_rows = _bindings(conn, workflow_id)
    by_task = {str(b["kanban_task_id"]): str(b["node_id"]) for b in binding_rows if b.get("kanban_task_id")}
    attempts, gaps = kanban_view.card_runs(row.get("board"), list(by_task))
    runs: list[dict[str, Any]] = []
    for task_id, rows in attempts.items():
        for attempt in rows:
            started = model.host_timestamp(attempt["started_at"])
            ended = model.host_timestamp(attempt["ended_at"])
            runs.append({"node_id": by_task[task_id], "kanban_task_id": task_id, "attempt": attempt["attempt"],
                         "status": attempt["status"], "outcome": attempt["outcome"], "profile": attempt["profile"],
                         "started_at": started.isoformat(timespec="seconds") if started else None,
                         "started_at_raw": attempt["started_at"],
                         "ended_at": ended.isoformat(timespec="seconds") if ended else None,
                         "ended_at_raw": attempt["ended_at"], "_order": (attempt["started_at"] or 0, attempt["run_id"])})
    runs.sort(key=lambda r: r.pop("_order"))
    return {"ok": True, "workflow_id": workflow_id, "board": row.get("board"), "runs": runs, "gaps": gaps,
            "basis": "the board's task_runs: one row per attempt, written by Hermes itself; no content is read"}


def workflow_detail(workflow_id: str) -> dict[str, Any]:
    try:
        with db_mod.db() as conn:
            row = store_mod.get_workflow(conn, workflow_id)
            if row is None:
                return {"ok": False, "error": f"unknown workflow {workflow_id!r}", "not_found": workflow_id}
            head = store_mod.head_revision(conn, workflow_id)
            binding_rows = _bindings(conn, workflow_id)
            projection_rows, live = reconcile_mod.board_projection(conn, workflow_id)
            return {
                "ok": True,
                "plugin_version": VERSION,
                "workflow_id": workflow_id,
                "key": row.get("key"),
                "title": row.get("title"),
                "board": row.get("board"),
                "status": row.get("status"),
                "head_revision": head,
                "head_graph": row.get("head_graph"),
                "head_content_hash": (row.get("head_revision") or {}).get("content_hash"),
                "policy": store_mod.get_policy(conn, workflow_id),
                "bindings": binding_rows,
                "projection": projection_rows,
                "progress": _progress(projection_rows, board_read_at=live["read_at"]),
                "projection_gaps": live["gaps"],
                "verification": _verification(row.get("board"), binding_rows, projection_rows),
                # Who a person chose per node, and the history behind it. Kept apart on purpose: the
                # graph says what the plan is, this says whom we picked and whether that pick still
                # speaks for the head revision. `stale` is what the pane must not present as a live
                # choice, because create_tasks will not honour it.
                "assignments": {
                    "active": [
                        {**a, "current": int(a["revision"]) == int(head or 0)}
                        for a in store_mod.list_assignments(conn, workflow_id,
                                                            state=store_mod.CHOICE_ACTIVE)],
                    "superseded": store_mod.list_assignments(
                        conn, workflow_id, state=store_mod.CHOICE_SUPERSEDED)[:20],
                    "note": "an assignment is a choice about a revision, not an edit of the graph; one"
                            " made against an earlier revision is listed but not honoured by"
                            " create_tasks, and no assignment ever rewrites a Kanban task",
                },
                "recent_decisions": store_mod.recent_decisions(conn, workflow_id),
                "events": events_mod.counts(conn, workflow_id=workflow_id),
                "why_agent": _why_agent(conn, workflow_id, row.get("head_graph"), int(head or 0)),
                # A person's verdict on the end result (1.0.0 R9): the latest counts, the history stays.
                "verdict": _verdict(store_mod.verdicts(conn, workflow_id, limit=1)),
                "verdict_history": store_mod.verdicts(conn, workflow_id),
            }
    except Exception as exc:
        return _fail(exc, gap="the workflow could not be read")


def _iso(value: Any) -> str | None:
    return value.isoformat() if value is not None else None


def _verdict(rows: list[dict[str, Any]]) -> dict[str, Any] | None:
    """The latest verdict with what it is: a person's statement, not a fact read from the board."""
    if not rows:
        return None
    return {**rows[0], "basis": "a person's statement on the page about this revision, recorded as said; not a "
                                "check this plugin ran"}


def closing_report(workflow_id: str) -> dict[str, Any]:
    """The closing report (HP.15, 1.0.0 R9), built from records only: the goal, each step with its bot, state,
    acceptance criteria and the board's own times, the recoveries performed, what stays open, and the verdict.
    Nothing is summarised by a model; a value nobody recorded is ``None``, never filled in."""
    try:
        with db_mod.db() as conn:
            row = store_mod.get_workflow(conn, workflow_id)
            if row is None:
                return {"ok": False, "error": f"no workflow {workflow_id!r}"}
            graph = model.Graph.from_dict(row["head_graph"]) if row.get("head_graph") else model.Graph((), ())
            bindings = {str(b["node_id"]): b for b in _bindings(conn, workflow_id)}
            # The states as the board has them now — the stored projection alone said "0 of 1 done" for plans the
            # workers had finished (seen on a real database): it is written only by an applying sweep.
            live_rows, live = reconcile_mod.board_projection(conn, workflow_id)
            projection = {str(p["node_id"]): p for p in live_rows}
            project = conn.execute(
                "SELECT p.project_id, p.name, p.goal FROM project_workflow l JOIN project p ON p.project_id = l.project_id"
                " WHERE l.workflow_id = ? ORDER BY l.linked_at LIMIT 1", (workflow_id,)).fetchone()
            recoveries = int(conn.execute("SELECT COUNT(*) FROM attempt WHERE workflow_id = ? AND recovery = 1",
                                          (workflow_id,)).fetchone()[0])
            open_items = int(conn.execute("SELECT COUNT(*) FROM attention WHERE workflow_id = ? AND state = 'open'",
                                          (workflow_id,)).fetchone()[0])
            verdict = _verdict(store_mod.verdicts(conn, workflow_id, limit=1))
            head = int((row.get("head_revision") or {}).get("revision") or 0)
    except Exception as exc:
        return _fail(exc, gap="the closing report could not read our tables")
    board_rows = {}
    if bindings:
        snap = kanban_view.tasks_snapshot([str(b["kanban_task_id"]) for b in bindings.values()], board=row.get("board"))
        board_rows = snap.get("tasks") or {}
    steps = []
    for node in graph.nodes:
        if not node.is_task:
            continue
        bound = bindings.get(node.id)
        card = board_rows.get(str(bound["kanban_task_id"])) if bound else None
        steps.append({
            "node_id": node.id, "title": node.title or node.id, "phase": node.phase, "assignee": node.assignee,
            "acceptance": list(node.acceptance), "expected_result": node.expected_result,
            "kanban_task_id": bound["kanban_task_id"] if bound else None,
            "state": (projection.get(node.id) or {}).get("derived_state"),
            "started_at": _iso(model.host_timestamp((card or {}).get("started_at"))) if card else None,
            "completed_at": _iso(model.host_timestamp((card or {}).get("completed_at"))) if card else None,
        })
    return {
        "ok": True, "workflow_id": workflow_id, "title": row.get("title"), "revision": head,
        "status": row.get("status"),
        "project": ({"id": project["project_id"], "name": project["name"], "goal": project["goal"]} if project else None),
        "steps": steps,
        "done": sum(1 for s in steps if s["state"] == "done"), "total": len(steps),
        "recoveries": recoveries, "open_items": open_items, "verdict": verdict,
        "states_read_at": live.get("read_at"), "gaps": list(live.get("gaps") or []),
        "basis": "our own records (plan, bindings, attempts, attention, verdicts) and read-only board reads for the "
                 "states and times; the workers' own output is not read — open the cards for it",
    }


def _why_agent(conn, workflow_id: str, head_graph: Any, head: int) -> dict[str, dict[str, Any]]:
    """Per work node: who does it, and on what evidence (1.0.0 R5) — only stored facts, never a guess about a bot.

    ``source`` is ``choice`` (a recorded choice for the head revision, with who made it and when), ``plan`` (the
    plan names the bot), or ``none``. ``role`` is the bot's line in *Settings ▸ What each bot is for*;
    ``allowed`` says whether the allowed list admits it (an empty list admits every bot)."""
    from . import settings as settings_mod

    graph = model.Graph.from_dict(head_graph) if head_graph else model.Graph((), ())
    choices = {str(a["node_id"]): a for a in store_mod.list_assignments(conn, workflow_id, state=store_mod.CHOICE_ACTIVE)
               if int(a.get("revision") or 0) == head}
    project = conn.execute("SELECT project_id FROM project_workflow WHERE workflow_id = ? ORDER BY linked_at LIMIT 1",
                           (workflow_id,)).fetchone()
    roles = dict(settings_mod.roles(settings_mod.value(conn, "agent_roles", str(project[0]) if project else None)))
    allowed = settings_mod.allowed_agents(conn, workflow_id=workflow_id)
    out: dict[str, dict[str, Any]] = {}
    for node in graph.nodes:
        if not node.is_task:
            continue
        choice = choices.get(node.id)
        who = str(choice["assignee"]) if choice else node.assignee
        out[node.id] = {
            "assignee": who,
            "source": "choice" if choice else "plan" if node.assignee else "none",
            "chosen_by": choice.get("chosen_by") if choice else None,
            "chosen_at": choice.get("chosen_at") or choice.get("created_at") if choice else None,
            "revision": int(choice["revision"]) if choice else None,
            "door": choice.get("door") if choice else None,
            "role": roles.get(who) if who else None,
            "allowed": (not allowed) or (who in allowed) if who else None,
            "allowed_list": list(allowed),
        }
    return out


def validate_head(workflow_id: str, *, caller: str = "agent") -> dict[str, Any]:
    """Re-run the Validator over the head revision, with live registry and board probes.

    The report answers two different questions and says which is which. ``ok`` is about the *plan*: can a
    graph like this be a workflow at all. ``policy.would_allow_apply`` is about the *moment*: whether the
    autonomy mode right now, for the caller being asked about, would let someone apply it. A valid plan in
    Manual mode is the ordinary case where the first is true and the second is false, and collapsing those
    into one boolean is how a control centre starts reporting "blocked" for work that is merely waiting for
    a person.

    This function reads and writes nothing, which is what makes it safe behind a GET route
    (`orchestrator/api.py`: handlers are read-only by design). The doors that audit the question being
    asked — the agent tool and the RPC — wrap it in :func:`orchestrator.actions.validate_workflow`, which
    adds one ``policy_decision`` row and no more.
    """
    if caller not in policy_mod.CALLERS:
        return {"ok": False, "bad_request": True,
                "error": f"caller must be one of {list(policy_mod.CALLERS)}, not {caller!r}. It names"
                         f" whose permission is being asked about, and a name we do not have would be"
                         f" answered with a table row that does not exist"}
    if not str(workflow_id or "").strip():
        return {"ok": False, "bad_request": True,
                "error": "workflow_id is required — validate one workflow, not all of them"}
    try:
        with db_mod.db() as conn:
            row = store_mod.get_workflow(conn, workflow_id)
            if row is None:
                return {"ok": False, "unknown_workflow": True,
                        "error": f"unknown workflow {workflow_id!r}"}
            head = store_mod.head_revision(conn, workflow_id)
            rev = conn.execute(
                "SELECT graph, content_hash FROM workflow_revision WHERE workflow_id = ? AND revision = ?",
                (workflow_id, head)).fetchone()
            if rev is None:
                return {"ok": False, "error": f"workflow {workflow_id} has no revision {head}"}
            graph = model.Graph.from_dict(json.loads(rev["graph"]))
            pol = store_mod.get_policy(conn, workflow_id)
            limits = policy_mod.Limits.from_json(pol["limits"])
            bindings = {b["node_id"]: b["kanban_task_id"] for b in _bindings(conn, workflow_id)}
            rows, _live = reconcile_mod.board_projection(conn, workflow_id)  # the board now, read-only
            projection = {p["node_id"]: p["derived_state"] for p in rows}
    except Exception as exc:
        return _fail(exc, gap="the revision could not be read")
    boards, board_gaps = kanban_view.list_boards()
    probe = registry_mod.assignee_probe()
    from . import settings as settings_mod  # Settings ▸ allowed agents for this plan's project (V14)
    with db_mod.db() as conn:
        allowed = settings_mod.allowed_agents(conn, workflow_id=workflow_id)
    report = validate_mod.validate_graph(
        graph, limits=limits, mode=pol["mode"], registry=probe, projection=projection,
        bindings=bindings, boards=boards or None, workflow_board=row.get("board"), caller=caller,
        allowed_assignees=allowed)
    out = report.to_dict()
    out["ok"] = not report.errors
    out["workflow_id"] = workflow_id
    out["revision"] = head
    out["mode"] = pol["mode"]
    out["unattended"] = bool(pol.get("unattended"))
    out["estimate"] = validate_mod.estimate(graph)
    out["gaps"] = sorted(set(list(report.gaps) + list(board_gaps) + list(probe.get("gaps", []))))
    out["title"] = row.get("title")
    out["board"] = row.get("board")
    # The same pure check the write door runs, computed here so the read surface cannot drift from it,
    # then read through the door a person would actually use. A validation is a read: nobody has clicked
    # anything while asking it, so `confirmed` is false by construction and any requirement that needs a
    # click shows up as still owed. `allowed_by_mode` is the table's answer; `would_allow_apply` is the
    # answer to the question the reader has, which is "could this start right now".
    decision = policy_mod.check(policy_mod.ACTION_APPLY_REVISION, mode=pol["mode"], limits=limits,
                               caller=caller)
    owed = policy_mod.unmet_requires(decision, door=policy_mod.DOOR_UI,
                                    facts={"confirmed": False})
    out["policy"] = {"asked_as": caller, "mode": pol["mode"],
                     "allowed_by_mode": bool(decision.allowed),
                     "would_allow_apply": bool(decision.allowed and not owed),
                     "reason": decision.reason, "requires": list(decision.requires),
                     "owed_right_now": owed,
                     "note": "a validation is a read, so no confirmation exists at this moment;"
                             " owed_right_now lists what still has to happen before create_tasks would"
                             " run"}
    return out


# --- policy -------------------------------------------------------------------

def policy_view(mode: str | None = None) -> dict[str, Any]:
    """The policy the engine will actually enforce, rendered for a pane (§ 10)."""
    modes = [mode] if mode else list(policy_mod.MODES)
    try:
        with db_mod.db() as conn:
            rows = conn.execute("SELECT workflow_id, mode, unattended FROM policy").fetchall()
        stored = [dict(r) for r in rows]
    except Exception as exc:
        return _fail(exc, gap="no policy rows are readable")
    table = [row for row in policy_mod.table() if row["mode"] in modes]
    return {
        "ok": True,
        "modes": list(policy_mod.MODES),
        "table": table,
        "default_limits": json.loads(policy_mod.Limits().to_json()),
        # What a person may set on the page, with the bounds the server checks (1.0.0 R10).
        "settable": [{**spec, "default": getattr(policy_mod.Limits(), spec["key"])} for spec in policy_mod.SETTABLE_LIMITS],
        "stored": stored,
        "hard_limits": ["approval prompts are never answered (I5)",
                        "Kanban task state and leases are never written (I2)",
                        "no scheduler of our own (§ 9)"],
        "note": "this table is generated by policy.check(), so the pane cannot drift from the engine",
    }


# --- agent registry (§ 14) ----------------------------------------------------

def agents() -> dict[str, Any]:
    """Who could do the work. Capability from the host's profile list, presence from the board."""
    out = registry_mod.registry()
    out["plugin_version"] = VERSION
    out["honesty"] = model.Honesty.build(
        evidence=("hermes_cli.profiles.list_profiles() for capability",
                  "distinct tasks.assignee read from the board with uri mode=ro"),
        gaps=tuple(out.get("gaps", [])), confidence="observed").to_dict()
    return out


_ACTIVE_STATES = ("claimed", "running")
_WAITING_STATES = ("pending", "ready")
_STUCK_STATES = ("blocked", "failed", "stale")


def _project_progress(conn: Any, workflow_ids: list[str], board_cache: dict[Any, Any] | None = None
                      ) -> dict[str, Any]:
    """How far a project's plans got, for the project card. Deterministic; no model call.

    Planned work is the task-type nodes of each linked plan's *head* revision (a terminal or control node
    is not work). Each is counted by its last observed state from the projection; a node nobody has
    observed yet is ``not_started`` — never "done", and never silently dropped from the denominator.
    ``percent`` is ``None`` when nothing is planned, so an empty project cannot read as "0 % of something".
    """
    planned = done = active = waiting = stuck = not_started = 0
    per_workflow: list[dict[str, Any]] = []
    # One board listing per board for everything this read covers: the caller passes one cache for all its
    # projects (40 projects once meant 40 listings — tools/perf_check.py).
    board_cache = {} if board_cache is None else board_cache
    for wid in workflow_ids:
        wf = store_mod.get_workflow(conn, wid)
        head = conn.execute("SELECT revision, graph FROM workflow_revision WHERE workflow_id = ?"
                            " ORDER BY revision DESC LIMIT 1", (wid,)).fetchone()
        task_ids: list[str] = []
        if head is not None:
            try:
                nodes = json.loads(head["graph"]).get("nodes", [])
            except (TypeError, ValueError):
                nodes = []
            task_ids = [str(n.get("id")) for n in nodes
                        if isinstance(n, dict) and n.get("type") in model.TASK_NODE_TYPES]
        seen = {str(r["node_id"]): str(r.get("derived_state") or "")
                for r in reconcile_mod.board_projection(conn, wid, index_cache=board_cache)[0]}
        wf_done = 0
        for node_id in task_ids:
            state = seen.get(node_id)
            if state is None:
                not_started += 1
            elif state == model.DONE_STATE:
                done += 1
                wf_done += 1
            elif state in _ACTIVE_STATES:
                active += 1
            elif state in _WAITING_STATES:
                waiting += 1
            elif state in _STUCK_STATES:
                stuck += 1
            else:
                not_started += 1
        planned += len(task_ids)
        per_workflow.append({"workflow_id": wid, "title": (wf or {}).get("title"),
                             "status": (wf or {}).get("status"),
                             "revision": int(head["revision"]) if head is not None else None,
                             "planned": len(task_ids), "done": wf_done})
    return {"planned": planned, "done": done, "active": active, "waiting": waiting, "stuck": stuck,
            "not_started": not_started,
            "percent": (done * 100 // planned) if planned else None,
            "workflows": per_workflow}


# --- projects (§ 38.2) ---------------------------------------------------------

def projects(*, include_archived: bool = False) -> dict[str, Any]:
    """Which projects exist, and how many plans each holds.

    The count is a live GROUP BY rather than a stored column: a denormalised counter that drifts is
    exactly the kind of number a person would later have to distrust, and this read is cheap.
    """
    conn = db_mod.connect()
    try:
        rows = store_mod.list_projects(conn, include_archived=include_archived)
        counts = {str(r["project_id"]): int(r["n"]) for r in conn.execute(
            "SELECT project_id, COUNT(*) AS n FROM project_workflow GROUP BY project_id").fetchall()}
        from . import planning as planning_mod
        runs = planning_mod.latest_runs(conn)
        links: dict[str, list[str]] = {}
        for link in conn.execute("SELECT project_id, workflow_id FROM project_workflow"
                                 " ORDER BY linked_at, workflow_id").fetchall():
            links.setdefault(str(link["project_id"]), []).append(str(link["workflow_id"]))
        shared: dict[Any, Any] = {}
        progress = {str(r["project_id"]): _project_progress(conn, links.get(str(r["project_id"]), []), shared)
                    for r in rows}
    finally:
        conn.close()
    items: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        item["workflow_count"] = counts.get(str(item["project_id"]), 0)
        item["latest_run"] = runs.get(str(item["project_id"]))
        item["progress"] = progress[str(item["project_id"])]
        items.append(item)
    return {
        "ok": True,
        "plugin_version": VERSION,
        "projects": items,
        "honesty": model.Honesty.build(
            evidence=("our own project and project_workflow tables",),
            gaps=(), confidence="observed").to_dict(),
    }


# --- needs attention (§ 12) ---------------------------------------------------

ATTENTION_STATES = ("open", "resolved", "dismissed")


def _attention_counts(conn, workflow_id: str) -> dict[str, int]:
    """How many items a workflow has in each state. Cheap enough to sit inside /status."""
    out = {state: 0 for state in ATTENTION_STATES}
    for row in conn.execute("SELECT state, COUNT(*) AS n FROM attention WHERE workflow_id = ?"
                            " GROUP BY state", (workflow_id,)).fetchall():
        if row["state"] in out:
            out[row["state"]] = int(row["n"])
    return out


def _worker_questions(conn, workflow_ids: Iterable[str], tasks: Mapping[str, Any]) -> list[dict[str, Any]]:
    """Cards of these plans that the board shows blocked as ``needs_input`` — a worker asking a person — and that
    have no open item yet (MASTER_ROADMAP M102-13). Read-only, so every read of Needs Attention and the status can
    show them at once, without a sweep: what the board says now, plus the question the worker's own
    ``kanban_task_blocked`` hook left in our log (absent when the worker ran in a bot without this plugin; the card
    has it then). ``tasks`` is a board read of the bound cards, keyed by id."""
    out: list[dict[str, Any]] = []
    for wid in workflow_ids:
        bindings = _bindings(conn, wid)
        if not bindings:
            continue
        open_nodes = {str(r[0]) for r in conn.execute(
            "SELECT node_id FROM attention WHERE workflow_id = ? AND state = 'open' AND node_id IS NOT NULL", (wid,))}
        row = store_mod.get_workflow(conn, wid) or {}
        graph = model.Graph.from_dict(row["head_graph"]) if row.get("head_graph") else model.Graph((), ())
        titles = {n.id: n.title or n.id for n in graph.nodes}
        for b in bindings:
            task_id = str(b.get("kanban_task_id") or "")
            task = tasks.get(task_id)
            if not task or task.get("status") != "blocked" or task.get("block_kind") != "needs_input":
                continue
            if str(b["node_id"]) in open_nodes:
                continue
            asked = conn.execute(
                "SELECT reason, ts FROM event WHERE type = 'kanban.task.blocked' AND kanban_task_id = ?"
                " ORDER BY id DESC LIMIT 1", (task_id,)).fetchone()
            out.append({
                "workflow_id": wid,
                "workflow_title": row.get("title"),
                "node_id": str(b["node_id"]),
                "step_title": titles.get(str(b["node_id"]), str(b["node_id"])),
                "kanban_task_id": task_id,
                "assignee": task.get("assignee"),
                "question": (str(asked["reason"]) if asked and asked["reason"] else None),
                "asked_at": (str(asked["ts"]) if asked else None),
                "block_recurrences": task.get("block_recurrences"),
                "answer_door": f"plugin.{PLUGIN_ID}.{RPC_ATTENTION_REPLY}",
            })
    return out


def _attention_totals(conn) -> dict[str, int]:
    out = {state: 0 for state in ATTENTION_STATES}
    for row in conn.execute("SELECT state, COUNT(*) AS n FROM attention GROUP BY state").fetchall():
        if row["state"] in out:
            out[row["state"]] = int(row["n"])
    out["workflows_with_open_items"] = int(conn.execute(
        "SELECT COUNT(DISTINCT workflow_id) FROM attention WHERE state = 'open'").fetchone()[0] or 0)
    return out


#: What happens once an item is answered, by its cause (§ 12) — one of a fixed set the pane words, never free text.
#: reply_resumes: the answer goes to the worker as a comment and its card can continue; retry_or_change: try the
#: step again (Try again) or change the step or its bot; unblock_or_change: the card waits on the board — unblock
#: it or change the plan; fix_plan: store a corrected revision, nothing ran; recreate: create the card again or
#: import it; check_board: look at the board, then reconcile; decide: a person decides, nothing follows by itself.
AFTER_ANSWER: dict[str, str] = {
    "needs_input": "reply_resumes",
    "failed_attempt": "retry_or_change", "stalled_run": "retry_or_change", "contract_unmet": "retry_or_change",
    "blocked_too_long": "unblock_or_change", "dependency_drift": "unblock_or_change",
    "apply_refused_by_validator": "fix_plan", "policy_breach": "fix_plan", "unbound_node": "fix_plan",
    "task_gone": "recreate", "intent_not_landed": "recreate", "intent_ambiguous": "check_board",
    "orphan_task": "check_board", "board_unreachable": "check_board", "silent_degradation": "check_board",
    "create_failed": "recreate", "handoff_failed": "retry_or_change",
}


def _after_answer(cause_class: str) -> str:
    """The outcome key for a cause (``create_failed:n1`` counts as ``create_failed``); unknown causes: ``decide``."""
    return AFTER_ANSWER.get(cause_class.split(":", 1)[0], "decide")


def _waiting_steps(rows: list[dict[str, Any]]) -> dict[int, list[dict[str, str]]]:
    """Per item: its own step and every step after it in the head plan that is not done yet — what an answer would
    let move again. Control nodes are passed through, never listed; an item without a step waits for nothing named."""
    out: dict[int, list[dict[str, str]]] = {}
    plans: dict[str, tuple[model.Graph, dict[str, str]]] = {}
    board_cache: dict[Any, Any] = {}
    with db_mod.db() as conn:
        for wid in {str(r.get("workflow_id") or "") for r in rows if r.get("node_id") and r.get("workflow_id")}:
            row = store_mod.get_workflow(conn, wid) or {}
            graph = model.Graph.from_dict(row["head_graph"]) if row.get("head_graph") else model.Graph((), ())
            # What the board says now (our projection table is written only by an applying sweep).
            done = {str(r["node_id"]): str(r.get("derived_state") or "")
                    for r in reconcile_mod.board_projection(conn, wid, index_cache=board_cache)[0]}
            plans[wid] = (graph, done)
    for row in rows:
        node_id = str(row.get("node_id") or "")
        plan = plans.get(str(row.get("workflow_id") or ""))
        if not node_id or plan is None:
            out[int(row["id"])] = []
            continue
        graph, states = plan
        nodes = {n.id: n for n in graph.nodes}
        after: dict[str, list[str]] = {}
        for edge in graph.edges:
            after.setdefault(edge.source, []).append(edge.target)
        seen: list[str] = []
        stack = [node_id]
        while stack:
            current = stack.pop(0)
            if current in seen:
                continue
            seen.append(current)
            stack.extend(after.get(current, []))
        out[int(row["id"])] = [{"node_id": n, "title": nodes[n].title or n} for n in seen
                               if n in nodes and nodes[n].is_task and states.get(n) != "done"]
    return out


def attention(*, workflow_id: str | None = None, state: str = "open",
              limit: int = 60) -> dict[str, Any]:
    """The Needs Attention list, with a fresh read of the task each item points at.

    Two facts decide whether an item can be answered from the pane, and both are reads, not
    assumptions: the item's ``kanban_task_id`` must still exist on the board, and that task must carry
    a ``session_id`` — the column the host writes, and the only evidence in this build that a comment
    reaches a worker at all. An item whose task is gone or has no session is shown as unanswerable
    rather than being offered a reply box that would post into nowhere (§ 12, COMPATIBILITY.md).
    """
    wanted = (state or "open").strip().lower()
    gaps: list[str] = []
    if wanted != "all" and wanted not in ATTENTION_STATES:
        gaps.append(f"state {state!r} is not one of {', '.join(ATTENTION_STATES)} or 'all';"
                    f" showing open items")
        wanted = "open"
    size = max(1, min(int(limit or 60), 200))
    try:
        with db_mod.db() as conn:
            sql = ("SELECT a.*, w.title AS workflow_title, w.board AS workflow_board,"
                   " w.status AS workflow_status FROM attention a"
                   " LEFT JOIN workflow w ON w.id = a.workflow_id")
            args: list[Any] = []
            clauses = []
            if wanted != "all":
                clauses.append("a.state = ?")
                args.append(wanted)
            if workflow_id:
                clauses.append("a.workflow_id = ?")
                args.append(workflow_id)
            if clauses:
                sql += " WHERE " + " AND ".join(clauses)
            sql += " ORDER BY a.created_at DESC LIMIT ?"
            args.append(size)
            rows = [dict(r) for r in conn.execute(sql, args).fetchall()]
            totals = _attention_totals(conn)
    except Exception as exc:
        return _fail(exc, gap="the attention table could not be read; nothing here is inferred")

    for row in rows:
        for key in ("tried", "options"):
            try:
                row[key] = json.loads(row.get(key) or "[]")
            except ValueError:
                row[key] = []
                gaps.append(f"attention item {row.get('id')} has unreadable {key}")

    # One read per board, not per item: items may sit on different boards because each workflow pins
    # its own, and reading the wrong board would report a live task as missing.
    by_board: dict[str, list[str]] = {}
    for row in rows:
        if row.get("kanban_task_id"):
            by_board.setdefault(str(row.get("workflow_board") or ""), []).append(
                str(row["kanban_task_id"]))
    tasks: dict[str, Any] = {}
    read_at: list[str] = []
    for board, ids in by_board.items():
        snap = kanban_view.tasks_snapshot(ids, board=(board or None))
        tasks.update(snap["tasks"])
        if snap.get("read_at"):
            read_at.append(str(snap["read_at"]))
        gaps.extend(snap.get("gaps", []))
    if by_board and "" in by_board:
        gaps.append("at least one workflow has no board recorded, so its task was read from the"
                    " host's current board")

    # Workers asking a person right now (M102-13): read from the board for the bound cards of the plans in view.
    questions: list[dict[str, Any]] = []
    if wanted in ("open", "all"):
        try:
            with db_mod.db() as conn:
                wids = ([workflow_id] if workflow_id else
                        [str(r[0]) for r in conn.execute("SELECT DISTINCT workflow_id FROM node_task_binding")])
                boards_for = {wid: str((store_mod.get_workflow(conn, wid) or {}).get("board") or "")
                              for wid in wids}
                bound = {wid: [str(b["kanban_task_id"]) for b in _bindings(conn, wid) if b.get("kanban_task_id")]
                         for wid in wids}
            seen: dict[str, Any] = {}
            for board_name in sorted(set(boards_for.values())):
                ids = sorted({t for wid, ts in bound.items() if boards_for[wid] == board_name for t in ts})
                if ids:
                    snap = kanban_view.tasks_snapshot(ids, board=(board_name or None))
                    seen.update(snap["tasks"])
                    gaps.extend(snap.get("gaps", []))
                    if snap.get("read_at"):
                        read_at.append(str(snap["read_at"]))
            with db_mod.db() as conn:
                questions = _worker_questions(conn, wids, seen)
        except Exception as exc:
            gaps.append(f"workers' questions could not be read from the board ({type(exc).__name__})")
    totals["questions"] = len(questions)

    waiting = _waiting_steps(rows)
    items = []
    for row in rows:
        task = tasks.get(str(row.get("kanban_task_id") or ""))
        session_id = str((task or {}).get("session_id") or "")
        items.append({
            **row,
            # § 12: which steps wait on this item, and what happens once it is answered.
            "waiting_steps": waiting.get(int(row["id"]), []),
            "after_answer": _after_answer(str(row.get("cause_class") or "")),
            "task_now": task,
            "task_missing": bool(row.get("kanban_task_id")) and task is None,
            "replyable": bool(task is not None and session_id),
            "reply_door": [f"plugin.{PLUGIN_ID}.{RPC_ATTENTION_REPLY}", TOOL_REPLY_ATTENTION],
            "routing_note": ("the reply is a kanban_comment on this task; the host decides which"
                             " worker sees it" if task is not None else
                             "no Kanban task to route to — answering would post into nowhere"),
        })
    gaps = list(dict.fromkeys(gaps))
    return {
        "ok": True,
        "plugin_version": VERSION,
        "state": wanted,
        "workflow_id": workflow_id,
        "items": items,
        "questions": questions,
        "totals": totals,
        "controls": {
            "paused_means": policy_mod.PAUSE_SCOPE,
            "pause_via": [f"plugin.{PLUGIN_ID}.{RPC_PAUSE}"],
            "note": ("pausing stops the orchestrator's next step only; tasks the host already marked"
                     " ready keep being dispatched"),
        },
        "read_at": sorted(read_at)[-1] if read_at else None,
        "gaps": gaps,
        "honesty": model.Honesty.build(
            evidence=("our own attention table",
                      "sqlite read of the board with uri mode=ro for the task each item names"),
            gaps=tuple(gaps), confidence="observed").to_dict(),
    }


# --- board import preview -----------------------------------------------------

def _import_graph(tasks: list[dict[str, Any]], parents: dict[str, list[str]], *, board: str | None,
                 read_at: Any = None, add_terminal: bool = True) -> tuple[model.Graph, list[str], bool]:
    """The workflow graph a board import stores, and the gaps of building it: one task node per card (ids from
    ``_safe_node_id``), the board's own ``task_links`` between imported cards as edges, and — when asked — the
    terminal node a plain pile of tasks lacks (§ 7). Shared by the import and its preview, so the preview judges
    exactly what the import would store."""
    gaps: list[str] = []
    nodes = [model.Node(
        id=_safe_node_id(str(t["id"])), type="task",
        title=str(t.get("title") or t["id"])[:140],
        assignee=str(t.get("assignee") or "") or None, board=board,
        metadata={"kanban_task_id": str(t["id"]), "kanban_status": t.get("status"),
                  "source": "board-import", "imported_at": read_at})
        for t in tasks]
    known = {n.id for n in nodes}
    edges = [model.Edge(source=_safe_node_id(str(p)), target=_safe_node_id(str(c)), kind="finish_to_start")
             for c, ps in parents.items()
             for p in ps
             if _safe_node_id(str(c)) in known and _safe_node_id(str(p)) in known]
    dropped = sum(len(ps) for ps in parents.values()) - len(edges)
    if dropped:
        gaps.append(f"{dropped} Kanban link(s) point at tasks outside this import and are not drawn; "
                    f"they still gate the task on the board")
    added_terminal = False
    if add_terminal:
        sinks = sorted(known - {e.source for e in edges})
        if sinks and not any(e.target == "orchestrator-terminal" for e in edges):
            nodes.append(model.Node(id="orchestrator-terminal", type="terminal",
                                    title="Imported board complete",
                                    metadata={"source": "board-import",
                                              "note": "added by the importer: a straight board import "
                                                      "has no explicit end, and § 7 requires one. A "
                                                      "control node never claims a task."}))
            edges.extend(model.Edge(source=s, target="orchestrator-terminal") for s in sinks)
            added_terminal = True
    return model.Graph(nodes=tuple(nodes), edges=tuple(edges)), gaps, added_terminal


def _safe_node_id(task_id: str) -> str:
    """A node id the Validator will accept for a Kanban task id (§ 7, V1)."""
    cleaned = "".join(ch if (ch.isalnum() or ch == "-") else "-" for ch in str(task_id)).strip("-")
    return f"task-{cleaned or 'unknown'}"[:80]


def board_view(board: str | None = None, *, status: str | None = None,
               assignee: str | None = None, limit: int = 200,
               preview_import: bool = True) -> dict[str, Any]:
    """The board as we see it, plus what an import WOULD produce. Nothing is written (§ 2, I2).

    The preview is deliberately run through the real Validator instead of a UI-side approximation, so
    the pane can say "this import is not yet a valid graph" with the engine's own rule ids — including
    the honest case where a pile of tasks has no terminal node.
    """
    page = kanban_view.task_list(board=board, status=status, assignee=assignee, limit=limit)
    boards, board_gaps = kanban_view.list_boards()
    counts = kanban_view.status_counts(board=board)
    out: dict[str, Any] = {
        "ok": not page.get("gaps") or "read, not a subscription" in " ".join(page.get("gaps", [])),
        "plugin_version": VERSION,
        "board": page.get("board"),
        "boards": boards,
        "tasks": page["tasks"],
        "total": page.get("total", 0),
        "returned": page.get("returned", len(page["tasks"])),
        "limit": page.get("limit"),
        "status_counts": counts.get("counts", {}),
        "read_at": page.get("read_at"),
        "writes": "none — this endpoint reads with uri mode=ro and stores nothing",
        "gaps": sorted(set(list(page.get("gaps", [])) + list(board_gaps) + list(counts.get("gaps", [])))),
    }
    if preview_import:
        # The graph the import would store (the same builder `actions.import_board` uses: tasks, the board's own
        # links, the terminal node the importer adds), judged for the person who would click Import — not under a
        # caller name the policy does not know, which once made every preview report V12 and a missing terminal.
        tasks = [t for t in page["tasks"] if t.get("id")]
        links = kanban_view.parents_by_child([str(t["id"]) for t in tasks], board=board)
        graph, built_gaps, _added = _import_graph(tasks, links.get("parents") or {}, board=page.get("board") or board,
                                                 read_at=page.get("read_at"))
        nodes = list(graph.nodes)
        probe = registry_mod.assignee_probe(board=board)
        report = validate_mod.validate_graph(
            graph, registry=probe, boards=boards or None, workflow_board=board, caller=policy_mod.USER_CALLER)
        out["import_preview"] = {
            "nodes": [n.to_dict() for n in nodes],
            "edges": [e.to_dict() for e in graph.edges],
            "would_bind": {_safe_node_id(str(t["id"])): str(t["id"]) for t in tasks},
            "validation": {"errors": [f.to_dict() for f in report.errors],
                           "warnings": [f.to_dict() for f in report.warnings]},
            "estimate": validate_mod.estimate(graph),
            "note": "what an import would store: the board's tasks, the board's own links between them, and a "
                    "terminal node the importer adds so the plan has an end; judged as for you, the person who "
                    "would click Import; no revision is created by looking at this",
        }
        out["gaps"] = sorted(set(out["gaps"] + list(report.gaps) + list(links.get("gaps") or []) + built_gaps))
    out["honesty"] = model.Honesty.build(
        evidence=("tasks table read with uri mode=ro through kanban_view",
                  "the preview is validated by the same validator that guards put_revision"),
        gaps=tuple(out["gaps"]), confidence="observed").to_dict()
    return out


# --- drift and advisor (§ 9, § 11, § 12) -------------------------------------

def _json_list(value: Any) -> list[str]:
    """Read back a JSON column without pretending a malformed one is an empty list."""
    if isinstance(value, list):
        return [str(v) for v in value]
    if not value:
        return []
    try:
        decoded = json.loads(str(value))
    except (TypeError, ValueError):
        return [f"<unreadable stored value: {str(value)[:80]}>"]
    return [str(v) for v in decoded] if isinstance(decoded, list) else [str(decoded)]


def drift(*, workflow_id: str | None = None, board: str | None = None) -> dict[str, Any]:
    """Answer "does the plan still match the board?" without touching anything (§ 11).

    Read-only on purpose. A view that repaired bindings would make the picture depend on who last
    looked; repairs belong to a sweep, which either the named job or a confirmed click starts.
    """
    try:
        with db_mod.db() as conn:
            report = reconcile_mod.sweep(conn, workflow_id=workflow_id, apply=False, board=board)
    except Exception as exc:  # pragma: no cover - the failure shape is the contract
        return _fail(exc, gap="the drift sweep could not read our tables or the board")
    if report["errors"]:
        # Answering 200 with an empty drift report for a workflow that does not exist would be the
        # most convincing lie this endpoint could tell.
        return {"ok": False, "unknown_workflow": True, "error": "; ".join(report["errors"]),
                "workflow_ids": report["workflow_ids"], "gaps": report["gaps"],
                "plugin_version": VERSION}
    out = {
        "ok": True,
        "plugin_version": VERSION,
        "workflow_ids": report["workflow_ids"],
        "counts": report["counts"],
        "findings": report["findings"],
        "repairs": report["repairs"],
        "cost": report["cost"],
        "read_at": str(report["read_at"]),
        "gaps": report["gaps"],
        "applied": report["applied"],
        "writes": "none — a drift read stores nothing; repairs happen in a sweep",
        "next_step": ("a sweep (the named advisor job, or plugin.hermes-orchestrator.advisor_run) "
                      "reconciles and opens Needs Attention items for what it finds"),
    }
    out["honesty"] = report["honesty"]
    return out


def advisor(*, workflow_id: str | None = None, limit: int = 60) -> dict[str, Any]:
    """What the Advisor last saw, what it costs, what it spent, and whether it even has a clock.

    Nothing here runs a sweep: this is the read side of § 12. The recovery budget is arithmetic over
    our own ``attempt`` rows, so it says "1 of 2 automatic recoveries used" rather than implying the
    advisor can act on its own.
    """
    try:
        with db_mod.db() as conn:
            last = conn.execute("SELECT * FROM event WHERE type = ? ORDER BY id DESC LIMIT 1",
                                (advisor_mod.EVENT_SWEEP,)).fetchone()
            ids = ([workflow_id] if workflow_id
                   else [r["id"] for r in store_mod.list_workflows(conn)])
            budgets, open_items = {}, []
            for one in ids:
                stored = store_mod.get_policy(conn, one)
                limits = policy_mod.Limits.from_json(stored.get("limits") or {})
                budget = advisor_mod.recovery_budget(conn, one, limits=limits)
                budget["mode"] = str(stored.get("mode"))
                budget["unattended"] = bool(stored.get("unattended"))
                budget["per_node_limits"] = {n.id: n.max_automatic_retries
                                             for n in reconcile_mod.task_nodes(conn, one)["nodes"]
                                             if n.is_task and n.max_automatic_retries}
                budgets[one] = budget
            rows = conn.execute(
                "SELECT id, workflow_id, node_id, kanban_task_id, cause_class, problem,"
                " observed_cause, tried, options, recommendation, mode_context, created_at"
                " FROM attention WHERE state = 'open'"
                + (" AND workflow_id = ?" if workflow_id else "")
                + " ORDER BY id DESC LIMIT ?",
                ((workflow_id,) if workflow_id else ()) + (max(1, min(int(limit), 200)),)).fetchall()
            for row in rows:
                open_items.append({
                    "id": row["id"], "workflow_id": row["workflow_id"], "node_id": row["node_id"],
                    "kanban_task_id": row["kanban_task_id"], "cause_class": row["cause_class"],
                    "problem": row["problem"], "observed_cause": row["observed_cause"],
                    "tried": _json_list(row["tried"]), "options": _json_list(row["options"]),
                    "recommendation": row["recommendation"], "mode_context": row["mode_context"],
                    "created_at": row["created_at"],
                })
    except Exception as exc:  # pragma: no cover - the failure shape is the contract
        return _fail(exc, gap="the advisor view could not read our tables")

    door = advisor_mod.probe_cron_door()
    sweep = None
    if last is not None:
        try:
            payload = json.loads(last["payload"] or "{}")
        except ValueError:
            payload = {}
        sweep = {"id": last["id"], "ts": last["ts"], "trigger": last["source"],
                 "cost": payload.get("cost"), "summary": payload.get("summary"),
                 "workflow_ids": payload.get("workflow_ids")}
    causes: dict[str, int] = {}
    for item in open_items:
        causes[item["cause_class"]] = causes.get(item["cause_class"], 0) + 1
    gaps = list(door["gaps"])
    if sweep is None:
        gaps.append("no sweep has run in this plugin's own log yet, so nothing here is evidence "
                    "that the workflows are healthy")
    out = {
        "ok": True,
        "plugin_version": VERSION,
        "last_sweep": sweep,
        "detectors": list(advisor_mod.DETECTORS),
        "open_items": open_items,
        "open_by_cause": causes,
        "recovery_budget": budgets,
        "job": advisor_mod.describe_job(),
        "cron_door": door,
        "gaps": sorted(set(gaps)),
        "writes": "none — this view reads; a sweep is started by the job or by advisor_run",
        "meaning": ("the last sweep is evidence of what was read at that moment, not proof that the "
                    "workflow is healthy now; a workflow with no findings after a sweep still has to "
                    "be re-read to be believed"),
    }
    out["honesty"] = model.Honesty.build(
        evidence=("our own event log, attention and attempt tables",
                  "cron.plugin_api probed for existence only, never invoked from this view"),
        gaps=tuple(out["gaps"]), confidence="read").to_dict()
    return out
