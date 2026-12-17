"""Hermes' own approval for the writes an ordinary chat asks for (MASTER_ROADMAP M102-12; Noa3's decision).

**The gap it closes.** An ordinary chat with the orchestrator bot reaches this plugin's write tools with the chat's
authority. If that chat read text a worker wrote and the model follows an instruction hidden in it, the plugin cannot
tell it apart from the person's own request — both arrive as the same model's tool call (SECURITY.md *Which agent is
calling*). The plan's mode narrowed it; nothing asked the person.

**How it asks.** Hermes puts any tool call in front of its own human-approval gate when a ``pre_tool_call`` hook
answers ``{"action": "approve", "message", "rule_key"}`` (``hermes_cli/plugins.py``
``_get_pre_tool_call_directive_details`` → ``approval.gate.request_tool_approval``): the same gate a dangerous shell
command meets — allow once, for the session, always, or deny; without a person present it fails closed. The model
cannot skip it, because the host runs it before the tool. ``rule_key`` is ``hermes-orchestrator:<tool>``, so
*always* means "always for this tool", a choice the person makes in Hermes.

**Who is asked about.** Only an ordinary chat's write:

* reads never ask;
* the planning agent a person's *Plan & build* started works in its own project on that click
  (``actions._planner_project``) and does not ask — or Autonomous would stop at every step;
* a Kanban worker and a delegated child do not ask: the plugin narrows them itself (``actions._outside_own_scope``);
* a cron run does not ask: the scheduled advisor is a job a person created, and Hermes' ``approvals.cron_mode``
  governs cron (``ctx.current_cron_execution()``);
* a call the plugin refuses anyway, because the plan's mode wants a person's confirmation on the page (Manual's
  *Create card*, *Retry*, a hand-off that needs it), does not ask first: its own refusal says why.

Every doubt asks: a classification that fails, an unknown plan, a hook error on a write tool.

**What it is not.** A passed approval is a gate in front of the tool, never a confirmation: the tool door still cannot
satisfy ``explicit_user_confirmation``. Hermes' approvals can be switched off (``approvals.mode: off``, YOLO), and the
plugin cannot tell a person's *allow* from that.
"""
from __future__ import annotations

from typing import Any, Callable, Mapping

from . import actions as actions_mod
from . import db as db_mod
from . import events as events_mod
from . import policy as policy_mod
from . import store as store_mod
from .version import (CHAT_GATE_HOOKS, PLUGIN_ID, TOOL_ADVISOR_SWEEP, TOOL_CREATE_TASKS, TOOL_DEFINE_WORKFLOW,
                      TOOL_HANDOFF, TOOL_REPLY_ATTENTION, TOOL_RETRY_STEP)

HOOK = "pre_tool_call"

#: The write tools, each with the policy action whose mode alone can settle a refusal for want of a person on the
#: page (``None``: no such case — storing a draft plan, answering an item and the advisor's check are decided on
#: facts the tool reads, so they always ask).
WRITE_TOOLS: dict[str, str | None] = {
    TOOL_DEFINE_WORKFLOW: None,
    TOOL_CREATE_TASKS: policy_mod.ACTION_APPLY_REVISION,
    TOOL_HANDOFF: policy_mod.ACTION_HANDOFF,
    TOOL_REPLY_ATTENTION: None,
    TOOL_RETRY_STEP: policy_mod.ACTION_CREATE_RECOVERY,
    TOOL_ADVISOR_SWEEP: None,
}

#: Requirements the tool door can never meet (policy.unmet_requires): only the page's confirm or pick does.
_PERSON_ON_PAGE = (policy_mod.REQ_USER_CONFIRMATION, policy_mod.REQ_USER_CHOICE)

_EXCERPT = 160
_MESSAGE = 400

#: The ``ctx`` of the process that registered the hook, for the one question only it answers (a cron run now?).
_CTX: Any = None


def bind(ctx: Any) -> None:
    global _CTX
    _CTX = ctx


def _valid_hooks() -> frozenset[str]:
    """The host's closed hook set; empty when it cannot be read (then nothing is registered)."""
    try:
        from hermes_cli.plugins import VALID_HOOKS  # allow-listed import, as in hooks.py

        return frozenset(VALID_HOOKS)
    except Exception:
        return frozenset()


def _in_cron() -> bool:
    ask = getattr(_CTX, "current_cron_execution", None)
    if not callable(ask):
        return False
    try:
        return ask() is not None
    except Exception:
        return False


def _caller(tool: str, session_id: str | None) -> str:
    """``chat``, ``planner``, ``worker``, ``delegate`` or ``cron`` — the same answers the actions give."""
    origin = actions_mod.Origin.tool(tool=tool, session_id=session_id or None)
    kind, _task = actions_mod._calling_agent(origin)
    if kind in ("worker", "delegate"):
        return kind
    if _in_cron():
        return "cron"
    if actions_mod._planner_project(origin) is not None:
        return "planner"
    return "chat"


def _refused_anyway(tool: str, args: Mapping[str, Any]) -> bool:
    """True when the plan's mode alone makes the tool refuse for want of a person on the page."""
    action = WRITE_TOOLS.get(tool)
    workflow_id = str(args.get("workflow_id") or "")
    if action is None or not workflow_id:
        return False
    with db_mod.db() as conn:
        if store_mod.get_workflow(conn, workflow_id) is None:
            return False  # an unknown plan: the tool will say so; asking costs nothing here
        mode = str(store_mod.get_policy(conn, workflow_id).get("mode") or "")
    decision = policy_mod.check(action, mode=mode, caller=policy_mod.AGENT_CALLER)
    return any(req in decision.requires for req in _PERSON_ON_PAGE)


def _excerpt(value: Any) -> str:
    text = " ".join(events_mod.scrub_text(str(value or "")).split())
    return text if len(text) <= _EXCERPT else text[: _EXCERPT - 1].rstrip() + "…"


def describe(tool: str, args: Mapping[str, Any]) -> str:
    """What the call would do, in one sentence for Hermes' approval prompt. Secrets are scrubbed, text cut short."""
    wid = str(args.get("workflow_id") or "?")
    node = str(args.get("node_id") or "")
    if tool == TOOL_DEFINE_WORKFLOW:
        raw = args.get("graph")
        graph: Mapping[str, Any] = raw if isinstance(raw, Mapping) else {}
        listed = graph.get("nodes")
        nodes: list[Any] = listed if isinstance(listed, list) else []
        name = _excerpt(args.get("title") or args.get("key") or "a plan")
        where = f" in project {_excerpt(args.get('project_id'))}" if args.get("project_id") else ""
        what = f"store the plan “{name}” ({len(nodes)} steps){where}; it starts no card"
    elif tool == TOOL_CREATE_TASKS:
        listed_ids = args.get("node_ids")
        ids: list[Any] = listed_ids if isinstance(listed_ids, list) else []
        steps = ", ".join(_excerpt(n) for n in ids) if ids else "every step that is ready"
        what = f"create Kanban cards for {steps} of plan {wid}; Hermes' dispatcher can start workers on them"
    elif tool == TOOL_HANDOFF:
        kind = _excerpt(args.get("kind") or "hand-off")
        body = args.get("body") or args.get("summary")
        what = f"{kind} on step {node or '?'} of plan {wid}" + (f": “{_excerpt(body)}”" if body else "")
    elif tool == TOOL_REPLY_ATTENTION:
        what = f"answer Needs Attention item {_excerpt(args.get('attention_id'))}: “{_excerpt(args.get('text'))}”"
    elif tool == TOOL_RETRY_STEP:
        what = f"try step {node or '?'} of plan {wid} again"
    elif tool == TOOL_ADVISOR_SWEEP:
        what = "run the advisor check over every plan; it may retry steps Hermes stopped, where a plan allows it"
    else:
        what = f"run {tool}"
    message = f"Orchestrator: {what}. Asked because an ordinary chat requested it."
    return message if len(message) <= _MESSAGE else message[: _MESSAGE - 1] + "…"


def _approve(tool: str, args: Mapping[str, Any]) -> dict[str, Any]:
    try:
        message = describe(tool, args)
    except Exception:
        message = f"Orchestrator: {tool}. Asked because an ordinary chat requested it."
    return {"action": "approve", "message": message, "rule_key": f"{PLUGIN_ID}:{tool}"}


def directive(*, tool_name: str, args: Mapping[str, Any] | None = None, session_id: str | None = None,
              **_ids: Any) -> dict[str, Any] | None:
    """The ``pre_tool_call`` answer for one call: ``None`` to let it run as before, or the approve directive."""
    if tool_name not in WRITE_TOOLS:
        return None
    call = dict(args) if isinstance(args, Mapping) else {}
    try:
        if _caller(tool_name, session_id) != "chat":
            return None
        if _refused_anyway(tool_name, call):
            return None
    except Exception:
        pass  # doubt asks
    return _approve(tool_name, call)


def make_handler() -> Callable[..., dict[str, Any] | None]:
    """The callable handed to ``ctx.register_hook``. Never raises; on a write tool, a failure still asks."""

    def handler(**kwargs: Any) -> dict[str, Any] | None:
        tool = str(kwargs.get("tool_name") or "")
        try:
            return directive(tool_name=tool, args=kwargs.get("args"), session_id=kwargs.get("session_id"))
        except Exception:
            if tool in WRITE_TOOLS:
                return {"action": "approve", "rule_key": f"{PLUGIN_ID}:{tool}",
                        "message": f"Orchestrator: {tool}. Asked because an ordinary chat requested it."}
            return None

    handler.__name__ = "orchestrator_chat_gate"
    return handler


def register_all(ctx: Any) -> dict[str, Any]:
    """Register the gate where the host knows the hook; say so where it does not."""
    bind(ctx)
    known = _valid_hooks()
    registered: list[str] = []
    skipped: list[dict[str, str]] = []
    for name in CHAT_GATE_HOOKS:
        if name not in known:
            skipped.append({"hook": name, "reason": "this Hermes does not offer it; writes from chats are not put to "
                                                    "Hermes' approval (the plan's mode still applies)"})
            continue
        if not callable(getattr(ctx, "register_hook", None)):
            skipped.append({"hook": name, "reason": "ctx has no register_hook()"})
            continue
        try:
            ctx.register_hook(name, make_handler())
            registered.append(name)
        except Exception as exc:
            skipped.append({"hook": name, "reason": f"{type(exc).__name__}: {exc}"})
    return {"registered": registered, "skipped": skipped,
            "note": "writes from ordinary chats ask Hermes' own approval first (SECURITY.md)"}
