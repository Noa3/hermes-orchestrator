"""Three agent-facing tools, all read-only, all under our own prefix.

The tool registry has no namespace mechanism (``tools/registry.py:600-630``, verified), so isolation is
by name: everything we contribute starts with ``orchestrator_``. ``override`` stays False — we replace
no built-in, and the host would demand ``allow_tool_override`` if we tried.

Each handler takes ``(args, **kw)`` and returns a JSON string, matching the shape bundled plugins use
(``plugins/web/xai/x_search.py:335``). No handler mutates anything; the one tool that touches policy
only *asks* the policy engine whether an apply would be permitted, and records the decision.
"""

from __future__ import annotations

import json
from typing import Any, Callable

from . import db as db_mod
from . import events as events_mod
from . import policy as policy_mod
from . import store as store_mod
from . import views
from .version import TOOL_READ_EVENTS, TOOL_READ_STATUS, TOOL_VALIDATE_REVISION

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
        "Validate the head revision of a workflow against the graph rules (acyclicity, reachability,"
        " fan-out, depth, assignee, board) and report whether the current autonomy policy would even"
        " allow applying a revision like it. Nothing is written and no task is created; a failing report"
        " is the answer, not an error."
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
    workflow_id = str(args.get("workflow_id") or "")
    caller = str(args.get("caller") or policy_mod.AGENT_CALLER)
    if not workflow_id:
        return _dumps({"ok": False, "error": "workflow_id is required"})
    out = views.validate_head(workflow_id, caller=caller)
    if out.get("revision") is None:
        return _dumps(out)
    mode = str(out.get("mode") or "")
    # The decision to apply a revision like this one is audited even here, where nothing is applied
    # (I5). A read-only tool must still not look like a silent pass.
    decision = policy_mod.check(policy_mod.ACTION_APPLY_REVISION, mode=mode or policy_mod.MANUAL,
                               caller=caller)
    out["policy"] = {"mode": mode, "would_allow_apply": decision.allowed, "reason": decision.reason,
                     "requires": list(decision.requires)}
    try:
        db_mod.with_write(lambda conn: store_mod.record_decision(
            conn, decision, workflow_id=workflow_id,
            context={"via": TOOL_VALIDATE_REVISION, "revision": out.get("revision")}))
    except Exception:
        out.setdefault("gaps", []).append("the policy decision could not be audited")
    return _dumps(out)


TOOLS: tuple[tuple[str, dict, Callable[..., str]], ...] = (
    (TOOL_READ_STATUS, STATUS_SCHEMA, status_handler),
    (TOOL_READ_EVENTS, EVENTS_SCHEMA, events_handler),
    (TOOL_VALIDATE_REVISION, VALIDATE_SCHEMA, validate_handler),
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
            handle = ctx.register_tool(name=name, toolset=TOOLSET, schema=schema, handler=handler,
                                       description=schema["description"][:200])
            if handle is None:
                skipped.append({"tool": name, "reason": "registry refused the name (already claimed)"})
            else:
                registered.append(name)
        except Exception as exc:
            skipped.append({"tool": name, "reason": f"{type(exc).__name__}: {exc}"})
    return {"registered": registered, "skipped": skipped, "toolset": TOOLSET}
