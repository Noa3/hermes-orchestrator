# Plugin mining — `hermes-monitor`

Audited read-only at `~/.hermes/plugins/hermes-monitor`, HEAD `ec6a3ada338ca3e06fbfc246bc672c3c776b0988` (`git rev-parse HEAD`), matching `.hermes-catalog.json:3`. Nothing was executed — no Hermes, no plugin, no pytest. Citations are `path:line` relative to the plugin root; COMPATIBILITY.md citations are line numbers in our repo.

## Verdict

1. This is the reference skeleton we asked for: 8 Python files + one `plugin.js`, no build step, no dependency beyond what the host already ships, installed through the catalog path.
2. Its `register(ctx)` story is the degenerate-but-legal case: the agent half deliberately registers nothing (`__init__.py:9`); all real work is two read-only dashboard routes plus a status-bar desktop half.
3. Observation is pure polling of read-only SQLite and provider HTTP; state is an in-process TTL cache (`plugin_api.py:49-73`) — nothing persists, nothing pushes, and **the routes are entirely unauthenticated**.
4. Adopt the file split, the `n/a` discipline and the canary-secret test harness; reject the no-auth routes, the unused `generated_at`/`failures` fields, the "active on no evidence" default and the never-reachable "Open Kanban" item.

## Provenance and licence

`LICENSE` is stock MIT, "Copyright (c) 2026 mr-3mm3" (`LICENSE:3`), SPDX `MIT`, declared again as `license: MIT` (`plugin.yaml:7`); upstream `https://github.com/mr-3mm3/hermes-monitor` (`plugin.yaml:8`) and the deep link at `README.md:22`. Catalog identity: `.hermes-catalog.json:1-7` = `catalog_name`, `repo`, `sha` (full 40 hex), `tier: community`, `installed_at`; the installed desktop copy carries the host-generated stamp `~/.hermes/desktop-plugins/hermes-monitor/.hermes-package.json` (`package`, `source`, `sourceMtimeMs`, `catalogName`, `repo`, `sha`) — absent from the repo, because Electron writes it (matches COMPATIBILITY.md:692-696).

Do-not-copy: `catalog/hermes-monitor.yaml:1-4` still declares release `v0.2.2` and `sha: 40f524b4…` while `plugin.yaml:3` is `0.3.5` and `.hermes-catalog.json:3` pins `ec6a3ad…` — the bundled catalog entry is stale against its own tree.

MIT may: copy structure and code, modify, sublicense inside our MIT repo, distribute. MIT must: keep the copyright and permission notice in all substantial copies (`LICENSE:12-13`), so `THIRD_PARTY_NOTICES.md` carries "Hermes Monitor — Copyright (c) 2026 mr-3mm3, MIT" plus the full licence text, and each adopted block gets an attribution comment. MIT does not grant: using `hermes-monitor` as our plugin id, or any implied support/warranty (`LICENSE:15-21`).

## File inventory

| path | lines | purpose | boilerplate? |
| --- | --- | --- | --- |
| `plugin.yaml` | 15 | agent manifest: identity + `manifest_version: 2` + `requires_hermes: ">=0.21"` (`:10`) + four empty `provides_*`/`requires_env` lists (`:11-15`) | required, honest-empty |
| `__init__.py` | 10 | loader target; `register(ctx)` returns `None` on purpose, docstring explains why (`:1-9`) | required, deliberately empty |
| `dashboard/__init__.py` | 1 | package marker | boilerplate |
| `dashboard/manifest.json` | 7 | dashboard manifest: only `name/label/description/version/api: "plugin_api.py"`; no `icon/tab/slots/entry/css` | required, minimal |
| `dashboard/plugin_api.py` | 747 | entire backend: SQLite readers, credential-pool readers, TTL cache, two GET routes | core |
| `dashboard/workers.py` | 74 | pure transforms: argument hashing, loop detection, workers payload | core, zero I/O |
| `dashboard/quotas.py` | 178 | pure transforms: provider snapshot → secret-free, `n/a`-able payload | core, zero I/O |
| `desktop/plugin.js` | 792 | desktop half: two status-bar items, uncompiled ESM, 27 679 bytes | core |
| `catalog/hermes-monitor.yaml` | 17 | upstream catalog entry shape for a `plugin-catalog/` PR | required to publish |
| `.hermes-catalog.json` | 7 | install provenance stamp | semi-boilerplate |
| `README.md` | 103 | install, state rules, quotas, privacy, dev commands | required |
| `CHANGELOG.md` | 32 | version log; the 0.3.5/0.3.3/0.3.2 entries are security write-ups | not boilerplate |
| `docs/footer.png` | 21 KB | screenshot referenced at `README.md:11` | asset |
| `tests/test_plugin_api.py` | 956 | 33 route/collector/secret-leak tests against fakes | core |
| `tests/test_quotas.py` | 207 | pure-transform tests | core |
| `tests/test_workers.py` | 82 | pure-transform tests | core |
| `.gitignore` | 29 | excludes `.env*`, `*.db*`, `auth.json` (`:9-17`) | boilerplate; the `auth.json` line is a lesson |
| `LICENSE` | 21 | MIT text | required |

NOT FOUND: `pyproject.toml`, `requirements.txt`, `conftest.py`, `pytest.ini`, `Makefile`, `.github/` CI, `install.sh`, `locales/`, and any `docs/*.md` beyond README+CHANGELOG. Searches: `ls -a` at root; `find . -name conftest.py -o -name pytest.ini -o -name pyproject.toml -o -name tox.ini -o -name setup.cfg`. Consequence: no dependency pin at all, so our CI must pin FastAPI itself.

## Registration and feature detection

Agent half = the minimal legal registration: `__init__.py:9` `def register(ctx) -> None: return None`, marked `noqa: ARG001` "intentionally registers nothing". It never calls `ctx.register_tool`, `register_hook`, `register_rpc` or `spawn_task`, and the manifest states exactly that (`capabilities: []`, four empty lists, `plugin.yaml:11-15`) — which is what the catalog validator checks. Host load order is `requires_hermes` gate → import → `register(ctx)`; the dashboard half is a **separate load** mounted at `/api/plugins/<id>/` and never receives a `PluginContext` (COMPATIBILITY.md:301-308), and this plugin is built around that constraint: the backend reads state from disk, never from `ctx`, and registers nothing to dispose.

Feature detection is all on the Python side and unusually thorough — every core import is `importlib.import_module(...)` inside `try`/`except Exception`, never a top-level `import agent.…`: `agent.credential_pool` / `agent.account_usage` (`plugin_api.py:166,173,243,599,669-670`, ImportError → failure label at `:246-248`); `hermes_constants.get_hermes_home()` with env fallback (`:442-445`); `hermes_constants.set_hermes_home_override` probed via `getattr` + `callable()` returning `(None, None)` when absent (`:496-511`), after which the caller **skips the sibling profile instead of guessing** (`:571-573`) — the canonical "no silent wrong answer"; `agent.secret_scope.*` imported in `try` with an explicit "it degrades to no scope … under tests" docstring (`:466-483`) and a `_reset_secret_scope` that no-ops on `None` (`:486-493`); optional attributes always `getattr(x, name, None)` + `isinstance(…, FunctionType)` (`:180,568-570,671`). The package-relative import is wrapped because the loader may exec the file by path with no package (`plugin_api.py:27-41`, fallback through `importlib.util.spec_from_file_location`) — the likeliest "works in dev, dead on install" trap; copy it.

Desktop half: default export `{id, name, defaultEnabled: false, register(ctx)}` (`plugin.js:771-792`) issuing two `ctx.register({id, area: STATUSBAR_AREAS.right, order, render})` calls (`:778-790`, orders 140/150); `id` equals the folder name (`:43`, comment `:772`), and `defaultEnabled: false` is explained as the opt-in rule for unified packages (`:774-776`). No member guards are needed here because every imported symbol exists on 1.0.2: `STATUSBAR_AREAS.right === 'statusBar.right'` (`/opt/hermes-agent/apps/desktop/src/sdk/areas.ts:6`, re-exported by `src/sdk/index.ts:128`), `GlyphSpinner` (`index.ts:1705`), `icons` (`index.ts:1815`). Imports are restricted to `@hermes/plugin-sdk`, `react`, `react/jsx-runtime` (`plugin.js:24-41`) — exactly the 4-specifier allow-list (COMPATIBILITY.md:697-699).

## Observation mechanism and state

No hooks, no `ctx.onEvent`, no `register_rpc`, no `emit_to_session`, no WebSocket, no `ctx.socket` (grep of `desktop/plugin.js` for `socket|onEvent|setInterval|setTimeout|host.request` matches only a `key_source` line). The whole mechanism is pull: (1) desktop polls `ctx.rest('/workers')` every 10 s and `ctx.rest('/quotas')` every 300 s (`plugin.js:46-47,169-174`), and opening a menu fires one `?fresh=1` request (`:189-210`); (2) the route runs its builder behind a double-checked TTL cache (`plugin_api.py:718-733`, per-endpoint `asyncio.Lock` at `:72-73`, TTL 300 s at `:46`); (3) worker observation is two SQLite reads — running cards `SELECT id,title,assignee,started_at FROM tasks WHERE status='running'` from `<root>/kanban.db` (`:91-98`), then the assignee's `profiles/<assignee>/state.db`, selecting the `sessions` row with `source='kanban'` and the nearest `started_at` (`:135-138`) and the newest 200 `messages` rows with `tool_calls IS NOT NULL AND active=1 AND compacted=0` (`:141-145`); tool arguments are reduced to `sha256(canonical_json)[:16]` (`workers.py:11-19`) so only `(tool_name, arguments_hash, timestamp)` crosses the wire (`plugin_api.py:121-125`).

Derived state is pure and deterministic: `loop` = ≥4 identical `(name, args_hash)` at the tail (`workers.py:22-39`), `stalled` = last activity > 300 s, else `active` (`workers.py:56-61`), with the loop > stalled > active precedence re-applied in the UI (`plugin.js:147-151`). Quota observation reaches the provider APIs through Hermes' own modules, every call wrapped in `asyncio.wait_for(asyncio.to_thread(…), 15 s)` that returns `None` on any exception (`plugin_api.py:424-428`).

Storage: nothing persistent — no `plugins.plugin_storage`, no own file, zero writes (grep `plugin_storage|plugin_data|json.dump|write_text` in shipped code → only `json.dumps` for hashing in `workers.py:18`; the single `sqlite3.connect` is `?mode=ro`, `plugin_api.py:76-78`). Accumulated state is one dict per endpoint in a process-global `TTLCache` (`:49-73`). Restart therefore loses the cache and rebuilds from disk on the next request — invisible to the user, but it also means no history: the monitor can only say "last activity 1200 s ago", never "stalled for 20 minutes". Multi-process: each gateway/serve process holds an independent cache with no cross-process invalidation or push (consistent with COMPATIBILITY.md:399-403); divergence costs only a stale read bounded by the 300 s TTL. Two stealables: `?fresh=1` as the UI's deterministic read-now hatch (`:737,742`), and deduplicating outbound provider calls by credential id within one pass (`:204-222,288-298`) because Anthropic answers bursts with 429 + ~3 min `Retry-After` (`CHANGELOG.md:12-14`).

## Desktop half

One file, 792 lines / 27 679 bytes, uncompiled ESM using `jsx()`/`jsxs()` instead of JSX syntax — no bundler, no build step (`plugin.js:20-21`); contrast `kanban-gantt`'s 679 KB esbuild bundle (COMPATIBILITY.md:700-702): a status-bar item needs none, our graph pane will. Data access is `ctx.rest(path)` with namespace-relative paths only (`:171,193`); the host adds `/api/plugins/<id>`. Refresh is TanStack Query `useQuery({queryKey:[ID,path], queryFn, refetchInterval, retry:false})` (`:166-174`), chosen so timers are torn down with the component on unload/hot-reload rather than leaking a raw `setTimeout` the host would never track (`:15-18`); one cache entry per endpoint keeps chip and open menu on the same snapshot, and a click-refresh writes its result back with `setQueryData` (`:203`) while a click-refresh failure only relabels (`:204-208`).

Failure handling is the best part: because React Query keeps `data` after a failed background refetch — which would silently display old numbers — the hook converts failure into `data = null` + `error: true` (`:217-222`), and every renderer then prints `n/a` / "unavailable" (`:293-298,328-333,745-752`); a synchronous throw from the bridge is caught too (`:193-197`), and `retry:false` avoids hammering a dead backend. Unreachable backend = worker chip `aria-label="Workers: unavailable"`, quota chip `Quotas n/a`, and a menu that distinguishes `Quotas n/a — unavailable` from `No quota data` — "could not read" and "nothing to show" are different strings (`:745-752`). Layout lesson stated in-code: the app ships a prebuilt Tailwind bundle, so arbitrary utilities used only by plugins are never generated and a `grid-cols-[…]` collapses to one implicit column; all row layout is therefore inline styles (`:61-74`). Version tolerance: `statusOk()` treats a missing `status` as usable so an older backend still renders (`:139-145`), `poolAccounts()` falls back to top-level fields when `accounts` is absent (`:587-602`), and malformed array entries are filtered before render so the status bar cannot crash mid-paint (`:282,582`).

## Routes and auth

| path | mounted as | params | evidence |
| --- | --- | --- | --- |
| `/workers` | `/api/plugins/hermes-monitor/workers` | `fresh` int `0..1` | `plugin_api.py:736-738` |
| `/quotas` | `/api/plugins/hermes-monitor/quotas` | `fresh` int `0..1` | `plugin_api.py:741-747` |

`router = APIRouter()` at `:44` is the module-level attribute the host demands (COMPATIBILITY.md:303-305), and `tests/test_plugin_api.py:69-71` pins the path set to exactly `{/workers, /quotas}` with no `/api/plugins` prefix written by the plugin.

**It authenticates nothing.** Searches inside the plugin, all zero hits: `grep -rniE 'http_bearer|APIKeyHeader|Depends\(|require_auth|dashboard_auth|_ws_auth_ok|_ws_request_is_allowed|is_allowed|X-API|secret_header' --include='*.py' --include='*.js' .` → 0; `grep -rn websocket` → 0; and no `HTTPException`, middleware, or `Request` parameter anywhere (`plugin_api.py:25` imports only `APIRouter, Query`). No Origin/Host check, no token, no `?profile=` handling; the only gate is host *scoping* (404 when the plugin is disabled for that profile), which is not authorisation (COMPATIBILITY.md:469-472). Exposed to anything that can reach the dashboard port: running card titles and assignees, per-profile activity timing, and provider/account topology (pool sizes, profile names, plan names, `key_source`). The plugin shrinks the blast radius instead of closing the door: read-only DB URIs (`:76-78`), hashed arguments (`workers.py:11-19`), credential-bearing labels replaced by `account N` (`plugin_api.py:197-201`, `quotas.py:103-104`), exception **class names only** as failure labels because messages leak tokens and paths (`plugin_api.py:225-232`, `quotas.py:11`), and tokens never serialised (`quotas.py:151-178`). Defensible locally for a read-only monitor; a cautionary tale for us, since COMPATIBILITY.md:477-480 already states our rule — and `hermes-relay` proves a plugin can do it properly (`~/.hermes/plugins/hermes-relay/dashboard/plugin_api.py:100-103,221-281`).

## Catalog, docs and install story

`catalog/hermes-monitor.yaml:1-17` is the catalog PR shape: `name`, `repo`, `sha` (pinned full), `description`, `maintainer`, `tier`, `category`, `requires_hermes`, `docs_url`, `platforms: []`, and the same four empty capability lists as `plugin.yaml`, plus header comments naming the source release and screenshot asset (`:1-2`). `README.md:49-55` states the publishing contract plainly: a PR adding `plugin-catalog/hermes-monitor.yaml` to `NousResearch/hermes-agent`, exact 40-char SHA, capabilities must describe reality, a release/tag must exist, and a plugin **must not update its own installed files** — upgrades are catalog SHA-bump PRs. Adopt that rule; it rules out any self-updater.

Doc set = `README.md` (what it shows, requirements Hermes 0.21+ and Desktop at `:15-18`, state rules `:57-61`, quota behaviour `:63-71`, a **Privacy** section `:71-85`, dev commands `:86-96`) plus `CHANGELOG.md`. The Privacy section is the model to imitate: it names each outbound request (`GET https://api.deepseek.com/user/balance`), each file read (`auth.json` of every profile), and states reads are strictly read-only. User instructions (`README.md:20-47`): `hermes plugins install mr-3mm3/hermes-monitor` (`:27`) → `hermes plugins enable hermes-monitor` which adds it to `plugins.enabled` (`:33`) → quit Desktop with Command-Q and reopen, then enable in Capabilities → Plugins (`:36`). Dev path: `ln -s "$PWD" ~/.hermes/plugins/hermes-monitor` (`:43`) plus `hermes gateway restart` so backend routes load (`:47`) — two gotchas matching COMPATIBILITY.md:306-308 and :334-335: routes mount in the gateway process (restart, don't reload) and a catalog-installed desktop half needs a Desktop restart.

## Honesty audit

Good, and mostly copyable: (1) **failure is labelled, not hidden** — a provider whose usage fetch fails stays in the payload as `n/a` with its `failures` names, and only a genuinely unconfigured provider is dropped, with the reason spelled out in code: "so a footer `n/a` is never indistinguishable from a silently swallowed error" (`plugin_api.py:708-713`, mirrored in `CHANGELOG.md:16-18`); every pure transform returns `{"status": "n/a", "windows": []}` rather than zeros (`quotas.py:48-95`). (2) **The UI separates "unavailable" from "empty"** and drops numbers on failure instead of keeping stale ones (`plugin.js:161-165,217-222,293-298,745-752`). (3) **It refuses to act on data it does not have** — the Kanban URL is taken from the first worker only and omitted rather than borrowing another card's link (`plugin.js:285-291`); a missing `ctx.os.openExternal` means nothing opens (`:344-349`); without `set_hermes_home_override` the sibling profile is skipped rather than read through the wrong home (`plugin_api.py:564-573`). (4) **No invented data** — searching `mock|demo|sample|placeholder|TODO|FIXME` in shipped code finds nothing outside tests, and the provider list is enumerated from `PROVIDER_REGISTRY` ∩ `_USAGE_FETCHERS` minus local-only providers (`plugin_api.py:668-687,338-352`) instead of a hardcoded trio.

Violations of our no-dead-UI / no-fake-data rule: **dead feature** — `kanban_url` is hardcoded `None` by its only producer (`plugin_api.py:98`) and forwarded by `workers.py:71`, so `plugin.js:288-291,340-354` can never render "Open Kanban", while `README.md:13` advertises "a link to Kanban"; **absence rendered as positive** — a running card with zero observed tool events yields `last_activity_s = None`, which falls through to `state = "active"` (`workers.py:54-61`), so the footer spins green next to an `n/a` last-activity (`plugin.js:271`); **no staleness marker** — the payload carries `generated_at` (`workers.py:74`, `quotas.py:176`) and the desktop half never reads it (zero `generated_at` in `plugin.js`), so with a 300 s cache and 300 s poll "just read" and "5 minutes old" look identical; **backend honesty not surfaced** — `failures` is emitted (`plugin_api.py:664`, `quotas.py:143-147`) and never displayed (zero matches in `plugin.js`); and `started_at = int(task.get("started_at") or now)` (`workers.py:52`) renders a missing start time as a 0 s runtime instead of an unknown.

## Reuse decisions

| decision | item | reason |
| --- | --- | --- |
| Adopt (with attribution) | Split: routes+I/O in `plugin_api.py`, pure transforms in `workers.py`/`quotas.py` | logic testable with zero host (`tests/test_workers.py` imports only `workers.py`) |
| Adopt (with attribution) | `try: from .x import … except ImportError: spec_from_file_location` (`plugin_api.py:27-41`) | the loader may exec the file by path; without it the backend dies on install |
| Adopt (with attribution) | `_failure_name()` — exception class name only, regex-validated (`plugin_api.py:225-232`) | messages leak tokens and home paths; trivially testable |
| Adopt (with attribution) | Read-only discipline: `?mode=ro` + `resolve(strict=True)` + `is_relative_to()` + name regex (`plugin_api.py:76-78,101-106`) | our Kanban read plan (COMPATIBILITY.md:459) plus path-traversal defence |
| Adopt (with attribution) | Canary-secret tests: assert a secret appears in neither payload nor captured stdout (`tests/test_plugin_api.py:26,150,176,192,213-214`) | cheapest real secret-leak gate for CI |
| Adopt (with attribution) | `load_tests()` bridge (`tests/test_plugin_api.py:951-956`) + `SkipTest` when the real `agent` package is needed (`:720,773`) | no pytest dependency; honest skip instead of red CI |
| Adopt (with attribution) | Polling via `useQuery`/`refetchInterval` with `?fresh=1` on open (`plugin.js:166-223`) | host-tracked teardown plus the right click-to-refresh semantics |
| Adopt (with attribution) | Failure ⇒ `data = null` (`plugin.js:217-222`) | kills the "stale numbers look live" bug class |
| Adopt (with attribution) | Inline styles instead of Tailwind arbitrary utilities (`plugin.js:61-74`) | documented host limitation our graph pane will hit too |
| Adopt (with attribution) | Catalog/docs/install story incl. "must not update its own installed files" (`catalog/hermes-monitor.yaml`, `README.md:49-55`) | publishing prerequisite |
| Adapt | TTL cache + double-checked lock (`plugin_api.py:49-73,718-733`) | keep the pattern; our event log needs SQLite-backed state and `generated_at` must reach the UI |
| Adapt | Dynamic provider enumeration (`plugin_api.py:668-687`) | same feature-detect style for the agent roster and the `kanban` toolset — where we must also say what is missing |
| Adapt | Manifest honesty with empty lists (`plugin.yaml:11-15`) | ours fills real `provides_hooks`/`requires_env` and ships `requires_hermes: ">=1.0.2"` (COMPATIBILITY.md:33) |
| Reject | Unauthenticated routes | COMPATIBILITY.md:467-480: the host does not authorise plugin routes; we ship dashboard auth + policy check |
| Reject | In-memory-only state | we need a replayable event log; `plugins.plugin_storage` is the sanctioned home (COMPATIBILITY.md:484-490) |
| Reject | `state = "active"` when evidence is missing (`workers.py:54-61`) | invented state; ours gets an explicit `unknown` |
| Reject | `generated_at`/`failures` emitted but unused | COMPATIBILITY.md:36 makes a visible staleness marker mandatory |
| Reject | `kanban_url: None` + unreachable UI + README claim (`plugin_api.py:98`, `plugin.js:340-354`, `README.md:13`) | dead feature; wire it or delete the code and the sentence together |

## The scaffold checklist we should copy

1. `plugin.yaml` — `name label version description author homepage license tags manifest_version: 2`, `requires_hermes: ">=1.0.2"`, and `provides_tools/provides_hooks/provides_middleware/requires_env` filled with the truth; empty lists are fine, false entries are not (`plugin.yaml:1-15`).
2. `__init__.py` with a real `register(ctx)`; where a door is deliberately unused, document it as `__init__.py:1-9` does; feature-detect every context member (`?.`, `ctx.x?.()`).
3. `dashboard/manifest.json` — `name label description version api: "plugin_api.py"`, the API file inside `dashboard/`, exposing a module-level `router = APIRouter()`, declaring **relative** routes only (`plugin_api.py:44,736,741`; COMPATIBILITY.md:301-305).
4. Package-relative import guarded by the `spec_from_file_location` fallback (`plugin_api.py:27-41`).
5. I/O separated from logic: `plugin_api.py` for routes/storage/external calls, pure transform modules that take `now=` as a parameter so tests are deterministic (`workers.py:42-47`, `quotas.py:151`).
6. Every core or external call: `importlib.import_module` inside `try/except Exception`, a timeout (`asyncio.wait_for` + `asyncio.to_thread`, 15 s here — `plugin_api.py:45,424-428`), a bounded lock-protected cache, and per-credential dedup of outbound calls (`:204-222`).
7. Any DB outside our data dir opens read-only via URI with a resolved, containment-checked path (`plugin_api.py:76-78,101-106`); our own state goes to `plugins.plugin_storage.plugin_db`, never the install dir, never localStorage.
8. **Authorise every route and socket** (the `dashboard_auth` `_ws_auth_ok` + `_ws_request_is_allowed` pair), then enforce autonomy policy server-side; a disabled button must be decoration, never the permission.
9. Emit `generated_at` and failure reasons on every payload **and render them**: relative-age text, an "unavailable" vs "empty" string pair, `n/a` for missing values (`plugin.js:93-118,745-752`).
10. Desktop half: single `plugin.js`; default export `{id, name, defaultEnabled: false, register(ctx)}` with `id` = folder name; imports limited to `@hermes/plugin-sdk`/`react`/`react/jsx-runtime`; `ctx.rest` with namespace-relative paths; refresh through `useQuery`/`refetchInterval`; inline styles for rows; filter every array entry before render.
11. Read-only preflight honesty: detect `plugins.enabled` and the `kanban` toolset and say what is missing instead of showing zeros (COMPATIBILITY.md:464-465) — `hermes-monitor` has nothing to detect, so this is our addition on top of the skeleton.
12. Docs set: `README.md` (what it shows, requirements, install including the gateway/Desktop restart dance, state rules, and a **Privacy** section naming every file read and every outbound call), `CHANGELOG.md` including security entries, `LICENSE` + `THIRD_PARTY_NOTICES.md` for adopted code, and `catalog/<id>.yaml` with a pinned 40-char SHA that matches the tree it describes.
13. Tests: stdlib-`unittest`-compatible plain functions with `load_tests()`; host fakes injected by patching `plugin_api.importlib.import_module` with a side-effect function that **raises on any module it did not expect** (`tests/test_plugin_api.py:34-40,412`); hermetic `HERMES_HOME` in a `TemporaryDirectory` plus `_FAKE_PROFILES` so real `~/.hermes` is never touched (`:26-29,75-83`); a route-shape test asserting the exact path set (`:69-71`); read-only-enforcement (`:110-121`) and canary-secret tests; `SkipTest` where the real `agent` package is required.
14. CI commands copyable verbatim: `python3 -m pytest tests/ -q` and `node --check desktop/plugin.js` (`README.md:91-92`) — no live Hermes needed; the only undeclared dependency is FastAPI, which our scaffold must pin.

## Warnings for us

1. Their no-auth backend is the cautionary tale, not the model: the host only *scopes* plugin routes (COMPATIBILITY.md:469-472), so every read-only promise in `README.md:71-85` depends on no local client reaching the port. Our routes authenticate first (checklist item 8); `hermes-relay` shows it is achievable.
2. Payload honesty is not UI honesty — they compute `generated_at` and `failures` and drop both (`plugin_api.py:664,708-713` vs zero hits in `plugin.js`). Add a CI check that every honesty field in a payload is consumed.
3. Docs drift ships: `catalog/hermes-monitor.yaml:2-4` pins `0.2.2`/`40f524b4` against a `0.3.5` tree, and `README.md:13` promises a Kanban link the backend hardcodes away (`plugin_api.py:98`). Treat README/catalog claims as unverified until a test or probe proves them.
4. Zero persistence means zero history: no stall duration, no timeline, per-process caches (`plugin_api.py:49-73`). Our event log must be in `plugin_storage` from day one.
5. No CI, no pinned dependencies, no `conftest.py` — the suite silently assumes FastAPI and a pytest-compatible runner; step 5 owns that gap (`requirements-dev.txt`, `conftest.py`, a workflow running both commands).
6. Their `requires_hermes: ">=0.21"` (`plugin.yaml:10`) sits far below our audited floor and the desktop half enforces nothing (COMPATIBILITY.md:30); even with `>=1.0.2` agent-side, every newer desktop member still needs `?.` detection.
7. Contradictions with COMPATIBILITY.md: none in interfaces — every SDK symbol it imports exists on 1.0.2 (`apps/desktop/src/sdk/index.ts:128,1705,1815`). The conflict is behavioural: poll-only with no visible staleness marker is exactly what COMPATIBILITY.md:36 and :724 forbid, and unauthenticated routes contradict our own finding at :477-480.
