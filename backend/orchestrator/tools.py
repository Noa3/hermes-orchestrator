"""Eight agent-facing tools under our own prefix: four read-only, four of them a write door.

The tool registry has no namespace mechanism (``tools/registry.py:600-630``, verified), so isolation is
by name: everything we contribute starts with ``orchestrator_``. ``override`` stays False — we replace
no built-in, and the host would demand ``allow_tool_override`` if we tried.

Each handler takes ``(args, **kw)`` and returns a JSON string, matching the shape bundled plugins use
(``plugins/web/xai/x_search.py:335``), and every schema carries its arguments under ``parameters`` — the
key the host reads (``tools/registry.py:793-800``). The write handlers do write, through
:mod:`orchestrator.actions`, which is the single place a Kanban mutation is decided: it reads the facts,
asks the policy engine, audits the answer either way, and only then dispatches the tool.

What this door cannot do is confirm. An agent calling a tool is not a person pressing a button, so
``explicit_user_confirmation`` is unreachable from here (ARCHITECTURE.md § 10): a Manual-mode workflow
answers with the refusal and names the requirement instead of accepting the agent's word for it. The
schemas say so, because a tool description is the only documentation an agent gets.
"""

from __future__ import annotations

import json
from typing import Any, Callable

from . import actions as actions_mod
from . import advisor as advisor_mod
from . import events as events_mod
from . import model as model_mod
from . import policy as policy_mod
from . import views
from .actions import Origin
from .version import (TOOL_CREATE_TASKS, TOOL_DEFINE_WORKFLOW, TOOL_HANDOFF, TOOL_READ_EVENTS,
                      TOOL_READ_STATUS, TOOL_RECONCILE, TOOL_REPLY_ATTENTION, TOOL_RETRY_STEP, TOOL_ADVISOR_SWEEP,
                      TOOL_VALIDATE_REVISION)

TOOLSET = "orchestrator"


def _dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), default=str)


# --- orchestrator_status -------------------------------------------------------

STATUS_SCHEMA = {
    "name": TOOL_READ_STATUS,
    "description": (
        "Read the orchestrator's own state: which workflows exist, each one's status and autonomy mode,"
        " how many events we have observed, and which Kanban tasks are currently bound to a node. Read"
        " only — it changes nothing. Use orchestrator_events for what happened and"
        " orchestrator_validate_revision before proposing a change."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "workflow_id": {"type": "string", "description": "Limit the answer to one workflow."},
            "include_preflight": {
                "type": "boolean",
                "description": "Also run the capability probe. Costs a few database opens.",
            },
        },
        "required": [],
    },
}


def status_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    return _dumps(views.status(str(args.get("workflow_id") or "") or None,
                              include_preflight=bool(args.get("include_preflight"))))


# --- orchestrator_events -------------------------------------------------------

EVENTS_SCHEMA = {
    "name": TOOL_READ_EVENTS,
    "description": (
        "Page through the orchestrator's append-only event log from a cursor. Every line records what"
        " we observed (Kanban hooks, reconciler reads, our own transitions) with the evidence it came"
        " from. Pass the returned next_cursor as after to continue. Read only."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "after": {"type": "integer", "description": "Cursor from the previous page. 0 = from the start."},
            "limit": {"type": "integer", "description": f"Max events (1..{events_mod.MAX_PAGE})."},
            "workflow_id": {"type": "string", "description": "Only this workflow's events."},
        },
        "required": [],
    },
}


def events_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    return _dumps(views.events(int(args.get("after") or 0), int(args.get("limit") or 0),
                              str(args.get("workflow_id") or "") or None))


# --- orchestrator_validate_revision -------------------------------------------

VALIDATE_SCHEMA = {
    "name": TOOL_VALIDATE_REVISION,
    "description": (
        "Validate the head revision of a workflow against the graph rules V1-V13 (acyclic, reachable,"
        " fan-out and depth within limits, assignees that exist in the registry we probed, one bound task"
        " per node, nothing waiting on finished work, board sanity) and say whether the autonomy mode in"
        " force would allow applying it right now, for the caller you name. These are two answers and they"
        " are reported separately: ok is the plan, policy.would_allow_apply is the moment. Nothing is"
        " stored and no task is created; a failing report is the answer, not an error, and the gaps list"
        " names every check this install could not run."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "workflow_id": {"type": "string", "description": "Workflow whose head revision to check."},
            "caller": {
                "type": "string",
                "enum": list(policy_mod.CALLERS),
                "description": "Which identity is asking, for the policy answer.",
            },
        },
        "required": ["workflow_id"],
    },
}


def validate_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    return _dumps(actions_mod.validate_workflow(
        origin=Origin.tool(tool=TOOL_VALIDATE_REVISION, session_id=_kw.get("session_id")),
        workflow_id=str(args.get("workflow_id") or ""),
        caller=str(args.get("caller") or "") or None))


# --- orchestrator_define_workflow ----------------------------------------------

DEFINE_SCHEMA = {
    "name": TOOL_DEFINE_WORKFLOW,
    "description": (
        "Create a workflow, or a new revision of one, from a graph you wrote: nodes with an id, a type"
        " (" + " | ".join(model_mod.NODE_TYPES) + "), a title and optionally an assignee and board, plus"
        " edges of source and target. Storing a definition writes THIS PLUGIN'S rows only — no Kanban"
        " task is created, linked, commented on or dispatched, and nothing runs. Applying the plan is"
        " orchestrator_create_tasks, a separate verb that refuses an agent call in Manual mode because a"
        " person has to confirm it first. Reusing the same key updates the same workflow instead of"
        " creating a second one; a graph identical to the current head stores nothing new; and a graph"
        " the Validator rejects stores nothing and returns its findings verbatim, which makes this also"
        " the way to check a draft. Unattended mode refuses outright: a scheduled sweep may advise, never"
        " rewrite the plan."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "key": {
                "type": "string",
                "description": "Stable identity for the workflow, e.g. \"brief:quarterly-report\". The"
                               " same key on the next call means \"change this plan\", not \"make another"
                               " plan\".",
            },
            "graph": {
                "type": "object",
                "description": "{\"nodes\": [...], \"edges\": [...]}. Node ids match"
                               " ^[a-z0-9][a-z0-9._-]{0,63}$; the graph needs at least one terminal node"
                               " and is refused when it cycles or leaves a node unreachable. A task node may"
                               " carry, for the person reading the plan: phase (text), summary (plain"
                               " language), acceptance (list of checkable criteria), expected_result (text);"
                               " the worker's instructions go into prompt. Unknown node fields are dropped and"
                               " reported, not stored.",
            },
            "title": {"type": "string", "description": "Human title for a new workflow."},
            "board": {"type": "string",
                      "description": "Kanban board this plan's tasks would live on. Pinning it here makes"
                                     " every later verb check the board instead of guessing (I7); an"
                                     " existing workflow cannot be moved to another board."},
            "base_revision": {"type": "integer",
                              "description": "The head revision you built this on. Omit it to build on"
                                             " the current head; pass it when you read the head first and"
                                             " want a concurrent edit to fail instead of overwrite (I1)."},
            "note": {"type": "string",
                     "description": "Why this revision exists. Goes into the event log a person reads."},
            "project_id": {"type": "string",
                           "description": "The project this plan belongs to (from your planning brief). The plan"
                                          " is filed under it, and a NEW workflow starts with the autonomy the"
                                          " person configured for that project. An unknown id stores nothing."},
        },
        "required": ["key", "graph"],
    },
}


def define_workflow_handler(args: dict[str, Any] | None = None, **_kw: Any) -> str:
    args = args or {}
    key = str(args.get("key") or "")
    graph = args.get("graph")
    if not key:
        return _dumps({"ok": False, "error": "key is required — it is what makes the next call update"
                                             " the same workflow instead of creating a second one"})
    if not isinstance(graph, dict):
        return _dumps({"ok": False, "error": "graph must be an object with a \"nodes\" list"})
    base = args.get("base_revision")
    return _dumps(actions_mod.define_workflow(
        origin=Origin.tool(tool=TOOL_DEFINE_WORKFLOW, session_id=_kw.get("session_id")), key=key, graph=graph,
        title=str(args.get("title") or "") or None, board=str(args.get("board") or "") or None,
        base_revision=int(base) if base is not None and str(base) != "" else None,
        note=str(args.get("note") or "") or None,
        project_id=str(args.get("project_id") or "") or None))


# --- orchestrator_create_tasks -------------------------------------------------

CREATE_TASKS_SCHEMA = {
    "name": TOOL_CREATE_TASKS,
    "description": (
        "Create the Kanban tasks for the task nodes of a workflow's head revision that do not exist on"
        " the board yet, and bind each one to its node. Nodes are created parent-first so"
        " kanban_create's own parent gating can do the scheduling; we never dispatch a worker and never"
        " write a status column. The assignee comes from the plan or from your argument — there is no"
        " default assignee and none is invented. In Manual and Assisted modes this tool refuses, because"
        " the confirmation the product requires can only come from a person in the desktop, never from"
        " an agent call: that refusal is the correct answer, do not retry it with different arguments."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "workflow_id": {"type": "string", "description": "Workflow whose nodes should become tasks."},
            "node_ids": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Only these nodes. Omit to consider every task node in the head revision.",
            },
            "assignees": {
                "type": "object",
                "additionalProperties": {"type": "string"},
                "description": ("node_id -> profile name, for nodes whose plan carries no assignee. A"
                                " name the Registry probe does not know fails V6 before anything is"
                                " written."),
            },
        },
        "required": ["workflow_id"],
    },
}


def create_tasks_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    workflow_id = str(args.get("workflow_id") or "")
    if not workflow_id:
        return _dumps({"ok": False, "error": "workflow_id is required"})
    node_ids = args.get("node_ids")
    assignees = args.get("assignees") if isinstance(args.get("assignees"), dict) else None
    return _dumps(actions_mod.create_tasks(
        workflow_id, origin=Origin.tool(tool=TOOL_CREATE_TASKS, session_id=_kw.get("session_id")),
        node_ids=[str(n) for n in node_ids] if isinstance(node_ids, list) else None,
        assignees={str(k): str(v) for k, v in (assignees or {}).items()}))


# --- orchestrator_handoff -----------------------------------------------------

HANDOFF_SCHEMA = {
    "name": TOOL_HANDOFF,
    "description": (
        "Hand work to another profile's task using only the four verbs the host actually offers:"
        " comment (write on a bound task — the channel the host feeds into the next worker turn),"
        " link (add a parent/child dependency between two bound tasks), review (kanban_request_review,"
        " which is also the only sanctioned change of owner: the host reassigns the task to the"
        " reviewer), unblock (the only wake from blocked). There is no re-assign, no archive and no"
        " status edit — they do not exist as orchestrator-callable tools. Refused outright when the"
        " target task is not bound to this workflow: another profile's task is not ours to write to in"
        " any autonomy mode. A paused workflow refuses every handoff."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "workflow_id": {"type": "string", "description": "Workflow that owns the target node."},
            "kind": {"type": "string", "enum": list(actions_mod.HANDOFF_KINDS),
                     "description": "Which of the four verbs to use."},
            "node_id": {"type": "string", "description": "Target node; resolved to its bound task."},
            "task_id": {"type": "string",
                        "description": "Or the Kanban task id directly. It must be bound to this workflow."},
            "parent_node_id": {"type": "string", "description": "kind=link: parent endpoint node."},
            "parent_task_id": {"type": "string", "description": "kind=link: parent endpoint task."},
            "child_node_id": {"type": "string", "description": "kind=link: child endpoint node."},
            "child_task_id": {"type": "string", "description": "kind=link: child endpoint task."},
            "body": {"type": "string", "description": "kind=comment: the text to post."},
            "summary": {"type": "string",
                        "description": "kind=review: what was done, as the host requires it."},
            "reviewer": {"type": "string",
                         "description": ("kind=review: the profile to hand to. The host reassigns the"
                                         " task to it before review dispatch — name it only when the"
                                         " user meant a change of owner.")},
        },
        "required": ["workflow_id", "kind"],
    },
}


def handoff_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    workflow_id = str(args.get("workflow_id") or "")
    if not workflow_id:
        return _dumps({"ok": False, "error": "workflow_id is required"})
    text = {k: (str(args[k]) if args.get(k) is not None else None)
            for k in ("node_id", "task_id", "parent_node_id", "parent_task_id", "child_node_id",
                      "child_task_id", "body", "summary", "reviewer")}
    return _dumps(actions_mod.handoff(workflow_id, origin=Origin.tool(tool=TOOL_HANDOFF, session_id=_kw.get("session_id")),
                                      kind=str(args.get("kind") or ""), **text))


# --- orchestrator_retry_step ---------------------------------------------------

RETRY_STEP_SCHEMA = {
    "name": TOOL_RETRY_STEP,
    "description": (
        "Try a step again whose card Hermes' failure breaker parked (blocked after repeated failed attempts):"
        " kanban_unblock on that card, so the dispatcher tries it again with its failure counter reset."
        " Bounded: only in Assisted or Autonomous mode, only when the plan gives the step an allowance"
        " (max_automatic_retries > 0), one retry per step and cause, and a cap per plan. A refusal is the answer"
        " — it means a person decides now (Needs Attention); do not work around it. A card that waits for an"
        " answer, for another card, or for a capability is not retried."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "workflow_id": {"type": "string", "description": "The plan the step belongs to."},
            "node_id": {"type": "string", "description": "The step (node) whose card to try again."},
        },
        "required": ["workflow_id", "node_id"],
    },
}


def retry_step_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    workflow_id, node_id = str(args.get("workflow_id") or ""), str(args.get("node_id") or "")
    if not workflow_id or not node_id:
        return _dumps({"ok": False, "error": "workflow_id and node_id are required"})
    return _dumps(actions_mod.retry_step(workflow_id, node_id=node_id,
                                         origin=Origin.tool(tool=TOOL_RETRY_STEP, session_id=_kw.get("session_id"))))


# --- orchestrator_reply_attention ---------------------------------------------

REPLY_ATTENTION_SCHEMA = {
    "name": TOOL_REPLY_ATTENTION,
    "description": (
        "Answer one Needs Attention item by posting a kanban_comment on the exact task that raised it."
        " Routing is the comment: the host decides which worker wakes up, and the plugin's own session"
        " is never written to. The text is signed with the workflow, node and item it answers, because"
        " the author identity the board records is the host process's, not the user's. Items with no"
        " readable task are refused rather than answered into the void. This tool can neither pause nor"
        " resume a workflow — those are human controls."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "attention_id": {"type": "integer", "description": "The open Needs Attention item."},
            "text": {"type": "string", "description": "The reply, posted verbatim plus a provenance footer."},
            "resolve": {"type": "boolean",
                        "description": "Mark the item resolved once the comment is accepted (default true)."},
        },
        "required": ["attention_id", "text"],
    },
}


def reply_attention_handler(args: dict[str, Any], **_kw: Any) -> str:
    args = args or {}
    raw = args.get("attention_id")
    try:
        attention_id = int(raw)
    except (TypeError, ValueError):
        return _dumps({"ok": False, "error": "attention_id must be an integer"})
    return _dumps(actions_mod.reply_attention(
        attention_id, origin=Origin.tool(tool=TOOL_REPLY_ATTENTION, session_id=_kw.get("session_id")), text=str(args.get("text") or ""),
        resolve=bool(args.get("resolve", True))))


# --- orchestrator_reconcile --------------------------------------------------

RECONCILE_SCHEMA = {
    "name": TOOL_RECONCILE,
    "description": (
        "Read-only drift check between a workflow's head revision and the Kanban board it pins: which"
        " task nodes have a task, which lost theirs, which tasks carry our create-intent but never"
        " landed. Nothing is created, repaired or dispatched by calling this — a repair is applied by"
        " an advisor sweep, and creating tasks is a separate verb with its own door. It reads only the"
        " columns the Kanban read allow-list permits, so a task's body and marker text are never"
        " inspected, and a board that cannot be opened yields one finding, not one per node."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "workflow_id": {"type": "string",
                            "description": "Optional workflow; every workflow with a revision if omitted."},
            "board": {"type": "string", "description": "Optional board slug override."},
        },
        "additionalProperties": False,
    },
}


def reconcile_handler(args: dict[str, Any] | None = None, **_kw: Any) -> str:
    args = args or {}
    return _dumps(views.drift(workflow_id=str(args.get("workflow_id") or "") or None,
                              board=str(args.get("board") or "") or None))


# --- orchestrator_advisor_sweep -------------------------------------------------

ADVISOR_SWEEP_SCHEMA = {
    "name": TOOL_ADVISOR_SWEEP,
    "description": (
        "Run the orchestrator's advisor check once — the scheduled job's one action. It reads every plan's board,"
        " raises Needs Attention items for what it finds, and tries a step again that Hermes stopped after repeated"
        " failures, but only where that plan allows automatic retries (Assisted/Autonomous/Unattended, a declared"
        " max_automatic_retries, once per step and cause, a cap per plan). It never creates, edits or reassigns a"
        " task and uses no model. Call it once per run and report what it returned; do not repeat it to get a"
        " different answer."
    ),
    "parameters": {"type": "object", "properties": {}, "required": []},
}


def advisor_sweep_handler(args: dict[str, Any] | None = None, **_kw: Any) -> str:
    # The sweep acts for every plan with the schedule's authority (automatic retries within each plan's budget). A
    # Kanban worker or a delegated child has a narrower scope than that, so it may not start one.
    kind, task = actions_mod._calling_agent(actions_mod.Origin.tool(tool=TOOL_ADVISOR_SWEEP))
    if kind in ("worker", "delegate"):
        who = f"a Kanban worker on card {task!r}" if kind == "worker" else "an agent another agent started"
        return _dumps({"ok": False, "action": TOOL_ADVISOR_SWEEP,
                       "reason": f"{who} may not run the advisor for every plan; the scheduled job or a person can",
                       "gaps": [actions_mod.WORKER_SCOPE_NOTE]})
    try:
        return _dumps(advisor_mod.sweep_answer(advisor_mod.sweep_now(trigger="cron"), action=TOOL_ADVISOR_SWEEP))
    except Exception as exc:
        return _dumps({"ok": False, "action": TOOL_ADVISOR_SWEEP, "error": f"{type(exc).__name__}: {exc}"})


TOOLS: tuple[tuple[str, dict, Callable[..., str]], ...] = (
    (TOOL_READ_STATUS, STATUS_SCHEMA, status_handler),
    (TOOL_READ_EVENTS, EVENTS_SCHEMA, events_handler),
    (TOOL_VALIDATE_REVISION, VALIDATE_SCHEMA, validate_handler),
    (TOOL_DEFINE_WORKFLOW, DEFINE_SCHEMA, define_workflow_handler),
    (TOOL_CREATE_TASKS, CREATE_TASKS_SCHEMA, create_tasks_handler),
    (TOOL_HANDOFF, HANDOFF_SCHEMA, handoff_handler),
    (TOOL_REPLY_ATTENTION, REPLY_ATTENTION_SCHEMA, reply_attention_handler),
    (TOOL_RECONCILE, RECONCILE_SCHEMA, reconcile_handler),
    (TOOL_RETRY_STEP, RETRY_STEP_SCHEMA, retry_step_handler),
    (TOOL_ADVISOR_SWEEP, ADVISOR_SWEEP_SCHEMA, advisor_sweep_handler),
)


def register_all(ctx) -> dict[str, Any]:
    """Register our tools through ctx.register_tool (the only sanctioned path)."""
    registered: list[str] = []
    skipped: list[dict[str, str]] = []
    for name, schema, handler in TOOLS:
        if not callable(getattr(ctx, "register_tool", None)):
            skipped.append({"tool": name, "reason": "ctx has no register_tool()"})
            continue
        try:
            # The full description goes to the host on purpose: it is where the honesty lives ("this
            # tool refuses in Manual mode because a person has to confirm"), and the host stores
            # ``description or schema["description"]`` verbatim (tools/registry.py:845) while clipping
            # only for its own listings (tools/deferral.py:703). Truncating here would cut the refusal
            # rule out of the text an agent reads before it calls.
            handle = ctx.register_tool(name=name, toolset=TOOLSET, schema=schema, handler=handler,
                                       description=schema["description"])
            if handle is None:
                skipped.append({"tool": name, "reason": "registry refused the name (already claimed)"})
            else:
                registered.append(name)
        except Exception as exc:
            skipped.append({"tool": name, "reason": f"{type(exc).__name__}: {exc}"})
    return {"registered": registered, "skipped": skipped, "toolset": TOOLSET}
