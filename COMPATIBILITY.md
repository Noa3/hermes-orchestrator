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
| Agent backend refuses to load on an older host | `requires_hermes` in `plugin.yaml`, compared against the running version at load time | `hermes_cli/plugins_manifest.py:504-512` → `requires_hermes_error()` calls `version_satisfies(spec, running_hermes_version())` |
| Spec syntax validated before shipping | `requires_hermes` spec validator | `hermes_cli/plugin_validate.py:86` → `_requires_hermes_spec_valid()` |
| Catalog default can be version-conditional | `default: ">=X"` judged like `requires_hermes` | `hermes_cli/plugin_catalog.py:86-95` |
| **The desktop loader enforces nothing** | `requires_hermes` is agent-side only; desktop merely displays it | NOT FOUND in `apps/desktop/src/contrib/runtime-loader.ts` / `electron/desktop-plugin-install.ts` / `electron/desktop-plugins-root.ts` (zero hits, no `semver` import); display only at `apps/desktop/src/store/connection-request.ts:245` |
| Desktop-only APIs are feature-detected, never assumed | optional chaining on context members the host itself documents as newer | `apps/desktop/src/contrib/plugin.ts:126,167,181,186,191` (`registerSettingsPage?`, `socket` no-op on OAuth remotes, `pet?.say`, `runAction?`, `preview?.executeJavaScript`, `files?.…`) |

We ship `requires_hermes: ">=1.0.2"` on the agent half and treat every member outside the freeze list as
optional on the desktop half, because the desktop half can be loaded against a host we did not choose.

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

Audited against `/opt/hermes-agent/apps/desktop`. Line numbers are relative to `apps/desktop/`.

### `HermesPlugin` descriptor — exactly six fields

`{ id: string, name?, description?, defaultEnabled?, capabilities?: readonly string[], register(ctx) }`
— `src/contrib/plugin.ts:195`. There is **no** `version`, `author`, `icon`, `minHostVersion` or
`requires_hermes` field on the TS descriptor (`:195`). **`register()` is activation** — no
`activate`/`deactivate` methods exist; teardown is disposer-based (`:210`, `src/contrib/plugins.ts:76`).

Lifecycle facts we design around:

- Default export must be an object with `id` and a `register` function, else
  `… has no valid default HermesPlugin export`; the import is timed out at 10 s
  (`src/contrib/runtime-loader.ts:435`, `:78`).
- `register` is declared sync. An async `register` is tolerated: rejection becomes a toast +
  `status:'error'`, not a crash (`src/contrib/runtime-loader.ts:523`).
- Enable/disable is live, no restart (`src/contrib/plugins-store.ts:176`).
- Disposal is safe by construction: the plugin is removed from the loaded map before disposers run and
  **each disposer gets its own try/catch** (`src/contrib/runtime-loader.ts:375`). Registration marks the
  plugin loaded *before* `register()` so a half-thrown plugin is still disposable
  (`src/contrib/runtime-loader.ts:505`, `:484`).
- A duplicate id is a hard load error (`src/contrib/runtime-loader.ts:465`); a disk plugin shadowing a
  bundled one is **skipped** and published as `<id>:disk-shadowed` (`:447`).
- Disk plugins hot-reload (fs watch, 5 s poll fallback on old shells) — our dev loop needs no restart
  (`src/contrib/runtime-loader.ts:1112`, `:580`).
- The host never sees a bare `setTimeout`/`addEventListener`; using globals is "the author's leak"
  (`src/contrib/plugin.ts:136`). Only `ctx.*` timers are tracked.

### `PluginContext` — all 19 members, frozen

Object literal `src/contrib/plugin.ts:388-406`; nothing is typed optional (optionality is a host-version
concern, handled with `?.` feature-detection).

| Member | Exact signature | Decl / Impl |
| --- | --- | --- |
| `source` | `readonly source: string` = `'plugin:<id>'` | `:117` / `:379` |
| `register` | `(c: PluginContribution) => () => void` | `:119` / `:390` |
| `registerMany` | `(cs: PluginContribution[]) => () => void` | `:121` / `:391` |
| `registerSettingsPage` | `(page: PluginSettingsPage) => () => void` | `:125` / `:392` |
| `onDispose` | `(fn: () => void) => void` | `:129` / `:393` |
| `onEvent` | `(type: string, listener) => () => void`, `'*'` = all | `:135` / `:394` |
| `setTimeout` | `(fn, ms) => () => void` — **disposer, not an id** | `:140` / `:336` |
| `setInterval` | `(fn, ms) => () => void` | `:141` / `:346` |
| `addEventListener` | `(target, type, listener, options?) => () => void` | `:144` / `:351` |
| `rest` | `<T>(path, opts?: PluginRestOptions) => Promise<T>` | `:154` / `:396` |
| `socket` | `(path, onMessage) => () => void` | `:159` / `:397` |
| `os` | `PluginOs` | `:163` / `:398` |
| `pet` | `PluginPet` (`say` ≤120 chars, ttl 1–30 s, default 6 s) | `:167` / `:399`, `:95`, `:101` |
| `runAction` | `(id: PluginAppActionId) => PluginRunActionResult` — sync, never throws | `:175` / `:400` |
| `listActions` | `() => PluginAppActionInfo[]` | `:177` / `:401` |
| `preview` | `PluginPreview` | `:182` / `:402` |
| `storage` | `PluginStorage` | `:184` / `:403` |
| `files` | `PluginFiles` | `:189` / `:404` |
| `i18n` | `PluginI18n` | `:192` / `:405` |

Contribution ids are namespaced for us: `scope(c) = {...c, id: `${pluginId}:${c.id}`, source}`
(`src/contrib/plugin.ts:380`).

### Contributions are discriminated by `area`, not `kind`

`PluginContribution = Omit<Contribution,'source'|'id'> & { id: string }` — **there is no `kind` field**
(`src/contrib/types.ts:25`). Required `id`, `area`; optional `title`, `order`, `when`, `enabled`, `data`,
`render`, `source`. Registry filters `enabled !== false && (when ? when() : true)` and sorts by
`order ?? 0` (`src/contrib/registry.ts:53`). **`when()` is not reactive** — evaluated only when the area
snapshot is rebuilt (`src/contrib/types.ts:36`), so conditional UI must not depend on live state.

Areas a plugin may target (exact strings):

| Area | Source |
| --- | --- |
| `panes`, `routes`, `sidebar.nav`, `sidebar.profileGroup.header`, `workspace.pageHeader` | `src/sdk/areas.ts:5`, `src/app/routes.ts:108,148,168,312` |
| `statusBar.left`, `statusBar.right`, `titleBar.center/left/right`, `titleBar.tools.${side}` | `src/sdk/areas.ts:6,11`, `src/app/contrib/panes.tsx:215` |
| `palette`, `keybinds`, `themes`, `layouts`, `settings.plugins` | `src/app/command-palette/contrib.ts:13`, `src/lib/keybinds/actions.ts:377`, `src/themes/user-themes.ts:131`, `src/components/pane-shell/tree/presets.ts:29`, `src/contrib/settings-pages.ts:33` |
| `chat.empty`, `chat.header.identity`, `transcript.toolMedia`, `transcript.directives` | `src/lib/chat-empty.ts:22`, `src/lib/chat-header-identity.ts:24`, `src/lib/tool-media-renderers.ts:20`, `src/lib/transcript-directives.ts:23` |
| `modelMenu.row`, `sidebarNav.prefs`, `appearance.extra`, `sessionRow.leading/trailing` | `src/app/shell/model-menu-row-decorations.tsx:18`, `src/store/sidebar-nav.ts:18`, `src/app/settings/appearance-contrib.tsx:14`, `src/lib/session-row-slots.ts:19` |
| `kanban.card.badges` | `src/contrib/kanban-card-badges.tsx:23` |
| `composer.top/bottom/underside/leading/actions/middleware/attachments/microActions/atCompletions/modelPill/contextMenu` | `src/app/chat/composer/contrib.ts:32` |

Two traps: `titleBar.*` slots are **permanent mount points** (`useEffect` runs once per registration), so
page-owned controls belong in `workspace.pageHeader` (`src/sdk/areas.ts:7`); and `kanban.card.badges`
lets us mark workflow state directly on native Kanban cards instead of only in our own views.

### `rest`, `socket`, `host.request`

- `PluginRestOptions = { method?, body?, upload?: {filename, contentType?, bytes}, timeoutMs? }` —
  **no `headers` and no `profile` field** (`src/api/plugins.ts:45`). URL is composed as
  `/api/plugins/${pluginId}${suffix}` (`:81`); profile scoping is ambient via `profileScoped()`
  (`:86`, `src/api/client.ts:948`). Namespace is the boundary: "scoped BY CONSTRUCTION to the plugin's
  own backend namespace" (`:67`).
- Throws three ways: bridge unavailable, `illegal path traversal` on any `..` segment, and non-2xx
  rejection from the backend (`src/api/plugins.ts:74,57`, `src/lib/browser-transport.ts:464`).
- `socket()` backoff is full-jitter exponential, base 500 ms, cap 30 s, and gives up after
  `MAX_REFUSED_PLUGIN_DIALS = 5` consecutive *refusals* (`src/api/plugins.ts:176,92,164`). The remote
  decision is explicit: `if (connection.authMode === 'oauth') return null` (`:117`) → **no socket on
  OAuth remotes, polling is mandatory**, matching the contract text at `src/contrib/plugin.ts:157`.
- `host.request(method, params, timeoutMs)` reaches the gateway with **no method allowlist in desktop
  code** (`src/sdk/index.ts:1461`, NOT FOUND: searches for `allowlist|allowed` near `request`;
  `HermesGateway extends JsonRpcGatewayClient` has no gate, `src/api/client.ts:140`). Authorization
  therefore lives entirely server-side in our backend — never "UI hides the button".
- `host` additionally exposes `state`, `settings`, `notify`, `notifyError`, `logs`, `navigate`,
  `sessions`, `openSession`, `openWorkspace`, `getGateway`, `composer`, `spellcheck`, `i18n`
  (`src/sdk/index.ts:559,631,1172`).

### `os`, `storage`, `files`, `i18n`, capabilities

- `os` = `notify`, `openExternal`, **`revealPath`**, **`writeClipboard`** (write-only, no read),
  `pickSavePath`, `pickOpenPath` (`src/contrib/plugin.ts:66`). Absence resolves to `false`/`null` instead
  of throwing (`:61`, `:240`, `:255`). `notify` fires only while the user is away from Hermes, is
  throttled per plugin id and gated by Settings ▸ Notifications (`:67`,
  `src/store/native-notifications.ts:480,509`).
- `runAction` returns `{ok:true}` or `{ok:false, reason:'denied'|'unavailable'|'unknown', error}` and
  only exposes view/nav/composer/session-focus actions — destructive and lifecycle actions are
  deliberately excluded (`src/lib/keybinds/plugin-actions.ts:34,1`, `src/lib/keybinds/actions.ts:339`).
- `storage` is **synchronous localStorage**, keys `hermes.plugin.<id>.<key>`, **global to the app, not
  per-profile**, and **no quota or eviction exists** (`src/contrib/plugin.ts:214`,
  `src/lib/storage.ts:42,46`). Consequence: the event log and workflow state must live in our backend
  SQLite; `storage` holds UI preferences only.
- `files` is async and result-shaped (`{ok:true}&T | {ok:false,error,message}`), limits
  `readText`/`writeText` 4 MiB, `readDataUrl` 16 MiB, `writeText` needs an existing parent,
  `dataFolder: 'data'` always available, `trash` is OS-level and recoverable
  (`src/contrib/plugin-files.ts:35,55,57,59,39`). Electron main owns the grants and refuses folders
  holding Hermes data with `error: 'protected'` (`:4,45`).
- `i18n`: `register(bundles, wording?)`, `t`, `onLocaleChange`, `registerAppLocale`
  (`src/i18n/plugin-i18n.ts:65`). Fallback chain active locale → plugin's own `en` → raw key
  (`src/i18n/runtime.ts:37,57`) and `DEFAULT_LOCALE = 'en'` (`src/i18n/languages.ts:15`). English default
  is the native behaviour, not a workaround; plugins follow the app locale, they don't own it
  (`src/i18n/plugin-i18n.ts:5`).
- **Exactly one gated capability exists:** `preview.executeJavaScript`
  (`src/contrib/plugin-preview.ts:26`), enforced as `capabilities.includes(...)` (`:91`) and still needing
  per-origin user consent (`:83`). Everything else is ungated; `files` is gated by user folder grants,
  not a capability string (NOT FOUND for any other literal).
- Security posture to design against: "this is NOT a capability boundary" — a runtime plugin runs in the
  renderer realm with full app authority; the import allowlist is "the one runtime tripwire"
  (`src/contrib/runtime-loader.ts:21`).

### Packaging — and why we must bundle

- One disk root `<hermes home>/desktop-plugins/`, entry file always `plugin.js`
  (`src/contrib/runtime-loader.ts:591`). Two layouts: `<id>/plugin.js` standalone, or `<package>/plugin.js`
  + `.hermes-package.json` for the desktop half of a unified agent package (`:561`).
- The desktop half is **copied by Electron** from `<hermes home>/plugins/<package>/desktop/`
  (`DESKTOP_SOURCE_DIRS = ['.', 'desktop']`, `electron/desktop-plugins-root.ts:291,16`), stamped with
  `package`, `source`, `sourceMtimeMs`, `catalogName`, `repo`, `sha` (`:220,244`; live example
  `~/.hermes/desktop-plugins/kanban-gantt/.hermes-package.json`).
- **Relative imports are refused** ("a relative path cannot resolve against the `blob:` base"), so legal
  specifiers are exactly `@hermes/plugin-sdk`, `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`
  (`src/sdk/runtime.ts:61`, `src/contrib/runtime-loader.ts:345,403,351`). Everything else must be bundled
  into the single `plugin.js`. The installed Gantt plugin is the precedent: a 679 KB esbuild bundle with
  no runtime dependencies (`~/.hermes/desktop-plugins/kanban-gantt/plugin.js:2`,
  `~/.hermes/plugins/kanban-gantt/package.json:19`).
- **No graph library exists in the host**: NOT FOUND for `reactflow`, `@xyflow/react`, `elkjs`, `dagre`,
  `@dagrejs/dagre`, `cytoscape`, `vis-network`, `graphlib`, `sigma` across `apps/desktop/package.json`,
  `dist-webapp/assets` (1196 entries) and the whole `/opt/hermes-agent` tree; the only graph-ish
  dependency is `d3-force@3.0.0` used by the starmap feature and it is not re-exported by the SDK
  (`package.json:1`, `src/app/starmap/simulation.ts:1`). Combined with the import allowlist this is
  decisive: **we vendor our own layout engine** (ELK or Dagre compiled into our bundle) and keep layout
  deterministic so replay reproduces coordinates.
- What we *do* get free: the host UI kit — `Button`, `Badge`, `Input`, `Textarea`, `Checkbox`, `Switch`,
  `Select`, `Tabs`, `Popover`, `Tooltip`, `ConfirmDialog`, `EmptyState`, `ErrorState`, `Loader`, `Kbd`,
  `Codicon`, `SandboxedFrame`, `ScrollArea`, `SearchField`, `SegmentedControl`, panel primitives
  (`PanelHeader`, `PanelBody`, `PanelRow`, …), settings primitives (`ListRow`, `ToggleRow`), plus `cn`,
  `useQuery`/`useMutation`/`useQueryClient` (TanStack Query), `atom`/`useValue` (nanostores),
  `Contribute`, `Slot`, `useContributions` (`src/sdk/index.ts:1654,1731,1873,1982,1568,1607`; ~415 named
  exports, `src/sdk/index.ts:128`). We ship no CSS framework.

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
| React Flow for the DAG | Not in the host **and** unimportable (4-specifier allowlist) | Vendor a layout engine into the bundle; ship no CSS framework, use the host UI kit |
| Plugin storage for history | Sync localStorage, app-global, no per-profile split, no quota | Event log + workflow state go to our backend SQLite; `storage` is UI prefs only |
| Version floor protects users | `requires_hermes` is agent-side only; the desktop loader ignores it | Desktop half needs its own runtime feature-detection (`?.`) for every newer member |
| Capability-gated power | One capability string exists (`preview.executeJavaScript`) | Authorisation must be enforced in our FastAPI backend, never by hiding UI |
| Live conditional UI via `when()` | `when()` is not reactive | Derive visibility inside React state, keep `when()` for registration-time gating |

## Open items (backend side — desktop side is now closed)

1. Can a plugin backend register **agent-facing tools** (the `orchestrator_*` tools)? If not, the tools
   become HTTP routes plus a skill/prompt surface instead. Blocking for Phase 3, not Phase 2.
2. Exact entrypoints the Python plugin loader calls, and whether a backend may subscribe to gateway/tool
   events (decides whether we tail Kanban `task_events` + poll, or receive pushes).
3. What genuinely keeps running when Hermes Desktop closes (Unattended mode).
4. `plugin.card` semantics — may replace a custom notification path.
5. Per-area `data` payload shapes are documented only by the host's contract fixture
   (`src/contrib/__fixtures__/contract-probe/plugin.js:80`), and `electron/plugin-files.ts` grant lifetime
   and `list` truncation were located but not read line-by-line — confirm both when we build the first
   pane and the first export-to-file flow.

