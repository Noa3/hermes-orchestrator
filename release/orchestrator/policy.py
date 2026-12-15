"""Autonomy as a server-side decision table, with hard limits and an audit trail.

The table in ``ARCHITECTURE.md`` § 10 is the contract; this module is its executable form. Two rules
from the spec's hard list live here rather than in the UI (I5, R: "authorisation is never a hidden
button"): a mutation is decided **server-side** on every call, and every decision — including the
denials — is written to ``policy_decision`` by :func:`orchestrator.store.record_decision`.

Each answer carries ``requires``: what still has to be true before the mutation may execute
(``explicit_user_confirmation``, ``registry_probe_confirms_capability``, …). ``allowed=True`` with a
non-empty ``requires`` is the honest form of "the Advisor may do this once the user has confirmed",
and the executor treats a missing requirement as a denial.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Mapping

MANUAL = "manual"
ASSISTED = "assisted"
AUTONOMOUS = "autonomous"
UNATTENDED = "unattended"
MODES: tuple[str, ...] = (MANUAL, ASSISTED, AUTONOMOUS, UNATTENDED)

# Action ids, one per row of the § 10 table.
ACTION_READ = "read"
ACTION_EDIT_DEFINITION = "edit_workflow_definition"
ACTION_APPLY_REVISION = "apply_revision"
ACTION_ASSIGN_AGENT = "assign_agent"
ACTION_SPLIT = "split"
ACTION_SKIP_CANCEL = "skip_or_cancel"
ACTION_CREATE_RECOVERY = "create_recovery"
ACTION_NUDGE_DISPATCH = "nudge_dispatch"
ACTION_GIT_WORKTREE = "git_worktree"
ACTION_NETWORK = "network_use"
ACTION_ANSWER_APPROVAL = "answer_approval"
ACTION_START_SESSION = "start_session"
ACTION_HANDOFF = "handoff"
ACTION_REPLY_ATTENTION = "reply_attention"
ACTION_PAUSE_RESUME = "pause_resume"
#: Installing or refreshing the one named cron job that wakes the Advisor (§ 9). It is a row on the
#: table because it is a mutation with a blast radius: whoever can schedule the sweeper can schedule
#: anything, so it is the user's decision in every mode and nobody's button in Unattended.
ACTION_SCHEDULE_ADVISOR = "schedule_advisor_job"
#: Changing the autonomy mode (and its limits) is the person's own act, not an action *inside* a mode.
#: It is still a row on this table, because the table's job is to answer "may this happen?" for every
#: mutation we serve — and "an agent may widen its own autonomy" must be a visible *no*, not an
#: omission a reader has to notice. Only the ``ui`` door with a ticked acknowledgement can satisfy it.
ACTION_SET_POLICY = "set_policy"

#: The one sentence that has to be true whenever pause is offered. It lives here, next to the action it
#: qualifies, because the UI, the RPC and the audit row must not be able to disagree about what pausing
#: means: our next step stops, the host's dispatcher does not (§ 9, § 10).
PAUSE_SCOPE = (
    "Paused means this plugin will not create or change Kanban work for this workflow. It does not "
    "stop Hermes' dispatcher from dispatching tasks that are already ready — that engine is the "
    "host's, and taking it over would be a second scheduler (ARCHITECTURE.md § 9)."
)
ACTIONS: tuple[str, ...] = (
    ACTION_READ, ACTION_EDIT_DEFINITION, ACTION_APPLY_REVISION, ACTION_ASSIGN_AGENT, ACTION_SPLIT,
    ACTION_SKIP_CANCEL, ACTION_CREATE_RECOVERY, ACTION_NUDGE_DISPATCH, ACTION_GIT_WORKTREE,
    ACTION_NETWORK, ACTION_ANSWER_APPROVAL, ACTION_START_SESSION, ACTION_HANDOFF,
    ACTION_REPLY_ATTENTION, ACTION_PAUSE_RESUME, ACTION_SCHEDULE_ADVISOR, ACTION_SET_POLICY,
)

USER_CALLER = "user"
AGENT_CALLER = "agent"
ADVISOR_CALLER = "advisor"
CALLERS: tuple[str, ...] = (USER_CALLER, AGENT_CALLER, ADVISOR_CALLER)

# Which door the request arrived through. ``ui`` is the desktop pane talking to our RPC — a click by
# the person logged into the gateway. ``tool`` is an agent calling one of our registered tools. The
# distinction decides one thing only: whether ``explicit_user_confirmation`` can be satisfied at all.
# A model passing ``confirmed: true`` is not evidence that a human clicked anything, so that
# requirement is unreachable from ``tool`` by construction (spec R: authorisation is not a button the
# server cannot see).
DOOR_UI = "ui"
DOOR_TOOL = "tool"
DOORS: tuple[str, ...] = (DOOR_UI, DOOR_TOOL)

# The ``requires`` vocabulary from § 10, as constants so the table above and the executor below agree
# on the exact strings.
REQ_USER_CONFIRMATION = "explicit_user_confirmation"
REQ_USER_CHOICE = "user_choice"
REQ_ADVISOR_RECOMMENDATION = "advisor_recommendation"
REQ_INLINE_REPORT = "inline_report_for_veto"
REQ_REGISTRY_PROBE = "registry_probe_confirms_capability"
REQ_POLICY_LIMITS = "within_policy_limits"
REQ_TASK_BOUND = "task_bound_to_workflow"
REQ_ROUTED_TO_TASK = "routed_to_task"
REQ_BOARD_SCOPE = "user_understands_board_keeps_running"
REQ_PATH_PREVIEW = "path_preview"

_APPROVAL_NEVER = "answering a Hermes approval prompt is out of scope in every mode (I5)"
_UNATTENDED_EDIT = "Unattended never edits a workflow definition: the cron advisor only advises, " \
                   "so a schedule can never rewrite the plan (ARCHITECTURE.md § 9)"
_ADVISOR_NEVER_WRITES = "the cron advisor never writes to another profile's task; it raises a " \
                        "Needs Attention item instead (ARCHITECTURE.md § 9)"


@dataclass(frozen=True)
class Limits:
    """Hard limits, none of them advisory (ARCHITECTURE.md § 10).

    ``None`` means "no budget declared". For money and tokens that is not an unlimited: an action
    that would spend without a declared budget is denied, because an undeclared budget is exactly
    the situation the spec refuses to paper over.
    """

    max_agents: int = 4
    max_parallel_tasks: int = 4
    max_fan_out: int = 4
    max_nodes: int = 60
    max_depth: int = 24
    max_wallclock_per_node_s: int | None = None
    max_wallclock_per_workflow_s: int | None = None
    max_tokens_per_node: int | None = None
    max_tokens_per_workflow: int | None = None
    max_cost_usd: float | None = None
    max_cost_usd_per_node: float | None = None
    max_automatic_retries: int = 1
    #: § 11's bounded response. One automatic recovery per node per cause class is the per-node
    #: ceiling (``max_automatic_retries``); this is the second, global ceiling for a whole workflow.
    #: When either is reached the Advisor proposes nothing further and the item stays in Needs
    #: Attention — a bounded loop that stops is a feature, an unbounded one is an incident.
    max_automatic_recoveries_per_workflow: int = 2
    #: § 11, row "Blocked too long": how long a task may sit blocked — measured from the moment we
    #: first *observed* it blocked, because we do not own a status timestamp — before it becomes an
    #: attention item. 0 means "report the first observation immediately".
    blocked_attention_window_s: int = 3600
    allowed_models: tuple[str, ...] = ()
    allowed_providers: tuple[str, ...] = ()
    allowed_toolsets: tuple[str, ...] = ()
    allowed_hosts: tuple[str, ...] = ()
    allowed_directories: tuple[str, ...] = ()
    network_allowlist: tuple[str, ...] = ()
    allow_git_actions: bool = False
    allow_skip_cancel: bool = False

    def to_json(self) -> str:
        return json.dumps({
            "max_agents": self.max_agents, "max_parallel_tasks": self.max_parallel_tasks,
            "max_fan_out": self.max_fan_out, "max_nodes": self.max_nodes, "max_depth": self.max_depth,
            "max_wallclock_per_node_s": self.max_wallclock_per_node_s,
            "max_wallclock_per_workflow_s": self.max_wallclock_per_workflow_s,
            "max_tokens_per_node": self.max_tokens_per_node,
            "max_tokens_per_workflow": self.max_tokens_per_workflow,
            "max_cost_usd": self.max_cost_usd, "max_cost_usd_per_node": self.max_cost_usd_per_node,
            "max_automatic_retries": self.max_automatic_retries,
            "max_automatic_recoveries_per_workflow": self.max_automatic_recoveries_per_workflow,
            "blocked_attention_window_s": self.blocked_attention_window_s,
            "allowed_models": list(self.allowed_models), "allowed_providers": list(self.allowed_providers),
            "allowed_toolsets": list(self.allowed_toolsets), "allowed_hosts": list(self.allowed_hosts),
            "allowed_directories": list(self.allowed_directories),
            "network_allowlist": list(self.network_allowlist),
            "allow_git_actions": self.allow_git_actions, "allow_skip_cancel": self.allow_skip_cancel,
        }, sort_keys=True)

    @classmethod
    def from_json(cls, raw: str | Mapping[str, Any] | None) -> "Limits":
        data = json.loads(raw) if isinstance(raw, str) else dict(raw or {})
        known = {f for f in cls.__dataclass_fields__}
        kwargs = {k: v for k, v in data.items() if k in known}
        for key in ("allowed_models", "allowed_providers", "allowed_toolsets", "allowed_hosts",
                    "allowed_directories", "network_allowlist"):
            if isinstance(kwargs.get(key), list):
                kwargs[key] = tuple(kwargs[key])
        return cls(**kwargs)

    def breaches(self, usage: Mapping[str, Any]) -> list[str]:
        """Names of the limits ``usage`` would exceed. Empty list means nothing is crossed."""
        crossed: list[str] = []
        pairs = (
            ("active_agents", self.max_agents),
            ("parallel_tasks", self.max_parallel_tasks),
            ("fan_out", self.max_fan_out),
            ("node_count", self.max_nodes),
            ("depth", self.max_depth),
            ("node_wallclock_s", self.max_wallclock_per_node_s),
            ("workflow_wallclock_s", self.max_wallclock_per_workflow_s),
            ("node_tokens", self.max_tokens_per_node),
            ("workflow_tokens", self.max_tokens_per_workflow),
            ("workflow_cost_usd", self.max_cost_usd),
            ("node_cost_usd", self.max_cost_usd_per_node),
            ("retries", self.max_automatic_retries),
            ("automatic_recoveries", self.max_automatic_recoveries_per_workflow),
        )
        for key, cap in pairs:
            value = usage.get(key)
            if cap is not None and isinstance(value, (int, float)) and value > cap:
                crossed.append(key)
        return crossed


#: The limits a person may set on the page (1.0.0 R10): whole numbers, enforced by the engine, with the bounds the
#: server checks. Everything else in :class:`Limits` stays at its default or is set by the plan's own definition —
#: token and cost budgets in particular, because no such figures reach a plugin to enforce them against.
SETTABLE_LIMITS: tuple[dict[str, Any], ...] = (
    {"key": "max_parallel_tasks", "min": 1, "max": 100},
    {"key": "max_agents", "min": 1, "max": 100},
    {"key": "max_fan_out", "min": 1, "max": 100},
    {"key": "max_nodes", "min": 1, "max": 500},
    {"key": "max_automatic_retries", "min": 0, "max": 10},
    {"key": "max_automatic_recoveries_per_workflow", "min": 0, "max": 50},
    {"key": "blocked_attention_window_s", "min": 0, "max": 7 * 24 * 3600},
)


def check_settable(changes: Mapping[str, Any]) -> list[str]:
    """Why each requested limit change is refused (empty: all valid). Whole numbers only — a bool is not one."""
    bounds = {spec["key"]: spec for spec in SETTABLE_LIMITS}
    problems: list[str] = []
    for key, value in changes.items():
        spec = bounds.get(key)
        if spec is None:
            problems.append(f"{key} is not a limit that can be set here ({', '.join(bounds)})")
        elif type(value) is not int:
            problems.append(f"{key} must be a whole number, not {value!r}")
        elif not spec["min"] <= value <= spec["max"]:
            problems.append(f"{key} must be between {spec['min']} and {spec['max']}, not {value}")
    return problems


@dataclass(frozen=True)
class Decision:
    action: str
    mode: str
    allowed: bool
    reason: str
    requires: tuple[str, ...] = ()
    limits_breached: tuple[str, ...] = ()

    def to_dict(self) -> dict[str, Any]:
        return {"action": self.action, "mode": self.mode, "allowed": self.allowed,
                "reason": self.reason, "requires": list(self.requires),
                "limits_breached": list(self.limits_breached)}


def _decide(action: str, mode: str, limits: Limits, caller: str,
            usage: Mapping[str, Any]) -> tuple[bool, str, tuple[str, ...]]:
    """The § 10 table, one branch per row. Returns ``(allowed, reason, requires)``."""
    if action == ACTION_READ:
        return True, "reads are permitted in every mode", ()

    if action == ACTION_ANSWER_APPROVAL:
        return False, _APPROVAL_NEVER, ()

    if action == ACTION_EDIT_DEFINITION:
        if mode == UNATTENDED:
            return False, _UNATTENDED_EDIT, ()
        return True, f"{mode} may edit a workflow definition locally", ()

    if action == ACTION_APPLY_REVISION:
        if mode == UNATTENDED:
            return False, _UNATTENDED_EDIT, ()
        if mode == MANUAL:
            return True, "Manual applies only after an explicit confirmation", \
                ("explicit_user_confirmation",)
        if mode == ASSISTED:
            return True, "Assisted applies automatically and reports it inline so it can be vetoed", \
                ("inline_report_for_veto",)
        return True, "auto within policy limits", ("within_policy_limits",)

    if action == ACTION_ASSIGN_AGENT:
        if mode == MANUAL:
            return True, "Manual: the user picks the agent", ("user_choice",)
        if mode == ASSISTED:
            return True, "Assisted: the Advisor recommends, the user confirms", \
                ("advisor_recommendation", "explicit_user_confirmation")
        if not usage.get("registry_confirmed"):
            return False, "the Registry probe does not confirm this assignee's capability (P8)", \
                ("registry_probe_confirms_capability",)
        return True, "auto because the Registry probe confirms the capability", ()

    if action == ACTION_SPLIT:
        width = usage.get("width")
        if isinstance(width, (int, float)) and limits.max_fan_out is not None \
                and width > limits.max_fan_out:
            return False, f"fan-out {width} exceeds max_fan_out={limits.max_fan_out}", ()
        if mode == MANUAL:
            return True, "Manual: confirm before splitting", ("explicit_user_confirmation",)
        if mode == ASSISTED and isinstance(width, (int, float)) and width > 1:
            return True, "Assisted confirms a split wider than one", ("explicit_user_confirmation",)
        return True, f"{mode} may fan out within the policy width", ("within_policy_limits",)

    if action == ACTION_SKIP_CANCEL:
        if mode in (MANUAL, ASSISTED):
            return True, f"{mode} may skip or cancel a node", ()
        if mode == AUTONOMOUS:
            if limits.allow_skip_cancel:
                return True, "the policy explicitly lists skip/cancel", ()
            return False, "the policy does not list skip/cancel for Autonomous mode", ()
        return False, "Unattended never skips or cancels by default; this raises an attention item", ()

    if action == ACTION_CREATE_RECOVERY:
        retries = usage.get("retries")
        if isinstance(retries, (int, float)) and retries > limits.max_automatic_retries:
            return False, (f"retry budget exhausted ({retries} > {limits.max_automatic_retries}); "
                           f"this becomes an attention item"), ()
        if mode == MANUAL:
            return True, "Manual: confirm the recovery task", ("explicit_user_confirmation",)
        if mode == ASSISTED:
            return True, "Assisted creates recovery and reports it", ("inline_report_for_veto",)
        return True, "auto within the retry budget", ("within_policy_limits",)

    if action == ACTION_NUDGE_DISPATCH:
        if caller != USER_CALLER:
            return False, ("the dispatch kick is the user's button, never an agent or advisor action "
                           "(ARCHITECTURE.md § 9)"), ()
        if mode in (MANUAL, ASSISTED):
            return True, f"{mode}: the user may kick the dispatcher", ()
        return False, ("Autonomous and Unattended never nudge the dispatcher; Hermes owns dispatch "
                       "(ARCHITECTURE.md § 9)"), ()

    if action == ACTION_GIT_WORKTREE:
        if mode == UNATTENDED:
            return False, "Unattended performs no git or worktree actions by default", ()
        if not limits.allow_git_actions:
            return False, "the policy does not allow git actions", ()
        path = str(usage.get("path") or "")
        if not path:
            return False, "a git action needs an explicit path", ("path_preview",)
        if limits.allowed_directories and not any(
                path == base or path.startswith(str(base).rstrip("/") + "/")
                for base in limits.allowed_directories):
            return False, (f"{path!r} is outside the policy's allowed directories; a git action is "
                           f"pinned to the workflow workspace"), ()
        return True, "git action inside an allowed directory", ("path_preview",)

    if action == ACTION_NETWORK:
        target = str(usage.get("network_target") or "")
        if not limits.network_allowlist:
            return False, "the policy declares no network allowlist, so network use is denied", ()
        if target and any(target == host or target.endswith("." + host)
                          for host in limits.network_allowlist):
            return True, f"{target} is on the network allowlist", ()
        return False, f"{target!r} is not on the network allowlist", ()

    if action == ACTION_START_SESSION:
        if isinstance(usage.get("active_agents"), (int, float)) \
                and usage["active_agents"] >= limits.max_agents:
            return False, (f"max_agents={limits.max_agents} reached; starting another agent needs an "
                           f"attention item"), ()
        if mode == MANUAL:
            return True, "Manual: confirm before starting an agent", ("explicit_user_confirmation",)
        return True, f"{mode} may start an agent within max_agents", ("within_policy_limits",)

    if action == ACTION_HANDOFF:
        if caller == ADVISOR_CALLER:
            return False, _ADVISOR_NEVER_WRITES, ()
        if mode == MANUAL:
            return True, ("Manual: a handoff writes to another profile's task, so the user confirms "
                          "the target and the text first"), (REQ_USER_CONFIRMATION,)
        if mode == ASSISTED:
            return True, ("Assisted: the Advisor proposes the handoff, the user confirms it before "
                          "anything is written"), (REQ_ADVISOR_RECOMMENDATION, REQ_USER_CONFIRMATION)
        if not usage.get("task_bound_to_workflow"):
            return False, ("Autonomous may only hand off inside a workflow this node belongs to; an "
                           "unbound Kanban task belongs to whoever created it"), (REQ_TASK_BOUND,)
        return True, "auto inside the bound workflow", ()

    if action == ACTION_REPLY_ATTENTION:
        if caller == ADVISOR_CALLER:
            return False, ("a scheduled job never answers a human's question on a human's behalf; "
                           "it leaves the item open and summarises it"), ()
        if not usage.get("routes_to_task"):
            return False, ("the reply has nowhere to go: this attention item is not routed to a Kanban "
                           "task we can see, so nothing was sent"), (REQ_ROUTED_TO_TASK,)
        return True, f"{mode} may answer an attention item on the task that raised it", \
            (REQ_ROUTED_TO_TASK,)

    if action == ACTION_PAUSE_RESUME:
        if caller in (ADVISOR_CALLER, AGENT_CALLER):
            return False, ("pause and resume are the human's control over the control plane: neither an "
                           "agent nor the advisor may pause the machinery it is itself subject to "
                           "(ARCHITECTURE.md § 9)"), ()
        if not usage.get("user_understands_board_keeps_running"):
            return False, ("the caller did not acknowledge the scope: pausing gates our own next step "
                           "only, it does not stop Hermes from dispatching tasks that are already "
                           "ready"), (REQ_BOARD_SCOPE,)
        return True, ("the user paused or resumed our control plane after reading what that does and "
                      "does not change on the board"), (REQ_BOARD_SCOPE,)

    if action == ACTION_SCHEDULE_ADVISOR:
        if caller == ADVISOR_CALLER:
            return False, ("the sweeper cannot install or move its own trigger: a job that can "
                           "re-schedule itself is a feedback loop, and the person running the gateway "
                           "decides what runs on a clock (ARCHITECTURE.md § 9)"), ()
        if caller == AGENT_CALLER:
            return False, ("an agent may not install the cron job that wakes the advisor; putting work "
                           "on a clock is the user's decision, not a side effect of a tool call"), ()
        return True, (f"{mode}: the user may enable the named advisor job after reading what it does "
                      f"and does not do"), (REQ_USER_CONFIRMATION,)

    if action == ACTION_SET_POLICY:
        # The mode cannot govern its own change: a workflow locked to Manual must still be releasable,
        # otherwise the only way out of the default would be editing SQLite by hand (A13). What the
        # table *can* say is who may do it, and that is nobody but the person at the UI door.
        if caller == ADVISOR_CALLER:
            return False, ("a scheduled job never widens the autonomy it runs under; the person who "
                           "owns the gateway decides that (ARCHITECTURE.md § 9)"), ()
        if caller == AGENT_CALLER:
            return False, ("an agent may not raise its own autonomy: a model writing \"confirmed\" into "
                           "its arguments is not evidence that a human agreed (§ 10)"), ()
        return True, (f"a person may change autonomy from {mode}; the change is audited with the mode "
                      f"it came from"), (REQ_USER_CONFIRMATION,)

    return False, f"unknown action {action!r}: denied", ()


def unmet_requires(decision: Decision, *, door: str, facts: Mapping[str, Any]) -> list[str]:
    """Which of ``decision.requires`` this call cannot honestly claim.

    One place decides this, because it is the security-relevant part: a requirement is satisfied only
    by evidence the executor actually holds, and an unrecognised requirement is never assumed
    satisfied. ``explicit_user_confirmation`` and ``user_choice`` are reachable from the ``ui`` door
    only — the desktop page asks a person, and the click is what we see.
    """
    unmet: list[str] = []
    for req in decision.requires:
        if req == REQ_USER_CONFIRMATION:
            if door != DOOR_UI or not facts.get("confirmed"):
                unmet.append(req)
        elif req == REQ_USER_CHOICE:
            if door != DOOR_UI or not facts.get("assignee_chosen"):
                unmet.append(req)
        elif req == REQ_ADVISOR_RECOMMENDATION:
            if not str(facts.get("advisor_reason") or "").strip():
                unmet.append(req)
        elif req == REQ_INLINE_REPORT:
            # Satisfied by construction: every mutation result carries the effect it performed and
            # the pause button that stops the next one, which is what "report so it can be vetoed"
            # means for a request/response tool.
            continue
        elif req == REQ_REGISTRY_PROBE:
            if not facts.get("registry_confirmed"):
                unmet.append(req)
        elif req == REQ_POLICY_LIMITS:
            if decision.limits_breached:
                unmet.append(req)
        elif req == REQ_TASK_BOUND:
            if not facts.get("task_bound_to_workflow"):
                unmet.append(req)
        elif req == REQ_ROUTED_TO_TASK:
            if not facts.get("routes_to_task"):
                unmet.append(req)
        elif req == REQ_BOARD_SCOPE:
            if not facts.get("understands_board_scope"):
                unmet.append(req)
        elif req == REQ_PATH_PREVIEW:
            if not facts.get("path_previewed"):
                unmet.append(req)
        else:
            unmet.append(req)
    return unmet


def check(action: str, *, mode: str = MANUAL, limits: Limits | None = None, caller: str = AGENT_CALLER,
          context: Mapping[str, Any] | None = None) -> Decision:
    """Decide one mutation. Unknown mode or action is denied, never defaulted to allowed."""
    lim = limits or Limits()
    if mode not in MODES:
        return Decision(action, mode, False, f"unknown autonomy mode {mode!r}: denied")
    if caller not in CALLERS:
        return Decision(action, mode, False, f"unknown caller {caller!r}: denied")
    usage = dict(context or {})
    allowed, reason, requires = _decide(action, mode, lim, caller, usage)
    breached = tuple(lim.breaches(usage))
    if breached:
        allowed = False
        reason = f"hard limit exceeded: {', '.join(breached)} — {reason}"
    return Decision(action=action, mode=mode, allowed=allowed, reason=reason,
                    requires=tuple(requires), limits_breached=breached)


def table() -> list[dict[str, Any]]:
    """The whole table rendered for the UI, so the policy shown is the policy enforced."""
    return [check(a, mode=m).to_dict() for a in ACTIONS for m in MODES]
