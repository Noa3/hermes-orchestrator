# PLAN — Hermes Visual Orchestrator

Living plan. Update the status column in the same commit as the code it describes.
Status values: `Planned` · `In Development` · `Implemented` · `Tested` · `Blocked`.

Related: [IDEA.md](IDEA.md) (vision) · [COMPATIBILITY.md](COMPATIBILITY.md) (frozen API surface) ·
[PLUGIN_MINING.md](PLUGIN_MINING.md) (what the installed plugins teach us) ·
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (licence gate and attribution) ·
`ARCHITECTURE.md` · `API.md` · `SECURITY.md` · `TESTING.md` · `TROUBLESHOOTING.md` ·
`CHANGELOG.md` (later phases).

## Verified environment (2026-12-13)

Findings from the local install — re-check every one of these before coding against it.

| Fact | Evidence |
| --- | --- |
| Hermes Desktop `1.0.2`, built 2026-12-12, AUR/pacman package | `/opt/hermes-agent/install-stamp.json` |
| Gateway runs standalone, unix socket + state file | `~/.hermes/gateway.sock`, `gateway.pid`, `gateway_state.json` |
| Plugin backend layout | `~/.hermes/plugins/<id>/` → `plugin.yaml`, `dashboard/plugin_api.py` mounted at `/api/plugins/<id>/` |
| Plugin desktop layout | `~/.hermes/desktop-plugins/<id>/` → bundled `plugin.js` + `.hermes-package.json` |
| Desktop plugin API surface | `apps/desktop/src/contrib/plugin.ts` → `PluginContext` |
| Gateway event bus for plugins | `ctx.onEvent(type, listener)`; `apps/desktop/src/contrib/events.ts`. Backend→UI push is `plugin.<id>.<event>` via `hermes_cli/plugin_events.py:70` |
| Plugin's own storage is sanctioned | `plugins/plugin_storage.py:27,37` → `~/.hermes/plugin-data/<name>/`, WAL SQLite, FK on |
| Kanban is reachable through agent tools, not imports | `tools/toolsets.py:48-53` (15 `kanban_*` tools), **default-OFF** (`:731`); `hermes_cli.kanban_db*` is absent from `hermes_cli/data/plugin_api.json` |
| Generated gateway contract | `apps/shared/src/gateway-contract.generated.ts` |
| Kanban is SQLite and already lease-based | `~/.hermes/kanban.db`: `tasks`, `task_links`, `task_events`, `task_runs` (`claim_lock`, `claim_expires`, `worker_pid`), `task_comments`, `task_attachments`; per-board DBs under `~/.hermes/kanban/` |
| Working plugins to study | `kanban-gantt` (full source: `graph-core.js`, `install.sh`, tests, docs), `kanban-empowered`, `hermes-monitor`, `hermes-relay`, `corkboard`, `ai-usage-tracker` |
| Local agent profiles (fleet candidates) | `~/.hermes/profiles/`: alpha, code, kestrel-bewerbungs-bot, mica, musicvideobot, runa, sable, vela |
| Repo | `github.com/Noa3/hermes-orchestrator`, MIT, branch `main` |

Those four questions were the point of step 2 and are answered with evidence in
[`COMPATIBILITY.md`](COMPATIBILITY.md); the answers that change the design:

- Agent-facing tools: **yes**, `ctx.register_tool` (`hermes_cli/plugins_context.py:302`), names stored
  verbatim, so we prefix them `orchestrator_*` ourselves.
- OAuth/remote gateways refuse a plugin socket outright (`apps/desktop/src/api/plugins.ts:117`), so polling
  with a visible staleness marker is mandatory, not a fallback nicety.
- A plugin backend may **not** subscribe to gateway events; hooks fire in-process and Kanban's own DB module
  is off the import allow-list. Our log is written by hook handlers and read by our own routes.
- Nothing of ours survives the Desktop closing. Unattended means a named cron job
  (`cron/plugin_api.py:68`), and the UI must say so.

Step 3 read four installed plugins end-to-end, read-only (per-plugin notes in `notes/plugin-mining/`, decisions
in [`PLUGIN_MINING.md`](PLUGIN_MINING.md)). The answers that change the design:

- **Licence is the binding constraint.** `kanban-gantt` is GPL-3 and `hermes-relay` ships no licence file at all
  while `pinned: false` — both are design-only sources. `kanban-empowered` and `hermes-monitor` are MIT and
  quotable with attribution. `THIRD_PARTY_NOTICES.md` holds the rule, the verified inventory and the empty
  attribution slots.
- **The host does gate `/api/plugins/*`**, contrary to what this repo claimed: dashboard session token, a consent
  re-check per request, profile/secret scope, and a websocket gate that runs the Host/Origin/peer check and can
  close before our handler exists. `COMPATIBILITY.md` is corrected — the host decides *who*, we still decide
  *what*, and under `plugins.isolation: host` a proxied plugin cannot stream or use websockets at all.
- **A dependency-free graph pane is proven on this exact SDK**: ~1 000 pure lines of layered layout with
  deterministic ordering and non-hanging cycle handling. Our layout engine is specified by that prior art and
  re-implemented, never copied.
- **Kanban write discipline has a working precedent**: host functions only, zero raw SQL against `kanban.db`,
  optimistic concurrency keyed on the blocking event id, never trigger first-time init from a read path and never
  hold a connection open across a step.
- **Honesty fields are not UI honesty.** One audited plugin emits `generated_at` and named failures and never
  renders them, and advertises a button whose backend value is hardcoded to `None`. Presence is not enough: our
  checks assert that every honesty field is consumed.
- **One installer, both halves, and an honest list of what it did not do** — the shape is proven by the only
  installed plugin that ships `install.sh`: `--dry-run`/`--print-home`, home detection with no baked-in machine
  path, idempotent per-file copy, then printing the reload and `hermes plugins enable` steps it cannot do itself.
  What it does not guard: a hand-enumerated file list, and its own comment admits that a missing module makes
  the gateway log one line and serve polling only, with the page still looking healthy. Ours copies a
  manifest-listed file set and verifies after copy.
- **No installed plugin uses the host cron API**, so the Unattended named-job advisor has no prior art on this
  machine; it is built from the frozen contract and stays a probe item.

Step 4 fixed the shape of the system before any code ([`ARCHITECTURE.md`](ARCHITECTURE.md)). The decisions that
change the build:

- **The HTTP half is a reader.** `plugin_api.py` never receives a `PluginContext`, so every mutation lives in a
  `register_rpc` handler or the advisor loop, where the context exists. That retires the open "is the context
  populated in the router process?" risk by design instead of betting on it.
- **One writer per entity is a table, not a slogan.** `ARCHITECTURE.md` § 4 names the writer of every entity and
  forbids the rest; § 15 gives the cross-process rules (WAL, single-row appends, `is_sqlite_lock_error` retry,
  our own lock guarding only our writes).
- **No second scheduler, stated in code terms.** We create/link/unblock work; Hermes dispatches it. The native
  `POST /dispatch` nudge is offered in Manual and Assisted only, Unattended is one named cron advisor job, and
  restart safety comes from reconciling before advising — never from re-dispatching a running task.
- **Node state is a projection with a timestamp.** Kanban status + lease facts + our contract derive it, every
  render carries `seen_at`, and a transition with no explaining log event is labelled `inferred from read`.
- **Applying a graph revision is a plan, not an edit.** Immutable revisions, content-hash optimistic concurrency,
  fourteen validation rules, and an idempotency key plus a marker comment per created task, with the one residual
  crash window (create → bind) named openly and handled by the reconciler.
- **Autonomy is a server-side decision table**, one row per action, four modes, hard limits that fail validation
  before anything runs, audit rows for denials — and no mode answers a Hermes approval.
- **Poll is the default channel.** Push is earned per deployment variant by probe, because the same push is a
  logged no-op headless and our own websocket does not exist under hosted isolation.

## Source of truth

| Entity | Owner |
| --- | --- |
| Tasks, dependencies, board state, worker claims | Hermes Kanban DB |
| Workflows, task contracts, attempts, policies, autonomy mode | Plugin SQLite DB |
| Observed runtime facts | Append-only event log (normalised from gateway events) |
| Agent capability and health | Agent Registry, derived, never assumed available |
| Layout coordinates | Deterministic layout engine (LLM never emits pixels) |

One writer per entity. The graph derives its state from validated backend data only. The full ownership table,
including which component writes each row and what no one may write at all, is `ARCHITECTURE.md` § 4.

## Steps

| # | Step | Deliverable | Status |
| --- | --- | --- | --- |
| 1 | Clone repo, seed `PLAN.md` + `IDEA.md` | Repo in `/mnt/Development/hermes-orchestrator`, first docs committed and pushed | Tested |
| 2 | Verify the real Hermes 1.0.2 API surface | `COMPATIBILITY.md` with endpoint-by-endpoint evidence, version gates, gaps | Implemented |
| 3 | Mine existing plugins, clear the licence path | `PLUGIN_MINING.md` + 4 notes in `notes/plugin-mining/`; `THIRD_PARTY_NOTICES.md`; per-claim citations re-checked against the installed trees | Implemented |
| 4 | Architecture and integration strategy | `ARCHITECTURE.md`: 15 components, per-entity ownership, event schema, DAG validation and revisions, state machines, no-second-scheduler rule, autonomy decision table, variant deltas | Implemented |
| 5 | Scaffold the dual-layout package and CI | `backend/` + `desktop/` build, `install.sh --dry-run`, migrations, packaging, CI checks | Implemented |
| 6 | Phase 2 — read-only vertical slice | Orchestrator page: agent discovery, imported Kanban tasks, live graph, session inspector | Implemented |
| 7 | Phase 3 — interactive orchestration | Validated orchestrator tools, assignment and handoffs, Needs Attention replies, pause/resume | Planned |
| 8 | Phase 4+ — autonomy, tests, release | Advisor, blocker detection, bounded recovery, the mandated test matrix, docs, tagged release | Planned |

Steps 1–5 are Phase 1 groundwork; 6 is Phase 2; 7 is Phase 3; 8 opens Phases 4–7.
Prefer one complete vertical slice over many half-built features.

### Step 6 record — what shipped, and where it stops

Read side, `backend/orchestrator/`: `registry.py` (agent discovery from `hermes_cli.profiles.list_profiles`
plus an assignee probe, degraded-and-labelled when the module is absent) and `/agents`, `/board`
(board tasks read with `mode=ro`, plus a `preview_import` graph that is **never** written), both declared
`degradable` so they answer 503 with `gaps` instead of pretending to be healthy. 10 tests in
`tests/test_views_phase2.py` (70 total), verified against a real SQLite board and against a live host
interpreter: 9 real agents, 2 real blocked tasks, excluded columns (`workspace_path`, `claim_lock`)
provably absent from the payloads.

Page, `desktop/src/`: `api.ts` (typed `ctx.rest` reads), `graph.tsx` (deterministic layered SVG canvas,
cycle-tolerant, no layout library), `host-sessions.ts` (`session.list` / `session.active_list` and the
`sessions.changed` subscription), `index.tsx` (four tabs: graph + event log with a cursor, board +
import preview, agents, sessions). Status `Implemented`, not `Tested`: the desktop half is gated by
`tsc --noEmit` and the esbuild externals self-check, and has **no automated UI test** — that belongs to
step 8's mandated test matrix, where a DOM harness exists.

Deliberately not built, because the host says so (`COMPATIBILITY.md` § *Push, stated exactly*): there is
no `kanban.*` gateway event, and `ctx.socket` is inbound-only and needs a `@router.websocket` we do not
mount — so the graph is live by cursor polling, which is § 13's default and is badged as such rather
than apologised for. Carried into step 7/8: the package-install door for the desktop half
(`<package>/desktop/plugin.js` via the installer's `.hermes-package.json` marker) is not wired; the
supported path remains `install.sh`, which copies the built bundle to `<hermes home>/desktop-plugins/`.

## Working rules

- Code, comments and commit messages in English.
- Commit early and push often; the repo is the record of progress.
- Feature-detect every SDK call (`ctx.socket?.()`) so an older host degrades honestly.
- No dead UI. A control ships only when it changes real backend state.
- Mocks are for automated tests and must be labelled as mocks; they are never evidence of
  a working live integration.
- Never invent a Hermes API, never claim a passing test that did not run.
- Read a plugin's own `LICENSE` file before reusing anything from it; a `license:` field in a manifest is a
  claim, not a grant. No copyleft or unlicensed text enters this MIT tree — see `THIRD_PARTY_NOTICES.md`.
- Every payload carries `generated_at` and machine-readable failure reasons, and something renders them. A
  missing value is `n/a`; "unavailable" and "empty" are different strings; a failed refetch clears the data.
- No destructive or force git actions; no changes to the user's live workflows or config
  without a backup and explicit approval.
