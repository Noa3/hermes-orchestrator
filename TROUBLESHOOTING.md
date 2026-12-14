# TROUBLESHOOTING — start from what the plugin already told you

Every failure path in this plugin returns a sentence instead of a stack trace, and the sentences are the
fastest way to the cause. This page is organised by the message you actually see. Where a check is
possible without touching the host, the command is given.

## First, always

```bash
curl -s localhost:PORT/api/plugins/hermes-orchestrator/health      # is the plugin mounted at all?
curl -s localhost:PORT/api/plugins/hermes-orchestrator/preflight   # what was measured, with evidence
```

`/preflight` is the diagnostic, not a status light: each row says `ok`, `degraded`, `missing` or
`unknown`, the file-and-line or call it based that on, and the fallback it will use. As of 0.1.0 the
summary on a machine without a Hermes install is `{ok: 2, degraded: 2, missing: 2, unknown: 7}` and
`ready: false` — that is the honest answer, and the reason no live-host claim appears anywhere in this
repository. Substitute your gateway's host and port, the same one the dashboard uses.

## The pane never appears in the Desktop sidebar

1. **Both halves must be installed.** `bash install.sh` places the backend under the Hermes plugin dir
   *and* the desktop bundle where Desktop reads it. `bash install.sh --dry-run` prints the plan and the
   file count (`Files: 27`) without writing.
2. **The bundle has to exist first.** `npm --prefix desktop ci && npm --prefix desktop run build`
   produces `desktop/dist/plugin.js`. The installer copies that file; it does not build it.
3. **There is no `.hermes-package.json` and no webapp tab, deliberately.** The webapp dashboard entry
   stays `hidden: true` because the host would render a second bundle for the same page
   (`ARCHITECTURE.md` § 3); the visible entry is the Desktop plugin's `routes` + `sidebar.nav`
   contribution. If you see an "Orchestrator" dashboard tab in the *web* dashboard, you are looking at a
   different install.
4. **Reload the plugin or restart Desktop.** Registration happens at load; `register(ctx)` is the only
   place routes and RPC methods are added.

## `board database not found at …` / `could not open … read-only: …`

`kanban_view.BoardUnavailable`, and the most common cause is that the gateway host has no board yet (no
profile has ever created a Kanban task) rather than a permission problem. The plugin opens the board with
the SQLite URI in `mode=ro` and never creates it.

* Check the path the message names. The path is resolved through the host (`kanban_view.board_path`),
  never hardcoded, so a non-default `HERMES_HOME` is honoured.
* `GET /board?board=alpha` answers **503** with `gaps` when the board cannot be read. A 503 here is the
  correct behaviour: an empty 200 would look like "no tasks", which is a different claim.
* `GET /drift` reports `board_unreachable` as a finding instead of "task gone". A board we cannot read has
  not lost anything.

## A mutation says `confirmed is required: …`

Working as designed. The four Kanban verbs (`create_tasks`, `handoff`, `attention_reply`, `pause`) and
`advisor_run` need `confirmed: true`, which the pane sets from a ticked acknowledgement that states the
effect. If you are calling the RPC by hand, add it; if you are an agent calling a tool, you cannot — a
tool call is not a person pressing a button, and Manual mode therefore answers with the unmet requirement
(`unmet: explicit_user_confirmation`) instead of acting.

## A mutation says the action is not allowed in this mode

The autonomy table is the single source (`GET /policy` shows it as the engine enforces it). The stored
mode per workflow comes from `store.get_policy` and falls back to **Manual**; there is no endpoint that
changes it, and no autonomy toggle in the pane in 0.1.0. Changing the default mode means editing the
plugin's own database (`<hermes home>/plugin-data/hermes-orchestrator/data.db`, table `policy`) — which is
also why "make it autonomous" is a deliberate, reviewed act rather than a button.

Refusals are not swallowed: each one lands in `policy_decision` with the mode, the action, `allowed = 0`
and a reason listing the unmet requirements and breached limits. `GET /events?types=…` and the event log
pane show the same trail.

## `workflow <id> is at revision <a>, this change was based on <b>`

`store.StaleRevisionError`: someone else amended the plan while you were editing it, so the write was
refused rather than merged blindly. Reload the workflow (`GET /workflows/<id>` for the new head), reapply
your change on that revision, retry. Revisions are immutable and content-hashed; there is no force flag
because "overwrite the newer plan" is exactly the failure this prevents.

A sibling message, `validation report is for ……, not for this graph` (`InvalidGraphError`), means the
validation report you passed describes a different graph — revalidate.

## `create_tasks` created nothing, or fewer tasks than nodes

Two normal reasons and one real bug:

* Nodes already bound are skipped — binding is what makes creation replay-safe. Check
  `GET /drift?workflow_id=…`: `bound` counts what is already on the board.
* The validator refused. Any finding with severity `error` stops creation; fix the graph (cycles,
  unreachable nodes, fan-out, unknown assignee, missing board binding) and retry.
* The host tool refused. `actions.py` reports the host's own text verbatim (`… refused: <error>`), and the
  idempotency ledger keeps the op in flight or failed — never silently retried with a new key.

## `op_id … is still in flight, started …` / ConflictError / InFlightError

The ledger's answer to "did that click already happen?". The first call's outcome is replayed instead of
the effect being repeated. If an op is stuck in flight because the gateway died mid-write, the row is the
evidence: it names the op and its start time. Do not delete ledger rows to retry — retry with the same
key and the replay tells you what happened.

## The advisor says a node is unbound but the task is clearly on the board

Read `GET /drift?workflow_id=…` and look at the cause class:

* `intent_not_landed` — we recorded the intent to create a task and the create never landed. Repair is
  offered (`repairable: true`) and rests on the deterministic title in `node_task_intent`, matched exactly.
* `intent_ambiguous` — more than one task matches that title. Nothing is bound automatically; guessing
  which task a workflow owns would be worse than admitting the gap.
* `task_gone` — the binding points at a task id the board no longer has (deleted, archived or pruned by
  the host).
* `orphan_task` — a task we created is on the board with no binding row.

`tasks.body` is excluded from every read (`kanban_view.EXCLUDED_COLUMNS`), so a marker written into a task
description cannot be used to re-identify it. That is a privacy decision with a cost, and the cost is this
ambiguity. Re-bind by hand in the DB only if you can prove which task is yours.

## A Needs Attention item appeared and you want it gone

Items are deduped on `(workflow_id, node_id, cause_class)` with a partial unique index, so the same
problem cannot spam the queue — and the item stays until evidence changes. The advisor **never resolves**
an item itself. Answer it with `attention_reply` (which posts a comment on the exact task that raised it),
or fix the underlying task on the board; the next sweep records the observation but leaves the item open
for a human to close. An open item also makes the Reconciler project the node as `blocked`, which is why a
stalled-run detector can look silent while the item is open.

## `Run a check now` did nothing visible

Check `GET /advisor` → `last_sweep`. A sweep that found nothing still writes an
`orchestrator.advisor.sweep` event with its `cost` and `summary`; if no sweep event exists, the call did
not run (look for the `confirmed is required` refusal). Note that the sweep only reads boards reachable
from the gateway process — a workflow pinned to a board that does not exist yields `board_unreachable`,
not "no drift".

## `cron.plugin_api is not importable here (…)` in `GET /advisor` → `cron_door`

The host's cron API is absent in that process, so Unattended mode has no clock. Consequences and options:

* `available: false` → `advisor_job enable` will refuse, and the refusal is recorded in `policy_decision`
  with the door's own `detail` as the reason. Nothing is scheduled behind your back.
* `agent_scheduling_allowed: false` → that profile has `cron.allow_agent_scheduling` off, which decides
  whether a *cron run* may schedule further cron jobs. Measured on Hermes 1.0.2 on 2026-12-14 this flag was
  `false` while the door itself was open, so it does not block our one confirmed registration; we neither
  treat it as permission to widen anything nor override it.
* The usual reason for `available: false` on a packaged install is the interpreter, not the plugin:
  `cron.plugin_api` needs the host's own venv (`/opt/hermes-agent/venv/bin/python` on a pacman install).
  Measured from a bare system `python3`, the door reports `cron.plugin_api is not importable here
  (ModuleNotFoundError: No module named 'ruamel')`; from the gateway's runtime the same probe reports
  `available: true`.
* Without the door, run sweeps explicitly (`advisor_run`), or schedule your own job through the host's
  cron surface, or accept Manual mode. The job, when enabled, is one row named
  `hermes-orchestrator-advisor`, idempotent by name, schedule `*/15 * * * *`, toolsets
  `["hermes-orchestrator"]`, and its prompt states the job must not create, edit, reassign or dispatch
  Kanban tasks.
* `ensure_named_job` does not update an existing job's prompt or schedule, so re-enabling after changing
  the schedule will not edit the row: `describe` shows what would be created, and an existing job with
  different settings surfaces as an error naming the host's exception and the row it returned.

## 503 from a route that used to answer

Degradable routes (`/agents`, `/board`, `/drift`, `/advisor`) answer 503 with
`gaps` when a host read fails — including `sqlite3.OperationalError: database is locked` under WAL
contention. Retry; if it persists, check whether another process holds the board database, and read the
`gaps` array, which names the failing read.

## `database is locked`, or the plugin cannot write its own database

Our database is WAL and short-lived transactions; lock contention is classified (`db.is_lock_error`) and
reported rather than retried forever. Two gateways writing the same plugin database is not supported —
run one gateway per Hermes home. For tests and offline runs, point the package at a scratch directory with
`HERMES_ORCHESTRATOR_DATA=/path`.

## Import gate or manifest check fails in CI

```bash
python3 tools/check_imports.py       # "import gate: ok (43 files; …)" and "name gate: ok (24 files; 0 unresolved reference(s))" on a good tree
python3 tools/gen_manifest.py        # regenerate after adding/removing a shipped file
python3 tools/gen_manifest.py --check
```

The import gate rejects imports outside the stdlib, the package, and an explicit allow-list of host
modules, and forbids `socket`, `urllib`, `http`, `subprocess`, `threading`, `multiprocessing`, `asyncio`
and `shutil` outright. A failure here usually means a new dependency slipped in, or a test imported a
sibling test module (not allowed: each test owns its fixtures). `gen_manifest.py --check` fails when the
shipped file set changed without regenerating `plugin-files.json`, which is also why `install.sh` reports a
stable file count.

## Something looks wrong but every answer says it is fine

Read `honesty` and `gaps` in the response, then `meaning` on `/advisor`. A read model proves what was on
the board at `read_at`; it does not prove the workflow is healthy now, and an advisor that found nothing
because its budget is spent or a board was unreadable is not an advisor that found nothing. That
distinction is in the payload on purpose — if you find a case where the payload hides it, that is a bug
worth reporting (`SECURITY.md` § *Reporting a vulnerability* for anything reachable; a plain issue
otherwise, including the `/preflight` output).
