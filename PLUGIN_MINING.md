# Plugin mining — what we learned from the installed Hermes plugins

Step 3 of `PLAN.md`. Four Hermes plugins already installed on this machine were read end-to-end, read-only,
against the installed Hermes **1.0.2** at `/opt/hermes-agent` (stamp `750c82d8c6ea`):

| Plugin | What it is | Size | Note |
| --- | --- | --- | --- |
| `kanban-gantt` | Gantt/board visualisation, desktop half + FastAPI backend + WebSocket | 1 013-line layout core, ~1 850-line backend | `notes/plugin-mining/kanban-gantt.md` |
| `kanban-empowered` | Kanban automation: Telegram approval, coordinator, guard/undo | ~10.5k lines Python, 2 955-line `plugin.js`, 37 test files | `notes/plugin-mining/kanban-empowered.md` |
| `hermes-relay` | Companion daemon: phone/remote transport, dashboard proxy | 5.5k-line aiohttp relay + dashboard proxy | `notes/plugin-mining/hermes-relay.md` |
| `hermes-monitor` | Read-only provider/worker/usage dashboard | 2 GET routes, no persistence | `notes/plugin-mining/hermes-monitor.md` |

Every claim below carries a `path:line` citation that resolves in the note for that plugin. Nothing was run
against a live gateway: this machine cannot start `hermes` (read-only `~/.hermes/install.lock`) or the desktop
UI, so runtime behaviour stays a probe item and is marked as such in `COMPATIBILITY.md`.

## The licence gate comes first, and it is a hard stop

| Plugin | Licence evidence | Install provenance | Code reuse |
| --- | --- | --- | --- |
| `kanban-empowered` | `LICENSE` MIT (dellanio); `plugin.yaml:7` | pinned `b16d3f98…`, catalog community tier | **Allowed** with attribution |
| `hermes-monitor` | `LICENSE` MIT (mr-3mm3); `plugin.yaml` | pinned `ec6a3ada…` | **Allowed** with attribution |
| `kanban-gantt` | **`LICENSE` = GPL-3**, no SPDX header, no `license:` key in `plugin.yaml`; ships its own MIT-adapted whiteboard layer (`THIRD_PARTY_NOTICES.md:9-16`) | pinned `1804e845…`, v1.13.2 | **Forbidden** — MIT is a one-way door |
| `hermes-relay` | **No `LICENSE` file anywhere** in 282 files; `plugin.yaml:8` *claims* MIT | direct git install, `pinned: false`, no catalog block | **Forbidden** — a manifest key is a claim, not a grant, and `pinned: false` means the provenance cannot even be re-derived |

Consequences we accept and enforce in review, not from memory:

- **Zero** text from `kanban-gantt` or `hermes-relay` — no file, function body, comment, string or error
  literal, CSS block, screenshot, vendored JS, no submodule or subtree. Their algorithms are described in the
  notes in our own words and re-implemented from the description; anything we take from the design goes in as
  "design informed by external prior art", never "based on X".
- From the two MIT trees we may copy small amounts of code; the moment we do, `THIRD_PARTY_NOTICES.md` gets the
  copyright line and licence text. Until then this repo contains no third-party code (verified: no vendored
  files, nothing under `vendor/`).
- `hermes-relay` upstream `LICENSE` is an open item to check upstream — not our decision to make.

## Patterns we adopt

Ranked by how much design risk they remove from our build.

1. **Backend shape: I/O in `plugin_api.py`, logic in pure modules.** `hermes-monitor` keeps `workers.py` /
   `quotas.py` importable with zero host present, and passes `now=` in so tests are deterministic. The host
   execs the API file by path with no parent package, so both it and `hermes-relay` guard the sibling import
   with `try: from .x import … / except ImportError: spec_from_file_location`
   (`hermes-monitor/dashboard/plugin_api.py:27-41`, `hermes-relay/dashboard/plugin_api.py:68-71`). Our event
   reducer and layout core follow the same split; without the fallback our backend dies at install time.
2. **Kanban writes go through host functions only.** `kanban-empowered` touches Kanban through one adapter
   module (`ke/hermes_api.py`, "the ONLY module in `ke/` allowed to import `hermes_cli.*`") and four host
   functions, with **zero** raw `UPDATE`/`INSERT`/`DELETE` against `kanban.db` — proven by a repo-wide grep
   recorded in its note. It also refuses to race the claim lease instead of racing it: optimistic concurrency
   keyed on the blocking **event id**, an in-process resolve lock, and a status re-read before unblock
   (`ke/waits.py:89`, `ke/inbound.py:242-283`). That is exactly our frozen rule, and we now have a precedent
   that it is implementable.
3. **Never make Kanban do first-time init from a read path, and honour `HERMES_KANBAN_DB`.** Their read side
   checks whether the DB is already initialised before opening (`ke/hermes_api.py:53-61,68`) and closes every
   connection at the end of a step, with a comment citing an incident where a plugin connection left open
   blocked the dispatcher. Our read-only view adopts the intent through sanctioned channels (tools/HTTP plus a
   `mode=ro` URI), never through a private `_INITIALIZED_PATHS` attribute.
4. **Push where it works, poll where it must.** `kanban-gantt` runs a WebSocket on its own plugin router and
   demotes polling to `live ? 300 s : 60 s`, with Refresh offered only while push is dead
   (`plugin_ws.py:523`, `src/main.ts:4299,5517-5532`) — no blank page when the channel is absent. Two defects
   we design around instead of copying: its version counter is process-local, so every gateway restart looks
   like a stream restart (`plugin_ws.py:25-31`), and push is per-board only (`src/core/ws-core.ts:93-95`). Ours
   keys on the append-only log's row id, carries **events** rather than board snapshots, and serves multiple
   streams from day one.
5. **Honesty fields must be produced *and* rendered.** `hermes-monitor` computes `generated_at` and a named
   `failures` list (`plugin_api.py:664,708-713`) and then never reads them in its UI (zero hits in
   `desktop/plugin.js`); its `workers.py:54-61` also reports `state = "active"` when the evidence is missing.
   Our contract: every payload carries `generated_at` plus machine-readable failure reasons, a missing value is
   `n/a`, "unavailable" and "empty" are different strings, a failed refetch nulls the data
   (`plugin.js:217-222` — this half we do copy, from an MIT tree), and CI asserts that every honesty field in a
   payload is consumed by something.
6. **Read-only discipline with containment.** `mode=ro` URI, `resolve(strict=True)`, `is_relative_to()`, name
   regex (`hermes-monitor/dashboard/plugin_api.py:76-78,101-106`), schema probed with `PRAGMA table_info`,
   `[]` on any error, and a dedicated one-thread reader so a scan never blocks a request
   (`hermes-relay/relay/session_store.py:33-102`). Cross-profile enumeration is already solved there.
7. **One coordinator owns the writes.** `kanban-empowered` derives its state dir from the *coordinator*
   profile so workers do not scatter `state.db` files (`ke/settings.py:71-78`), elects a leader with one lock
   file, uuid token and heartbeat TTL (`ke/leader.py:151-195`), and gives non-coordinator processes only the
   cheap hook. Matches the machine-wide `.dispatcher.lock` reality and prevents duplicate notifications.
8. **Assert capability at `register()`, not in a version floor.** `requires_hermes` is enforced before import
   (`plugins_loader.py:305-321`) and proves nothing: `>=0.21.5` and `>=0.22` both run unchanged on 1.0.2. The
   pattern worth copying is the runtime probe plus a doctor row plus a one-time owner alert
   (`ke/hermes_api.py:555-572`, `ke/coordinator.py:760-777`), generalised to `ctx.socket?.()`,
   `sdk.WORKSPACE_PAGE_HEADER_AREA`, `ctx.onEvent`, the `kanban` toolset and `plugins.enabled`.
9. **A readable Kanban DAG needs about a thousand dependency-free lines.** The gantt core is pure, DOM-free and
   recursion-free: edges deduped as a parent/child union, Kahn + longest-path ranking with an id-sorted queue
   for determinism, a reverse pass pulling nodes to `min(children)-1`, a **total** within-rank comparator
   (status → title → id) so a re-layout cannot jitter, four barycentre sweeps and four placement sweeps, and
   cycles handled by iterative reachability with a band at `max(settled)+1` and a depth cap — surfacing
   `cyclic` / `truncated` to the user rather than hanging (`src/core/graph-core.ts:45-223,229-255,544-568`).
   Re-implemented from that description, not copied. Rendering: DOM cards, one CSS-transform camera, SVG edge
   overlay, geometric hit-testing (`src/main.ts:1389-1454,1782-2141`). This retires "is a graph pane even
   possible on this SDK".
10. **Test discipline that needs no live host.** `node --check` + `node --test` with no runtime npm deps is the
    whole CI story of the gantt bundle, and it asserts the *import specifiers* of the desktop half
    (`tests/ui/sdk-imports.test.mjs`) — a drift gate on the allowlist we cannot violate. From the MIT tree:
    `load_tests()` so plain functions run without pytest, `SkipTest` instead of a red suite, fake host modules
    injected so the test **raises on any module it did not expect**, a hermetic `HERMES_HOME` in a temp dir, an
    exact route-shape test, read-only-enforcement tests, and canary secrets asserted absent from payloads and
    captured stdout.
11. **One version constant.** The gantt install carries three version numbers (`dashboard/manifest.json:6`
    `1.12.0` vs `plugin.yaml:2`/`package.json:3` `1.13.2`), and `hermes-monitor`'s catalog entry pins `0.2.2`
    against a `0.3.5` tree. Both manifests generate from one constant, the catalog SHA is produced by the
    build, and cross-process timing constants (heartbeat vs idle timeout) travel in the first frame instead of
    being duplicated.
12. **i18n without host coupling.** Backend-served strings (`GET /i18n`) + a hardcoded English `FALLBACK` +
    an untranslated brand (`ke/dashboard.py:131-139`, `desktop/plugin.js:70-88`). No import of host i18n
    internals in JS, which is the part that would otherwise break on rename.
13. **Inline styles for dense rows.** Arbitrary Tailwind utilities do not survive the plugin renderer
    (`hermes-monitor/desktop/plugin.js:61-74`, documented in `COMPATIBILITY.md`); our graph pane hits the same
    limit.
14. **Install: one script, both halves, and a visible list of what it did not do.** Exactly one of the four
    ships an installer — `kanban-gantt/install.sh`, 80 lines — and it gets the shape right: `set -euo pipefail`;
    `--dry-run` and `--print-home`, any other flag exits `2` (`:22-28`); home detection `$HERMES_HOME` →
    `~/.hermes` → `$HERMES_PROFILES_DIR` → common profile roots, with no machine-specific path baked in
    (`:35-45`); idempotent per-file `mkdir -p; cp -f` (`:56-64`); an explicit promise never to touch
    `GIT_USER_NAME`/`GIT_USER_EMAIL` (`:12-13`); the desktop half into `<home>/desktop-plugins/<id>/plugin.js`,
    the backend half into `<home>/plugins/<id>/` (`:68-77`); and it ends by printing the two steps it cannot do
    itself — Ctrl+K "Reload desktop plugins", then `hermes plugins enable kanban-gantt` (`:79-80`). Ours adds
    what it lacks: a **manifest-listed** file set instead of a hand-enumerated one, verify-after-copy,
    `--uninstall`, and a compatibility check. Its own comment is the reason (`:74-76`): a missing
    `dashboard/plugin_ws.py` makes the gateway log `websocket prototype unavailable (No module named 'plugin_ws')`
    and serve polling only, "so the page has to keep its Refresh button forever" — a partial install degrading one
    feature with no signal to the user. That is their comment, not something we observed; it is reason enough not
    to hand-enumerate. The other three plugins never ran a
    script: `~/.hermes/plugins/.install-metadata.json` records catalog installs for all three
    (`catalog.name/pin/sha/repo/tier`) against relay's direct-git `{pinned: false, revision, source}`, and only
    the catalog path stamps `.hermes-package.json` provenance — so the docs lead with the catalog install and
    keep `install.sh` for the offline case.

## Patterns we reject

| Reject | Seen in | Why it is not survivable here |
| --- | --- | --- |
| Private `import hermes_cli.kanban_db*` | gantt `plugin_api.py:75,166-171`, empowered `ke/hermes_api.py:17-19` | Outside `hermes_cli/data/plugin_api.json`. Nothing *blocks* it today — both plugins work — so "use sanctioned channels" is our policy, not a host enforcement, and we hold it anyway. |
| Source patches to host core (`patches/`) | empowered | Unappliable on a root-owned pacman/AUR checkout without `.git`, erased by updates, a fork in all but name. |
| `.pth` in host site-packages, `sys.meta_path`, monkeypatching `aiohttp.web.Application.__setitem__` | relay `compat.py:23-46`, `_patch.py:7-13,62-87` | Mutates the interpreter and a third-party library at startup, invisible to the host plugin lifecycle. Gaps get routes on our own prefix. |
| Loopback-equals-trusted shortcuts | relay `relay/server.py:1094-1095,2985,3117,3200,3318,3392,3598,3706` — sessions list/revoke with no bearer | A co-hosted process on the box becomes the orchestrator. Our mutations check policy server-side regardless of peer. |
| Direct table writes behind a "move" endpoint | gantt `plugin_api.py:1363,1451,1642` | Races the dispatcher lease; `COMPATIBILITY.md` forbids it. |
| `CORS allow_origins=["*"]` on a dev server reading a local board | gantt `plugin_api.py:1772-1778` | Any web page the user opens could read the board. |
| State only in memory, or in `localStorage` | monitor (no persistence), gantt layout | We need a replayable log; sanctioned home is `plugins.plugin_storage`. |
| A UI feature whose backend is hardcoded off, plus a README promising it | monitor `plugin_api.py:98`, `plugin.js:340-354`, `README.md:13` | The precise "no placeholder features" failure mode. Wire it or delete code and sentence together. |
| Silent degradation on a failed import | gantt `plugin_api.py:1848` (one import-time line, page then looks healthy while polling) | Our preflight says what is missing instead of showing zeros. |

## What this changed in the plan

- **`COMPATIBILITY.md` corrected.** It claimed the host does not authorise `/api/plugins/*`. It does: session
  token on every non-public `/api/` path (`web_server.py:474-493` + `dashboard_auth/public_paths.py:11-31`),
  consent re-check per request (`web_server_dashboard.py:1069-1082`), profile/secret scope as a mount dependency
  (`:1220-1241`, `:1478-1481`), and a websocket gate that runs the Host/Origin/peer check and can close before
  our handler exists (`web_server.py:460`, `web_server_dashboard.py:1103-1135`), plus a
  `hermes-plugin-ticket.` subprotocol for browser-origin dials (`:1085-1099`). That credential means "the local
  dashboard principal", one machine-wide token per profile — not per-user authorisation — so our routes still
  own every policy decision. Both mining agents reached this independently; I re-verified it in the host tree.
- **Hosted isolation is a real functional limit**, now documented: `plugins.isolation: host` proxies plugin
  responses buffered, and "streaming and websockets need in-process" (`:1243-1268`). Our push stream must
  degrade to polling there, visibly.
- **The graph pane is de-risked** by item 9 above; no React Flow, no elkjs, no dagre, no new dependency.
- **New build requirement:** a drift gate for generated manifests and the desktop import specifiers, run in CI
  (gantt wrote the check and never ran it — `scripts/build.mjs:12`).
- **Scaffold checklist** for step 4 lives in `notes/plugin-mining/hermes-monitor.md`, § *The scaffold checklist
  we should copy*: 14 items from `plugin.yaml` truth through copy-pasteable CI commands.
- **Step 5's installer is now specified by item 14**, including the failure mode to design out (an incomplete
  file list degrading one feature silently) and the decision to document the catalog install as the default path
  because it is the only one that records provenance.

## Open items this round could not close

1. Every runtime probe in `COMPATIBILITY.md` § *What the backend audit closed* — this sandbox cannot run the
   gateway or the desktop app, so push reach per variant, `kanban_list` graph shape, and list limits stay open.
2. `hermes-relay` upstream licence status (upstream-side question, recorded in `THIRD_PARTY_NOTICES.md`).
3. Whether our WS-on-own-router survives `plugins.isolation: host` in practice — probe item, fallback is polling.
4. Whether `emit_to_session` reaches a pane under each variant, or whether our own websocket is the only
   viable channel. Owned by step 6 (live session inspector).
5. **Unattended mode has no prior art to copy.** No installed plugin touches the host cron API — zero
   `ensure_named_job` / `register_job` hits across all four trees (the only `cron` matches are locale strings and
   one long-running *tool-name* hint, `hermes-relay/relay/realtime_agent/broker.py:5813-5819`). So the named-job
   advisor is built against `cron/plugin_api.py` from the contract in `COMPATIBILITY.md`, and whether a plugin may
   create a job for the user at all — versus only proposing the command — stays a probe item.
