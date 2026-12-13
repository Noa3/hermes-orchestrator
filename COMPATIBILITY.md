# COMPATIBILITY — the API surface we are allowed to build on

**Audited build:** Hermes Agent / Hermes Desktop `1.0.2`, commit `750c82d8c6ea29fe0d431cd71d4baef86692eb64`,
built `2026-12-12T00:15:43Z`, source `aur`, distribution `pacman`, `updateMechanism: external`
(`/opt/hermes-agent/install-stamp.json:2-16`).

This file is a **freeze list**. Anything not listed here is not available to this plugin. If we need an
unlisted interface, it gets verified, added, and version-gated in the same commit — never assumed.

## How to keep this honest

- Every row cites `path:line` in the installed tree. Code, comments and docs in this repo stay English.
- Source of truth for wire names is the generated contract, cross-checked against the Python server.
  A name that appears only in a `.test.ts` is not evidence.
- Re-verify after any Hermes update:
  `bash scripts/compat-check.sh` (Phase 1 step 5 will add it; it greps the names below out of the
  installed tree and fails on any missing one).
- Desktop is updated by the OS package manager, so Hermes can move under us without our consent.
  That is why the gates below are mandatory rather than polite.

## Version gating policy

| Rule | Mechanism | Evidence |
| --- | --- | --- |
| Backend refuses to load on an older host | `requires_hermes` in `plugin.yaml`, compared against the running version at load time | `hermes_cli/plugins_manifest.py:504-512` → `requires_hermes_error()` calls `version_satisfies(spec, running_hermes_version())` |
| Spec syntax validated before shipping | `requires_hermes` spec validator | `hermes_cli/plugin_validate.py:86` → `_requires_hermes_spec_valid()` |
| Catalog default can be version-conditional | `default: ">=X"` judged like `requires_hermes` | `hermes_cli/plugin_catalog.py:86-95` |
| Desktop-only APIs are feature-detected, never assumed | optional chaining on context members the host itself documents as newer | `apps/desktop/src/contrib/plugin.ts:126,167,181,186,191` (`registerSettingsPage?`, `socket` no-op on OAuth remotes, `pet?.say`, `runAction?`, `preview?.executeJavaScript`, `files?.…`) |

We ship `requires_hermes: ">=1.0.2"` and treat every member outside the freeze list as optional.

## Gateway wire protocol

The contract is generated; the maps that matter:

| Map | Location | Content |
| --- | --- | --- |
| `RpcMethods` | `apps/shared/src/gateway-contract.generated.ts:6759` | 339 request/response methods |
| `CanonicalRpcMethods` | `:7570` | canonical (multi-profile) variant |
| `ServerRequestMap` | `:7742` | server→client requests (device.*, preview.*, terminal.read, vault.*, window.read) |
| `BackendGatewayEventMap` | `:7809` | the event stream payload map |

### Methods an orchestrator will actually call

Verified present in `RpcMethods` / `CanonicalRpcMethods` (line numbers from the same file):

| Purpose | Method | Note |
| --- | --- | --- |
| Fleet / profiles | `agents.list` `:6761`, `profiles.list`, `profiles.describe`, `profiles.create`, `profiles.configure` | `agents.list` is the registry-wide background-process summary for `/agents` |
| Sessions | `session.create`, `session.list`, `session.active_list`, `session.most_recent`, `session.resume`, `session.info`, `session.status`, `session.transcript`, `session.history`, `session.usage`, `session.steer`, `session.redirect`, `session.interrupt`, `session.detach`, `session.archive`, `session.branch`, `session.worktrees` `:7661` | `session.worktrees` = git checkouts the conversation and its subagents ran in — the anchor for workspace isolation |
| Event replay | `session.events.since` `:7145`, `session.events.stats` | "Replay events after a seq watermark on WS reconnect; truncated means refetch state" — this is our snapshot-recovery primitive |
| Queue control | `prompt.submit`, `prompt.steer_queued` `:7629`, `prompt.cancel`, `prompt.replace_queued`, `prompt.resume_queue` | steer refusals are named: `admission_started`, `session_idle`, `steer_unavailable`, `unsupported_control`, `not_found` |
| Subagents | `subagent.list`, `subagent.roster` `:7229`, `subagent.tail`, `subagent.steer`, `subagent.interrupt`, `delegation.status` `:6847`, `delegation.pause` | `delegation.status` = running subagent tree + spawn pause flag + limits |
| Human interaction | `clarify.respond` `:7580`, `clarify.lock`, `approval.pending` `:6763`, `approval.respond`, `inbox.list`, `inbox.read` | `approval.pending` replays approvals still waiting on a session — reconnect path. `clarify.respond` is generation-fenced; empty answer = skipped |
| Handoff to a channel | `handoff.request` `:6933`, `handoff.state` `:6935`, `handoff.fail` `:6931` | Means "queue a handoff to a messaging platform's home channel", **not** agent→agent task handoff. Do not overload this name |
| Workers | `worker.register` `:7669`, `worker.adopt` `:7665`, `worker.persist` `:7667` | register on an idle session; adopt verifies the live producer claim; persist is a sequence-fenced typed write |
| Background / durability | `cron.submit`, `cron.manage`, `cron.status`, `cron.recover`, `cron.cancel`, `spawn_tree.save` `:7223`, `spawn_tree.list`, `spawn_tree.load`, `process.list`, `process.kill` | `spawn_tree.save` persists a finished delegation tree snapshot |
| Capability negotiation | `gateway.capabilities`, `client.capabilities`, `client.hello` | `protocol_version: number` `:1586`, `protocol_versions: number[]` `:1607`; `client.hello` returns capabilities + per-session replay in one response `:5762-5764`; `resumed_handshake` gates the reconnect handshake `:5754` |
| Bot-to-bot | `bot_relay.deliver`, `bot_relay.reply`, `bot_relay.outbox.drain`, `bot_relay.cancel`, `bot_relay.settle`, `bot_relay.roster.sync`, `groups.*` (33 methods) | optional messaging channel for Needs Attention |
| Plugin lifecycle | `plugins.list`, `plugins.manage`, `plugins.catalog.lookup` | `plugins.manage` supports `install_desktop` / `remove_desktop` with a pinned `ref`/`inspected_sha` `:4738` |
| Tools / models | `tools.list`, `tools.show`, `tools.configure`, `toolsets.list`, `model.options`, `toolsets.list` | for the Agent Registry capability columns |
| Kanban | `kanban.run` `:7616` | **"Native-owner only: admit the dispatcher's current claim on a kanban task."** There is no kanban CRUD on the gateway |

**Consequence (freeze):** task CRUD goes through the Kanban plugin's HTTP API below, never through
gateway JSON-RPC. `kanban.run` is owned by the native dispatcher and is off-limits to us.

### Event types we may subscribe to

From `BackendGatewayEventMap` (`:7811-7969`), exact literals:

- Tool: `tool.start`, `tool.complete`, `tool.progress`, `tool.generating`, `tool.output_risk`
- Subagent: `subagent.start`, `subagent.spawn_requested`, `subagent.progress`, `subagent.tool`,
  `subagent.thinking`, `subagent.complete`
- Message/model output: `message.start`, `message.delta`, `message.interim`, `message.complete`,
  `thinking.delta`, `reasoning.delta`, `reasoning.available`
- Session lifecycle: `sessions.changed`, `session.info`, `session.usage`, `session.reclaimed`,
  `session.resume_progress`, `session.control.update`, `session.title`
- Execution/host: `background.complete`, `btw.complete`, `status.update`, `todo.updated`,
  `review.summary`, `agent.print`, `agent.terminal.output`, `terminal.close`, `cron.changed`
- Approval: `approval.cancelled` (pending/received arrive as RPC, not events)
- Plugin-visible: `plugin.card` — an existing plugin→UI channel worth investigating before we invent one
- Infra: `gateway.ready`, `setup.ready`, `projects.changed`, `platforms.changed`, `groups.changed`,
  `skills.changed`, `notification.show`, `notification.clear`

**Honesty rule inherited from the spec:** `thinking.delta` / `reasoning.*` exist, and we will **not**
render them as "what the agent is thinking". The inspector shows tool calls, tool results, status and
explicit decision reasons only.

## Kanban HTTP API (the task source of truth)

Mounted at `/api/plugins/kanban/` (`plugins/kanban/dashboard/plugin_api.py:1-3`, router at `:43`).
Every handler is a thin wrapper over `hermes_cli.kanban_db`, i.e. the same code path as the CLI.

| Area | Routes (`plugin_api.py` line) |
| --- | --- |
| Board | `GET /board:361`, `GET /boards:1414`, `POST /boards:1443`, `PATCH /boards/{slug}:1460`, `DELETE /boards/{slug}:1483`, `POST /boards/{slug}/export:1505`, `POST /boards/import:1523`, `POST /boards/{slug}/switch:1537` |
| Tasks | `POST /tasks:437`, `GET /tasks/{id}:381`, `PATCH /tasks/{id}:694`, `DELETE /tasks/{id}:721`, `POST /tasks/bulk:860` |
| Dependencies | `POST /links:819`, `DELETE /links:826` (`task_links` parent/child) |
| Assignment / lifecycle | `POST /tasks/{id}/reassign:1042`, `POST /tasks/{id}/reclaim:1011`, `POST /tasks/{id}/specify:1028`, `POST /tasks/{id}/decompose:1605` |
| Runs | `GET /runs/{run_id}:939`, `GET /runs/{run_id}/inspect:946`, `POST /runs/{run_id}/terminate:988`, `GET /workers/active:923`, `GET /tasks/{id}/log:1258` |
| Dispatch | `POST /dispatch?dry_run=&max=` `:1272` → `kbd.dispatch_once(...)`, described as a nudge so the UI does not wait out the **60 s dispatcher tick** |
| Comments / files | `POST /tasks/{id}/comments:804`, `GET+POST /tasks/{id}/attachments:466,473`, `GET+DELETE /attachments/{id}:507,525` |
| Meta | `GET /config:1152`, `GET /stats:1243`, `GET /assignees:1250`, `GET /diagnostics:884`, `GET /model-options:1283`, `GET /projects:1401`, `GET /estimate:1074`, `POST /tasks/{id}/estimate:1080`, `POST /tasks/{id}/home-subscribe/{platform}:1214` (+`DELETE:1231`) |
| Workflow | `GET /workflow:1628` → columns, order, drag allow-list from `kanban_workflow.DEFAULT_WORKFLOW` |
| Orchestration | `GET /orchestration:1636`, `PUT /orchestration:1678` |
| Live stream | `WS /events?since=<event_id>&board=<slug>` `:1805` — cursor captured at accept, `{"events":[…],"cursor":n}` frames, DB-polled tail, `4008` close on unauthorised upgrade or stale board |

### Hermes already owns orchestration primitives — we must not compete with them

`GET /orchestration` (`:1636-1660`) reads and `PUT` writes these `config.yaml → kanban:` knobs:
`orchestrator_profile`, `default_assignee`, `auto_decompose` (default true),
`auto_promote_children` (default true).

`POST /tasks/{id}/decompose` (`:1605`) already fans a triage task into children via an auxiliary LLM
(`hermes kanban decompose`) and returns `{ok, task_id, reason, fanout, child_ids, new_title}`. Non-OK is
deliberately **not** an HTTP error, so our client must read `ok`/`reason` instead of trusting status.

The dispatcher ticks every 60 s and `POST /dispatch` is only a nudge (`:1272`). `task_runs` carries
`claim_lock`, `claim_expires`, `worker_pid` — lease semantics already exist in the DB.

**Freeze:** Kanban owns task state, dependencies, claims and dispatch. Our plugin owns the *workflow
layer above it* (contracts, attempts, policies, event log, replay). We never write `tasks.status` behind
the dispatcher's back and never spawn a second scheduler.

## Desktop plugin surface

`PluginContext` members read directly from `apps/desktop/src/contrib/plugin.ts:115-193` — all VERIFIED,
signatures as declared:

`source`, `register`, `registerMany`, `registerSettingsPage`, `onDispose`,
`onEvent(type, listener) → disposer`, `setTimeout`, `setInterval`, `addEventListener`,
`rest(path, opts)`, `socket(path, onMessage) → disposer`, `os`, `pet`, `runAction(id)`, `listActions()`,
`preview`, `storage`, `files`, `i18n`.

Host-guaranteed semantics we rely on:

- `onEvent` is tracked: unload/reload/disable removes the listener, unlike a bare `host.onEvent`
  (`:131-135`). `'*'` subscribes to everything (`:129-130`, `contrib/events.ts:31,55`).
- `rest()` is scoped to **this plugin's own** `/api/plugins/<id>` namespace and is profile-aware; gateway
  JSON-RPC goes through `host.request` instead (`:153-157`).
- `socket()` auto-reconnects but "resolves to a no-op on OAuth remotes — treat it as an accelerator over
  your polling, never a replacement" (`:162-166`). Distributed mode must therefore poll as the fallback.
- Scoped timers/listeners are cleared on unload (`:137-150`, `:146-150`).
- `os` is result-shaped and never throws for a missing capability; `runAction` refuses non-view actions
  with `{ok:false}` rather than throwing (`:168-180`).
- `i18n` is plugin-scoped with no core `en.ts` edit needed (`:190-192`) → English default is native, not a
  workaround.

Still to freeze (audits in flight): the exact `PluginContribution` kinds, `PluginRestOptions`, the
capability string literals, `storage`/`files` quotas, `HermesPlugin` descriptor fields and lifecycle,
packaging/install expectations, and whether the host bundles a graph library we may reuse.

## Constraints this version imposes on the spec

| Spec wish | Reality on 1.0.2 | Consequence |
| --- | --- | --- |
| Kanban as persistent task store | Confirmed, and richer than assumed | Reuse it; no parallel task table for status |
| Own scheduler | Kanban dispatcher already runs on a 60 s tick with leases | We advise, Kanban dispatches; `POST /dispatch` is the only nudge |
| Push events everywhere | WS push degrades to no-op on OAuth/remote gateways | Every live view needs a polling fallback with an explicit staleness marker |
| Agent→agent handoff primitive | `handoff.*` is messaging-channel handoff | Agent→agent handoff is modelled as parent/child tasks + `task_links` + our event log |
| Kanban CRUD over gateway | Only `kanban.run` (native-owner) | Use the Kanban plugin REST routes; treat them as a versioned dependency |
| Package updates are ours to control | `updateMechanism: external` (pacman/AUR) | Compat checks must run at plugin start, not only at build time |
| Auto-decomposition is our job | `auto_decompose` + `/tasks/{id}/decompose` exist | Wrap, don't reimplement; keep our own contracts as the acceptance criteria |

## Open items (must close before Phase 2 code)

1. Can a plugin backend register **agent-facing tools** (the `orchestrator_*` tools)? If not, the tools
   become HTTP routes plus a skill/prompt surface instead. Blocking for Phase 3, not Phase 2.
2. Exact entrypoints the plugin loader calls, and whether a backend may subscribe to gateway/tool events.
3. Full `PluginContribution` kind list — decides the navigation the spec asks for.
4. Whether plugin-owned storage is per-profile or global, and its quota (matters for the event log).
5. What genuinely keeps running when Hermes Desktop closes (Unattended mode).
6. `plugin.card` semantics — may replace a custom notification path.

Each item is owned by the Phase 1 audit; the answer lands in this file with a `path:line` citation, and
if it comes back NOT FOUND that is recorded too, together with the searches that were run.
