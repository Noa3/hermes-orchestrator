# Hermes Visual Orchestrator

A plugin for [Hermes Agent](https://hermes-agent.nousresearch.com) that turns multi-agent Kanban work
into something you can see, steer and replay: workflow graphs, an explicit autonomy policy per
workflow, a Needs Attention queue, and an append-only event log that explains *why* the board moved —
without ever becoming a second scheduler.

**Status: step 7 of 8.** The backend package, its SQLite core (migrations, idempotency, policy,
validation, event log), the read-only HTTP surface and the **Desktop page** exist and are tested. Build
the bundle (`npm --prefix desktop ci && npm --prefix desktop run build`), run `install.sh`, enable the
plugin, and Hermes Desktop gains an **Orchestrator** entry in the sidebar: the workflow graph with live
node states, the event log behind it, the Kanban board with an import preview, the agent registry, the
session tables, and a **Needs Attention** queue you can reply to.

The page reads plus four deliberate writes, and nothing else — the four RPC methods this plugin registers
under its own namespace (`plugin.hermes-orchestrator.<name>`, `backend/orchestrator/rpc.py`), reachable
from the page over `host.request` and from an agent over the matching `orchestrator_*` tools:
`create_tasks` for the Kanban tasks a validated revision describes, `handoff` for work handed to a task
that already exists (comment, link, review, unblock), `attention_reply` to answer a Needs Attention item
on the task that raised it, and `pause` to stop or restart **our** control plane for one workflow.
Every one of them is decided server-side against the workflow's autonomy mode
before it touches anything, needs a ticked acknowledgement on the page, and is replay-safe. Pausing stops
*this plugin* from creating or changing Kanban work; it does **not** stop Hermes' dispatcher from
dispatching tasks that are already ready — taking that engine over would make us a second scheduler
([`ARCHITECTURE.md`](ARCHITECTURE.md) § 9).

The visual workflow editor, the apply/recovery paths and the advisor are not built yet, so nothing here
pretends to be usable end-to-end — see [`PLAN.md`](PLAN.md) for the step table and
[`ARCHITECTURE.md`](ARCHITECTURE.md) § 17 for what is *not* built. The *webapp* dashboard tab stays `hidden: true` on purpose: the host would render it from
`entry` (`web_server_dashboard.py:625`), and we refuse to ship a second bundle implementing the same
page twice. The visible entry point is the Desktop plugin's own `routes` + `sidebar.nav` contribution.

## What it does and does not do

| It does | It never does |
| --- | --- |
| Reads the Hermes Kanban database **read-only** (`mode=ro`) | write `tasks.status`, `claim_lock`, `worker_pid` |
| Writes Kanban work only through the host's own tools (`kanban_create`, `kanban_comment`, `kanban_link`, `kanban_request_review`, `kanban_unblock`) | open the board read-write, or invent a Hermes API that does not exist |
| Stores workflow graphs as immutable, content-hashed revisions | run tasks, spawn workers, or own a queue |
| Answers "is this action allowed in this mode?" from one table | answer a Hermes approval prompt |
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
cd tests && python3 -m unittest discover -s . -t .  # 59 tests
```

`.github/workflows/ci.yml` runs exactly those commands, plus `npm run typecheck && npm run build` for
the desktop pane, a check that the bundle keeps only host-provided specifiers external, and a real
`install.sh` run into a temporary `$HERMES_HOME`.

## Layout

```
backend/            plugin package the gateway imports (register(ctx))
  orchestrator/     the engine: db, migrations, model, validate, policy, store, events,
                    idempotency, kanban_view (read-only), preflight, views, api,
                    actions (the write engine), hooks, tools, rpc
  dashboard/        plugin_api.py + manifest.json — the HTTP door the host mounts at
                    /api/plugins/hermes-orchestrator
desktop/            esbuild bundle for the desktop sidebar (react stays external)
tools/              gen_manifest.py (single source of the file set), check_imports.py (import gate)
tests/              stdlib unittest suite; each test asserts against the declared surface
```

## Reporting a problem

Include the output of `GET /api/plugins/hermes-orchestrator/preflight`: it reports every capability it
actually probed, the evidence for that verdict, and the fallback it will use instead. A report that
starts from that document says what was measured rather than what was assumed.

## Licence

MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
