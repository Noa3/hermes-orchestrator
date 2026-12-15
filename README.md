# Hermes Visual Orchestrator

**English** · [Deutsch](README.de.md)

A plugin for [Hermes Agent](https://hermes-agent.nousresearch.com) that makes multi-agent work on the
Hermes Kanban board visible and steerable: workflow graphs, an explicit autonomy policy per workflow, a
**Needs Attention** queue, and an append-only event log that explains *why* the board moved — without ever
becoming a second scheduler.

![The Orchestrator entry in the Hermes Desktop navigation](docs/screenshots/navigation-rail.png)

## What you get

A tab called **Orchestrator** in Hermes Desktop. Describe a project in a sentence or two; a Hermes agent plans
it as a workflow graph, and — within the autonomy you chose — starts it on Hermes' own Kanban board, where
Hermes' dispatcher hands each card to a worker. The tab shows the plan, the work, and what needs you.

![The Orchestrator tab in the real Hermes Desktop after a real local model planned a one-task project and a real worker built it](docs/screenshots/studio-real-app.png)

*The real Hermes Desktop after a real local model planned a one-task project and a real worker built it:
100 %, and **Complete** is offered — closing a plan stays with you.*

| Tab | What you do there |
| --- | --- |
| **Workflow** | The plan as a graph you pan, zoom and fit, top to bottom (or left to right) under the orchestrator bot, with a minimap and fullscreen, or as a list. Each step card shows its bot, its state in words and what its worker does now (the latest tool call), why it waits, or what it is for. On the left the inspector: the step, **why this bot**, its acceptance criteria, live activity with times, *Open live session* and *Send instruction*. On the right the project plan as numbered phases, a timeline of what actually ran, the **next action**, and the order. *Rev. N* lists why the plan changed; *Verlauf* replays it. Start, pause, resume, dry-run, change the autonomy and its limits, and at the end: say whether the result is right, complete, and read the closing report. |
| **Projects** | Create a project with a description and press *Plan & build*; search; export, import, duplicate, rename, link a plan, archive, delete. |
| **Board & import** | The Kanban board as it is, and turning it into a plan. |
| **Agents** | The bots this Hermes has and who works on what. |
| **Sessions** | Live and stored sessions. |
| **Needs Attention** | What only a person can decide, each tied to its card: the problem, its cause, what was tried, the options, which steps wait on it and what happens after your answer; answer it here. The **Advisor** above it checks the plans now or on a schedule and tries a stopped step again where the plan allows. New items also arrive as a native notification. |
| **Settings** | Autonomy for new plans, automatic planning, extra instructions for the planner, which bot is the orchestrator, and *Diagnose* (a support file without your content). |

The top bar names the orchestrator bot, says whether its backend answers, and holds the **Emergency stop**.
The tab follows Hermes Desktop's language and theme — all nine languages the app ships.

## What it deliberately does not do

This matters more than the feature list, so it is not buried:

- **Nothing here dispatches work.** Hermes' Kanban owns tasks, dependencies and claims, and Hermes' dispatcher
  starts the workers. This plugin creates the cards a validated plan describes, and watches. Pausing — and the
  emergency stop — stop *this plugin* from creating or changing Kanban work; they do not stop Hermes'
  dispatcher from starting cards that are already ready, nor a worker's current turn. The pane says so before
  you click, and the inspector opens the worker's session so you can stop it there. Taking that engine over
  would make us a second scheduler ([`ARCHITECTURE.md`](ARCHITECTURE.md) § 9).
- **No silent writes.** Every change asks first, in Hermes' own small confirmation window (the one it shows
  before a guarded model switch): it says what will happen, with **Cancel** beside the action — *Delete*,
  *Pause*, *Plan & build*. The backend requires a literal `true`, which no agent tool can produce. What an agent may do
  on its own is decided server-side by the plan's autonomy (Manual, Assisted, Autonomous), and only a person can
  change it.
- **A planning agent stays in its project.** The session that received a project's brief can store plans, start
  work and answer items for that project only ([`SECURITY.md`](SECURITY.md)).
- **No duplicate work.** Each card is created under an idempotency key. After a crash or a restart the same click
  gets the same card back instead of a second one — tested with a real crash in the real app.
- **No writes over HTTP.** The REST routes are GET only; every write is an RPC method ([`API.md`](API.md)).

## Status and limits

**Proven**, with the evidence in [`TESTING.md`](TESTING.md): the whole path in the real Hermes Desktop as
end-to-end tests — install, project, a plan stored by a real agent session, start (one card), pause, resume,
app and backend restarted, a worker closing the card, complete; with a real local model, the autonomous path
from one click to a finished card; a real crash between Hermes' card and our record; the orchestrator on a
second bot; updating from the databases of 0.1.0, 0.3.0 and 0.4.0; a clean Ubuntu VM and **native Windows 11**
(the official Hermes installer, this plugin installed as below, real agent turns through its tools).

**Not built or not proven:** no visual graph editor (a plan comes from planning, an import, or JSON); the replay
shows the current graph with the states the log recorded, not each moment's own graph; no model router or fallback across providers; pausing or
cancelling a single card does not exist because Hermes offers no such door (a stopped card can be tried again); token and cost budgets are declared,
not metered, because no such figures reach a plugin; built-in templates are four, not thirteen; macOS is untested. Every requirement, with its
status and evidence, is in [`REQUIREMENTS.md`](REQUIREMENTS.md).

## Requirements

- Hermes Agent **≥ 1.0.2** (`requires_hermes` in `backend/plugin.yaml`) with the desktop app — the tab is a
  desktop plugin.
- Python 3.11+ on the gateway host. **Standard library only**: `pip_dependencies` is empty on purpose.
- A POSIX shell for `install.sh` (Linux/macOS, or WSL/Git Bash on Windows). On native Windows, use the
  `hermes plugins install …#release` line below — checked on Windows 11 with Hermes' PowerShell installer.
- Node.js ≥ 20 only if you build the desktop pane from source.
- Kanban is **optional**: without it the board pane says so and every other pane keeps working.

## Install

```bash
git clone https://github.com/Noa3/hermes-orchestrator
cd hermes-orchestrator

npm --prefix desktop ci && npm --prefix desktop run build   # builds the desktop half
python3 tools/gen_manifest.py --check                      # the file set is generated, never hand-edited
./install.sh --profile alpha --dry-run                     # prints every planned copy + sha256, writes nothing
./install.sh --profile alpha                               # installs into the bot "alpha"; never silently overwrites
```

Then make it live, and tell the app which bot is the orchestrator:

```bash
hermes --profile alpha plugins enable hermes-orchestrator  # then restart the gateway once
```

**Without cloning or Node.js** — Hermes installs the prebuilt package in `release/` itself (agent half
into the bot, pane into the app):

```bash
hermes --profile alpha plugins install Noa3/hermes-orchestrator#release --enable   # then restart the gateway once
```

`release/` is generated (`python3 tools/build_package.py --release`; the test suite fails when it lags behind
the code) and passes `hermes plugins validate`.

Then, once, in Hermes Desktop: **Hermes Market ▸ Installed ▸ Orchestrator → on.** Hermes ships a package's
desktop half switched off until you turn it on (`apps/desktop/src/contrib/runtime-loader.ts:685`, "ships opt-in,
like its agent half"); until then the tab does not appear. (`install.sh` installs the pane as a standalone
desktop plugin, which is on from the start.)

**Hermes Desktop ▸ Settings ▸ Plugins ▸ Orchestrator** lists every bot, says where the orchestrator is set
up, and lets you pick one: *Use as orchestrator*. (The tab's own Settings shows the same choice, and its
header links there.)

`install.sh` resolves the Hermes home from `$HERMES_HOME`, then `~/.hermes` — the same order the host uses
— and places **two halves**, and where each goes is not guesswork:

- the **agent half** into `<HERMES_HOME>/plugins/hermes-orchestrator/` — hooks, agent tools, RPC;
- the **desktop half** into `<app root>/desktop-plugins/hermes-orchestrator/`, because a desktop plugin
  extends the *app*, not an agent. The app root is `$HERMES_HOME` when that is the root, and the
  grandparent when you are profile-scoped (`<root>/profiles/<name>`). Writing the half into a profile is
  why a plugin can be "installed and enabled" and still show no tab.

**One orchestrator for all bots.** Hermes loads plugin backends per bot (profile) — there is no
"install once for every profile" in Hermes itself — so the backend goes into *one* bot, the orchestrator:
it keeps the projects and plans, runs the planning agent and holds the controls. The tab is the app's and
shows beside every bot; once an orchestrator is chosen, it talks to that bot from **every** chat —
reads, writes, session lists and planning all go there (through `host.requestProfile` and the backend's
read-only `read` verb, because the plugin REST door always follows the focused chat). The other bots stay
what they are: workers on Hermes' shared Kanban board, picked as assignees. The header says which bot is
the orchestrator. Without a choice the tab follows the chat in focus, as before; a bot without the backend
gets a notice with the two lines to set it up there, never a read or write in another bot.

Agent **tools** appear in the next session; hooks and RPC are live after the reload. The data directory is
`$HERMES_HOME/plugin-data/hermes-orchestrator/` (override with `HERMES_ORCHESTRATOR_DATA`). Uninstall is
`rm -rf "$HERMES_HOME/plugins/hermes-orchestrator"` and `rm -rf "<app root>/desktop-plugins/hermes-orchestrator"`,
plus that data directory.

**Updating.** `hermes --profile alpha plugins update hermes-orchestrator` installs the new release from the
recorded source and reloads the plugin in the running gateway — Hermes says so: *Gateway reloaded plugins —
active in the running gateway now: hooks; deferred: tools (next session)*. Checked in a clean VM: the running
gateway's RPC door then reported the new version and the whole live path passed on it, with no restart, and
the projects and plans stayed. After `./install.sh` restart the gateway once instead; the tab's version notice
says when the backend it reaches is older than the pane. `hermes plugins check-updates` lists a package
installed from `#release` as *provenance drift* rather than *update available* (the published folder has no
`.git` to compare); `update` is still the command.

**Backups.** Before an update changes the database, a copy goes to `backups/` next to it (the newest three).
*Settings ▸ Diagnostics ▸ Back up now* makes one whenever you like (SQLite's online backup, consistent while
the gateway writes; the newest five are kept). To restore one: stop that bot's gateway, copy the backup over
`data.db` in the data directory, delete `data.db-wal` and `data.db-shm` beside it if they exist, and start the
gateway again. A single project travels as a file instead: *Projects ▸ More … ▸ Export*.

### Update, repair, uninstall

```bash
git pull && npm --prefix desktop run build && ./install.sh --profile alpha   # update: removes files the new version dropped
./install.sh --profile alpha --check                 # are the installed files what this checkout installs? exit 1 if not
./install.sh --profile alpha                         # repairs a broken or incomplete install
./install.sh --profile alpha --uninstall             # removes the plugin; plans, history and backups stay
./install.sh --profile alpha --uninstall --purge-data   # removes the data too (add --dry-run to see the list first)
```

An install records what it wrote (`.orchestrator-install.json` in the plugin folder), so an update removes exactly
the files the new version no longer ships; for an install made before 1.0.2 it names leftovers instead of deleting
files it cannot prove are its own. Uninstall keeps the tab while another bot still has the backend, changes no
Hermes configuration, and prints the rest: `hermes --profile alpha plugins disable hermes-orchestrator`, a reload,
and — if you turned on the advisor schedule — deleting the routine `hermes-orchestrator-advisor`. A package
install (`hermes plugins install …#release`) is removed with `hermes plugins remove hermes-orchestrator`.

## First steps

`alpha` above stands for the bot you make the orchestrator; any profile name works.

1. **Choose the orchestrator.** Open the **Orchestrator** tab. Until a bot is chosen the header says so; pick one
   under *Settings ▸ Plugins ▸ Orchestrator* (or the tab's own Settings).
2. **Create a project.** *Projects ▸ New project*: a name and a goal. **Plan & build** lets the orchestrator bot
   write the plan — a real model turn on your configured provider, which may cost tokens. You can also start from a
   template, import JSON, or adopt an existing Kanban board (*Board & Import*) — those live in the **Expert** view
   (top right); the page opens in **Simple**, which leaves out versions, the event log, revision hashes and the
   board's raw tabs.
3. **Read the plan.** *Workflow* shows it as a graph under the orchestrator and as numbered phases. Select a step:
   the inspector says what it is, **why this bot**, and what counts as done.
4. **Let it run.** The autonomy decides who starts cards: in *Manual* you start a step from the inspector, in
   *Autonomous* the orchestrator bot does within the limits you set (*Autonomy*). Every write from the page asks
   first in a small window — *Cancel* or the action (*Delete*, *Pause*, …). Cards go to Hermes' Kanban board; Hermes' dispatcher hands them to the bots named on them.
5. **Watch and answer.** Each step card says what its worker does now; *Open live session* shows the worker
   itself. The timeline shows what ran; *Next action* names the one thing that is up to you. **Needs Attention**
   holds what only you can decide — a worker's question, a failed step, a card blocked too long — with the options
   and what follows your answer. *Pause* stops new cards (running ones finish); *Emergency stop* pauses every plan.
6. **Finish.** *Complete ▸ Is the result right?* — *Accept*, or *Changes needed* with a note — then complete the
   plan and read the closing report: every step, its bot, how long it took, the recoveries, and your verdict.

## Languages

The pane speaks **whatever language you chose for Hermes Desktop** — there is no language control in the
Orchestrator tab. It hands its bundles to the host once (`ctx.i18n.register`, in `register(ctx)`) and
translates through `usePluginI18n(id)`, which resolves against the app's active locale and re-renders when
you switch language in Settings. It ships every language Hermes Desktop bundles — English, German, French,
Spanish, Russian, Arabic, Japanese, Chinese (simplified) and Chinese (traditional); the host falls back to
English, then to the raw key.

Each language is one module, [`desktop/src/locales/<code>.ts`](desktop/src/locales/), translating exactly the
keys of `en.ts`; [`desktop/src/i18n.ts`](desktop/src/i18n.ts) lists them (`LOCALES`) and hands them to the
host. Adding one is a new file plus one line there.

A missing key is reported by `missingKeys()`, which the suite asserts is empty for every language; the suite
also checks that a translation keeps its English placeholders and its `code spans` (commands and tool names
are never translated), and that the list matches the languages Hermes Desktop bundles. Backend sentences that arrive as **data** (`reason`,
`gaps[]`, `policy.requires[]`) are rendered verbatim and are intentionally *not* translated: the UI has no
sentence of its own to substitute for the engine's refusal.

## Look and theme

The pane is drawn with **Hermes Desktop's own components and theme**, so it looks like part of the app and
follows it: light/dark mode, a different theme, and a live accent change repaint the Orchestrator tab too.

* Controls are the host's components from `@hermes/plugin-sdk` — `Button`, `Badge`, `Checkbox`, `Input`,
  `Textarea`, `Tabs`, `SegmentedControl`, `ConfirmDialog` — declared in [`desktop/src/sdk.d.ts`](desktop/src/sdk.d.ts) with
  the host source line that proves each exists.
* Every colour, type face and radius comes from [`desktop/src/theme.ts`](desktop/src/theme.ts), which reads
  the variables the host paints on every theme switch (`--ui-*` surfaces, strokes, text tiers and status
  colours; `--dt-*` tokens), each with a neutral fallback for an older host.
* `desktop/test/theme.test.ts` fails if a literal colour appears anywhere else in the pane.

## Run the tests

No pytest, no network, no Hermes install:

```bash
python3 -m unittest discover -s tests -p 'test_*.py'   # ~680 tests, about two minutes; also runs on Windows
python3 tools/check_imports.py                         # no sockets/threads/subprocesses; imports allow-listed
python3 tools/check_names.py backend                   # no call site names something undefined
npm --prefix desktop run typecheck
npm --prefix desktop run check                         # bundle keeps only host-provided specifiers external
npm --prefix desktop test                              # every desktop/test/*.test.ts (payloads, i18n, theme, …)
npm --prefix desktop run harness                       # the built pane in headless Chromium against the real backend
npm --prefix desktop run e2e                           # the real Hermes Desktop in a sandbox (needs a Hermes checkout)
```

The suite is hermetic on purpose: it pins `HERMES_HOME` and `HERMES_ORCHESTRATOR_DATA` to a scratch
directory and blanks the host storage modules, so a test run can never touch a real profile database.
`.github/workflows/ci.yml` runs exactly those commands plus a real `install.sh` into a temporary home.

## Layout

```
backend/plugin.yaml          manifest (generated from version.py — do not edit)
backend/orchestrator/        the engine: db, migrations (with a copy before each), model, validate, policy,
                             store, events, idempotency, kanban_view (read-only), preflight, views, api,
                             actions (the write engine), hooks, tools, rpc, settings, planning (briefs),
                             dryrun, reconcile (plan-vs-board drift), advisor (blockers, bounded recovery),
                             transfer (export/import), worker_trail, diagnostics
backend/dashboard/           plugin_api.py + manifest.json — the HTTP door the host mounts at
                             /api/plugins/hermes-orchestrator
desktop/src/                 the pane: index.tsx, graph.tsx, api.ts, i18n.ts + locales/, sdk.d.ts, theme.ts, and the
                             tested logic it uses (studio, worker, orchestrator, transfer, notify, scope, …)
desktop/harness/             the built pane in headless Chromium against the real backend
desktop/e2e/                 the real Hermes Desktop in a sandbox: main path, autonomous, crash, second bot,
                             real model (opt-in)
docs/screenshots/            real captures only — never a mocked UI
tools/                       gen_manifest.py (single source of the file set), build_package.py (release/),
                             check_imports.py, check_names.py, perf_check.py, make_upgrade_fixture.py,
                             vm/ (clean-machine checks: Ubuntu VM, Windows guest)
tests/                       stdlib unittest suite; each test asserts against the declared surface
```

## Documentation

| Read it when | |
| --- | --- |
| You are asking whether this meets what was commissioned | [`REQUIREMENTS.md`](REQUIREMENTS.md) — the assignment as numbered requirements, each with evidence, status and the findings that say what is still missing |
| You are changing behaviour | [`ARCHITECTURE.md`](ARCHITECTURE.md) — invariants I1–I9 are normative, § 17 lists what is deliberately not built |
| You need the exact host contract | [`COMPATIBILITY.md`](COMPATIBILITY.md) and [`PLUGIN_MINING.md`](PLUGIN_MINING.md) — every Hermes claim carries a file and line |
| You are calling the plugin | [`API.md`](API.md) — every GET route, RPC method and agent tool (a test fails when one is missing), the event types, and what each door refuses |
| You are reviewing it for production | [`SECURITY.md`](SECURITY.md) — reach, trust boundaries, audit trail, and the security gaps we did not fix |
| You are adding a test, or asking what is untested | [`TESTING.md`](TESTING.md) — the mandated matrix with a status per category |
| Something failed | [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) — organised by the message you actually saw |
| You want the release story, or what comes next | [`CHANGELOG.md`](CHANGELOG.md) · [`MASTER_ROADMAP.md`](MASTER_ROADMAP.md) (1.0.2–1.5.0, with status) · [`PLAN.md`](PLAN.md) (up to 1.0.1) |

## Reporting a problem

Attach the file from **Settings ▸ Diagnose ▸ Save diagnostics** (versions, sizes, probes and the newest
problems — no plans, prompts or keys), or the output of `GET /api/plugins/hermes-orchestrator/preflight`: it
reports every capability it actually probed, the evidence for that verdict, and the fallback it will use instead. A report that starts
from that document says what was measured rather than what was assumed.

## Licence

MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
