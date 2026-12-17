# TESTING — the mandated matrix, and what is honestly not covered

Two rules govern this file. The first is the spec's: a test may only claim what it actually executed.
The second follows from the plugin's purpose: a control plane that cannot say what it did not verify is
worse than no control plane, so the gaps below are as detailed as the coverage.

## Running it

Nothing here needs a Hermes install, a network, or a second process. The suite points the package at a
scratch data directory through the documented offline fallback
(`HERMES_ORCHESTRATOR_DATA`, `backend/orchestrator/paths.py`), and every "board" is a SQLite file the
test itself writes with the host's real column names.

```bash
python3 -m compileall -q backend tools tests        # syntax of every shipped file
(cd tests && python3 -m unittest discover -s . -t .) # the whole suite, stdlib unittest only
python3 tools/check_imports.py                      # import gate: no sockets, no threads, no unknown hosts
python3 tools/gen_manifest.py --check               # shipped-file manifest must match the tree
npm --prefix desktop ci && npm --prefix desktop run typecheck
npm --prefix desktop run build                      # esbuild bundle
npm --prefix desktop run check                      # externals gate, read from the esbuild metafile
bash install.sh --dry-run                           # packaging + copy plan, writes nothing
```

`.github/workflows/ci.yml` runs exactly these, plus a real `install.sh` into a temporary `HERMES_HOME`
so the installer is exercised rather than described. There is no `pip install` step anywhere: the
backend has zero third-party dependencies, and the desktop dev dependencies are pinned
(`desktop/package.json`).

Current verified state (1.0.8): **695 tests, OK** (including real multi-process races: creates, the recovery cap,
*Cards at once* — `tests/test_concurrency.py`, `test_recovery_concurrency.py`, `test_cards_at_once_concurrency.py`);
import gate **107 files, no forbidden or unlisted imports**; manifest check silent (matching); desktop
`tsc --noEmit`, `build`, `check` and **168 pane tests** green; browser harness **71/71**; the five scripted desktop
E2E specs **green** in the real app (the features tour deletes a project through Hermes' confirmation window; the
settings are changed through the host's dropdown and switch); the four real-model specs **green** against a local model (below). GitHub CI
(three jobs) green on the release commit.

### The desktop E2E — the real Hermes Desktop, clicked

```bash
npm --prefix desktop run e2e        # Hermes checkout at ~/.hermes/hermes-agent, or HERMES_AGENT_ROOT=…
```

`desktop/e2e/orchestrator.e2e.ts`, run by the Hermes checkout's own Playwright: **real Electron, the real
renderer, plugin loader and SDK, a real `hermes serve`, the gateway's real JSON-RPC and REST doors, Hermes' real
Kanban** — and this plugin installed with `install.sh`. Stood in: the model (`tools/mock_model.py`, a scripted
OpenAI-compatible endpoint; nothing in this path needs a model to think) and the screen (Chromium's headless ozone
platform, `--ozone-override-screen-size`: no window appears). Everything lives in a throw-away `HOME` whose
`.hermes` is the data root; the run's own Hermes runtime variables, credentials and `TERMINAL_ENV` are stripped
first, and the teardown stops every process that still believes it lives in the sandbox.

One continuous path, each step asserted in the app and, where it matters, outside it:

| Step | Asserted |
| --- | --- |
| install | `install.sh` places both halves; consent is `plugins.enabled` in the sandbox config |
| open | the Orchestrator entry is reachable (no overlay on top of it) and the backend answers (`data-backend-state="ok"`; the simple view shows the badge only when something is wrong) |
| choose | the header's *Choose the orchestrator bot* opens **Hermes' own Settings ▸ Plugins ▸ Orchestrator**; the bot shows *ready*; *Use as orchestrator*; the tab's header then says *orchestrator: default* — and still does after the restart below |
| project | **New project** → name and description → **Create project** → the confirmation window → **Create project**; the project is listed |
| plan by an agent | **Plan & build** opens the confirmation window at once → **Plan & build**: the brief goes to a **real Hermes agent session**; the scripted model answers it with one call of `orchestrator_define_workflow` carrying the project id the brief named; the plan appears under the project and in the studio |
| plan by form | **Expert** view → **New workflow** → key, title → **Save the plan** → window → **Save the plan**; *stored revision 1*; listed beside the agent's plan |
| start | node → assignee picked from the agent list → **Create card** → window → **Create card**; *created 1 Kanban task*; **`hermes kanban list --json` shows exactly one card**; the head reads *board default* |
| no second card | the node's start is disabled, the board still holds one card |
| pause / resume | header **Pause** opens the window at once → **Pause** → the header offers **Resume** → window → **Resume** |
| restart | app closed, sandbox backend stopped, **backend pid differs after the relaunch**; binding still there, start still disabled, still one card |
| worker | `hermes kanban dispatch` hands the card to a **worker session**; the scripted model closes it with `kanban_complete`; the card is `done` on the board, the tab shows **100 %** and *board: 1 of 1 done*, the inspector says *done* too, and its worker line reads *attempt 1: completed* with **Open session** — from the run and `owner_admitted` receipt the real Hermes wrote |
| complete | header **Complete** → **Complete the plan** → window → **Complete the plan**; one card, done |

Last run: green, 54 s (`backend restarted: pid 1034715 → 1037087`, `board after the run: t_3587b80f done default`).
The planner's tool call reached our tool although Hermes listed it in its deferred catalog (`tool_search` /
`tool_call`) rather than offering it directly — the run logs which path it took.
Screenshots land in `desktop/e2e/out/`. What it found on its way to green: the empty studio showed three read
errors instead of an empty state, disabled header buttons gave no reason, the top row sat under the window's
close button, two buttons were both called *Pause*, and — a real I7 breach — a workflow stored without a board
never recorded the board its first card landed on (`tests/test_board_pin.py`).

`ORCH_E2E_INSTALL=release` installs exactly what a person gets from the repository — the **committed**
`release/` folder, cloned by Hermes from `file://<repo>#release`. `ORCH_E2E_INSTALL=hermes` does the same with
the working tree's package (`tools/build_package.py`) in a git repo of its own. Both install `hermes plugins install file://… --no-enable`, consent
through the sandbox config as above, and Hermes Desktop copying the pane out of the package on start. Two
properties of a sandbox that shares the machine's Hermes checkout with a second data root, both reproduced
outside the test and neither a property of the package: a config already in place makes the install build its
first runtime from the machine's real plugin selection, and `--enable` (like `hermes plugins enable`) builds a
runtime for the fresh root — both fail with `uv sync exited 2` on sources the sandbox lacks. So the config is
written after the install, and consent goes through it. The pane then appears only after the step a person
takes too: **Hermes Market ▸ Installed ▸ Orchestrator → on** — Hermes ships a package's desktop half switched off
(`runtime-loader.ts:685`); the run asserts it starts off, clicks it, and only then expects the entry. Green in
1.1 min, the whole path as above.

Flakiness, counted: of the last seven full runs (both install variants) six were green; the one red run —
*the planning agent never stored a plan*, its session ended its turn without our tool call — came right after a
version bump whose pane was not rebuilt, and has not recurred in five runs since. Not explained; not claimed
fixed.

### The features tour in the real app

`desktop/e2e/orchestrator.features.e2e.ts` (part of `npm run e2e`, ~30 s, scripted model): what the harness
checks against stand-ins of the host's components, clicked with the host's own — first steps, a workflow from a
built-in template, a second revision and its panel, the replay bar, the list view, fullscreen in Electron, *Save as template*,
the emergency stop and its way back, allowed agents, roles, quiet hours, the diagnostics card, and duplicating a project through the
host's dropdown. It found that the way back after an emergency stop toggled the panel shut (fixed). Export and
saving diagnostics open the desktop's native save dialog and are left to the harness.

### Native Windows

`tools/vm/check-windows.sh` (with `tools/vm/check-windows.ps1`) does on a Windows guest with OpenSSH what
`check.sh` does on Ubuntu: official Hermes via its PowerShell installer, this plugin via
`hermes plugins install <repo>#release --enable` from the committed HEAD, the plugin doctor, and two real
agent turns through the plugin's tools (model tunnelled to the guest's own `127.0.0.1`, because Strata refuses
the `10.0.2.2` host name). Run with agent turns, 2026-12-15, Windows 11 LTSC 24H2, Hermes Agent v1.0.4 (0.5.10):
doctor *OK: runtime discovery, manifest parsing, import, and registration passed*, 8 tools, 8 hooks; the agent
answered *Plugin version 0.5.10; 0 workflows exist*, then stored `win-smoke` (revision 1), read back from
`%LOCALAPPDATA%\hermes\plugin-data\hermes-orchestrator\data.db`. **1.0.0** (same guest, plugin removed and
installed again from the README line): *manifest: hermes-orchestrator 1.0.0 (backend)*, doctor OK, 10 tools,
8 hooks; agent turns skipped (no local model loaded on the host). The whole unit suite ran there with the Python
Hermes installs: **623 tests, OK** (19 skipped: the `install.sh` tests without a `bash`, and the ones that need a
Hermes source checkout or a built `desktop/dist`). Hermes' own `scripts/check-windows-footguns.py` finds nothing in `backend/`, `tools/`
or `tests/`.

Windows PowerShell 5.1 drops double quotes inside an argument it hands to a native program; the check escapes
them (`\"`) — a property of the shell, not of the plugin.

### Updating from an older release

`tests/test_upgrade.py` (part of the unit suite): databases written by the real code of 0.1.0, 0.3.0, 0.4.0 and
0.5.22 (`tests/fixtures/upgrade/*.sql`, made by `tools/make_upgrade_fixture.py <commit> <out.sql>` from git) are
opened by the current code, migrated, and used: same plan, revisions, card and pause; resume; no second card; a
third revision; projects and settings; from 0.5.22 also a verdict, a closing report, and limits kept across a mode
change. When a release adds a schema version, add a fixture from the release before it. For 1.0.0 an online-backup
copy of a real database (nine plans, schema 6) was migrated to schema 7 and every view read and serialised; it
caught the closing report reading stale step states, fixed before the release.

### Real models, end to end (opt-in)

```
ORCH_E2E_REAL_MODEL_URL=http://127.0.0.1:<port>/v1 ORCH_E2E_REAL_MODEL=<model> \
  npm --prefix desktop run e2e -- --grep 'real-model|real-autonomous|real-multi|real-decision'
```

Scripted models prove the wiring; these four prove that a real model can use it. Each runs in the real Hermes
Desktop in a sandbox, with Hermes' own dispatcher handing cards to real workers, and proves its claims from the
board, the stored plan and each bot's own session store (`rig.workerWrites`: a card's scratch workspace is deleted
when it completes, `kanban_db.complete_task` → `_cleanup_workspace`). Use a free endpoint; the sandbox sends no API
key. Runs for 1.0.2 (2026-12-15, Strata `nvfp4-nvfp4`, Qwen3.8-Flash-Next NVFP4, local):

| Spec | What a real model had to do | Result |
| --- | --- | --- |
| `real-model` | plan one task from a project description; a person starts it; the worker writes `NOTE.md` | passed, 1.1 min |
| `real-autonomous` | the same in Autonomous: plan **and** start with no click after *Plan & build* | passed, 1.8 min |
| `real-multi` | two more bots (`writer`, `checker`) with roles: two independent writing steps and a check waiting on both | passed, 2.1 min — both writing cards ran at once, the check after them; the checker read both files and accepted |
| `real-decision` | the worker must ask a person (`needs_input`), the person answers in Needs Attention | passed, 2.3 min — the question was counted and pointed at with no advisor run; one answer; the card went on |

Re-run for 1.0.7, where the simple view shows only plans that belong to a project: all four green on the same model —
`real-model` 1.2 min, `real-autonomous` 1.8 min, `real-decision` 1.9 min, `real-multi` 2.1 min.

Re-run for 1.0.6, where `real-model` chooses the orchestrator in the new dropdown: all four green on the same model —
`real-model` 1.1 min, `real-autonomous` 1.5 min, `real-decision` 2.1 min, `real-multi` 3.0 min.

Re-run for 1.0.5, where `real-multi` types the three roles beside `writer`, `checker` and `default` in the new bots
table (`rig.setRoles`): all four green on the same model — `real-model` 1.7 min, `real-autonomous` 1.7 min,
`real-decision` 2.2 min, `real-multi` 2.5 min.

Re-run for 1.0.4, where settings are picked in the host's dropdown and switch (`rig.setChoice`) and the assignee in the
host's dropdown (`rig.pick`): all four green on the same model — `real-model` 1.2 min, `real-autonomous` 2.1 min,
`real-decision` 2.2 min, `real-multi` 3.6 min.

Re-run for 1.0.3, where every write began to confirm through Hermes' window (`rig.confirmAndSend`): all four green again on the same model — `real-model` 2.5 min, `real-autonomous` 2.6 min, `real-decision` 4.8 min, `real-multi` 5.0 min.

Their first runs on 1.x failed — on three stale spec assumptions (a moved button, the card's old wording, the
deleted scratch workspace) and on one product gap: a worker's question was neither shown nor released by an
answer (fixed in 1.0.2, CHANGELOG). Not yet run with a real model (MASTER_ROADMAP M102-3): a failed task and its
recovery, a failed review, a gateway restart mid-run, several projects at once, a longer workflow.

### A real crash in the window that matters

`desktop/e2e/orchestrator.crash.e2e.ts` (part of `npm run e2e`, ~45 s): the sandbox app is started with
`HERMES_ORCHESTRATOR_FAULT=after_kanban_create`, so the backend ends with `os._exit` right after Hermes'
`kanban_create` committed the card and before our binding is committed. The spec reads both facts (one card on
the board, no binding in our database), restarts app and backend without the variable, clicks the same button:
refused as *still in flight*; then moves the dead claim's timestamp back past the 15-minute stale window and
clicks again: the node binds to the card Hermes made the first time. Hermes' own `gateway-exit-diag.log` records
the crash as `gateway.previous_unclean_exit`. The fault point (`actions._fault`) does nothing unless that variable
names it.

### Performance — targets, measured

`tools/perf_check.py` (host interpreter, ~2 min, scratch only) builds a large install — 40 projects, 100 plans of
7 nodes with 3 revisions each, the largest plan the Validator admits (57 of 60 nodes, depth 23 of 24), 236
cards on a **real** Hermes Kanban database, 2 639 events — and times every read the pane makes through
`api.resolve_get` (the resolver both doors use): 30 runs after 2 warm-ups, p95 held against a UX budget.

| read | p50 ms | p95 ms | budget |
|---|---:|---:|---:|
| load: every module `register()` wires (cold) | 22 | 26 | 600 |
| `/status` (100 workflows, board read) | 27 | 30 | 300 |
| `/workflows/{big}` (57 nodes, 56 cards) | 4 | 5 | 300 |
| `/workflows/{big}/validate` | 4 | 5 | 300 |
| `/events` first page (200) | 2 | 2 | 100 |
| `/events` poll (nothing new) | 0.3 | 0.3 | 30 |
| `/attention` (open) | 0.3 | 0.4 | 100 |
| `/projects` (40 projects) | 25 | 26 | 100 |
| `/board` (preview, 236 cards) | 12 | 13 | 500 |
| `/worker-trail` (20 cards) | 0.2 | 0.2 | 100 |

Plugin database 2.8 MB for that install; the measuring process peaked at 50 MB RSS with Hermes' Kanban code
loaded. In the real gateway `register()` took ~72 ms (E2E sandbox log: capability check → *loaded*). The pane,
in the harness: the limit plan is drawn 70 ms after it is chosen, at the 80 % readability floor, with a 24 MB JS
heap for the whole page; it reads **15 times a minute** with nothing running (event log every 5 s, the
notification watcher once a minute — each read ~0.3 ms in the backend) and **48** with a running card selected
(its trail in the inspector and on the card, every 3 s). No model is ever started by the plugin: idle costs no
tokens. The first run found `/projects` listing the board once per project (60 ms at 40 projects, growing
with every project); one listing per read now (`tests/test_projects.py`).

### A second bot — the backend in one profile, the app in another

`desktop/e2e/orchestrator.second-bot.e2e.ts` (part of `npm run e2e`, ~1 min): `hermes profile create alpha
--clone`, `install.sh --profile alpha` (default gets no backend), the app launched on default. The page must say
*Not set up in profile "default"*; Settings ▸ Plugins ▸ Orchestrator must show alpha *ready*; chosen, a project,
*Plan & build* (the agent runs in alpha's own gateway), one card assigned to alpha on the shared board. The end
is read from the files, not the screen: alpha's `plugin-data/hermes-orchestrator/data.db` holds project, plan and
binding; default has no plugin database.

### Autonomous, end to end — the promise in one path

`desktop/e2e/orchestrator.autonomous.e2e.ts` (part of `npm run e2e`, ~1 min): Autonomous and *Plan automatically
when a project is created* in Settings, then a project created with a description — the last click; creating it
starts the planning (the confirmation says so), no *Plan & build*: the agent stores and starts the plan
through the plugin's tools, the gateway's own dispatcher (sandbox tick 5 s, `kanban.dispatch_interval_seconds`)
hands the card to a worker, the worker closes it, the tab shows 100 %. It prints the agent's
`orchestrator_create_tasks` answer, so a policy refusal names its reason. Before planning it waits for the
gateway's startup plugin discovery to settle (see CHANGELOG: a tool call inside a re-discovery was told the tool
does not exist).

### The clean-machine check — official Hermes in a fresh VM

```bash
tools/vm/check.sh --reset     # ~15 min the first time (image download, Hermes install); needs qemu + KVM
```

`tools/vm/`: a throw-away Ubuntu 24.04 cloud VM (cloud-init seed served over HTTP from the host, no ISO tools),
Hermes from the **official installer** (stable channel, non-interactive), and the plugin installed with the
README's one-liner — `hermes plugins install <repo>#release --enable` — from this checkout's committed HEAD,
served over smart HTTP (`smart_git_http.py` → `git-http-backend`; a plain HTTP server fails Hermes' shallow
clone with *dumb http transport does not support shallow capabilities*). Then `hermes plugins doctor`, and —
when a local model answers on the host — two real agent turns through the plugin's tools (Strata tunnelled in
over SSH; nothing leaves the machine) and the stored plan read from the guest's plugin database.

Last run with the agent turns (from scratch, 0.5.6): Hermes v1.0.4 · `✓ Installed` · `✓ Plugin hermes-orchestrator
enabled` · doctor *OK: runtime discovery, manifest parsing, import, and registration passed — 8 tool(s), 8 hook(s)* ·
agent: *Plugin version 0.5.6; 0 workflows exist* · agent: *revision 1 stored with 2 nodes/1 edge … 1 workflow* ·
database: `[('vm-smoke', 'VM smoke', 'draft')]`. **1.0.0** (2026-12-15, `--reset`, committed HEAD `83a052a`): Hermes
v1.0.4 · `✓ Plugin hermes-orchestrator enabled` · *manifest: hermes-orchestrator 1.0.0 (backend)* · doctor *OK …
registrations: 10 tool(s), 8 hook(s)*; the agent turns were skipped because no local model was loaded on the host.
Not in the VM: Hermes Desktop (headless guest) — the pane is covered by the desktop E2E above.

**Updating, in the same guest:** with the plugin installed at `44e98ef` and a stored plan, the served branch
moved to `63bbf68`; `hermes plugins update hermes-orchestrator` answered *✓ Plugin hermes-orchestrator updated.
Re-installed from …#release: 44e98efa..63bbf688*, the pane file in the plugin folder then matched the new
`release/desktop/plugin.js`, and the stored plan was still there. One thing a person will see: `hermes plugins
check-updates` lists a subdirectory install as *provenance drift — … the dir has no .git; reinstall from the
recorded source* instead of *update available* — Hermes publishes only the subdirectory, so there is no `.git` to
compare; `update` does exactly that reinstall. (Hermes installs from the default branch only — even a GitHub
`tree/<branch>/…` URL drops the branch — so the clean alternative is a separate repository whose root is the
package.) Also proven there: `--enable` works in a real fresh home (it fails only in the E2E sandbox,
which shares the machine's checkout).

**With a real model** — opt-in, minutes, a local or otherwise free endpoint (no API key is sent):

```bash
ORCH_E2E_REAL_MODEL_URL=http://127.0.0.1:<port>/v1 ORCH_E2E_REAL_MODEL=<model> \
  npm --prefix desktop run e2e -- --grep real-model
```

`desktop/e2e/orchestrator.real-model.e2e.ts`: a project with a small checkable goal (*write NOTE.md with one
line*), **Plan & build**, and nothing scripted — the real model has to find `orchestrator_define_workflow` in
Hermes' deferred tool catalog and store a plan the validator accepts; the first task is started with one
confirmed click; Hermes' dispatcher hands it to a real worker, which must close the card and leave the file.
First run (Strata, local): green in 1.4 min — plan *Write NOTE.md with orchestrator greeting* (one task, one
terminal), card `done`, `NOTE.md` = `"hello from the orchestrator\n"`. It proves the brief and the tools are
enough for a real model; it does not judge the plan.

Not covered: a chat of a second bot in the real app (the sandbox has one bot; routing across bots is proven in
the browser harness); Windows and macOS.

Why it does not import `apps/desktop/e2e/fixtures.ts`: that module also loads the `tests-js` workspace, whose
dependencies (`zod`, its own `@playwright/test`) a normal Hermes install does not have. The spec mirrors its
`createSandbox`/`buildAppEnv`/`stripCredentials` and uses the pieces that load on their own (`test.ts` with its
error-toast guard, `electron-binary.ts`, `run-tmp-reaper.ts`). Two Hermes behaviours it works around, both
reproduced outside Electron: a sandbox at `<root>/hermes-home` (as `fixtures.ts` lays it out) is refused with
`profile_parked: only one profile exists` by `gateway ensure`, and an unstamped `config.yaml` reads as pre-v12.

### The browser harness — the shipped pane, rendered, clicked

```bash
npm --prefix desktop run build && npm --prefix desktop run harness   # needs chromium (or HARNESS_CHROMIUM)
```

The unit tests check the pane's logic; none of them renders it. Twice a payload that did not match its
declaration in `desktop/src/api.ts` type-checked, shipped, and broke the running desktop (a crash, then
`[object Object]` in a badge). `desktop/harness/run.mjs` loads the **unchanged `dist/plugin.js`** into
headless Chromium with one shared React, a stand-in for `@hermes/plugin-sdk` (`harness/sdk.tsx`: the
host's behaviour, an approximation of its looks — a screenshot is a layout check, not the final pixels),
and `tools/pane_server.py`, which answers the pane's GET routes and JSON-RPC verbs from **this repository's
real handlers** on a scratch database. Only the outside is stood in for: the Kanban board (cards shaped by
the real `kanban_view._shape`, moved by the harness as Hermes' dispatcher would), the profile list, and the
host's session methods (recorded, never executed — nothing starts a model). The page frame mirrors the
desktop: the route scrolls in its own area above a status bar.

It checks: the studio renders real data with no exception or console error; the route neither scrolls nor
overflows; all studio panels are on screen at 1920×1080; a plan row selects the node; Pause asks in the
host's confirmation window and sends nothing on *Abbrechen*, then writes through `requestProfile` of the acting
profile with `confirmed: true`, keeps its outcome readable, and Resume opens a fresh panel; *Löschen* in a
project's menu asks in the same window (destructive confirm, *Abbrechen* sends nothing); the simple view is the
default and *Experte* brings versions, the event log and the raw tabs back; a card a worker finishes shows up on reload; every tab
renders; no sideways overflow at 3440, 1280 and 1024 px; English and light theme render; a profile without
the backend shows one notice and no controls. Screenshots land in `desktop/harness/out/`. It found, on its
first runs, the pause panel turning into the opposite form after its own write, the studio overflowing by
its own bottom padding, and the board badge reading the cards as counts.

`tests/test_payload_contract.py` holds the declarations in `api.ts` against the real read models: a list
must be a list, a required field present, a `Record<string, number>` numeric, and one-line inline object
types are checked field by field.

## The matrix

Each row is a category the specification mandates. "Where" names the files that carry it today; a row
whose evidence does not exist says so instead of pointing at a lookalike.

| # | Category | What it has to prove | Where | Status |
| --- | --- | --- | --- | --- |
| 1 | Unit — pure logic | Autonomy table (mode × caller × action), limits arithmetic, graph validation rules, node-state derivation from the nine real Kanban statuses, redaction, idempotency keys, revision hashing, timestamp/age math, recovery allowance | `test_policy.py` (10), `test_validate.py` (23), `test_events.py` (6), `test_idempotency.py` (6), `test_store.py` (9), `test_advisor.py` (`PureMath`) | Tested |
| 2 | Integration — our database and a real board file | Workflows, revisions, bindings, intents, attention items and projections written and read back through the public API only, against a SQLite board with the host's column names | `test_actions.py` (63), `test_reconcile.py` (27), `test_advisor.py` (`Sweeps`), `test_attention_view.py` (11), `test_views_phase2.py` (10) | Tested |
| 3 | Invariant I2 — Kanban is never written by us | Byte-identical board file after a reconcile, after an advisor sweep, and after a refused write; no `UPDATE`/`INSERT` against a board connection anywhere | `test_reconcile.py`, `test_advisor.py`, `test_phase4_surface.py::test_rpc_sweep_runs_on_a_confirmed_click_and_leaves_the_board_byte_identical` | Tested |
| 4 | Invariant I3 — one state, not three | The REST route, the RPC handler and the agent tool return the same body for the same question; declared names have handlers and handlers have names | `test_phase4_surface.py` (36) — the three validation doors compared body for body, and the route proven to write no audit row while the RPC and the tool write exactly one | Tested |
| 5 | Autonomy and door honesty | An agent tool can never produce `explicit_user_confirmation`; denials are recorded with the unmet requirement; the advisor's caller is denied scheduling in every mode; recovery beyond the budget is refused | `test_policy.py`, `test_actions.py`, `test_advisor.py` (caller matrix, budget exhaustion) | Tested |
| 6 | Bounded recovery (§ 11) | At most one automatic recovery per `(node, cause class)`, a per-node cap from `max_automatic_retries`, a global per-workflow budget, hard stop into Needs Attention, and `max_automatic_retries=0` by default meaning "never" | `test_advisor.py` (`PureMath` + budget tests) | Tested — as *proposals*: the executed half is category 11 |
| 7 | Blocker detection (§ 11) | All seven cause classes fire on their own evidence and stay silent without it: `stalled_run`, `blocked_too_long`, `failed_attempt`, `unbound_node`, `contract_unmet`, `policy_breach`, `silent_degradation`; dedupe on `(node, cause class)`; an open item quiets the detector that caused it | `test_advisor.py` | Tested |
| 8 | Privacy and read hygiene | `tasks.body` and the excluded columns never appear in a payload; hook payloads are redacted before storage; the import gate forbids `socket`, `threading`, `multiprocessing`, `subprocess`, `asyncio`, `shutil`, `urllib`, `http` | `test_views_phase2.py`, `test_events.py`, `tools/check_imports.py` | Tested |
| 9 | Contract / packaging | Manifest and `plugin.yaml` agree with the tree and with `version.py` (one version constant); hidden dashboard tab ships no orphan bundle; the HTTP surface stays GET-only; the bundle imports nothing outside the allow-listed externals | `test_package.py` (19), `test_phase4_surface.py`, `desktop/check-externals.mjs` | Tested |
| 10 | Install path | `install.sh` places both halves; CI runs it for real into a temp `HERMES_HOME` and asserts the files land where the host reads them | `.github/workflows/ci.yml`, `install.sh` | Tested in CI |
| 11a′ | Live host gating, isolated | Parallel branches and a joined card, on the real board: created → both branches `todo` on one parent → host `complete_task` releases **both** to `ready` at once → the card after the `merge` stays `todo` on **both** → Reconciler quiet → host `unlink_tasks` → exactly one `dependency_drift` finding naming the missing branch, and no write back | same isolated setup as 11a (`/opt/hermes-agent/venv/bin/python`, scratch `HERMES_HOME`, `tools.registry.dispatch` as our seam) | **Tested by hand** (2026-12-14). The card after a merge used to be created with **no parents at all** — the fix is what this row now pins. Not covered: a live dispatcher spawning workers, or the plugin inside Desktop behind `ctx.dispatch_tool` |
| 11a | Live host write, isolated | Our confirmed `create_tasks` drives the **real** host handler into a **real** board file, then reads it back | `/opt/hermes-agent/venv/bin/python`, `HERMES_HOME` pointed at a scratch directory, `tools.registry.dispatch` bound through `actions.set_handles` | **Tested by hand** (2026-12-14): the host created three cards with real ids, the stored step-4 choices landed as the assignees, the child was `todo` gated on its parent, our read-only reader agreed with the host row for row, and the second identical call sent **zero** create calls. Not covered: `ctx.dispatch_tool` inside the plugin host, a live dispatcher spawning a worker, `handoff`/sweep/`advisor_job` |
| 11b″ | Live host handover, isolated | All four handoff verbs against the real board: our comment read back through the host's own comment reader; `review` moving a card to `review`; `review` with a reviewer **reassigning** it (`assignee` `publisher` → `default`); the host refusing a reviewer that is not an installed profile, quoting its own profile list; `link` gating a card afterwards; `unblock` moving `blocked` back to `ready`; four refusal paths touching nothing at all | same isolated setup as 11a; scratch `live_step7_proof.py` | **Tested by hand** (2026-12-14). Two host rules came out of it that no stub could show: a card whose parents are still open cannot be reviewed (`parent dependencies are not satisfied`), and `kanban_create` accepts any assignee string while `kanban_request_review` refuses a reviewer that is not an installed profile — so the one verb that changes who owns a card is also the one where an agent name invented in the editor fails. Both are in `COMPATIBILITY.md`. It also exposed two of our own bugs, now fixed and tested: a refused handoff logged the same event type as a written one, and a failed attention reply wrote no event at all |
| 12a | Live host end-of-run verification, isolated | A run carried to its last card, then asked the question a person asks at the end: what did this produce and where do I look | same isolated setup as 11a; scratch `live_step12_proof.py`; cards completed through the host's own `claim_task` / `complete_task`; the branch column written by hand because no dispatcher provisioned a workspace here | **Tested by hand** (2026-12-14). `workflow_detail.verification` pointed at the host's own `branch_name` for one card and said *"a scratch workspace: there is no branch to review"* for the other (the host's default `workspace_kind` is `scratch`), with `assignee` and the completion time; a canary planted in `body`/`workspace_path` never appeared in the payload, and `columns_read` / `columns_never_read` are printed from the allow-list itself. **This proof also caught a silent failure in 11c′/11d:** `tasks.created_at`/`started_at`/`completed_at` are **epoch seconds**, so the ISO-only reader aged nothing and § 9's duration wording never appeared against a real board — the live outputs in 11c′ and 11d show the waiting card with no duration for exactly this reason. `model.host_timestamp` now reads both units, and the same proof shows the sentence complete: *`it waits on t_…, which is running (running for 2 hour(s)), node 'hold' of this workflow`* (`model.py`, `advisor._parse_ts`) |
| 11e | Live host continuation, isolated | Pause → resume → the workflow runs to its end on a real board, and what our own read model says at each step | same isolated setup as 11a; scratch `live_step11_proof.py`; cards claimed and completed through the host's own `claim_task` / `complete_task` | **Tested by hand** (2026-12-14). Pause and resume on a plan with **zero cards** left the status at `draft` — before this change it came back as `running`, announcing work in a workflow that had never created a task. While paused, `handoff` was refused with the pause-gate text and the card carried **0 comments**, so the refusal happened before any Kanban call; the same card sat `ready` on the board the whole time, which is the scope we document. Each completed card released its child through the host's own `recompute_ready` (`todo` → `ready`), and the projection walked `{ready:1, planned:2}` → `{done:1, ready:1, planned:1}` → `{done:2, ready:1}` → `{done:3}` with `progress.all_done` flipping true while `workflow.status` stayed `running` — the A16 gap, now visible instead of silent. `seen_at` is second-resolution: two sweeps in the same second share it |
| 11d | Live host recovery loop, isolated | A card that really fails twice on the host (the dispatcher's own `_record_task_failure`, tripping at its limit of 2) → advisor sweep → what the person is asked, how many times, and where their answer goes | same isolated setup as 11a; scratch `live_step10_proof.py`; the answer written through our own `reply_attention` into the host's `kanban_comment` | **Tested by hand** (2026-12-14). Three sweeps over one stuck node produced **one** item, **one** `recovery.proposed` event and one `create_recovery` decision — before this change each sweep appended all three, which at a 15-minute cron is 96 rows a day for a decision nobody has been asked. The reply landed as a real comment on the real card and resolved the item; the failure persisting produced a fresh item and a second proposal. **Half of step 10 does not exist:** no door performs a recovery or spends the budget (`REQUIREMENTS.md` A14), and a force-tripped card — iteration budget exhausted, timeout — is parked one failure short of the counter we read as `failed`, so we report it only as `blocked` (`REQUIREMENTS.md` A15) |
| 11c′ | Live host diagnosis, isolated | The advisor recognising a problem it was not told about: a card the host really blocks (`block_task(kind='needs_input')` after a real `claim_task` elsewhere) with a dependency linked onto it afterwards — one parent ours and `running`, one belonging to another workflow entirely — and what one sweep says about it | same isolated setup as 11a; scratch `live_step9_proof.py`; every board fact produced by the host's own `claim_task` / `block_task` / `link_tasks` / `create_task` | **Tested by hand** (2026-12-14). The finding names both parents, says which is ours and `running`, refuses to guess the state of the one that is not ours, and puts "see what is holding the gate up" before "answer the blocker" — at the same cost, `board_reads: 3`, because the links are the Reconciler's existing read. Setting it up also produced two host facts worth having: `block_task` refuses a card that is already `todo` (so a plan-gated card cannot be "blocked" again), and `link_tasks` will not gate a *running* child — so the only reachable "blocked with a parent" state is a card that stopped first and was linked after, which is exactly the case the text now handles | **Correction from 12a:** the durations in that sentence came out blank against a real board — `tasks` timestamps are epoch seconds and the reader only understood ISO text — so any waiting card printed here without an age was reporting the bug, not a quiet card. Fixed in 12a (`model.host_timestamp`) |
| 11c | Live host failure, isolated | A task fails **on purpose**, through the host's own failure path (`kanban_db_dispatch._record_task_failure(..., force_trip=True)` — the call a worker's turn finaliser makes), next to a real `needs_input` block and a real `transient` block; then what our advisor raises for each | same isolated setup as 11a; scratch `live_step8_proof.py`; our own blocked clock back-dated so the attention window (set to 60 s on our own policy row, since there is no door for it — A13) is in scope | **Tested by hand** (2026-12-14). The host leaves a deliberate failure as `status='blocked'`, `block_kind=NULL`, `consecutive_failures=1`, **no** `blocked` audit event — nothing on the board says the word *failed*. Before this run our three shapes produced one identical finding ("no blocker text reached us"); they now name the host's own kind and differ. It also caught a host subtlety we now state in the text: asking to block with `kind='dependency'` while nothing is open behind it is stored as `needs_input` (`kanban_db.py:3096-3099`), so that word alone does not prove a person is being waited for |
| 11g | Live run, real board, dispatched worker | Start → repeated start → pause → resume → Hermes' dispatcher → a worker does the work → complete, through the RPC door the pane uses | the running gateway, plugin in `alpha`, `tools/live_run.py --assignee code --expect-model nvfp4-nvfp4` (the worker runs on a local model: no cost; the tool refuses to create a card for a profile on any other model) | **Run live** (2026-12-14): card `t_15852695` ready → running → done in 50 s; the worker wrote the file with exactly the requested line; the repeated start named no new card (1 binding); pause read `paused`, resume `running`; completion found nothing open. **One step failed:** our projection never saw the card (`never_read`), because nothing of ours observes a card the dispatcher moves — fixed in 0.5.4 (reads lay a fresh board read over the stored rows; completion reads before deciding), with tests that reproduce it. The first attempt was refused before any card existed: in Manual mode the person picks the agent in the same click (`user_choice`), as the pane's per-node start does. **Re-run on 0.5.4, all 15 steps green** (card `t_5c1b1001`, ready → running → done in 98 s): a plain status read — no sweep, no reconcile call — reported the card `done` with the basis "a read-only board read at …", and completion found nothing open and nothing unread |
| 11f | Live planning hand-over, real gateway | "Plan & build" as the pane sends it — `project_create` → `project_plan_start` → `session.create` → `prompt.submit` → `project_plan_record` — then a real agent turn, and what the Orchestrator tab will show | the running gateway (profile `default`), `tools/live_plan.py --model nvfp4-nvfp4 --provider strata-local` (a local model: no cost); the session is created on that model and checked to report it before the brief is sent | **Run live** (2026-12-14), 11/11: the agent read `CHANGELOG.md`, stored a one-task plan under the project, was refused by V6 for `alpha`, re-stored it for `runa`, validated it (0 errors, 0 warnings) and started nothing (`manual`, 0 bound cards). Its answer surfaced two of our bugs, both fixed in 0.5.3 with tests that reproduce them: V6 answered differently at `define_workflow` (host profiles) and `validate_revision` (board names only), and the write-door probe read the host's real `kanban_list` page as a refusal. Two earlier attempts in the same session stopped before anything was sent — `config.set key=model` is refused on this gateway (`use_session_mutation_model`) and the classic `idempotency_key` is `invalid_params` on its canonical `/api/ws` — which is why the tool sets the model in `session.create` and keys the create on `request_id`, as `planRun.ts` does. Not covered: clicks in the running Desktop, `create_tasks` on the live board, a dispatched worker |
| 11b′ | Live host writes, isolated | Steps 5–7 above: real `kanban_create`, real `task_links` gating, host promotion on completion, real handover verbs | scratch `HERMES_HOME`, run by hand (rows 11a, 11a′, 11b″) | **Run three times.** What is still not run: the plugin loaded inside Hermes Desktop behind `ctx.dispatch_tool`, a live gateway, a dispatcher spawning a worker for one of our cards, and `ensure_named_job` — the cron path in the suite still runs against a stubbed module (`test_advisor.py::CronDoor`), which proves our handling, not the host's behaviour |
| 12 | Desktop UI behaviour | The pane renders, a click sends the right params, a failure shows the refusal text | `desktop/harness/run.mjs` (71 checks: the shipped `plugin.js` against the real handlers, clicked headless), `desktop/e2e/` (5 scripted specs in the real Hermes Desktop, plus 4 opt-in real-model specs), `desktop/test/` (159 pure-logic tests, `buttons.test.ts` for disabled-with-a-reason) | **Tested** — the gap this row described is closed: every visible control has a harness check or an E2E step; the screenshots are looked at, because a Wayland capture of the running app is black |
| 13 | Concurrency and reload (§ 15) | WAL busy-retry path, idempotent replay of the same key, no state lost across a plugin reload | `test_idempotency.py`, `db.is_lock_error` branches, `test_concurrency.py` (real processes on one database and one board: four parallel creates make one card), `test_crash_recovery.py`, the crash E2E | **Tested** — two processes contending one database are real processes, not an in-process fake that is atomic by accident |
| 14 | Migration upgrade | A database from an older migration applies forward without losing rows | `test_migrations_upgrade.py` (4): a v3 database — older `MIGRATIONS` list **and** older `LATEST_VERSION`, so the old schema is genuinely what gets applied — filled with a workflow, a revision, a policy, a decision and an event, then upgraded to v4; every row survives and still reads back through `store`/`events`, re-running is a no-op, and one bookkeeping row exists per migration | **Tested** — migration 4 (`assignment_choice`) is the second schema generation, which is what made this testable. The gap this row described is closed |
| 15 | Scale | A board larger than the 500-task listing cap | the cap is asserted as a stated gap in `reconcile.sweep` honesty | Gap — deliberately not simulated; "not in the page we read" is reported as such rather than as "task deleted" |
| 16 | Reachability — does a door exist at all? | Every public action in `actions.py` that takes an `origin` (the derived definition of a verb) is named by a door in `rpc.py` / `tools.py` / `api.py` / `views.py` / `advisor.py` / `hooks.py`; and no method name the pane spells out in `desktop/src/api.ts` is missing from `version.RPC_NAMES` — the button-with-no-backend, which surfaces on screen as a transport error | `test_reachability.py` (6) | Tested — added after finding A1 survived 206 green tests. It proves a **method** exists, not that a person can press it; that half stays category 12. It enumerates the read views in `views.py` the same way, and refuses a handler defined twice in `api.py` — a shadowed `def` keeps answering under someone else's name while the route table still looks complete, which is a mistake I actually made while adding this door |

### Why there is a sixteenth category

Category 5 proves what a door is *allowed* to do. It does not prove that a door *exists*: a backend action
with no door at all passes every test in this file, because nothing in the suite asks whether anyone can
reach it. That is how `REQUIREMENTS.md` finding A1 — a creation path nothing could call — survived 206
green tests, and a note in a markdown file would only have postponed the same failure.

So the check now runs: `tests/test_reachability.py` enumerates the verbs *from the code* rather than from a
list (a public function in `actions.py` whose signature demands an `origin` is a verb, because an
`Origin` is what records who asked), and fails if any of them is named by no door. It reads the other end
of the wire too: every `plugin.${PLUGIN_ID}.<name>` the pane spells out in `desktop/src/api.ts` has to be
in `version.RPC_NAMES`, because a button wired to a method that does not exist arrives as a transport
error on someone's screen.

What it still cannot see, in its own words in that file: a reachable method is not a pressed button. The
two creation doors — `define_workflow`, `import_board` — have no pane control, so category 12 stays the
gap it is, and finding A5 stays open.

## What was measured on the installed host

On 2026-12-14, against this machine's Hermes 1.0.2 install (`/opt/hermes-agent`; `install-stamp.json`
`displayVersion: 1.0.2`, built 2026-12-12, AUR/pacman), a narrow **read-only** probe was run by hand. It
imported `cron.plugin_api`, called `agent_scheduling_allowed()`, and read the plugin's own `describe_job()`.
It did not call `ensure_named_job`, did not open a board, and did not open the plugin's own database, so
nothing was written anywhere.

| Interpreter | `advisor.probe_cron_door()` |
| --- | --- |
| `/opt/hermes-agent/venv/bin/python` — the runtime the gateway actually uses | `available: true`, `ensure_named_job: true`, `agent_scheduling_allowed: false`; signature confirmed live as `ensure_named_job(name, *, prompt, schedule, repeat=None, deliver=None, enabled_toolsets=None, home=None) -> dict` |
| bare system `python3` | `available: false`, detail `cron.plugin_api is not importable here (ModuleNotFoundError: No module named 'ruamel')` |

Two conclusions the release docs now carry instead of a guess. The Unattended clock is reachable from a
gateway process but not from an arbitrary interpreter, so `available: false` is a normal answer to read, not
a bug to chase. And `agent_scheduling_allowed: false` on that profile is *not* the plugin's gate: the flag
decides whether a cron run may schedule further cron jobs, while our registration is one confirmed call from
the UI door. The probe reports the flag and never overrides it.

Full `/preflight` was deliberately **not** run there. It opens the plugin's own storage through the host
resolver, which would create a directory in the live Hermes home, and a probe that claims to be read-only
should stay read-only. That measurement belongs to the first real install.

## Live smoke against the running gateway

`tools/live_smoke.py` drives the goal's user path on the **real** gateway, through the same door the
pane uses — a ticketed `/api/ws` connection speaking JSON-RPC 2.0 (`hermes gateway attach` mints the
single-use ticket; the script never prints it):

```bash
python3 tools/live_smoke.py --home ~/.hermes/profiles/alpha
```

Steps, each checked: read status → `project_create` refused without `confirmed` → `project_create` →
`define_workflow` → `validate_revision` (0 errors) → `project_link` → `policy_set assisted` → `pause` →
status reads `paused` → resume → `workflow_complete` → status reads `completed` → `project_delete` keeps
the plan (`kept_workflows`) → the event log shows every write. Exit code 0 only when all pass.

Measured 2026-12-14 on Hermes 1.0.3, plugin 0.4.0, profile `alpha`: **14/14 PASS, exit 0**.

Two limits, stated rather than hidden:

* it does **not** call `create_tasks`, because that would put cards on the user's real Kanban board. The
  no-duplicate-after-restart guarantee for that verb is proven by `tests/test_crash_recovery.py`;
* each run leaves one completed `live-smoke-<stamp>` workflow in the plugin's own database — there is no
  workflow-delete door, by design (revisions are append-only). The project it creates is deleted, and
  that deletion is one of the checked steps.

## Reading the statuses

*Tested* means the listed file asserts it, on this machine and in CI. *Partial* and *Gap* mean what they
say. `PLAN.md` uses the same discipline for steps; the desktop pane is `Implemented` for exactly reason
12.

Nothing in this suite opens a socket, spawns a process, reads `~/.hermes`, or writes outside its own
temporary directory. That is not a style preference: the plugin claims it needs no extra infrastructure
and touches nothing it does not own, and the tests are where that claim is either true or embarrassing.

## Adding a test

Name the invariant or the section in the docstring, and prefer a fixture that could fail. The board
fixtures in `test_reconcile.py`, `test_advisor.py` and `test_phase4_surface.py` each own their own DDL
on purpose: sibling test modules do not import each other, so discovery order cannot turn a green suite
red. Commit fixture writes before reading them through a second connection — SQLite write locks do not
share a transaction.
