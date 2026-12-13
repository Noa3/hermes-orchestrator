# kanban-empowered — plugin mining notes

Audited read-only at `/home/noa3/.hermes/plugins/kanban-empowered` (installed copy, catalog pin `b16d3f984bdc68c18f079163dc4c0f503da68327`,
`.hermes-catalog.json`). Plugin version 0.4.0 (`plugin.yaml:4`). Size: ~10.5k lines Python under `ke/`, 2 955 lines `desktop/plugin.js`, 37 test
files. Plugin paths are relative to the plugin root; host paths are absolute, in the installed Hermes 1.0.2 at `/opt/hermes-agent` (build
`750c82d8c6ea`).

## Verdict

A serious, production-shaped Kanban integration — bought with private-module imports and an optional core patch, both unusable on our install.
Adopt its write discipline (host functions only, event-version compare before every unblock) and its runtime capability probe; reject `patches/`
and the import layer as-is. Its i18n and Desktop-half patterns need no patching and are reusable verbatim.

## Provenance and licence

- `LICENSE` — MIT, "Copyright (c) 2026 dellanio"; `plugin.yaml:7` `license: MIT`, `plugin.yaml:6` author `dellanio`,
`plugin.yaml:8` homepage `github.com/dellanio/hermes-kanban-empowered`.
- `~/.hermes/plugins/.install-metadata.json` pins `sha b16d3f98…`, `pinned: true`, community tier.
- `docs/catalog/kanban-empowered.yaml` is the *catalog* listing (22 lines), separate from `plugin.yaml`: it carries
`capabilities:` (`provides_tools: []`, `provides_hooks`, `provides_middleware: []`, `requires_env: []`) and a long free-text "Disclosure" stating
plainly that the plugin imports private Hermes kanban/i18n/profile/plugin/Telegram modules and writes only through Hermes' own kanban functions.
- `requires_hermes: ">=0.22"` (`plugin.yaml:9`). The host enforces this *before import*:
`/opt/hermes-agent/hermes_cli/plugins_loader.py:305-321` `hermes_fit_error()` skips a plugin whose spec the running Hermes does not satisfy, so
the gate is real, not cosmetic.

## Manifest anatomy

Declared fields actually present (`plugin.yaml:1-111`): `manifest_version: 2` (`:1`), `name` (`:2`), `label` (`:3`), `version` (`:4`),
`description` (`:5`), `author`/`license`/`homepage` (`:6-8`), `requires_hermes` (`:9`), `tags` (`:10`), `provides_hooks` (`:16`),
`provides_locales` (`:21`), `config_schema` (`:31`, 16 flat keys: `language`, `mode` (`enforce|cooperative-only`), `telegram_owner_id`,
`default_owner`, `reminders`, `escalate_after`, `digest`, `blocking_digest_every`, `escalate_to`, `require_structured_ask`, `pin_live_panel`,
`guard_alert_after`, `undo_budget_count`, `undo_budget_window`, `show_sidebar_menu`, `show_kanban_button`). No `kind`, no `provides_tools`, no
entrypoint key — the host imports the package and calls `register(ctx)` (`__init__.py:172-186`).

Premise correction for our planning notes: this plugin declares **no** `emits`, `listens`, `hermes`, `depends`, `python_runtime` or
`capabilities` in `plugin.yaml`. Searches run: `grep -n 'emits|listens|^hermes|depends|python_runtime|capabilities' plugin.yaml` → no match;
`grep -rn 'python_runtime|^emits:|^listens:|depends:' --include=*.yaml --include=*.json .` → only three locale UI strings (`locales/*.yaml:200`).
`capabilities` in `plugin.yaml`. Searches run: `grep -n 'emits|listens|^hermes|depends|python_runtime|capabilities' plugin.yaml` → no match; Host
Host side: those keys are *known* (`hermes_cli/plugins_manifest.py:34-40`) and explicitly "reserved" (`hermes_cli/plugins_manifest.py:29-30`);
`emits`/`listens` are parsed into the manifest (`plugins_manifest.py:589-590`) and consumed only for display by `hermes plugins show`
(`hermes_cli/plugins_cmd_listing.py:124-131`). They are decorative, not an event bus. Unknown fields warn for v2 and still load
(`plugins_manifest.py:193-199`); a `manifest_version` above `SUPPORTED_MANIFEST_VERSION = 2` warns and loads anyway
(`plugins_manifest.py:171-175`).

## Kanban integration mechanism

One adapter module owns every host touchpoint. `ke/hermes_api.py` docstring: "the ONLY module in `ke/` allowed to import `hermes_cli.*`", with
module-scope `from hermes_cli import kanban_db as _kb / kanban_db_boards as _kbb / kanban_db_connect as _kbc` (`ke/hermes_api.py:17-19`) and a
pinned compat stamp `HERMES_COMPAT = "bf0203a794"` (`:22`). It does **not** register `kanban_*` agent tools, does not call the Kanban HTTP API
and does not spawn the CLI: it runs in-process inside the gateway / dispatcher / CLI process that loaded the plugin.

Reads: `boards()` → `_kbb.list_boards(include_archived=False)` (`:35`); `connect(board)` → `_kbc.connect_closing(board=board)` ; `connect()`
always closes the connection when the step ends (`:103`, comment cites incident #33159 — a plugin connection left open blocks the dispatcher);
tasks
Reads: `boards()` → `_kbb.list_boards(include_archived=False)` (`:35`); `connect(board)` → `_kbc.connect_closing(board=board)` ; tasks and events
through host functions; exactly one raw `SELECT` in the whole plugin, `… FROM task_events WHERE kind IN ('blocked','unblocked') ORDER BY id DESC
LIMIT ?` (`:130-136`), used only to read event history the host does not expose.

Writes: only four host functions — `unblock_task` (`:264`), `specify_triage_task` (`:273`), `add_comment` (`:281`, fixed `COMMENT_AUTHOR =
"kanban-empowered"` at `:24`) and `assign_task` (`:287`). Zero raw `UPDATE`/`INSERT`/`DELETE` against `kanban.db` anywhere: `grep -rn 'UPDATE
|INSERT |DELETE FROM|executescript' --include=*.py ke/ dashboard/ __init__.py` returns only
`ke/store.py` statements against its **own** `state.db` (`ke/store.py:150,180,235,278,286,305,375,466,500`).

Racing the claim lease is handled by refusing to be the racer:

1. Never hold a connection across a step. `board_opened_here()` reads the private `_kbc._INITIALIZED_PATHS` (`:68`) so a read-only
path never triggers first-time init (cross-process lock + integrity check + migrations) in a worker process; `_resolves_to_own_db()` honours the
`HERMES_KANBAN_DB` pin (`:53-61`) so it never writes someone else's file.
2. Never bypass the host's own guards. `assign()` is documented to raise `RuntimeError` "while the task is running under a claim"
(`:286`) — the plugin treats that as "not mine to touch" instead of clearing `claim_lock`/`claim_expires`. `unblock` is status-guarded host-side
and returns `False` when it lost.
3. Optimistic concurrency on the *event*, not the row. A wait is keyed by the `blocked` event id (`ke/waits.py:89` "version =
block event id"), and `ke/inbound.py:242-283` re-checks, under an in-process `_resolve_lock`, that `block_version(api.events(...))` still equals
the version the human was shown and that `store.latest_wait` matches, before calling `api.unblock`; a mismatch aborts rather than stomping a
newer block. The comment at the unblock call says exactly that: "guarded on status: lost a race with another unblock".
4. Observer hooks only on the hot path. `on_kanban_dispatch_tick` fires strictly after `_dispatch_tick_lock` is released
(`/opt/hermes-agent/hermes_cli/kanban_db.py:245-278`), so the coordinator reads after the claim wave; `ke/coordinator.py:703-723` returns fast on
`dry_run`, on the wrong profile, when the leader lock is not ours, and throttles evaluation by a `kv` timestamp.

Own state lives in its own SQLite (`ke/store.py`: `actions`, `waits`, `sent_messages`, `processed_updates`, `infra_undos`, `guard_alerts`, `kv`,
`board_status`, `handoffs`) at `settings.shared_state_dir` = `default_shared_state_dir(coordinator_profile)` → `<profile
home>/plugin-data/kanban-empowered` (`ke/settings.py:71-78`) — derived from the *coordinator* profile, never the active one, so workers do not
scatter `state.db` files (`__init__.py:139-145`). Observed live at `~/.hermes/plugin-data/kanban-empowered/` (`state.db`, `leader.lock`). It does
**not** use the sanctioned `plugins/plugin_storage.py` helper (`grep -rn plugin_storage` → no match), so we should not copy that part.

## Patching native behaviour

`patches/` adds two veto hooks the upstream host lacks: `kanban_pre_claim` and `kanban_pre_complete` (`patches/README.md`,
`patches/0001-kanban-veto-hooks.patch`, 808 lines, touching `hermes_cli/kanban.py`, `kanban_db.py`, `plugins.py`, `plugins_dispatch.py`,
`tools/kanban_tools.py`, `plugins/kanban/dashboard/plugin_api.py` plus a new 446-line host test). `kanban_pre_claim` is fired from inside
`claim_task` **within the write transaction**, after the card is confirmed `ready`, with kwargs `task_id, board, assignee, workspace_path,
claimer`; the callback returns `None` or `{"refuse": "<reason>"}`, refusal makes `claim_task` return `None`, leaves the card `ready` and appends
a deduped `claim_refused` event. `README.md` states the hard constraint: "`kanban_pre_claim` callbacks must NOT write kanban.db: `claim_task`
holds the SQLite write lock while the hook runs", and that refusal is fail-open with a bounded 3 s cap (`kanban.veto_hook_timeout_seconds`), and
that `claim_review_task` (`hermes_cli/kanban_db_dispatch.py:2126`) is **not** covered.

Our consumption side is `ke/board_status.py:203-270`: the hook reads off-board statuses from its own `state.db`, treats the hook-supplied `board`
as a hint only, scans live boards under a `SCAN_BUDGET_S` budget with a negative-TTL lookup cache, returns `{"refuse": reason}` for
suspended/done boards, and returns `None` on any exception ("fail-open", `log.debug`).

Honest viability verdict: for us this is a fork-in-waiting, not a plugin feature. The patch is generated against `bf0203a794` and applied by hand
(`git apply --check` then `git apply`), and `README.md` itself warns "`hermes update` replaces the checkout, so the patch disappears". On this
machine `/opt/hermes-agent/.git` does not exist, `install-stamp.json` says `source: aur, distribution: pacman, updateMechanism: external`, and
`hermes_cli/kanban_db.py` is `-rw-r--r-- root root` while we run as `noa3` — `git apply` is impossible. Neither hook name exists anywhere in the
installed host (`grep -rn 'kanban_pre_claim|kanban_pre_complete' --include=*.py /opt/hermes-agent` → no match), so the whole hold-a-project
feature is dead here. The plugin knows and says so: `veto_hooks_available()` probes `"hermes_cli.plugins" in sys.modules and _VETO_HOOKS <=
set(plugins_module.VALID_HOOKS)` and returns `False` on `ImportError`/`AttributeError` (`ke/hermes_api.py:558-572`, `_VETO_HOOKS` at `:27`);
`doctor` prints `veto_hooks: present|missing` (`ke/cli.py:369`) plus `boards_hold_scope` (`:378-382`); `ke/coordinator.py:760-777` logs and sends
the owner one Telegram setup alert. That graceful-degradation shape is worth copying even though the patch is not.

## Needs-you and resume loop

Definition of a human wait, `ke/waits.py:181-201` `human_block()`: status in `WAIT_STATUSES`, the block is not a guard/incident "breaker" kind,
the event payload `kind` is in `settings.human_kinds` or absent, and the reason is not addressed to an agent. `addressed_agent()` (`:205-231`)
matches `^\s*@?([^\W\d_][\w-]*)\s*[,:]` against live profile names, so "@alpha do X" routes as agent work, not a human wait. `current_block()`
(`:116-131`) reads the newest `blocked` / `block_loop_detected` / `gave_up` payload (`kind`, `reason`, `actor`); `creator_note()` (`:142`) mines
the creator's first comment after the block started for context. Reminders escalate on a ladder (`reminders: "30m,2h"`, `escalate_after: 8h`) via
`WaitTracker.sync/collect_due/mark_sent`.

Enforcement on the way in is a `pre_tool_call` hook, `ke/worker_guard.py:36-56`: it ignores every tool but `kanban_block`, ignores non-human
kinds, and vetoes a human wait whose reason fails `parse_ask` by returning `{"action": "block", "message": …}` — the host's documented directive
(`hermes_cli/plugins.py:1304-1344`: `block` (message becomes the tool result), `approve` (human approval gate), `modify` (shallow-merged args);
precedence `block` > `approve`, irrelevant returns ignored). The module never raises, because a raising `pre_tool_call` is also a veto. The ask
format is `Need:` / `Why:` / `How to reply:` with optional `Subject:` / `Next step:` / `Options:` A–Z (`ke/asks.py`), and the *labels themselves*
are locale-supplied and merged at `ke/asks.py:52-76`, with `OPTION_RE` at `:78`.

The resume path is deliberately single: `ke/inbound.py:409-493` `apply_answer()` is shared by the Telegram reply handler and `POST /answer` from
Desktop. It classifies the body (empty / placeholder / unknown option / need-option / negation / option / free text); a negation re-arms the wait
with a note (`human_note`) instead of resolving it; an "outside a worker" card goes to `handoff_wait`; otherwise `resolve_wait` (`:242-283`) does
the guarded unblock, then a best-effort `api.comment` + `store.log_action(board, task_id, "human_done", …)`, then returns the cards newly
`held_behind`. Telegram consumption (`:286`) only fires for a `reply_to` that `store.sent_messages` recognises with kind `waits|panel` and a
matching bot id, and returns `{"action":"skip"}` to consume the update so no agent turn runs. CLI parity: `hermes kanban-empowered done <card>`
(`ke/cli.py:43,77`) resolves through the same code. Inbound registration is profile-gated to the coordinator (`__init__.py:85-87`), so worker
processes never claim a human's reply.

## Registration, routes, events

`register(ctx)` (`__init__.py:172-186`) wires five things, each in its own try/except so one broken import cannot take down the rest — the CLI is
registered even when config parsing failed, precisely so `doctor` stays usable: `pre_tool_call` guard (`:37`), `kanban_pre_claim` behind the
`veto_hooks_available()` probe (`:52-57`), `pre_gateway_dispatch` inbound (`:85-87`), `on_kanban_dispatch_tick` (`:152`),
`on_kanban_worker_exited` (`:107`), plus `ctx.register_cli_command(...)` with `setup_fn`/`handler_fn` (`:129-136`). Returning `{"action":"skip"}`
from `pre_gateway_dispatch` matches the host contract (`hermes_cli/plugins.py:114` `VALID_HOOKS` and its docstring). Worker profiles get only the
guard; only the coordinator profile opens the read-write store (`__init__.py:139-145`), and a file-based single-leader lock with a uuid token +
heartbeat TTL (`ke/leader.py:151,178,187` and `_pid_alive_fallback` `:24-75`) keeps gateway, dispatcher and CLI from duplicating sends.

Backend: `dashboard/plugin_api.py` exposes a FastAPI `router = APIRouter()` (`:46`) that the host mounts at `/api/plugins/kanban-empowered/`;
`dashboard/manifest.json` points the Desktop tab at it (`{"tab":{"path":"/kanban-empowered","hidden":true},"api":"plugin_api.py"}`). Twelve
routes — GET `/settings`, `/i18n`, `/overview`, `/flow`, `/count`, `/item`, `/chain`, `/graph`, `/story`, `/card`; POST `/answer`, `/outside`,
`/board-status` (`dashboard/plugin_api.py:172-279`). Bodies are pydantic with `extra="ignore"`, slug-pattern-validated `board`, `Literal` status,
and a `model_validator` requiring "something to say" (`:146`). **No authentication anywhere in it** — the comment at `:134` is explicit: "Desktop
sends no identity, and any extra field (an 'author') is dropped". `close_stores()` (`:110`) closes handles on host reload.

Desktop half: `desktop/plugin.js` is plain ESM importing only `@hermes/plugin-sdk`, `react`, `react/jsx-runtime`; default export `register(ctx)`
(`:2827-2890`) uses `ctx.registerMany` for a route page and a palette command, `ctx.register` for a sidebar row (`order: 55`) and a Kanban-header
button feature-detected as `sdk.WORKSPACE_PAGE_HEADER_AREA ?? null` (`:2854`) with `when: onKanban` (`:2885`), a route watcher on `hashchange` +
`popstate` + a 500 ms `ctx.setInterval` string compare (`:2925-2933`), plus `ctx.addEventListener`, `ctx.setInterval`, `ctx.rest`, `ctx.storage`,
`ctx.onDispose` and a feature-detected push event `ctx.onEvent('plugin.kanban-empowered.settings.changed', …)` (`:2941`). Data is polled, not
pushed: `POLL_MS = 10000`, `SETTINGS_POLL_MS = 30000`, badge `/count` at 30 s (`:65-68`, `:2801`). `ctx.setInterval`/`ctx.onEvent` are
host-managed — they die with the plugin, unlike `window.setInterval`.

## Locales and i18n

`provides_locales` (`plugin.yaml:21`) lists `en`, `pt`, `pt-br` as mappings with `endonym`; the host parses both plain strings and `{id, endonym,
rtl}` and canonicalises ids (`hermes_cli/plugins_manifest.py:424-454`), requires `locales/<id>.yaml` on the core surface and warns on keys absent
from the English core catalog, "ignored at runtime" (`hermes_cli/plugin_validate_locales.py:59-105`), and `hermes plugins show` reports the flag
(`hermes_cli/plugins_cmd_inspect.py:70`). So the field is host-consumed as metadata + validation; loading the pack stays the plugin's job.

Files: `locales/{en,pt,pt-br}.yaml`, 426 lines each, **flat** dot-separated keys all under one prefix (`kanban_empowered.ui.map.title: "Project
map"`), values `str.format` templates. Loading: `ensure_locales()` registers each file into the host i18n layer as `register_pack(lang, "core",
parse_locale_file(f), source="plugin:kanban-empowered:dashboard")` and writes a `locales/.registered` sentinel, re-registering when its probe key
`_LOCALE_MARKER = "kanban_empowered.age.s"` is missing from a registry that outlived an in-process restart; `forget_locales()` calls
`unregister_pack` (`ke/hermes_api.py:317-345`). Resolution: `ke/messages.py` `PREFIX` (`:18`), in-code English dict `EN` (`:24`), `set_language`
validating against the host resolver (`:494`), `t()` = host `agent.i18n.t` → `EN[key]` → the key itself (`:546-561`), `plural()` →
`<key>.one/.many` (`:564`), plus `human_age`/`natural_age`/`strip_ids` helpers; `MESSAGE_TEMPLATE_VERSION = 2` (`:22`) versions the message
bodies themselves. Two real costs: `EN` duplicates the YAML (header comment: "Keep keys in sync with ke/messages.py EN"), and a pack registered
bodies themselves.

Desktop does not use host i18n at all: `GET /i18n` returns `{language, strings}` for every `ui.*` key (`ke/dashboard.py:131-139`) and
`desktop/plugin.js:157-158` fetches it, with a hardcoded English `FALLBACK` map used "until GET /i18n answers, and when the backend cannot be
reached at all" (`:70-88`) and a brand name deliberately never translated (`:59`, `:179-181`).

## Tests

37 files under `tests/` (~16k lines). They run against the **real** host, not a mock: `tests/conftest.py:10-16` puts `HERMES_AGENT_SRC` and the
repo on `sys.path`, and `kanban_home` (`:19-29`) makes an isolated `HERMES_HOME`, monkeypatches `Path.home`, and calls the real
`hermes_cli.kanban_db.init_db()`; Determinism comes from `FakeClock` (`:61-72`) and `FakeTelegram`, which records send/edit/pin and can fail the
next call to exercise back-off (`:75-90`). Host-coupled behaviour is tested by mutating the live registry — `tests/test_hermes_api.py:163`
removes `kanban_pre_claim` from `hermes_cli.plugins.VALID_HOOKS` to prove the probe returns `False`, `:172` adds both names to prove `True`;
`tests/test_board_status.py` imports the real `kanban_db`/`plugins` modules (`:562,579-580,1279`). Runnable form here:
`HERMES_AGENT_SRC=/opt/hermes-agent python -m pytest tests/ -q` — but the conftest default `HERMES_AGENT_SRC` is a hardcoded Windows dev path
(`tests/conftest.py:11-13`), so on Linux it silently points at a nonexistent directory unless the env var is set, and patch-dependent tests can
only pass on a patched checkout. No CI config ships (`.github/` absent).

## Reuse decisions

| Pattern | Decision | Where / why |
| --- | --- | --- |
| Kanban access through one adapter module that is the *only* importer, with a `HERMES_COMPAT` stamp | Adapt | `ke/hermes_api.py:17-22` — the containment idea is right; importing `hermes_cli.kanban_db*` is not ours (our toolset route; it is outside the generated plugin API surface). |
| Write only through host kanban functions; zero raw SQL against `kanban.db`; fixed comment author | Adopt | `ke/hermes_api.py:24,264-287`; verified by the repo-wide SQL grep. Directly implements our "never race the lease" rule. |
| Event-version (block-event id) optimistic concurrency + in-process resolve lock + status re-read before unblock | Adopt | `ke/waits.py:89`, `ke/inbound.py:242-283`. Cheap, host-agnostic, survives another process unblocking first. |
| Never trigger first-time DB init from a read path; honour the `HERMES_KANBAN_DB` pin | Adopt the intent | `ke/hermes_api.py:53-61,68` — the hazard is real; we must reach it via tools/HTTP, not a private attribute. |
| One coordinator profile owns writes; leader election via one lock file with uuid token + heartbeat TTL; workers get only the cheap hook | Adopt | `__init__.py:139-145`, `ke/leader.py:151-195`. Matches our single-dispatcher reality and prevents duplicate notifications. |
| Runtime capability probe before registering a hook + doctor row + one-time owner alert | Adopt | `ke/hermes_api.py:558-572`, `ke/cli.py:369`, `ke/coordinator.py:760-777`. Generalises to `ctx.socket?.()`, `sdk.WORKSPACE_PAGE_HEADER_AREA`, `ctx.onEvent`. |
| Feature-detected SDK surface (`?? null`), `when:` predicate, route watcher, host-managed `ctx.setInterval`/`onDispose` | Adopt | `desktop/plugin.js:2854,2885,2925-2952`. Exactly our Desktop plan. |
| Backend-served UI strings (`GET /i18n`) + hardcoded English `FALLBACK` + untranslated brand | Adopt | `ke/dashboard.py:131-139`, `desktop/plugin.js:70-88,157-158`. Avoids host-i18n coupling in JS entirely. |
| Host i18n pack registration with `source=` tag, sentinel marker, `unregister_pack` on unload | Adapt | `ke/hermes_api.py:317-345` — keep the unload symmetry; drop the core-surface squatting and the duplicated `EN` dict. |

| `patches/` source patch adding host hooks | Reject | `patches/README.md` — unappliable on a pacman/AUR root-owned checkout without `.git`, erased by updates, a fork in all but name. |
| Own SQLite for plugin state, bypassing `plugins/plugin_storage.py`, in a hand-derived profile path | Adapt | `ke/store.py:150`, `ke/settings.py:51-78` — keep a private DB if needed, place it through the sanctioned helper. |
| Unauthenticated POST routes that mutate Kanban state | Reject | `dashboard/plugin_api.py:255-279,134` — our routes must carry auth; the host gives us nothing here. |

## Warnings for us

1. Its headline feature is unavailable on our install and degrades silently by design: on a pacman/AUR Hermes the veto hooks do
not exist, so suspended-project holds do nothing. Never let a feature of ours depend on a host symbol we cannot verify at load time.
2. A `pre_claim`-style hook runs *inside* the host's write transaction: any plugin write there deadlocks or corrupts. If we ever
get a claim-time hook it must be read-only with a hard timeout (theirs: 3 s, fail-open).
3. Coverage is `claim_task` but not `claim_review_task` (`patches/README.md`), and its own `doctor` says `boards_hold_scope:
partial` (`ke/cli.py:378-382`). Gaps like this belong in the UI, not only in a CLI row.
4. Fail-open everywhere (guards, lookups, hooks) is right for an observer and wrong for anything that must actually stop work; be
explicit per site about which side is unsafe.
4. Polling is its only liveness model (10 s overview / 30 s badge / 30 s settings) and the UI shows `Offline` with `updated {age}
ago` (`desktop/plugin.js:65-68,2400-2401`). Copy that honesty; do not pretend a push channel exists.
4. `EN` in `ke/messages.py:24` duplicating `locales/en.yaml` is a drift bug factory — one source of truth plus a test that both
agree (theirs has only a header comment).
5. Registering a plugin pack on the host **core** i18n surface with private keys is flagged "not in the English core catalog
(ignored at runtime)" (`hermes_cli/plugin_validate_locales.py:96-101`) — expect validate noise and cross-plugin key collisions.
6. Two `COMPATIBILITY.md` corrections: `emits`/`listens`/`hermes`/`depends`/`capabilities` are known-but-reserved, display-only
keys (`hermes_cli/plugins_manifest.py:29-30,589-590`), so nothing may depend on them; and Kanban *is* reachable in-process today by plain `import
hermes_cli.kanban_db` from a plugin — nothing blocked it here, so "reachable through agent tools, not imports" is a policy we choose, not a host
boundary (and its `provides_tools: []` shows no tool registration was needed).
7. Unauthenticated mutating POST routes (`/answer`, `/board-status`, `/outside`) are an accepted risk only because the dashboard
is localhost-trusted; our orchestrator writes must not inherit that assumption.
