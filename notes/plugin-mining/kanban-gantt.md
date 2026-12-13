# kanban-gantt — plugin mining notes

Target `~/.hermes/plugins/kanban-gantt` + `~/.hermes/desktop-plugins/kanban-gantt`; upstream `https://github.com/e-is/hermes-
kanban-gantt`, commit `1804e8458af745303b9d459c9fd78121e8fc76f8` (`.hermes-catalog.json:3-5`), v1.13.2. Read-only audit against
Hermes 1.0.2 at `/opt/hermes-agent`. Cites are plugin-relative `path:line`; the `host:` prefix means `/opt/hermes-agent`.
`desktop/*.js` are esbuild artifacts (`scripts/build.mjs:45-77`), so algorithm cites name the `src/` TypeScript that the tests
actually execute.

## Verdict
Reuse the *shape*: dual-half install, one router carrying an `/events` websocket with a polling fallback, pure layout core +
thin view, artifact-level tests. Re-implement the layout engine, the WS protocol and the auth predicate ourselves — the repo is
GPL-3, we are MIT, so nothing here may be copied. Durable facts: `ctx.socket` is real and load-tested in production, the host
does gate plugin websockets, and ~1000 lines of dependency-free code is enough for a readable Kanban DAG without React
Flow/elkjs/dagre.

## Provenance and licence
`LICENSE` is the verbatim GNU GPL v3 text (Preamble at `LICENSE:1`). **No SPDX identifier anywhere** (`grep -rn "SPDX"` over the
repo: no hits; also checked `plugin.yaml`, `package.json`, `dashboard/manifest.json`, `README.md` — all absent) and
`plugin.yaml` omits the `license` field the host supports (`host:hermes_cli/plugins_manifest.py:38`), so nothing machine-
readable advertises GPL. Inside it sits a further MIT layer: the whiteboard view is adapted from `hermes-whiteboard`
(`THIRD_PARTY_NOTICES.md:10-15`) and esbuild keeps that notice at bundle EOF (`scripts/build.mjs:25-27`, visible at the tail of
`desktop/plugin.js`). **The line for us.** Ideas, algorithms, protocol shapes, constants *as facts*, doc structure and naming
are reusable; expression is not. Concretely, into `hermes-orchestrator` may not move: any file, any function body, any comment,
any string or error-message literal, any CSS block, any screenshot (`docs/screenshot-*.png`, `docs/catalog-card.png`), any
vendored JS, and not this repo as submodule/subtree — no GPL content in our git history. Where we adopt a design we write our
own implementation from the prose below and mark it "design informed by external prior art", never "based on". MIT ⊂ GPL is one-
way: their code cannot enter an MIT project without relicensing the whole work.

## Manifest anatomy
`plugin.yaml` sets only 8 keys: `name`, `version: "1.13.2"`, `description`, `author`, `kind: standalone`, `requires_hermes:
">=0.21.5"`, `platforms: []`, `optional_env: [{name: KANBAN_GANTT_WS, description, prompt, password: false}]`. Nothing else from
the v2 30-key vocabulary (`host:hermes_cli/plugins_manifest.py:33-41`) appears: no `capabilities`/`emits`/`listens`, no
`config_schema`, no `pip_dependencies`/`external_dependencies`, no `requires_auth`, no `license`. Two consequences: (a)
`requires_hermes: ">=0.21.5"` sits ~a year below the installed 1.0.2 and the comparator is permissive
(`host:hermes_cli/plugins_manifest.py:488-494`), so the floor is decorative; (b) `optional_env` is **declaration for the
env/setup layer only** (`host:hermes_cli/config.py:3556-3567`, `host:hermes_cli/config_env_routing.py:39`) — the host never
sets, validates or gates on it — while `KANBAN_GANTT_WS` is re-read by their own code as a runtime feature flag
(`dashboard/plugin_ws.py:110`, `:163-171`) that is **on by default** (`_env_flag(..., True)`), and both `plugin.yaml`'s wording
("set to 0 … shows a Refresh button again") and `docs/TODO.md` ("README: document KANBAN_GANTT_WS") lag that code.
`dashboard/manifest.json` (13 lines) uses `name`, `label`, `description`, `icon`, `version`, `tab {path, position:
"after:kanban"}`, `entry: "dist/index.js"`, `api: "plugin_api.py"` — exactly the host's supported key set
(`host:hermes_cli/web_server_dashboard.py:594-615`); no `slots`, no `tab.hidden`. `dashboard/dist/index.js` (5061 B) is the host
tab entry and a *different* bundle from `desktop/plugin.js`: the plugin ships two independent front ends.

## Install and update path
`install.sh` (80 lines) copies 5 files: `desktop/plugin.js` → `~/.hermes/desktop-plugins/kanban-gantt/plugin.js`
(`install.sh:68`), then `plugin.yaml`, `dashboard/manifest.json`, `dashboard/plugin_api.py`, `dashboard/plugin_ws.py` →
`~/.hermes/plugins/kanban-gantt/` (`install.sh:71-77`) through `install_file() { mkdir -p; cp -f }` (`install.sh:56-64`). That
suffices because `plugin.js` is self-contained — only `@hermes/plugin-sdk`, `react`, `react/jsx-runtime` resolve
(`src/main.ts:4-7`); verified the built bundle has no relative import and the four `-core.js` files appear only as esbuild
section comments, so the `-core.js` copies sitting in the installed desktop dir are inert. Home detection: `$HERMES_HOME` →
`$HOME/.hermes` → `$HERMES_PROFILES_DIR` → `/opt/data/profiles`, `$HOME/profiles`, `/data/profiles` → fallback
(`install.sh:35-45`); flags `--dry-run`, `--print-home`, unknown → exit 2 (`install.sh:22-28`). No backup, no version check, no
uninstall path, and it writes no `.hermes-package.json` — that provenance file (`{package, source, sourceMtimeMs, catalogName,
repo, sha}`) comes from the host loader during a catalog install, so an `install.sh` install records no sha/upstream. Update =
re-copy + the two manual steps they print (`install.sh:79-80`): Ctrl+K "Reload desktop plugins", then `hermes plugins enable
kanban-gantt` plus a gateway restart for the backend half (`README.md:133`); `README.md:135-145` documents CDP-driven visual
validation in place of a browser harness.

## Registration map
`__init__.py:14-22`: `register(ctx)` is a **documented no-op returning `None`** — the Python half registers zero tools, hooks,
middleware, slash commands, cron jobs or storage namespaces, and the docstring notes the capability probe correctly finds
nothing to declare. Everything user-visible lives in two other places.
1. HTTP: `dashboard/plugin_api.py:45` `router = APIRouter()`, host-mounted at `/api/plugins/kanban-gantt/`
  (`host:hermes_cli/web_server_dashboard.py:1478`). Routes: `/boards` `:313`, `POST /boards` `:369`, `/gantt` `:584` (via
  `_read_gantt:462`, `_read_gantt_all:521`), `POST /tasks/bulk` `:605`, `/tasks/{id}` `:689`, `/tasks/{id}/attachments` `:787`,
  `/tasks/{id}/log` `:812`, `/tasks/{id}/attachments/{aid}/content` `:852`, `PATCH /tasks/{id}/status` `:996`, `POST
  /tasks/{id}/comments` `:1042`, `PATCH …/assignee` `:1073`, `PATCH …/model` `:1110`, `PATCH …/description` `:1152`, `/projects`
  `:1204`, `/profiles` `:1232`, `POST /tasks` `:1256`, `POST …/move` `:1451`, `POST …/parent` `:1673`, `DELETE …/parent/{pid}`
  `:1733`, `/meta` `:1760`, plus `WS /events` (`plugin_ws.py:540`). Reads open sqlite `mode=ro` (`:151`); writes go through
  `hermes_cli.kanban_db` (`_kb():75`, `:166-171`).
2. Desktop: `src/main.ts:6022-6029` exports `{id, name, description, register}` (the six-field TS `HermesPlugin` shape, no
  `version`); `register` captures the doors `setPluginDoors(ctx.rest, ctx.storage, ctx.socket)` (`:6030`), restores persisted UI
  state (`:6031-6049`), registers i18n bundles (`:6065`), injects one `<style>` (`:6076`), and `ctx.registerMany` a
  `ROUTES_AREA` page, a `SIDEBAR_NAV_AREA` entry and a `PALETTE_AREA` command, plus a capability-guarded `CARD_BADGE_AREA`
  contribution rendered through `<Contribute>` (`src/main.ts:5381`).
No RPC namespace, no `provides_*`, no tool names — so their collision discipline (or absence of it) teaches us nothing; that
problem stays entirely ours. NOT FOUND: any `ctx.register_tool` / hook / middleware / cron registration — searched all of
`__init__.py`, plus `grep -rn "register_tool|register_hook|add_middleware|register_command"` over `dashboard/` and the repo root
→ no hits.

## Live data and event patterns
The WS feature replaces exactly one thing: the 60 s `refetchInterval` on `GET /gantt` (`dashboard/plugin_ws.py:22-23`).
Requirements R1–R20 with measurements (p95 ≈ 0.55 s, ≤600 KB and ≤50 ms per push) are tabulated at `docs/spikes/websocket-
protocol-design.md:264-288`.
- **Route on the plugin's own router**: `@router.websocket("/events")` declared inside `attach(router)`
  (`plugin_ws.py:523-540`), so the host mounts it at `/api/plugins/kanban-gantt/events` with zero host cooperation; `attach()`
  returns `False` and logs when the flag is off.
- **Auth in the handler, because HTTP middleware never sees a websocket scope** (`plugin_ws.py:1-37`). `authorize(ws)`
  (`:187-235`): `?token=` or `Authorization: Bearer` compared with `hmac.compare_digest` against `$KANBAN_GANTT_WS_TOKEN` →
  `env_token`/`env_token_mismatch` (`:205-219`); else delegate to the core gate `return (True, "core_gate") if
  bool(_core._ws_auth_ok(ws)) else (False, "core_reject")` (`:232`; real gate `host:hermes_cli/web_server_chat.py:426`). Only
  the *import* may fall back to loopback (`:221-226`); a gate that raises gives `(False, "core_error")` — **fail closed**,
  because behind a loopback reverse proxy every client looks like 127.0.0.1 (`:199-204`, pinned by
  `tests/test_plugin_ws_auth.py:48-77`). A rejection closes 1008 *before* `accept()` (`:539-541`).
- **Handshake order** (`:536-573`): authorize → resolve/validate `?board=` with the *same* function the REST read uses
  (`api._board_db_path`, R10) → `accept()` → subscribe → capture the DB signature *before* the read → send a full snapshot frame
  (R8) → loop. Close codes 1008 / 1013 / 4408 (`:121-123`).
- **Change detection**: `(PRAGMA data_version, st_mtime_ns, st_size)` on a long-lived read-only connection (`:241`), polled
  every 250 ms (`WsConfig.poll_s` `:143`), coalesced over 300 ms (`debounce_s` `:144`), one DB read per board per window fanned
  to N subscribers (R11) with a dedicated `ThreadPoolExecutor(max_workers=1)` per board to keep sqlite off the event loop
  (`:254`); a stream survives its last subscriber for 60 s (`grace_s` `:148`) so a reconnect resumes instead of restarting the
  counter.
- **Backpressure**: `asyncio.Queue(maxsize=1)` per subscriber; a new frame discards the oldest (drop-and- coalesce); 3
  consecutive overruns emit `{"type":"close","reason":"slow_consumer"}` then close 4408 (`:445-465`, `:580-587`).
- **Heartbeat is a data frame, not a protocol ping**: `{type:"heartbeat",board,version,at}` every 20 s, because "the SDK door
  has no protocol-level ping/pong and uvicorn disables its ping on loopback" (`:380-389`, `:514`). The handler stays readable
  via `asyncio.wait_for(ws.receive(), timeout=poll_s)` and treats *any* receive exception as a clean departure, since Starlette
  refuses a second `receive()` after a disconnect — otherwise every navigation logs an error (`:566-575`).
- **Client** (`src/core/ws-core.ts`, `src/ws.ts`): first-frame timeout 5 s, heartbeat 20 s, idle give-up 50 s (`2.5 ×`
  heartbeat), full-jitter backoff `round(c/2 + c/2·rand())` capped at 10 s, **one** attempt then a 5-minute re-arm
  (`src/core/ws-core.ts:11-17`, `:25`; `src/ws.ts:60-67`, `:112`); `classifyFrame` reads an equal version as `stale`, a lower
  one as a stream restart, a gap > 1 as resync (`src/core/ws- core.ts:36-52`); `off|connecting|live|dead` drives the query
  config `refetchInterval: wsState === live ? 300_000 : 60_000` (`src/main.ts:4299`) — polling stays as the slow net — and the
  Refresh button renders *only* while push is off/dead (`src/main.ts:5517-5532`). `getSocket()` returns `null` when the door is
  absent and every call site guards it (`src/state.ts:128-136`).
- Explicitly not done (`plugin_ws.py:25-31`, `docs/TODO.md`): cross-process fan-out, delta frames, event- cursor replay,
  `all`-boards multiplexing (`canPush` rejects `all`/`*`, `src/core/ws-core.ts:93-95`), ticket auth (needs an SDK change).

## Graph and layout engine
`src/core/graph-core.ts` (1013 lines) is a pure, DOM-free Sugiyama-style layered layout with **no recursion anywhere**, visited
sets instead and bounded sweep counts (`:1-17`). Constants: card 172×62, within-rank gap 14, rank gap 52 (`:22-29`); grouping
adds head 52, pad 12, gap 22 (`layoutGraph` options `:433`). Algorithm, in our words:
1. **Project** the `/gantt` payload; edges = union of `parents` + `children`, deduped on a `from\0to` key, self-edges dropped
  (`:45-113`).
2. **Rank** by Kahn + longest path with the initial queue sorted by id, so two runs on one board give identical ranks
  (`:139-160`); one reverse pass over the topo order pulls each node down to `min(children)-1` ("as dagre/ELK do it", `:176`);
  the minimum rank is normalised to 0 (`:178-180`).
3. **Cycles never hang**: leftovers are collected, iterative reachability with a visited set marks members, the loop band sits
  at `max(settled)+1`, downstream nodes relax in `min(rest+1, depthCap=4096)` rounds, and `cyclic`/`truncated` flags surface in
  the UI instead of hiding the anomaly (`:182-223`); optional transitive reduction reports the removed count as `implied`
  (`:278`).
4. **Order within a rank**: bucket by rank, sort by a *total* comparator (status order → title `localeCompare` → id,
  `:229-255`), then 4 alternating barycentre sweeps flipping direction with the index as tie-break (`:544-549`), then 4
  placement sweeps sliding each node to its neighbours' mean under a one-slot minimum separation and shifting the whole rank by
  the mean drift (`:560-568`), slots normalised to min 0 (`:572`).
5. **De-wedge**: `centreOverChildren` runs two passes, deepest rank first, centring a parent over its children only inside the
  free room between neighbours (`lo=left+1, hi=right-1`), then pulls a leaf under a wedged parent (`:598-681`); their comment
  records why slot-crossing is unacceptable — 172 px cards would land 68 px apart.
6. **Coordinates**: union-find with path halving splits components (`:683`); only linked nodes are layered while singletons go
  to a trailing grid because fit-scaling otherwise shrank every card (`layoutOne:732`); rank step `nodeW+52` vs `nodeH+52` and
  cross step `nodeH+14` vs `nodeW+14` follow the flow axis (`:794-796`); per-board groups are laid out independently then
  stacked, with offsets applied to nodes, column headers and edges (`:433`).
7. **Edge routing is deliberately dumb**: endpoints on box borders (right-middle→left-middle, or bottom- middle→top-middle,
  `:916-919`) drawn as one cubic with a mid-point control offset (`src/main.ts:1709`). No orthogonal routing, no obstacle
  avoidance, no bundling.
8. **Hit-testing is geometric**: pointer → layout space via `((clientX-rect.left)/zoom, (clientY- rect.top)/zoom)`
  (`src/main.ts:1449-1454`); a `Map` of boxes built once per layout, because a linear find per node made the render pass
  quadratic (their note: 250 000 comparisons per pan on a 500-task board, `:1445`); nearest box by *edge* distance inside a 34
  px halo picks link targets (`src/core/graph- core.ts:416`, `src/main.ts:1498-1530`).
9. **Camera** is one CSS transform `translate(pan) scale(zoom)` (`src/main.ts:1782`), zoom clamped 0.35–2.5 (`:1155-1156`),
  margin 28 (`:1159`); pan works at any zoom (`:1626`); Ctrl/⌘+wheel uses a **non-passive native** listener because React's
  wheel handler is passive and cannot cancel Chromium's page zoom (`:1620`); zoom is cursor-anchored `pan' = c -
  (c-pan)·(next/zoom)` (`:1613`); `-`/`+` step ×0.8/×1.25 (`:1692`); overlays counter-scale with `scale(1/zoom)` (`:2094`).
10. **Fit is a mode, not a button**: `autoFit` re-fits on `ResizeObserver` events and on quantised layout- size change (so a
  data refresh does not steal the camera), and any zoom differing from the last fitted value by > 0.005 leaves the mode
  (`src/main.ts:1389-1427`).
11. **Rendering**: DOM cards + one absolutely positioned `<svg>` overlay with an `orient:auto-start- reverse` arrow marker
  (`src/main.ts:1964-1977`); each edge is three paths — an invisible wide hit line, the 1.2 px visible line, hover grab handles
  for re-linking (`:2039-2045`, `:2122-2141`). **No canvas, no virtualisation**; `layout` is a `useMemo` keyed on `[shown,
  edges, sortBy, grouping, nodeH, nodeW, arrangement, foldedCols, tallCards]` (`:1337`). Determinism is bought by the sorted
  initial queue, total comparators, fixed sweep counts, index tie-breaks and pure functions of inputs only — which is also what
  makes the core unit-testable.

## Build, bundle and tests
esbuild, five independent builds sharing `{bundle:true, format:'esm', target:'es2022', charset:'utf8', legalComments:'eof',
jsx:'automatic', external:['@hermes/plugin-sdk','react','react/jsx-runtime']}` (`scripts/build.mjs:16-22`, `:45-77`);
`legalComments:'eof'` keeps the third-party MIT notice shipped but out of the hot path. `scripts/build.mjs:12` states the CI
guard — rebuild then `git diff --exit-code desktop/` — and `docs/TODO.md` admits it is not wired up. NOT FOUND: any CI
configuration (`find` for `.github/`, `*.yml`, `*.yaml`, `.gitlab-ci*` in the plugin tree → no hits). Tests avoid needing a
host: `node --test` on the pure cores (`tests/gantt-core.test.mjs` 56 KB, `tests/graph-core.test.mjs` 45 KB, `tests/ws-
core.test.mjs`, `tests/rest-method.test.mjs`); `tests/ui/esm-render.mjs` (46 KB) imports the **built** `plugin.js` against
SDK/react stubs that auto-fill any missing export, proving the shipped artifact imports, registers and renders with no desktop
(`README.md:117-121`); `tests/ui/hook- order.test.mjs` guards React hook ordering and `tests/ui/sdk-imports.test.mjs` asserts
only legal specifiers are imported; the Python half runs through `tests/run_tests.sh`, which builds an isolated `uv` venv, puts
a `hermes-agent` checkout on `PYTHONPATH`, unsets `HERMES_KANBAN_DB`/`HERMES_KANBAN_BOARD` and runs `move_integration.py`
explicitly because "a test that nothing executes gates nothing" (`tests/run_tests.sh:76-88`). Visual work is CDP-driven
(`scripts/cdp.py`, `scripts/shots.py`, `npm run shots`). Worth copying: `docs/TODO.md` names the drift hazard outright — server
`heartbeat_s` and client `WS_HEARTBEAT_MS` "must stay in a 20 s ↔ 50 s ratio" — instead of letting two constants diverge
silently.

## Reuse decisions
| Pattern | Source | Decision | Reason |
|---|---|---|---|
| Dual-half install: `plugin.js` → `~/.hermes/desktop-plugins/<id>/`, backend files → `~/.hermes/plugins/<id>/`, then Reload plugins + enable + gateway restart | `install.sh:52-81` | Adopt | Matches our `PLAN.md` layout; proves `plugin.js` must be fully self-contained. |
| One env var per feature as the reversibility switch, declared in `optional_env`, default on | `plugin.yaml`, `plugin_ws.py:110,163-171` | Adopt | Cheapest possible rollback; the declaration also feeds the env/setup layer. |
| WS on the plugin's own router, poll demoted to `live ? 300 s : 60 s`, Refresh only while push is dead | `plugin_ws.py:523`, `src/main.ts:4299,5517-5532` | Adopt | Guarantees no blank page when the channel is absent or dead. |
| Pure core modules + thin view; tests import the built artifact against an auto-stubbing SDK | `src/core/*`, `tests/ui/esm-render.mjs` | Adopt | Highest test value per line; our event reducer and layout both fit this shape. |
| In-handler WS auth that fails closed, loopback only as *import* fallback | `plugin_ws.py:187-235` | Adopt (behaviour) | Correct posture for a local dashboard; adopt the decision table, not the code. |
| Layered layout: Kahn+longest-path, reverse pull-down, barycentre + placement sweeps, de-wedge pass, components split + singleton grid | `src/core/graph-core.ts:139-180,523-681,683-800` | Re-implement independently (GPL) | Exactly our workflow-graph need; the description is reusable, the source is not. |
| Snapshot frames + monotonic per-board version + drop-and-coalesce queue + data-level heartbeat | `plugin_ws.py:241-520`, `src/core/ws-core.ts` | Re-implement independently (GPL) | Right protocol for board-sized payloads; our frames carry events, not snapshots. |
| `PRAGMA data_version` + mtime/size change detection on a dedicated 1-thread reader | `plugin_ws.py:241,254` | Adapt | Cheap and proven; our log is append-only so a row-id cursor is simpler — keep the thread isolation. |
| CSS-transform camera, DOM cards, SVG edge overlay, geometric hit-testing, fit-as-mode | `src/main.ts:1389-1454,1782-2141` | Adapt | No React Flow/elkjs/dagre, proven at hundreds of nodes; we add windowing past ~600. |
| Sibling backend module loaded by scanning `sys.modules` for a matching `__file__` | `plugin_api.py:1787`, `plugin_ws.py:60-107` | Adapt the need, not the code | The host really imports the api file in isolation and never touches `sys.path` (`host:hermes_cli/web_server_dashboard.py:1471`); a single-file backend removes the problem. |
| Private imports of `hermes_cli.kanban_db` / `kanban_db_connect` shim | `plugin_api.py:75,166-171` | Reject | Not a sanctioned import surface; their own compat shim exists precisely because it is unsupported. |
| Direct table writes for `/tasks/{id}/move` (`_MOVE_TABLES_TASK` `:1363`, used `:1642`) | `plugin_api.py:1451` | Reject | Races the dispatcher lease model `COMPATIBILITY.md` forbids. |
| `CORS allow_origins=["*"]` dev server; version numbers hand-maintained in three places | `plugin_api.py:1772-1778`, `dashboard/manifest.json:6` | Reject | Any web page could read a loopback board; hand-maintained versions demonstrably drift. |

## Warnings for us
1. **Licence is the binding constraint** — GPL-3 with no SPDX and no `license` field is easy to miss; enforce the Provenance
  rule in review, not from memory.
1. **Version drift is real**: `dashboard/manifest.json:6` says `1.12.0` while `plugin.yaml:2` and `package.json:3` say `1.13.2`,
  and the standalone app reports a third number (`plugin_api.py:1772`, the `FastAPI(version=…)` arg); we generate both manifests from one constant.
1. **Bundled artifacts need a drift gate** (`scripts/build.mjs:12`) — they wrote the check and never ran it; and **coupled
  constants across the process boundary** (server 20 s heartbeat vs client 50 s idle) are unenforced, so send the period in the
  first frame instead of duplicating it.
1. **Push is per-board only** (`src/core/ws-core.ts:93-95` rejects `all`/`*`) and a custom backend base URL disables the socket
  door, which "only speaks to the plugin's own namespace" (`src/ws.ts:89`) — our orchestrator needs multi-stream push from day
  one.
1. **Version counters are process-local**, so every gateway restart reads as a stream restart (`plugin_ws.py:25-31`); ours must
  be clock- or row-id based.
1. **`install.sh` has no backup, no version check, no uninstall** and records no provenance unless the host installer runs
  (`.hermes-package.json`).
1. **Silent degradation must be visible**: a missing sibling module printed one import-time line — `websocket prototype
  unavailable (No module named 'plugin_ws')` (`plugin_api.py:1848`, recorded in `install.sh:74-76`) — and the page then looked
  healthy while polling.
1. **`requires_hermes` floors are weak** (`">=0.21.5"` runs unchanged on 1.0.2); assert capability at `register` time instead.
2. **Host facts to fold back into `COMPATIBILITY.md`**: plugin HTTP routes get `Depends(_plugin_route_secret_scope)` plus a per-
  request consent re-check (`host:hermes_cli/web_server_dashboard.py:1478-1481`, `:1070`); websocket upgrades get an extra ASGI
  gate `PluginApiWebSocketGate` (`host:hermes_cli/web_server.py:460`, `host:hermes_cli/web_server_dashboard.py:1101-1135`) that
  runs the core Host/Origin/peer check and can close 1008 *before* our handler runs; on the webapp surface a browser-origin
  plugin socket must present a `hermes-plugin-ticket.` subprotocol (`host:hermes_cli/web_server_dashboard.py:1083-1099`); and
  under `plugins.isolation: host` requests are proxied with buffered responses — "streaming and websockets need in-process"
  (`host:hermes_cli/web_server_dashboard.py:1245-1268`). So WS viability depends on trust mode and surface, not only on proxies.
