# Hermes Visual Orchestrator

A plugin for [Hermes Agent](https://hermes-agent.nousresearch.com) that turns multi-agent Kanban work
into something you can see, steer and reconcile: workflow graphs, an explicit autonomy policy per
workflow, a Needs Attention queue, and an append-only event log that explains *why* the board moved —
without ever becoming a second scheduler.

**Version 0.1.0 — released.** The backend package, its SQLite core (migrations, idempotency, policy,
validation, event log), the read-only HTTP surface, the **Desktop page**, and the Phase-4 loop — a
Reconciler that reports drift between a plan and the board, and an Advisor that detects seven kinds of
stuck and proposes bounded recovery — exist and are covered by 269 tests. Build the bundle
(`npm --prefix desktop ci && npm --prefix desktop run build`), run `install.sh`, enable the plugin, and
Hermes Desktop gains an **Orchestrator** entry in the sidebar: the workflow graph with live node states,
the event log behind it, the Kanban board with an import preview, the agent registry, the session tables,
and a **Needs Attention** queue you can reply to.

The page reads plus four deliberate writes, and nothing else — four RPC methods under its own namespace
(`plugin.hermes-orchestrator.<name>`, `backend/orchestrator/rpc.py`), reachable from the page over
`host.request` and from an agent over the matching `orchestrator_*` tools:
`create_tasks` for the Kanban tasks a validated revision describes, `handoff` for work handed to a task
that already exists (comment, link, review, unblock), `attention_reply` to answer a Needs Attention item
on the task that raised it, and `pause` to stop or restart **our** control plane for one workflow.
Every one of them is decided server-side against the workflow's autonomy mode
before it touches anything, needs a ticked acknowledgement on the page, and is replay-safe. Pausing stops
*this plugin* from creating or changing Kanban work; it does **not** stop Hermes' dispatcher from
dispatching tasks that are already ready — taking that engine over would make us a second scheduler
([`ARCHITECTURE.md`](ARCHITECTURE.md) § 9).

In total the plugin registers **fifteen** RPC methods and **eight** agent tools. Everything else is a
read: `status`, `events`, `preflight`, `reconcile` (does the head revision still match the board?) and
`advisor` (what is stuck, what it cost, how much recovery budget is left), plus the
`orchestrator_reconcile` tool. Two doors create a workflow: `define_workflow` stores a plan you or an
agent authored (`orchestrator_define_workflow` — our rows only, never a Kanban task), and `import_board`
commits the board the preview is showing — confirmed click required, read with `mode=ro`, and it writes no
task either. The two other confirmed doors are `advisor_run`, which runs one sweep now, and `advisor_job`,
which enables the single named cron job `hermes-orchestrator-advisor` — idempotent by name, the user's
decision, and never installed by loading the plugin. Neither creation door has a button yet (below).
[`API.md`](API.md) lists all of them with their refusal rules.

What is **not** built, stated so nobody has to discover it. **A workflow can be created, but not from the
page.** `define_workflow` and `import_board` exist as RPC methods and `define_workflow` also as an agent
tool, so an agent, a script or the REST-calling console can create the first workflow — and every
workflow-scoped verb (`create_tasks`, `handoff`, `pause`, `reconcile`, `advisor_run`) then has something to
act on. What is still missing is the **button**: the pane previews an import and offers no way to commit
it, so a person without a console cannot start a workflow at all
([`REQUIREMENTS.md`](REQUIREMENTS.md) findings A1 and A11, both closed at the door, and A5, still open). The same is true of choosing who works a node: `assign_agent` stores the pick and `create_tasks` honours it, but the page has no picker yet. Also missing:
a visual workflow editor (the graph renders, it is not edited from the page), a replay mode (`/events` pages the log with a cursor; there is no
`GET /replay` and no scrubber), an advisor *button* (`/advisor`, `advisor_run` and `advisor_job` exist; the
pane has no DOM test yet, so nothing was clicked on your behalf), an autonomy-mode toggle, prepared i18n
(no `locales/` ships), and any event retention. Above all: **nothing here has been exercised against a live host board.** `preflight`
says `ready: false` where Hermes is absent, and this repository claims no live-host behaviour. The full
list with what closing each gap takes is in [`CHANGELOG.md`](CHANGELOG.md) and
[`TESTING.md`](TESTING.md); [`PLAN.md`](PLAN.md) holds the step table and
[`ARCHITECTURE.md`](ARCHITECTURE.md) § 17 what is *not* built by design. The *webapp* dashboard tab stays `hidden: true` on purpose: the host would render it from
`entry` (`web_server_dashboard.py:625`), and we refuse to ship a second bundle implementing the same
page twice. The visible entry point is the Desktop plugin's own `routes` + `sidebar.nav` contribution.

## What it does and does not do

| It does | It never does |
| --- | --- |
| Reads the Hermes Kanban database **read-only** (`mode=ro`) | write `tasks.status`, `claim_lock`, `worker_pid` |
| Writes Kanban work only through the host's own tools (`kanban_create`, `kanban_comment`, `kanban_link`, `kanban_request_review`, `kanban_unblock`) | open the board read-write, or invent a Hermes API that does not exist |
| Stores workflow graphs as immutable, content-hashed revisions | run tasks, spawn workers, or own a queue |
| Answers "is this action allowed in this mode?" from one table | answer a Hermes approval prompt |
| Proposes bounded recovery — at most one automatic attempt per node and cause class | let the Advisor write a Kanban task, dispatch work, or pause anything itself |
| Records every decision, including denials | call outbound APIs or phone home |
| Works with zero extra infrastructure | require Redis, a queue or a separate server |
| Shows a graph, a board and an event log you can trace back | offer a button whose action is not implemented |

The invariants (I1–I9) and the compatibility contract are normative:
[`ARCHITECTURE.md`](ARCHITECTURE.md), [`COMPATIBILITY.md`](COMPATIBILITY.md),
[`PLUGIN_MINING.md`](PLUGIN_MINING.md).

## Requirements

* Hermes Agent ≥ 1.0.2 — the floor `backend/plugin.yaml` declares (`requires_hermes`)
* Python 3.11+ on the gateway host. **Standard library only**: `pip_dependencies` is empty on purpose,
  and the code imports nothing outside the stdlib, its own package and the allow-listed Hermes modules
* A POSIX shell for `install.sh` (Linux/macOS, or WSL/Git Bash on Windows)
* Node.js ≥ 20 only if you want to build the desktop pane from source

## Install

```bash
python3 tools/gen_manifest.py --check   # the file set is generated, never hand-edited
./install.sh --dry-run                  # prints every planned copy + sha256, writes nothing
./install.sh                            # installs into $HERMES_HOME/plugins/hermes-orchestrator
```

`install.sh` resolves the Hermes home from `$HERMES_HOME`, then `~/.hermes` — the same order the host
uses — and copies exactly the files listed in `plugin-files.json`. It installs; it does **not**
activate. The two steps that make a plugin live belong to whoever owns the gateway:

```bash
hermes plugins enable hermes-orchestrator    # then reload plugins, or restart the gateway
curl -s localhost:PORT/api/plugins/hermes-orchestrator/health   # mounted by the host's dashboard server
```

The data directory is `$HERMES_HOME/plugin-data/hermes-orchestrator/` (override with
`HERMES_ORCHESTRATOR_DATA`, which is what the tests use). Uninstall is
`rm -rf "$HERMES_HOME/plugins/hermes-orchestrator"` plus that data directory.

## Run the tests

No pytest, no network, no Hermes install:

```bash
python3 -m compileall -q backend tools tests
python3 tools/check_imports.py                      # no sockets/threads/subprocesses; imports allow-listed
python3 tools/check_names.py backend                # no call site names something undefined
cd tests && python3 -m unittest discover -s . -t .  # 257 tests
```

`.github/workflows/ci.yml` runs exactly those commands, plus `npm run typecheck && npm run build` for
the desktop pane, a check that the bundle keeps only host-provided specifiers external, and a real
`install.sh` run into a temporary `$HERMES_HOME`.

## Layout

```
backend/            plugin package the gateway imports (register(ctx))
  orchestrator/     the engine: db, migrations, model, validate, policy, store, events,
                    idempotency, kanban_view (read-only), preflight, views, api,
                    actions (the write engine), hooks, tools, rpc,
                    reconcile (plan-vs-board drift) + advisor (blockers, bounded recovery)
  dashboard/        plugin_api.py + manifest.json — the HTTP door the host mounts at
                    /api/plugins/hermes-orchestrator
desktop/            esbuild bundle for the desktop sidebar (react stays external)
tools/              gen_manifest.py (single source of the file set), check_imports.py (import
                    gate), check_names.py (name gate: no call site names something undefined)
tests/              stdlib unittest suite; each test asserts against the declared surface
```

## Documentation

| Read it when | |
| --- | --- |
| You are asking whether this meets what was commissioned | [`REQUIREMENTS.md`](REQUIREMENTS.md) — the assignment as numbered requirements, each with its evidence, its status, and the findings that say what is still missing |
| You are changing behaviour | [`ARCHITECTURE.md`](ARCHITECTURE.md) — invariants I1–I9 are normative, § 17 lists what is deliberately not built |
| You need the exact host contract | [`COMPATIBILITY.md`](COMPATIBILITY.md) and [`PLUGIN_MINING.md`](PLUGIN_MINING.md) — every Hermes claim carries a file and line; nothing here is a guess about an API |
| You are calling the plugin | [`API.md`](API.md) — 13 GET routes (including `/drift` and `/advisor`), 15 RPC methods, 8 tools, the event types, and what each door refuses |
| You are reviewing it for production | [`SECURITY.md`](SECURITY.md) — reach, trust boundaries, the audit trail, and the security gaps we did not fix |
| You are adding a test, or asking what is untested | [`TESTING.md`](TESTING.md) — the mandated matrix with a status per category, gaps included |
| Something failed | [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) — organised by the message you actually saw |
| You want the release story | [`CHANGELOG.md`](CHANGELOG.md) · [`PLAN.md`](PLAN.md) — what 0.1.0 ships and what it does not |

## Reporting a problem

Include the output of `GET /api/plugins/hermes-orchestrator/preflight`: it reports every capability it
actually probed, the evidence for that verdict, and the fallback it will use instead. A report that
starts from that document says what was measured rather than what was assumed.

## Licence

MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
