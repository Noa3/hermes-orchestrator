"""Dry run: what starting a workflow would do, computed without doing any of it (REQUIREMENTS 39.4).

The answer a person needs before pressing "start" is not "is the graph valid" (``validate_head`` answers
that) but "what will happen": which Kanban tasks appear, for whom, in what order and how many at once,
what the press is still waiting on, what can go wrong and where the work will queue.

Two rules shape this module:

* **It mirrors the real start.** Every input is read the way :func:`orchestrator.actions.create_tasks`
  reads it — the same context read, the same parent-first order, the same board resolution, the same
  assignee probe and source order (choice made now → stored choice for this revision → the plan), the
  same validator and the same ``policy.check``. A preview that used its own rules would sooner or later
  promise a start the door then refuses.
* **It writes nothing.** ``create_tasks`` records an audit row for every policy decision (``_decide``)
  and for the pause gate (``_paused``); here the pure ``policy.check`` is called instead, so a dry run
  leaves no row, no event and no Kanban write. It makes no model call either: every number is counted
  from the stored plan, and what cannot be counted (tokens, cost, a profile's provider fallbacks) is
  said to be unknown rather than estimated by guess.
"""

from __future__ import annotations

from typing import Any

from . import actions as actions_mod
from . import reconcile as reconcile_mod
from . import db as db_mod
from . import kanban_view
from . import model
from . import policy as policy_mod
from . import registry as registry_mod
from . import validate as validate_mod
from .version import PLUGIN_ID, VERSION

#: Not estimated, ever: a plugin cannot read what a task will consume, and a guessed number would be
#: read as a forecast.
UNKNOWN_SPEND = ("Hermes does not tell a plugin how many tokens or how much money a task will use, so this"
                 " dry run gives no spend estimate; the only figures shown are budgets declared in the plan"
                 " or in the policy")
FALLBACK_GAP = ("each task runs on its assignee profile's configured model; that profile's provider"
                " fallbacks are configured inside Hermes and are not readable by a plugin")


def _task_chains(graph: model.Graph, order: list[model.Node]) -> tuple[dict[str, int], dict[str, list[str]]]:
    """Per node: the wave (task nodes that must finish before it) and the longest task chain ending there.

    Control nodes (parallel, merge, …) pass ordering through without counting as work, so two tasks behind
    a ``parallel`` node land in the same wave. Ties between equally long chains resolve to the smaller id
    sequence, so two runs over the same plan agree.
    """
    by_id = {n.id: n for n in graph.nodes}
    wave: dict[str, int] = {}
    chain: dict[str, list[str]] = {}
    for node in order:
        preds = [e.source for e in graph.incoming(node.id) if e.source in chain]
        best: list[str] = []
        level = 0
        for p in preds:
            candidate = chain[p]
            if len(candidate) > len(best) or (len(candidate) == len(best) and candidate < best):
                best = candidate
            level = max(level, wave[p] + (1 if by_id[p].is_task else 0))
        wave[node.id] = level
        chain[node.id] = best + [node.id] if node.is_task else list(best)
    return wave, chain


def _descendant_tasks(graph: model.Graph, node_id: str) -> set[str]:
    seen: set[str] = set()
    stack = [e.target for e in graph.outgoing(node_id)]
    by_id = {n.id: n for n in graph.nodes}
    while stack:
        current = stack.pop()
        if current in seen or current not in by_id:
            continue
        seen.add(current)
        stack.extend(e.target for e in graph.outgoing(current))
    return {i for i in seen if by_id[i].is_task}


def simulate(workflow_id: str) -> dict[str, Any]:
    """The dry run for one workflow's head revision. Read-only; see the module docstring."""
    if not str(workflow_id or "").strip():
        return {"ok": False, "bad_request": True, "error": "workflow_id is required"}
    try:
        ctx = actions_mod._read_context(workflow_id)  # one read transaction, no write
    except Exception as exc:
        return {"ok": False, "error": f"the workflow could not be read: {type(exc).__name__}: {exc}"}
    if not ctx:
        return {"ok": False, "unknown_workflow": True, "error": f"unknown workflow {workflow_id!r}"}
    if not ctx["head"]:
        return {"ok": False, "workflow_id": workflow_id,
                "error": "this workflow has no revision yet, so there is nothing to simulate"}

    gaps: list[str] = []
    graph: model.Graph = ctx["graph"]
    limits = policy_mod.Limits.from_json(ctx["limits"])
    head_rev = int(ctx["head_revision"])
    order = actions_mod._topo(graph)
    tasks = [n for n in order if n.is_task]
    bindings: dict[str, str] = ctx["bindings"]
    to_create = [n for n in tasks if n.id not in bindings]

    # Board: the workflow's own, else what the host would resolve — the same rule as _pin_board, minus
    # the pin. Nothing is stored either way.
    board = str(ctx["board"]) if ctx.get("board") else None
    if board is None:
        board, board_gaps = kanban_view.current_board()
        gaps += list(board_gaps)
        if board:
            gaps.append(f"the workflow carries no board of its own; a start would use the board the host"
                        f" currently resolves ({board!r})")
    live_boards, live_board_gaps = kanban_view.list_boards()
    if not live_boards:
        gaps += list(live_board_gaps)

    # Assignees: the probe create_tasks uses, with the same fallback.
    probe = registry_mod.registry()
    if not probe.get("ok"):
        probe = kanban_view.assignee_probe(board=board)
    known = validate_mod.probe_assignees(probe)
    if known is None:
        gaps.append("no assignee list could be read, so whether each assignee exists is unchecked")
    profiles = {a["name"]: a for a in ((probe.get("profiles") or {}).get("agents") or [])
                if isinstance(a, dict) and a.get("name")}
    choices = ctx.get("choices") or {}

    def effective_assignee(node: model.Node) -> tuple[str | None, str | None]:
        stored = choices.get(node.id)
        if stored and int(stored.get("revision") or 0) == head_rev and str(stored.get("assignee") or "").strip():
            return str(stored["assignee"]).strip(), "your choice for this revision"
        if str(node.assignee or "").strip():
            return str(node.assignee).strip(), "the plan"
        return None, None

    wave, chain = _task_chains(graph, order)
    with_state: dict[str, str] = {}
    try:
        # What the board says now, read-only (reconcile.board_projection); our projection table alone is written only
        # by an applying sweep and read "never seen" for cards a worker in another process had moved.
        with db_mod.db() as conn:
            rows, live = reconcile_mod.board_projection(conn, workflow_id)
        with_state = {str(r["node_id"]): str(r.get("derived_state") or "") for r in rows}
        gaps.extend(live.get("gaps") or [])
    except Exception as exc:
        gaps.append(f"observed task states could not be read ({type(exc).__name__})")

    # Cards at once, decided the way a start decides it (actions.create_tasks): in flow order, a card is made only
    # while the plan's unfinished cards, it included, cannot run more at once than the limit allows.
    held: dict[str, str] = {}
    cap = limits.max_parallel_tasks
    if cap is not None:
        out_now = [n for n in bindings if with_state.get(n) not in ("done", "cancelled")]
        for node in tasks:
            if node.id in bindings or effective_assignee(node)[0] is None:
                continue
            if any(a in held for a in graph.task_ancestors(node.id)):
                held[node.id] = "waits on a step that is held back by Cards at once"
                continue
            width = validate_mod.parallel_width(graph, [*out_now, node.id])
            if width > cap:
                held[node.id] = validate_mod.held_by_parallel_limit(width, cap)
            else:
                out_now.append(node.id)

    task_rows: list[dict[str, Any]] = []
    for node in tasks:
        assignee, source = effective_assignee(node)
        task_rows.append({
            "node_id": node.id,
            "title": node.title,
            "type": node.type,
            "wave": wave[node.id],
            "depends_on": sorted(e.source for e in graph.incoming(node.id)),
            "assignee": assignee,
            "assignee_source": source,
            "assignee_known": (assignee in known) if (assignee and known is not None) else None,
            "existing_task": bindings.get(node.id),
            "observed_state": with_state.get(node.id),
            "would_create": node.id not in bindings and assignee is not None and node.id not in held,
            "held_by_limit": held.get(node.id),
            "max_automatic_retries": min(int(node.max_automatic_retries or 0), limits.max_automatic_retries),
        })

    # Waves: what can run at the same time, and what the policy lets run at the same time.
    waves: list[dict[str, Any]] = []
    for level in sorted({r["wave"] for r in task_rows}):
        ids = [r["node_id"] for r in task_rows if r["wave"] == level]
        waves.append({"wave": level, "node_ids": ids, "width": len(ids),
                      "runs_at_once": min(len(ids), limits.max_parallel_tasks)})
    longest_len = max((len(chain[n.id]) for n in tasks), default=0)
    longest = min((chain[n.id] for n in tasks if len(chain[n.id]) == longest_len), default=[])

    # Agents: who would do the work, on which model, as far as Hermes lets us read it.
    agent_rows: list[dict[str, Any]] = []
    for name in sorted({r["assignee"] for r in task_rows if r["assignee"]}):
        prof = profiles.get(name) or {}
        agent_rows.append({
            "name": name,
            "node_ids": [r["node_id"] for r in task_rows if r["assignee"] == name],
            "known": (name in known) if known is not None else None,
            "model": prof.get("model"),
            "provider": prof.get("provider"),
            "gateway_running": prof.get("gateway_running"),
        })
    if agent_rows:
        gaps.append(FALLBACK_GAP)

    # Permissions: the pure check the start door runs, asked for a person's click and for an agent.
    usage = {"width": len(to_create)}
    as_person = policy_mod.check(policy_mod.ACTION_APPLY_REVISION, mode=ctx["mode"], limits=limits,
                                 caller=policy_mod.USER_CALLER, context=usage)
    click_leaves = policy_mod.unmet_requires(as_person, door=policy_mod.DOOR_UI,
                                             facts={"confirmed": True, "assignee_chosen": True})
    all_known = bool(agent_rows) and known is not None and all(a["known"] for a in agent_rows)
    as_agent = policy_mod.check(policy_mod.ACTION_APPLY_REVISION, mode=ctx["mode"], limits=limits,
                                caller=policy_mod.AGENT_CALLER, context=usage)
    agent_owes = policy_mod.unmet_requires(as_agent, door=policy_mod.DOOR_TOOL,
                                           facts={"confirmed": False, "registry_confirmed": all_known})
    paused = str(ctx.get("status")) == "paused"
    permissions = {
        "mode": ctx["mode"],
        "paused": paused,
        "you": {"allowed_by_mode": bool(as_person.allowed), "reason": as_person.reason,
                "requires": list(as_person.requires),
                "settled_by_your_click": [r for r in as_person.requires if r not in click_leaves],
                "still_owed_after_click": click_leaves,
                "limits_breached": list(as_person.limits_breached),
                # The policy half of the answer only. Whether a start would actually create anything
                # also depends on the board, the validator and the pause — see the top-level `start`.
                "click_suffices": bool(as_person.allowed and not click_leaves)},
        "agent": {"allowed_by_mode": bool(as_agent.allowed), "reason": as_agent.reason,
                  "requires": list(as_agent.requires), "still_owed": agent_owes,
                  "may_start_on_its_own": bool(as_agent.allowed and not agent_owes and not paused)},
    }

    # The validator, exactly as the start door calls it.
    from . import settings as settings_mod  # Settings ▸ allowed agents (V14), as a start sees it
    with db_mod.db() as conn:
        allowed = settings_mod.allowed_agents(conn, workflow_id=workflow_id)
    report = validate_mod.validate_graph(
        graph, limits=limits, mode=ctx["mode"], registry=probe, bindings=dict(bindings),
        boards=live_boards or None, workflow_board=board, caller=policy_mod.USER_CALLER,
        allowed_assignees=allowed)
    gaps += list(report.gaps)

    # Bottlenecks: where the work will queue, each with the reason it was flagged.
    bottlenecks: list[dict[str, Any]] = []
    for node in order:
        incoming = graph.incoming(node.id)
        if len(incoming) >= 2:
            bottlenecks.append({"kind": "join", "node_ids": [node.id], "count": len(incoming),
                                "detail": f"waits for all {len(incoming)} predecessors; the slowest decides"})
    gate_floor = max(2, (len(tasks) + 1) // 2)
    for node in tasks:
        downstream = _descendant_tasks(graph, node.id)
        if len(downstream) >= gate_floor:
            bottlenecks.append({"kind": "gate", "node_ids": [node.id], "count": len(downstream),
                                "of": len(tasks),
                                "detail": f"{len(downstream)} of {len(tasks)} tasks wait on it"})
    for w in waves:
        if w["width"] > w["runs_at_once"]:
            bottlenecks.append({"kind": "parallel_cap", "node_ids": w["node_ids"], "count": w["width"],
                                "of": w["runs_at_once"],
                                "detail": f"{w['width']} tasks could run together, the policy lets"
                                          f" {w['runs_at_once']} run at once"})
    for a in agent_rows:
        if len(a["node_ids"]) >= 3 and len(a["node_ids"]) * 2 >= len(tasks):
            bottlenecks.append({"kind": "one_assignee", "node_ids": a["node_ids"], "name": a["name"],
                                "count": len(a["node_ids"]), "of": len(tasks),
                                "detail": f"{len(a['node_ids'])} of {len(tasks)} tasks go to {a['name']}"})

    # Risks: what can go wrong, most serious first.
    risks: list[dict[str, Any]] = []
    for f in report.errors:
        risks.append({"severity": "error", "code": f.rule, "message": f.message, "node_ids": list(f.node_ids)})
    if paused:
        risks.append({"severity": "error", "code": "paused", "node_ids": [],
                      "message": actions_mod.PAUSE_GATE})
    if board is None:
        risks.append({"severity": "error", "code": "no_board", "node_ids": [],
                      "message": "no board could be resolved, so a start would create nothing"})
    unassigned = [r["node_id"] for r in task_rows if r["assignee"] is None and not r["existing_task"]]
    if unassigned:
        risks.append({"severity": "warning", "code": "unassigned", "node_ids": unassigned,
                      "message": "no assignee is chosen or planned; these nodes would be skipped, because"
                                 " Kanban never dispatches a task nobody owns"})
    unknown = [r["node_id"] for r in task_rows if r["assignee_known"] is False]
    if unknown:
        risks.append({"severity": "warning", "code": "unknown_assignee", "node_ids": unknown,
                      "message": "the assignee is not in the agent list Hermes reports"})
    for f in report.warnings:
        risks.append({"severity": "warning", "code": f.rule, "message": f.message, "node_ids": list(f.node_ids)})
    if permissions["agent"]["may_start_on_its_own"]:
        risks.append({"severity": "info", "code": "agent_may_start", "node_ids": [],
                      "message": f"in mode {ctx['mode']!r} an agent may start these tasks without asking you"})
    if limits.max_cost_usd is None and limits.max_tokens_per_workflow is None:
        risks.append({"severity": "info", "code": "no_spend_cap", "node_ids": [],
                      "message": "no cost or token budget is declared for this workflow"})

    # Resources: counted, never estimated.
    retry_budget = min(sum(r["max_automatic_retries"] for r in task_rows if r["would_create"]),
                       limits.max_automatic_recoveries_per_workflow)
    creatable = sum(1 for r in task_rows if r["would_create"])
    plan_numbers = validate_mod.estimate(graph)
    # The overall answer, with every reason it is "no". Errors (validator, pause, no board) block; so do a
    # policy that a click cannot satisfy and a plan in which nothing is left to create.
    blocked_by = [r["code"] for r in risks if r["severity"] == "error"]
    if not permissions["you"]["click_suffices"]:
        blocked_by.append("policy")
    if creatable == 0:
        # Every step left either exists, has nobody to do it, or waits for a place under Cards at once.
        blocked_by.append("cards_at_once" if held else "nothing_to_create")
    start = {"possible": not blocked_by, "blocked_by": blocked_by}
    resources = {
        "task_nodes": len(tasks),
        "would_create": creatable,
        "already_created": sum(1 for r in task_rows if r["existing_task"]),
        "skipped_unassigned": len(unassigned),
        "held_by_limit": len(held),
        "cards_at_once": cap,
        "sequential_steps": len(longest),
        "max_parallel": max((w["runs_at_once"] for w in waves), default=0),
        "worst_case_attempts": creatable + retry_budget,
        "retry_budget": retry_budget,
        "declared_budget_usd": plan_numbers.get("budget_hint"),
        "max_cost_usd": limits.max_cost_usd,
        "max_tokens_per_workflow": limits.max_tokens_per_workflow,
        "max_wallclock_per_workflow_s": limits.max_wallclock_per_workflow_s,
        "spend_estimate": None,
        "spend_note": UNKNOWN_SPEND,
        "model_calls_by_this_dry_run": 0,
    }

    return {
        "ok": True,
        "plugin_id": PLUGIN_ID,
        "plugin_version": VERSION,
        "workflow_id": workflow_id,
        "title": ctx["row"].get("title"),
        "revision": head_rev,
        "status": ctx.get("status"),
        "board": board,
        "valid": report.ok,
        "start": start,
        "tasks": task_rows,
        "waves": waves,
        "critical_path": longest,
        "agents": agent_rows,
        "permissions": permissions,
        "bottlenecks": bottlenecks,
        "risks": risks,
        "resources": resources,
        "would_write_on_start": {
            "kanban_tasks": creatable, "board": board, "via": "kanban_create",
            "note": "a start creates Kanban tasks only; Hermes' dispatcher decides when each one runs",
        },
        "writes_performed": [],
        "honesty": model.Honesty.build(
            evidence=("the stored head revision, bindings, policy and projection of this plugin's database",
                      "the agent list Hermes reports (profiles, then board assignees)",
                      "the same validator and policy check the start door runs"),
            gaps=tuple(sorted(set(gaps))), confidence="inferred").to_dict(),
    }
