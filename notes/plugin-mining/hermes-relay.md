# hermes-relay — plugin mining notes

Subject: `/home/noa3/.hermes/plugins/hermes-relay` (installed third-party plugin, 282 files, 232 `.py`,
~97.5k Python lines). Read-only audit against Hermes 1.0.2 host source in `/opt/hermes-agent`.
Citation convention: bare `path.py:123` = relative to the plugin root; `hermes_cli/...` = relative to
`/opt/hermes-agent`. Line numbers are from the installed tree at revision `da782a8`, not from upstream HEAD.

## Verdict
Architecturally this is a *companion daemon* plugin: a thin, authenticated FastAPI proxy in the dashboard
process plus a 5,500-line aiohttp relay on loopback in its own process, joined by a derived HMAC proxy
secret — a shape worth copying for our dispatcher boundary, but under a strict no-code-reuse licence rule.
Licence: the manifest claims MIT (`plugin.yaml:8`) with **no `LICENSE` file in the tree** and `pinned: false`,
so **treat every line as unlicensed — "Adopt" below means re-implement the behaviour, never copy text.**
Hooks/state **confirm** our frozen claim (no backend event subscription: the plugin builds its own state from
`register_hook` handlers and shares it through a 0600 JSON file). Route auth **contradicts** COMPATIBILITY.md:
the host's app-level middleware does authorise `/api/plugins/*` — see *Route and socket auth*.

## Provenance and licence
`~/.hermes/plugins/.install-metadata.json` records `hermes-relay` with source
`https://github.com/Codename-11/hermes-relay.git#plugin`, revision `da782a8d74eb6631ea2f097b3cc69c6452ec33de`,
and `"pinned": false`. It is the only entry in that file without a `catalog` block (every other install carries
`pinned: true` plus a tier of official/verified/community), i.e. it came from a direct git install, not the
curated catalog. `plugin.yaml:7-9` declares `author: Axiom Labs`, `license: MIT`,
`homepage: https://github.com/Codename-11/hermes-relay`.

**There is no licence file.** `find . \( -iname '*licen*' -o -iname 'COPYING*' -o -iname 'UNLICENSE*' \) -not
-path '*__pycache__*'` returns nothing across all 282 files. A manifest key is a *claim*, not a grant: without a
licence text we have no permission to copy, sublicense, or redistribute. Combined with `pinned: false`, we cannot
even cite a stable commit — the mutable branch behind this install could be rewritten, and we would be shipping
code whose provenance we can no longer re-derive. **Operative rule for this note: no reuse of code. Everything in
the Adopt column is behaviour/pattern to re-implement from scratch in our own words and structure, and the line
citations exist to record *what the code does*, not to serve as a copy source.**

Documented open item (not our decision): check `https://github.com/Codename-11/hermes-relay` for a `LICENSE` at
some pinned revision. If upstream ships one, the question resolves upstream-side; until then this audit stays
code-clean by construction. We do not decide the licence for the project.

## Manifest anatomy
`plugin.yaml` (112 lines): `manifest_version: 1` (`:3`) with an in-file comment calling it a temporary shim for
installers that reject v2; `api_version: 1` (`:4`); `version: 1.13.1` (`:5`); `python_dependencies` (`:11`:
requests, aiohttp, segno, pyyaml, httpx, websocket-client — duplicated verbatim in `requirements.txt`);
`requires_env` (`:23-35`) with three entries, each `secret: true` and each *described* as optional
(`XAI_API_KEY`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`); `provides_tools` (`:36`, ~69 names); `provides_hooks`
(`:109`: `on_session_start`, `pre_llm_call`, `post_llm_call`). `requires_hermes` is **NOT FOUND** (searched
`plugin.yaml` for `requires_hermes|python_runtime|config_schema|optional_env|external_dependencies|kind:` — no
match), so the plugin accepts any host and absorbs drift in code instead (see below).

Host-side reading of that manifest: an absent `manifest_version` means v1 and v1 is "supported forever"; a value
above `SUPPORTED_MANIFEST_VERSION = 2` only warns and keeps loading
(`hermes_cli/plugins_manifest.py:43,168-176,394-398`), so the v1 shim buys nothing and forfeits the v2 field set.
Unknown fields are warn-and-continue against `_KNOWN_MANIFEST_FIELDS` (`:34-41`). `requires_env` is what the
installer prompts on (`hermes_cli/plugin_packs.py:137` — "it is prompted at install" — and `:392-396`), and
`secret: true` routes the value to `.env`, never `config.yaml` (`plugins_manifest.py`, `_CONFIG_SCHEMA_TYPES`
comment). `python_dependencies` is read *after* an authored `pyproject.toml`
(`hermes_cli/plugins_loader.py:286-303`); a plugin that fails to load while a declared dependency is
un-importable is reported as `missing_dependencies` rather than "loaded nothing, needs nothing"
(`hermes_cli/plugins_activation.py:88-89,100-113`). All three declared hooks exist in the host's
`VALID_HOOKS` (`hermes_cli/plugins.py:114-150`: `on_session_start`, `pre_llm_call`, `post_llm_call`), and
`ctx.register_hook` validates against that set (`hermes_cli/plugins_dispatch.py:637-639`), so declaring a
non-member is a load-time error, not a silent no-op.

## Route and socket auth
**Dashboard half — HTTP.** `dashboard/plugin_api.py:68-71` aliases the plugin package (`_PLUGIN_PKG_ALIAS =
"_hermes_relay_plugin_pkg"`) because the host loads this file standalone via
`importlib.util.spec_from_file_location` with no parent package; `_plugin_module()` synthesises a bare
`ModuleType` with `__path__` so sibling imports work *without* running `plugin/__init__.py`'s tool registration
inside the web server. Admission is a stack of small predicates: `_transport_peer` (`:239-244`,
`request.client is None → "unknown"`, truncated to 128 chars), `_relay_transport_path` (`:247-258`, a
path-parameter regex gate that answers **404, deliberately not 401**, for a non-matching token),
`_transport_session` (`:261-267`: missing header → `401 "relay session header required"`; `len > 8192` or CR/LF
inside → `400`, an explicit header-injection guard), `_transport_request_headers` (`:270-283`: allow-list inbound
headers only, then forge `Authorization: Bearer <token>` plus the proxy peer/proto/secret headers), and
`_proxy_transport_http` (`:286+`: 413 over the request limit; `GET`/`HEAD` never await a body — the comment
records that awaiting `request.body()` on GET hung `/transport/health` behind HTTP/2 proxies). Management routes
(`/overview:641`, `/sessions:647`, `/bridge-activity:653`, `/media:662`, `/push`, remote-access,
`PATCH|DELETE /sessions/{token_prefix}:1416-1421`) carry **no auth predicate of their own**.

**Relay half — the internal-call admission predicate.** `relay/server.py:118-124` recomputes the same secret
(env `HERMES_RELAY_DASHBOARD_PROXY_SECRET`, else `hmac.new(qr_sign.load_or_create_secret(),
b"hermes-relay/dashboard-ingress/v1", sha256)`); `_trusted_dashboard_ingress` (`:127-146`) returns `None` unless
`remote in {"127.0.0.1","::1"}` **and** `secrets.compare_digest(supplied, secret)`, then re-validates the
forwarded peer through `ipaddress.ip_address()` before trusting it and clamps proto to `ws|wss|unknown`.
`RelayServer.__init__:155-169` mints a separate `secrets.token_urlsafe(32)` for the TLS facade's peer
preservation, "never exposed on either listener". Token auth is `_require_bearer_session` (`:1049-1074`, three
distinct 401 texts) and `_require_loopback` (`:1077-1079`, `403 "loopback only"`, **no proxy-secret check**). The
**loopback-without-bearer** branch (`:1094-1095,1124-1125`, plus bare `if is_loopback:` bypasses at
`:2985,3117,3200,3318,3392,3598,3706`) is the trust shortcut: `handle_sessions_list:1082-1110` and
`handle_sessions_revoke:1113-1154` let the co-hosted dashboard enumerate/revoke paired devices with no bearer at
all. `_authenticate` (`:4427+`) adds a 30 s auth timeout, requires `channel=="system" and type=="auth"` as the
first frame, and comments (`:4490-4493`) that client-sent `ttl_seconds`/`grants` "must not influence sessions".

**When the host gives nothing.** `_dashboard_ws_guards` (`dashboard/plugin_api.py:361-388`) does **not import**
the private host guards; it reads them from `sys.modules`, preferring `hermes_cli.web_server_chat` (`:374-375`)
and falling back to another already-loaded web-server module (`:384-385`), pulling
`getattr(module, "_ws_request_is_allowed")` and `getattr(module, "_ws_auth_ok")`. If they are missing or raise,
`_admit_transport_websocket` (`:417-439`) closes **1011**; a disabled plugin closes **1008 "Relay plugin is
disabled"**; a rejected dial closes **1008 "Dashboard WebSocket access denied"**. `_dashboard_plugin_is_enabled`
(`:391-414`) mirrors the host's enable gate. So: fail closed, and never at the cost of an import that could break
the dashboard.

**Reality check on our own frozen claim.** COMPATIBILITY.md ("Auth on our own routes is ours to implement — the
host does not authorise plugin routes") is **too strong**. `hermes_cli/web_server.py:472-493`
(`@app.middleware("http") auth_middleware`) returns `401 Unauthorized` for *every* `/api/` path not in
`PUBLIC_API_PATHS`, and `/api/plugins/...` is not in that allow-list
(`hermes_cli/dashboard_auth/public_paths.py:9-31`, re-exported at `web_server.py:304`). That branch runs when
`auth_required` is **False** (plain loopback bind); when `auth_required` is **True** (`web_server.py:1051,1058`)
the OAuth gate takes over (`hermes_cli/dashboard_auth/middleware.py:313-334`, `_path_is_public:60-65`), which
also covers plugin paths. WebSockets are separately covered too: plugin sockets pass
`_plugin_api_request_refused` (`hermes_cli/web_server_dashboard.py:1069-1082`), a native
`X-Hermes-Gateway-Ticket` grant, or a single-use `hermes-plugin-ticket.` **subprotocol** ticket that is
*mandatory* on the Webapp surface (`:1085-1099`, `hermes_cli/web_session_sockets.py:248-272`, close `4401
auth: plugin_ticket_required`), else `1008`. The accurate statement for our plan is: *the host authorises our
routes incidentally, through blanket `/api/` and plugin-socket gates, but gives us no principal to authorise
against and no per-route policy — so route authorisation is still ours to implement, and the host gate is a
floor we may not assume.* hermes-relay behaves exactly as if the host authorised nothing, which is the safe
reading and the reason its predicates exist at all.

## Host-version compatibility strategy
`compat.py` is **not** version detection. It is a lifecycle manager for a `.pth` startup hook: `PTH_NAME =
"hermes_relay_bootstrap.pth"` (`:23`), package `hermes_relay_plugin_bootstrap` (`:25`) with a legacy alias
(`:27-28`), `_managed_pth_content()` (`:35-46`) writing a one-line `spec_from_file_location` import, `_site_dirs()`
(`:57-82`) scanning `sys.path` plus `site.getsitepackages()`/`getusersitepackages()`, `_default_site_dir()`
(`:85-88`) raising `RuntimeError("Could not determine a Python site-packages directory.")`, and a
`hermes relay compat install|remove` CLI with `--dry-run/--force/--json/--all`. The payload
(`hermes_relay_bootstrap/__init__.py`) installs a `sys.meta_path` finder; `_patch.py:62-87` intercepts
`aiohttp.web`, removes itself after firing once, and wraps the loader so it can subclass
`Application.__setitem__` to catch the exact upstream line `self._app["api_server_adapter"] = self` while the
router is still open (`:7-13`). `_handlers.py:86-118` resolves upstream lazily and tolerates absence
(`hermes_state.SessionDB`, optional `AsyncSessionDB` → `None` → `asyncio.to_thread()`; `MemoryStore` → `None` on
*any* Exception at `logger.debug`), and `_add_route_if_missing` (`:643-667`) registers only routes the host does
not already own ("Native upstream routes win per method/path"), returning a count. Failure modes are
silent-but-logged: `_patch.py:252-266` warns and lets the gateway start without injected routes.

Judgement: this is a **compat swamp**, not gating. It mutates the host interpreter at startup, monkeypatches a
third-party library, and string-matches upstream internals. We must not do this. What *is* worth keeping is the
small, in-process, per-call feature detection: `getattr(ctx, "register_system_prompt_section", None)` plus
`callable()` (`enhancements/context_injection.py:169-171`), `inspect.signature(ctx.register_platform).parameters`
before building kwargs (`phone_platform.py:653`), per-door `except (AttributeError, ImportError): pass`
(`__init__.py:94-100,142-168`), and an explicit **retirement note** per shim ("Remove when upstream Hermes
exposes a first-class plugin system-prompt context hook", `context_injection.py:281-284`). Note the one
deliberate fail-*toward*-native: on exception during native registration `native_context_registered` is set to
`True` (`__init__.py:111-117`) so a current host never falls back to process-global mutation. The native call
itself is the API we should use directly: `register(id="hermes-relay.<block>", content=callable,
position="after_memory", max_chars=len+64)` (`context_injection.py:186-193`), matching
`hermes_cli/plugins_context.py:871-893`.

## Diagnostics and doctor pattern
`doctor.py` (781 lines) is a **flat check list**, not a registry: `_check(checks, check_id, status, summary)`
(`:313`) appends `{"id","status","summary"}` with `status ∈ {ok, warn, error}`; `collect_doctor_report` (`:411+`)
is one straight-line function that probes, then emits ~14 checks with human, actionable summaries (e.g.
`:620-626` "importing X failed (…) — `hermes relay start` will crash. If the error names a missing 'plugin'
module, this plugin build predates native-layout support; update it (…)"). Probes are credential-free and
body-free (`http_probe:109-157`), and route existence is inferred as `status != 404`
(`_route_exists_status:102-106`, "auth and method errors are evidence that a route exists"), with `HEAD` used
where `POST` would be destructive (`:449-455` — "/api/sessions/prune deletes sessions").
`classify_manage_surface:163+` distinguishes the API server from the Manage surface and carries a fixed
`_MANAGE_SURFACE_FIX` string (`:155-160`) naming the exact command to run. Sanitisation is explicit:
`_sanitize_dashboard_components:342+` keeps only status/summary. `gateway_diagnostics.py` reads the *host's*
state without leaking it — `assess_gateway_heartbeat:59-113` returns only `status/supported/age_seconds`
(statuses `fresh|stale|malformed|pid_mismatch|start_mismatch|legacy|missing`), requires *both* the payload
timestamp and the file mtime to be fresh (`:103-108`), and tolerates a psutil-free install
(`_process_started_at:49-56`, `except Exception: return None`); `assess_gateway_prior_exit:116-164` reads the
last 256 KiB of `logs/gateway-exit-diag.log` and emits only `prior_exit: clean|unclean|unknown` plus
`suspected_oom`, because "raw records never cross this boundary". Surfacing: `hermes relay doctor` (`--json`,
`--strict`, `--api-url`, `--dashboard-url`, `--relay-port`, `--timeout`), `render_doctor_text:695-742` printing
`[STATUS] id: summary` plus a trailing `Fix:` line, and `doctor_command:745-763` returning **1** on any `error`,
or on `warn` too under `--strict`, else **0**. There is **no** dashboard route for the doctor (searched
`doctor.py` and `dashboard/plugin_api.py` for a `/doctor` route — none); the dashboard gets `component_health`
inside `/overview` instead.

## Hooks, background work, multi-process state
`hooks.register_hooks` (`hooks.py:206-221`) registers exactly three callbacks — `on_session_start`, then
`capture_active_credential` on `pre_llm_call` and `post_llm_call` — each in its own
`try/except (AttributeError, TypeError, ValueError)` so a missing hook never kills load. The module docstring
(`:8-24`) states the constraint we share: these fire *synchronously in the gateway process*, so the handler must
be cheap and non-throwing. `on_session_start` (`:69-115`) does one
`GET http://127.0.0.1:{port}/health` with a **0.5 s** timeout, stores it in a process-global `_LAST_HEALTH`
(`:44`, written `:114`), and **returns `None`** to stay a pure observer; it accepts `**kwargs` only, so an added
host kwarg cannot raise (`:69-78`).

**This confirms our frozen finding, twice.** (1) There is no subscription surface at all:
`grep -rn 'onEvent|register_event|event_bus|\.subscribe\(' --include='*.py'` (excluding tests) returns nothing;
the only `ctx.*` calls in the host-facing modules are `register_tool` ×3, `register_hook` ×3,
`register_cli_command` ×2 (`__init__.py`, `hooks.py`, `enhancements/`). (2) The workaround is exactly ours:
build state in hook handlers, read it from your own routes. `capture_active_credential` (`:187-203`) reaches
*in-process* into host internals — `from tui_gateway import server`, `getattr(gateway_server, "_sessions", {})`,
`getattr(gateway_server, "_sessions_lock")`, `agent._credential_pool_entry_id`, `getattr(pool, "provider")`
(`:124-155`) — and writes only a **secret-free** record through `record_active_credential_aliases`
(`:193-201`), because "provider tokens never leave the owning Gateway process"
(`relay/active_credentials.py:1-6`). Cross-process sharing is a 0600 file: `mkstemp` in the target dir → write →
`flush`+`os.fsync` → `chmod 0o600` → `os.replace` → `chmod 0o600` again → `finally: unlink` (`:99-120`), guarded
by a `threading.Lock` (`:22`), bounded to 64 sessions / 7 days (`:20-21,86-96`), and read back with an explicit
"not proven → `None`" contract (`read_active_credential:123-144`). `relay/auth.py` sessions follow the same
discipline (`:18-24,709-710,884-885,926-944`). **No cross-process file lock exists** (searched
`flock|FileLock|filelock|lockf` → nothing outside pty code): concurrency rests on `os.replace` atomicity plus
last-writer-wins, which is fine for a projection and would be wrong for a queue. No background task is spawned at
plugin load (searched `spawn_task|create_task|Thread(` in `__init__.py`, `hooks.py`, `enhancements/`,
`compat.py` → nothing); all long-running work lives in the separate `hermes relay start` process.
Gateway-restart handling is *observational*, not restorative: `gateway_diagnostics` classifies the previous exit
and the doctor tells the operator to restart. Other host state is read-only by design:
`relay/session_store.py:33-42` globs `state.db` plus `profiles/*/state.db` and opens them `file:...?mode=ro`
(`:49`) — "WAL readers do not block" — returning `[]` on any error (`:82-86`); `profiles.py:1-16` toggles
`plugins.enabled` across root and per-profile `config.yaml` files and backs each one up (`.bak`) because
`yaml.safe_dump` drops comments.

## Dashboard and desktop halves
Two independent UI halves over the same relay. Dashboard: `dashboard/manifest.json` declares `entry:
dist/index.js`, `css: dist/style.css`, `api: plugin_api.py`, `icon: "Activity"`,
`tab: {path: "/relay", position: "after:skills"}`, `slots: ["header-right"]`. The bundle is **committed**
(`dashboard/dist/index.js` 135,704 B, `style.css` 30,624 B) and built by `dashboard/build.sh` plus an
`esbuild --format=iife` script (`dashboard/package.json:8`) whose description says "Loaded verbatim by the
hermes-agent dashboard via the Plugin SDK global" — no bundler at runtime, React from the host. UI code is
deliberately boring: polling with a user-toggled auto-refresh persisted in `localStorage` behind try/except
(`dashboard/src/*:31,41,43`), and no `innerHTML` or `new WebSocket` hits in `src/*.js*` (WS dials live in the
Python proxy, not the browser). Desktop: `desktop/plugin.js` is a separate SDK module (`defaultEnabled: false`,
`:652-656`) whose `register(ctx)` registers i18n first, then lazily registers one `PANES_AREA` pane on first open
and reveals it (`:657-679`), plus `ctx.registerMany` of a sidebar-nav item, a status-bar item, and a
command-palette entry (`:685-710`), with `ctx.onDispose` resetting the lazy flag. The only host capability beyond
registration is `host.state` (4 call sites), and query keys are profile-scoped:
`[PLUGIN_ID, profile || "default", resource]` (`:59-60`).

## Dependency and import safety
The declared set is 6 packages (`plugin.yaml:11-22`). The host-loadable surface splits cleanly:
`__init__.py`, `hooks.py`, `compat.py`, `doctor.py`, `status.py`, `profiles.py`, `slash.py`, `config.py`,
`update_check.py`, `git_state.py`, `mobile_plugin_store.py` have **zero** top-level third-party imports — pure
stdlib at import time, which is why a dependency-less host still gets tool registration, CLI commands, and the
doctor. Optional deps are imported where used and degrade in place: `segno` inside the two QR functions,
returning a helpful "install segno … use the text details above" string or `None`
(`pair.py:1862-1866,1889-1892`); `websocket` inside the realtime providers
(`voice_lab/providers/xai_realtime.py:256`, `openai_realtime.py:261`); `yaml` inside functions
(`profiles.py:63,94`); `httpx` behind a module-level `try/except ImportError` that sets `HTTPX_AVAILABLE = False`
and `httpx = None` (`phone_platform.py:67-73`). **The exceptions are the sharp edge**:
`tools/android_tool.py:46`, `tools/desktop_tool.py:81`, `tools/android_screenshot_media.py:10` import `requests`
at top level, and `__init__.py:13` imports `tools.android_tool` — so on a host missing `requests`, `register(ctx)`
raises and the plugin loads as errored (reported by `hermes_cli/plugins_activation.py:100-113` as
`missing_dependencies`, i.e. "restart", not "broken"). `dashboard/plugin_api.py:43-46` likewise imports `httpx`,
`aiohttp`, `fastapi` unguarded, so a missing dep in the *web server* process means the dashboard mount is
skipped. Missing-dep-at-import therefore does not crash the host (the host catches plugin import failure), but it
silently removes our whole surface with no operator-facing message. Also note `check_fn` is documented as a
*passive* "deps importable?" probe the host may call freely (`hermes_cli/plugins_context.py:682-685`) while
`_check_requirements` performs a 2-second loopback HTTP GET (`tools/android_tool.py:317-327`,
`tools/android_navigate.py:45-55`, `except Exception: return False`) — it works, but it is a network call in a
status path, and one reason `android_setup` is special-cased to `lambda: True` (`__init__.py:36`).

## Reuse decisions
Under the licence caveat, "Adopt" = re-implement the behaviour ourselves from this description; nothing may be
copied.

| Decision | Pattern | Source | Reason |
| --- | --- | --- | --- |
| Adopt | Derived HMAC proxy secret between two co-hosted processes (`sha256(secret‖context)` / `hmac.new(load_or_create_secret(), context)`), computed identically on both sides | `dashboard/plugin_api.py:220-232`, `relay/server.py:118-124` | One secret to manage, nothing to copy by hand, and the domain-separation context makes cross-use impossible |
| Adopt | Internal-call predicate that fails closed: loopback peer **and** `secrets.compare_digest`, then re-validate the forwarded peer via `ipaddress.ip_address()`, clamp proto to an enum | `relay/server.py:127-146` | Exactly the "who may call our dispatcher route" test, with no inherited trust from a forwarded header |
| Adopt | Resolve private host helpers from `sys.modules` + `getattr`, never import them, fail closed (close 1011) when unresolvable | `dashboard/plugin_api.py:361-388,417-439` | Reuses the host's real Host/Origin/ticket policy without a fragile import; a renamed helper yields a refusal, not a hole |
| Adopt | Small HTTP predicates: 404 for a malformed path token, 401 for a missing session header, 400 for CR/LF or oversize header, 413 for body limit, allow-listed inbound headers only | `dashboard/plugin_api.py:247-283` | Cheap, individually testable, and each failure text names what to fix |
| Adopt | Doctor as a flat `{id,status,summary}` list + text/`--json` renderers + `--strict` exit codes, credential-free probes, `exists = status != 404`, `HEAD` where `POST` destroys | `doctor.py:102-157,313,411+,695-763` | Directly reusable shape for our own doctor; the destructive-probe rule is the part people forget |
| Adopt | Sanitised host-state reading: heartbeat/prior-exit as bounded labels only, optional `psutil`, raw records never returned | `gateway_diagnostics.py:49-164`, `doctor.py:342-409` | We need gateway truth in our UI without shipping paths, PIDs or argv to a browser |
| Adopt | Hook handlers that take `**kwargs`, return `None`, do one ≤0.5 s loopback probe, and write a bounded secret-free projection file (`mkstemp`→`fsync`→`os.replace`→`0600`) | `hooks.py:69-115,187-221`, `relay/active_credentials.py:57-121` | Confirms our log-from-hooks design and supplies the durability pattern for it |
| Adopt | Read-only `mode=ro` SQLite over root + per-profile DBs, schema probed with `PRAGMA table_info`, `[]` on any error | `relay/session_store.py:33-102` | Matches our read-only Kanban DB view, including cross-profile enumeration |
| Adopt | Feature detection per call site (`getattr`+`callable`, `inspect.signature`) with a written retirement note per shim | `enhancements/context_injection.py:169-171,276-285`, `phone_platform.py:653` | Honest, local and deletable — the opposite of a compat layer |
| Adopt | Native `ctx.register_system_prompt_section(id, content=callable, position, max_chars)` as the only context door, with the monkeypatch kept as the explicit fallback | `enhancements/context_injection.py:158-193`, `hermes_cli/plugins_context.py:871-893` | Registered in the host's ownership ledger, so disable/unload removes exactly our sections |
| Reject | `.pth` in host site-packages + `sys.meta_path` + monkeypatching `aiohttp.web.Application.__setitem__` to inject routes | `compat.py:23-46`, `hermes_relay_bootstrap/_patch.py:7-13,62-87` | Mutates the interpreter and a third-party library at startup, breaks on any upstream rename, invisible to the host's plugin lifecycle. Our gaps get routes on our own prefix |
| Reject | Loopback-without-bearer branches that read/revoke paired devices, and bare `if is_loopback:` bypasses across ~15 handlers | `relay/server.py:1077-1079,1094-1095,1113-1154,2985+` | Any local process becomes an operator; a same-user browser via DNS rebinding is enough. We require an explicit credential on mutating routes |
| Reject | Management routes with no auth predicate leaning on the host gate | `dashboard/plugin_api.py:641-672,1416-1421` | Correct only while the host gate exists (see *Route and socket auth*); not a dependency we want to inherit |
| Reject | Network call inside `check_fn` | `tools/android_tool.py:317-327` | The host calls `check_fn` freely to render status (`hermes_cli/plugins_context.py:682-685`); ours must be pure |
| Reject | Top-level `requests`/`httpx`/`aiohttp` in modules the host imports | `tools/android_tool.py:46`, `dashboard/plugin_api.py:43-46` | Turns a missing optional dependency into a silently absent plugin surface |
| Reject | `manifest_version: 1` "installer shim", ~69 tools in one plugin, three secrets all labelled optional | `plugin.yaml:3,23-35,36` | v1 forfeits the v2 field set for nothing (`hermes_cli/plugins_manifest.py:168-176`); tool-count sprawl and secret-prompt fatigue are costs we would inherit |

## Warnings for us
1. **Do not restate "the host does not authorise plugin routes" without qualification.** The blanket
   `auth_middleware` (`hermes_cli/web_server.py:472-493`) and the plugin-socket gates
   (`hermes_cli/web_server_dashboard.py:1069-1099`, `hermes_cli/web_session_sockets.py:248-272`) do cover
   `/api/plugins/*`; what the host withholds is a *principal* and *per-route policy*. COMPATIBILITY.md's section
   needs this correction before our auth code is written against it.
2. **A missing optional dependency can silently delete our surface.** The top-level `requests` import
   (`tools/android_tool.py:46`, reached from `__init__.py:13`) makes `register(ctx)` fail on a dep-less host; the
   host reports `missing_dependencies` (`hermes_cli/plugins_activation.py:100-113`) but the operator sees only
   "the tools are gone". Our rule: stdlib-only at import time, deps inside functions, plus a doctor check naming
   the missing package.
3. **`check_fn` is not a health check.** It is a passive probe the host may call at any time
   (`hermes_cli/plugins_context.py:682-685`); hermes-relay's 2-second loopback GET is a latency and flake source
   we should not copy.
4. **Reaching into host privates is load-bearing here** — `tui_gateway.server._sessions`, `_sessions_lock`,
   `agent._credential_pool_entry_id` (`hooks.py:124-155`) and `_ws_auth_ok`/`_ws_request_is_allowed` via
   `sys.modules` (`dashboard/plugin_api.py:374-385`). It survives only because every read is `getattr` with a
   fail-closed default. Keep our count of these at zero or one and log at `debug` when one disappears.
5. **No cross-process locking anywhere** in the state files (searched `flock|FileLock|filelock|lockf`): atomic
   `os.replace` gives a consistent *snapshot*, not mutual exclusion. Fine for a status projection; wrong for our
   dispatcher's write path, where we keep the tick lock.
6. **The `.pth`/`sys.meta_path` bootstrap outlives the plugin lifecycle** — `after-install.md` and
   `doctor.py:636-643` both warn that a legacy `hermes_relay_bootstrap.pth` may sit in the Hermes venv after
   uninstall, and the report states that upstream plugin remove does not clean external artifacts
   (`doctor.py:676-686`: editable installs, systemd user unit, shell shims, skill path entries). Our plugin must
   own nothing outside its directory and its `$HERMES_HOME` state file.
7. **Do not inherit the `manifest_version: 1` shim.** The comment at `plugin.yaml:3` says it exists for older
   installers; on this host v1 is accepted forever and only a *newer* value warns
   (`hermes_cli/plugins_manifest.py:168-176`), so the shim buys nothing and blocks the v2 field set.

## Deliberately not covered
Selected, not exhaustive. Not audited, listed so the gap is visible: `pair.py` (91 KB — the QR/pairing wire
format, beyond the two `segno` guards cited); `git_state.py` (45 KB) and the `dashboard/git_api.py` surface it
feeds; `relay/channels/*` beyond the `relay/channels/terminal.py:410-411` "relay is already gated by
pairing-code auth" comment, which is a weak-validation rationale we reject; `mobile_plugin_store.py` and
`dashboard/mobile_plugin_api.py` beyond the atomic-write lines at `mobile_plugin_store.py:364-365`;
`relay/secure_proxy.py`, `relay/secure_link_connector.py`, `relay/tailscale.py`, and the whole `rendezvous/`
component; `cli.py` (26 KB) and `slash.py` beyond their registration sites; the ~122 test files (they document
the intended contract, but the licence rule makes them as uncitable as the source); the `dashboard/src/`
component tree and `desktop/test/` beyond the greps quoted above; and `relay/server.py`'s 5,500 lines beyond the
auth, session, rate-limit and WS-admission regions cited (`:100-169,1045-1154,4223-4352,4427-4546`), including
its per-channel grant model and rate limiter internals. One cross-cutting question is deliberately left open
rather than answered here: whether any *other* installed plugin authenticates its own routes differently — this
note covers one plugin by design, and its choices are evidence about what is possible, not about what is normal.
