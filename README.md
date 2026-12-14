# Hermes Visual Orchestrator

**English** · [Deutsch](README.de.md)

A plugin for [Hermes Agent](https://hermes-agent.nousresearch.com) that makes multi-agent work on the
Hermes Kanban board visible and steerable: workflow graphs, an explicit autonomy policy per workflow, a
**Needs Attention** queue, and an append-only event log that explains *why* the board moved — without ever
becoming a second scheduler.

![The Orchestrator entry in the Hermes Desktop navigation](docs/screenshots/navigation-rail.png)

## What you get

A tab called **Orchestrator** in the Hermes Desktop navigation, next to Kanban, with five panes over real
reads:

| Pane | What it shows | Where the data comes from |
| --- | --- | --- |
| **Graph & events** | The workflow as a top-down DAG, per-node state, and a live event log you can page by cursor | our own SQLite log, polled by cursor |
| **Board & import** | The Kanban board as it really is, plus a preview of what importing it *would* validate to | `kanban.db` opened `mode=ro` |
| **Agents** | The profiles this host actually has, and who is assigned to what | the host's profile list + assignees seen on the board |
| **Sessions** | Live sessions and stored sessions | the host's own gateway calls |
| **Needs Attention** | Items a person has to decide, each bound to the task that raised it | the advisor's seven detectors |

Plus a node inspector: click a node and see its assignee, status, lease, dependencies and next step. The
pane speaks **English and German** and switches at runtime from its header.

The plugin registers **fifteen** RPC methods and **eight** agent tools. Four of those are writes, and the
rest are reads: `status`, `events`, `preflight`, `reconcile` (does the head revision still match the
board?) and `advisor` (what is stuck, what it cost, how much recovery budget is left). Two doors create a
workflow — `define_workflow` stores a plan you or an agent authored, `import_board` commits the board the
preview is showing — and two more are confirmed actions: `advisor_run` (one sweep now) and `advisor_job`
(the single named cron job, idempotent by name, never installed by loading the plugin).
[`API.md`](API.md) lists all of them with their refusal rules.

## What it deliberately does not do

This matters more than the feature list, so it is not buried:

- **Nothing here dispatches work.** Kanban owns tasks, dependencies and claims. Pausing stops *this
  plugin* from creating or changing Kanban work; it does **not** stop Hermes' dispatcher from dispatching
  tasks that are already ready. Taking that engine over would make us a second scheduler
  ([`ARCHITECTURE.md`](ARCHITECTURE.md) § 9).
- **Four writes, no more:** `create_tasks`, `handoff` (comment / link / review / unblock),
  `attention_reply`, `pause`. Each is decided server-side against the workflow's autonomy mode, each needs
  a ticked acknowledgement in the pane, and each is replay-safe. A string `"false"` in a request body
  authorizes nothing — the handlers require literal `true`, and the suite fails if that regresses.
- **No button creates the first workflow yet.** `define_workflow` exists as an RPC method and an agent
  tool, and `import_board` can commit a preview over the wire — but the pane still offers no way to press
  either, so a person without a console cannot start a workflow. `assign_agent` stores a pick and
  `create_tasks` honours it, but there is no picker either. These are the biggest gaps; both are tracked
  as findings A1/A5/A11 in [`REQUIREMENTS.md`](REQUIREMENTS.md).
- **No visual editor, no replay.** The graph renders live state and is not edited from the page;
  `/events` pages the log with a cursor but there is no scrubber.
- **No recorded end-to-end run on a live board.** The backend answers on a running gateway (`/health` and
  `/status` return real payloads, verified), but the whole loop — create a workflow, create its tasks,
  watch agents work — has not been observed from start to finish. This repository claims no live-host
  behaviour it has not measured.

The *webapp* dashboard tab stays `hidden: true` on purpose: the host would render it from `entry`
(`web_server_dashboard.py:625`), and shipping a second bundle that implements the same page twice is
exactly the duplication this project refuses. The visible entry point is the Desktop plugin's own
`routes` + `sidebar.nav` contribution.

## Requirements

- Hermes Agent **≥ 1.0.2** (`requires_hermes` in `backend/plugin.yaml`) with the desktop app — the tab is a
  desktop plugin.
- Python 3.11+ on the gateway host. **Standard library only**: `pip_dependencies` is empty on purpose.
- A POSIX shell for `install.sh` (Linux/macOS, or WSL/Git Bash on Windows).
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

## Languages

The pane speaks **whatever language you chose for Hermes Desktop** — there is no language control in the
Orchestrator tab. It hands its bundles to the host once (`ctx.i18n.register`, in `register(ctx)`) and
translates through `usePluginI18n(id)`, which resolves against the app's active locale and re-renders when
you switch language in Settings. English and German ship today; the host falls back to English, then to
the raw key.

Adding a language is a data change in [`desktop/src/i18n.ts`](desktop/src/i18n.ts), not a refactor:

```ts
const fr: Messages = { 'pane.title': 'Orchestrateur visuel Hermes', /* … */ }
export function pluginLocaleBundles() { return { en, de, fr } }   // and pick it in Hermes' settings
```

A missing key is reported by `missingKeys()`, which the suite asserts is empty, and the suite also checks
that a translation keeps its English placeholders. Backend sentences that arrive as **data** (`reason`,
`gaps[]`, `policy.requires[]`) are rendered verbatim and are intentionally *not* translated: the UI has no
sentence of its own to substitute for the engine's refusal.

## Look and theme

The pane is drawn with **Hermes Desktop's own components and theme**, so it looks like part of the app and
follows it: light/dark mode, a different theme, and a live accent change repaint the Orchestrator tab too.

* Controls are the host's components from `@hermes/plugin-sdk` — `Button`, `Badge`, `Checkbox`, `Input`,
  `Textarea`, `Tabs`, `SegmentedControl` — declared in [`desktop/src/sdk.d.ts`](desktop/src/sdk.d.ts) with
  the host source line that proves each exists.
* Every colour, type face and radius comes from [`desktop/src/theme.ts`](desktop/src/theme.ts), which reads
  the variables the host paints on every theme switch (`--ui-*` surfaces, strokes, text tiers and status
  colours; `--dt-*` tokens), each with a neutral fallback for an older host.
* `desktop/test/theme.test.ts` fails if a literal colour appears anywhere else in the pane.

## Run the tests

No pytest, no network, no Hermes install:

```bash
python3 -m unittest discover -s tests -p 'test_*.py'   # 366 tests
python3 tools/check_imports.py                         # no sockets/threads/subprocesses; imports allow-listed
python3 tools/check_names.py backend                   # no call site names something undefined
npm --prefix desktop run typecheck
npm --prefix desktop run check                         # bundle keeps only host-provided specifiers external
npm --prefix desktop test                              # every desktop/test/*.test.ts (payloads, i18n, theme, …)
```

The suite is hermetic on purpose: it pins `HERMES_HOME` and `HERMES_ORCHESTRATOR_DATA` to a scratch
directory and blanks the host storage modules, so a test run can never touch a real profile database.
`.github/workflows/ci.yml` runs exactly those commands plus a real `install.sh` into a temporary home.

## Layout

```
backend/plugin.yaml          manifest (generated from version.py — do not edit)
backend/orchestrator/        the engine: db, migrations, model, validate, policy, store, events,
                             idempotency, kanban_view (read-only), preflight, views, api,
                             actions (the write engine), hooks, tools, rpc,
                             reconcile (plan-vs-board drift) + advisor (blockers, bounded recovery)
backend/dashboard/           plugin_api.py + manifest.json — the HTTP door the host mounts at
                             /api/plugins/hermes-orchestrator
desktop/src/                 the pane: index.tsx, graph.tsx, api.ts, i18n.ts, sdk.d.ts
docs/screenshots/            real captures only — never a mocked UI
tools/                       gen_manifest.py (single source of the file set), check_imports.py,
                             check_names.py
tests/                       stdlib unittest suite; each test asserts against the declared surface
```

## Documentation

| Read it when | |
| --- | --- |
| You are asking whether this meets what was commissioned | [`REQUIREMENTS.md`](REQUIREMENTS.md) — the assignment as numbered requirements, each with evidence, status and the findings that say what is still missing |
| You are changing behaviour | [`ARCHITECTURE.md`](ARCHITECTURE.md) — invariants I1–I9 are normative, § 17 lists what is deliberately not built |
| You need the exact host contract | [`COMPATIBILITY.md`](COMPATIBILITY.md) and [`PLUGIN_MINING.md`](PLUGIN_MINING.md) — every Hermes claim carries a file and line |
| You are calling the plugin | [`API.md`](API.md) — 13 GET routes, 15 RPC methods, 8 tools, the event types, and what each door refuses |
| You are reviewing it for production | [`SECURITY.md`](SECURITY.md) — reach, trust boundaries, audit trail, and the security gaps we did not fix |
| You are adding a test, or asking what is untested | [`TESTING.md`](TESTING.md) — the mandated matrix with a status per category |
| Something failed | [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) — organised by the message you actually saw |
| You want the release story | [`CHANGELOG.md`](CHANGELOG.md) · [`PLAN.md`](PLAN.md) |

## Reporting a problem

Include the output of `GET /api/plugins/hermes-orchestrator/preflight`: it reports every capability it
actually probed, the evidence for that verdict, and the fallback it will use instead. A report that starts
from that document says what was measured rather than what was assumed.

## Licence

MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
