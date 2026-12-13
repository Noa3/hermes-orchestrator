# PLAN — Hermes Visual Orchestrator

Living plan. Update the status column in the same commit as the code it describes.
Status values: `Planned` · `In Development` · `Implemented` · `Tested` · `Blocked`.

Related: [IDEA.md](IDEA.md) (vision) · [COMPATIBILITY.md](COMPATIBILITY.md) (frozen API surface) ·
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
| Gateway event bus for plugins | `ctx.onEvent(type, listener)`; `apps/desktop/src/contrib/events.ts` |
| Generated gateway contract | `apps/shared/src/gateway-contract.generated.ts` |
| Kanban is SQLite and already lease-based | `~/.hermes/kanban.db`: `tasks`, `task_links`, `task_events`, `task_runs` (`claim_lock`, `claim_expires`, `worker_pid`), `task_comments`, `task_attachments`; per-board DBs under `~/.hermes/kanban/` |
| Working plugins to study | `kanban-gantt` (full source: `graph-core.js`, `install.sh`, tests, docs), `kanban-empowered`, `hermes-monitor`, `hermes-relay`, `corkboard`, `ai-usage-tracker` |
| Local agent profiles (fleet candidates) | `~/.hermes/profiles/`: alpha, code, kestrel-bewerbungs-bot, mica, musicvideobot, runa, sable, vela |
| Repo | `github.com/Noa3/hermes-orchestrator`, MIT, branch `main` |

Open constraints to document in `COMPATIBILITY.md` rather than work around silently:

- Which `host.request` JSON-RPC methods a plugin may call, and whether a plugin backend
  may register agent-facing tools (verify against `plugins/plugin_loader.py`).
- Whether plugin `socket()` push works against remote/OAuth gateways (docs hint it degrades
  to polling) — affects Distributed mode assumptions.
- Session streaming availability per event type; what a plugin may read from another
  profile's session without violating permissions.
- Background persistence: what survives the desktop window closing (Unattended mode).

## Source of truth

| Entity | Owner |
| --- | --- |
| Tasks, dependencies, board state, worker claims | Hermes Kanban DB |
| Workflows, task contracts, attempts, policies, autonomy mode | Plugin SQLite DB |
| Observed runtime facts | Append-only event log (normalised from gateway events) |
| Agent capability and health | Agent Registry, derived, never assumed available |
| Layout coordinates | Deterministic layout engine (LLM never emits pixels) |

One writer per entity. The graph derives its state from validated backend data only.

## Steps

| # | Step | Deliverable | Status |
| --- | --- | --- | --- |
| 1 | Clone repo, seed `PLAN.md` + `IDEA.md` | Repo in `/mnt/Development/hermes-orchestrator`, first docs committed and pushed | In Development |
| 2 | Verify the real Hermes 1.0.2 API surface | `COMPATIBILITY.md` with endpoint-by-endpoint evidence, version gates, gaps | In Development |
| 3 | Mine existing plugins, clear the licence path | Reuse notes per plugin; `THIRD_PARTY_NOTICES.md`; MIT confirmed compatible with dependencies | Planned |
| 4 | Architecture and integration strategy | `ARCHITECTURE.md`: components, state machine, DAG validation, leases, autonomy modes | Planned |
| 5 | Scaffold the dual-layout package and CI | `backend/` + `desktop/` build, `install.sh --dry-run`, migrations, packaging, CI checks | Planned |
| 6 | Phase 2 — read-only vertical slice | Orchestrator page: agent discovery, imported Kanban tasks, live graph, session inspector | Planned |
| 7 | Phase 3 — interactive orchestration | Validated orchestrator tools, assignment and handoffs, Needs Attention replies, pause/resume | Planned |
| 8 | Phase 4+ — autonomy, tests, release | Scheduler, blocker detection, bounded recovery, the mandated test matrix, docs, tagged release | Planned |

Steps 1–5 are Phase 1 groundwork; 6 is Phase 2; 7 is Phase 3; 8 opens Phases 4–7.
Prefer one complete vertical slice over many half-built features.

## Working rules

- Code, comments and commit messages in English.
- Commit early and push often; the repo is the record of progress.
- Feature-detect every SDK call (`ctx.socket?.()`) so an older host degrades honestly.
- No dead UI. A control ships only when it changes real backend state.
- Mocks are for automated tests and must be labelled as mocks; they are never evidence of
  a working live integration.
- Never invent a Hermes API, never claim a passing test that did not run.
- No destructive or force git actions; no changes to the user's live workflows or config
  without a backup and explicit approval.
