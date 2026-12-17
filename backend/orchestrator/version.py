"""Single source of truth for identity, version and the declared surface.

Both manifests (``backend/plugin.yaml`` and ``backend/dashboard/manifest.json``) and the desktop
package are generated from this module by ``tools/gen_manifest.py`` — the one-version-constant rule
in ``PLUGIN_MINING.md`` P11. Nothing else in the tree may hardcode the plugin id or the version.
"""

from __future__ import annotations

PLUGIN_ID = "hermes-orchestrator"
VERSION = "1.0.8"
LABEL = "Orchestrator"
DESCRIPTION = (
    "Visual multi-agent orchestration over the Hermes Kanban board: workflow DAGs, autonomy "
    "policy, Needs Attention, drift reconciliation and a bounded recovery advisor. Kanban "
    "stays the task engine."
)
AUTHOR = "Paul Schindler-Saefkow"
HOMEPAGE = "https://github.com/Noa3/hermes-orchestrator"
LICENSE_ID = "MIT"
TAGS = ("orchestration", "kanban", "multi-agent", "observability")

# Lowest Hermes version we audited end-to-end. This is NOT a live-confirmed floor: ``1.0.2`` came
# from /opt/hermes-agent/install-stamp.json (displayVersion), ``hermes --version`` is unusable in
# the audit sandbox, and the host comparator returns True for an unparseable current version
# (COMPATIBILITY.md, "plugin.yaml on the Python side"). ``scripts/compat-check.sh`` records the real
# ``base_version`` on a running host and this value changes only with that evidence.
HERMES_FLOOR = "1.0.2"
MANIFEST_VERSION = 2

# ``kind`` is one of standalone|backend|exclusive|platform|model-provider; an unknown value warns
# and falls back to standalone (plugins_manifest.py:28,536). We are a backend + desktop package.
KIND = "backend"

# Capabilities map 1:1 to an existing trust gate (plugin_capabilities.py:30). We deliberately
# declare none in this scaffold: nothing here replaces a built-in tool, overrides an LLM route or
# posts conversation cards. ``conversation.cards`` is the one candidate for later (attention cards),
# and it is added only in the step that actually posts one, so the consent screen never promises a
# power we do not use.
CAPABILITIES: tuple[str, ...] = ()

# Kanban observer hooks, verbatim from the closed VALID_HOOKS set (hermes_cli/plugins.py:174-189).
# Kwargs per hook are documented in orchestrator/hooks.py.
HOOK_KANBAN: tuple[str, ...] = (
    "kanban_task_claimed",
    "kanban_task_completed",
    "kanban_task_blocked",
    "on_kanban_worker_spawned",
    "on_kanban_worker_exited",
    "on_kanban_worker_stale_claim",
    "on_kanban_task_updated",
    "on_kanban_dispatch_tick",
)

# The hook that puts an ordinary chat's write to Hermes' own approval (chat_gate.py; MASTER_ROADMAP M102-12). Verified:
# hermes_cli/plugins.py _get_pre_tool_call_directive_details ("approve" escalates ANY tool to the human gate).
CHAT_GATE_HOOKS: tuple[str, ...] = ("pre_tool_call",)

# Agent-facing tool names. The registry stores names verbatim and namespaces nothing
# (tools/registry.py:778), so the prefix is ours to carry.
TOOL_READ_STATUS = "orchestrator_status"
TOOL_READ_EVENTS = "orchestrator_events"
TOOL_VALIDATE_REVISION = "orchestrator_validate_revision"
TOOL_DEFINE_WORKFLOW = "orchestrator_define_workflow"
TOOL_CREATE_TASKS = "orchestrator_create_tasks"
TOOL_HANDOFF = "orchestrator_handoff"
TOOL_REPLY_ATTENTION = "orchestrator_reply_attention"
TOOL_RECONCILE = "orchestrator_reconcile"
TOOL_RETRY_STEP = "orchestrator_retry_step"
TOOL_ADVISOR_SWEEP = "orchestrator_advisor_sweep"
TOOL_NAMES: tuple[str, ...] = (
    TOOL_READ_STATUS,
    TOOL_READ_EVENTS,
    TOOL_VALIDATE_REVISION,
    TOOL_DEFINE_WORKFLOW,
    TOOL_CREATE_TASKS,
    TOOL_HANDOFF,
    TOOL_REPLY_ATTENTION,
    TOOL_RECONCILE,
    TOOL_RETRY_STEP,
    TOOL_ADVISOR_SWEEP,
)

# There is deliberately no ``orchestrator_set_pause``. Pausing is the human's control over the
# control plane (ARCHITECTURE.md § 10): its policy row requires that a person understood the scope,
# and no argument a model passes can be evidence of that. Registering a tool whose happy path an
# agent can never reach would be the fake button the spec forbids, so pause/resume is served only
# as the RPC below, which the desktop page calls after its own confirmation step.

# Gateway RPC served for our own desktop pane (plugin.<plugin_id>.<name>).
RPC_STATUS = "status"
RPC_EVENTS = "events"
RPC_PREFLIGHT = "preflight"
RPC_VALIDATE_REVISION = "validate_revision"
RPC_DEFINE_WORKFLOW = "define_workflow"
RPC_ASSIGN_AGENT = "assign_agent"
RPC_IMPORT_BOARD = "import_board"
RPC_CREATE_TASKS = "create_tasks"
RPC_HANDOFF = "handoff"
RPC_ATTENTION_REPLY = "attention_reply"
RPC_PAUSE = "pause"
RPC_POLICY_SET = "policy_set"
RPC_PROJECT_CREATE = "project_create"
RPC_PROJECT_RENAME = "project_rename"
RPC_PROJECT_ARCHIVE = "project_archive"
RPC_PROJECT_RESTORE = "project_restore"
RPC_PROJECT_DELETE = "project_delete"
RPC_PROJECT_LINK = "project_link"
RPC_PROJECT_UNLINK = "project_unlink"
RPC_PROJECT_IMPORT = "project_import"
RPC_PAUSE_ALL = "pause_all"
RPC_TEMPLATE_SAVE = "template_save"
RPC_TEMPLATE_DELETE = "template_delete"
RPC_BACKUP_NOW = "backup_now"
RPC_RETRY_STEP = "retry_step"
RPC_PROJECT_DUPLICATE = "project_duplicate"
RPC_WORKFLOW_COMPLETE = "workflow_complete"
RPC_RECORD_VERDICT = "record_verdict"
RPC_SETTINGS_SET = "settings_set"
RPC_PROJECT_PLAN_START = "project_plan_start"
RPC_PROJECT_PLAN_RECORD = "project_plan_record"
RPC_RECONCILE = "reconcile"
RPC_ADVISOR = "advisor"
RPC_ADVISOR_RUN = "advisor_run"
RPC_ADVISOR_JOB = "advisor_job"
#: Every GET read, through JSON-RPC: the pane reaches the orchestrator profile with `host.requestProfile`,
#: which carries RPC only; `ctx.rest` would follow the focused chat instead.
RPC_READ = "read"
RPC_NAMES: tuple[str, ...] = (
    RPC_STATUS,
    RPC_READ,
    RPC_EVENTS,
    RPC_PREFLIGHT,
    RPC_VALIDATE_REVISION,
    RPC_DEFINE_WORKFLOW,
    RPC_ASSIGN_AGENT,
    RPC_IMPORT_BOARD,
    RPC_CREATE_TASKS,
    RPC_HANDOFF,
    RPC_ATTENTION_REPLY,
    RPC_PAUSE,
    RPC_POLICY_SET,
    RPC_PROJECT_CREATE,
    RPC_PROJECT_RENAME,
    RPC_PAUSE_ALL,
    RPC_TEMPLATE_SAVE,
    RPC_TEMPLATE_DELETE,
    RPC_BACKUP_NOW,
    RPC_RETRY_STEP,
    RPC_PROJECT_IMPORT,
    RPC_PROJECT_DUPLICATE,
    RPC_PROJECT_ARCHIVE,
    RPC_PROJECT_RESTORE,
    RPC_PROJECT_DELETE,
    RPC_PROJECT_LINK,
    RPC_PROJECT_UNLINK,
    RPC_WORKFLOW_COMPLETE,
    RPC_RECORD_VERDICT,
    RPC_SETTINGS_SET,
    RPC_PROJECT_PLAN_START,
    RPC_PROJECT_PLAN_RECORD,
    RPC_RECONCILE,
    RPC_ADVISOR,
    RPC_ADVISOR_RUN,
    RPC_ADVISOR_JOB,
)

# The named cron advisor for Unattended mode. Created only when a person enables it through
# ``plugin.hermes-orchestrator.advisor_job`` after reading what it does; it is idempotent by name and
# it advises — it never dispatches (ARCHITECTURE.md § 9). Nothing installs it at plugin load.
CRON_ADVISOR_JOB = "hermes-orchestrator-advisor"

# Storage layout inside <hermes home>/plugin-data/hermes-orchestrator/ (plugins/plugin_storage.py).
DB_FILENAME = "data.db"

# Dashboard half: an API-only dashboard entry. ``tab.hidden`` "register[s] component/slots without
# adding a tab" (web_server_dashboard.py:596, applied at :602-603), which is exactly what we need:
# this half exists to mount our REST API, and the visible UI is the Desktop plugin's own
# ``routes`` + ``sidebar.nav`` contributions.
#
# Un-hiding it would add a *webapp* tab whose bundle comes from ``entry``, and the host defaults that
# to "dist/index.js" (web_server_dashboard.py:625) — a file we deliberately do not ship, because a
# second UI bundle would be a second implementation of the same page. So the tab stays hidden for as
# long as there is no webapp bundle, and tests/test_package.py fails if the manifest ever claims a
# visible tab without that bundle. Turning the webapp tab on is a real decision with a real file
# behind it, not a flag flip.
DASHBOARD_TAB_PATH = "/hermes-orchestrator"
DASHBOARD_TAB_POSITION = "end"
DASHBOARD_ICON = "Workflow"
DASHBOARD_HIDDEN = True
