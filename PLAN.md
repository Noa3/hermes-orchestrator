# PLAN — Hermes Visual Orchestrator

> **From 1.0.2 on, the plan lives in [`MASTER_ROADMAP.md`](MASTER_ROADMAP.md)** (milestones 1.0.2–1.5.0, work
> packages with stable IDs and status). This file is the record up to 1.0.1 and is no longer extended.

Living plan. Update the status column in the same commit as the code it describes.
Status values: `Planned` · `In Development` · `Implemented` · `Tested` · `Blocked`.

Related: [IDEA.md](IDEA.md) (vision) · [COMPATIBILITY.md](COMPATIBILITY.md) (frozen API surface) ·
[PLUGIN_MINING.md](PLUGIN_MINING.md) (what the installed plugins teach us) ·
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (licence gate and attribution) ·
`ARCHITECTURE.md` · `API.md` · `SECURITY.md` · `TESTING.md` · `TROUBLESHOOTING.md` · `CHANGELOG.md` ·
[`v0.1.0`](CHANGELOG.md).

## Verified environment (2026-12-13)

Findings from the local install — re-check every one of these before coding against it.

| Fact | Evidence |
| --- | --- |
| Hermes Desktop `1.0.2`, built 2026-12-12, AUR/pacman package | `/opt/hermes-agent/install-stamp.json` |
| Gateway runs standalone, unix socket + state file | `~/.hermes/gateway.sock`, `gateway.pid`, `gateway_state.json` |
| Plugin backend layout | `~/.hermes/plugins/<id>/` → `plugin.yaml`, `dashboard/plugin_api.py` mounted at `/api/plugins/<id>/` |
| Plugin desktop layout | `~/.hermes/desktop-plugins/<id>/` → bundled `plugin.js` + `.hermes-package.json` |
| Desktop plugin API surface | `apps/desktop/src/contrib/plugin.ts` → `PluginContext` |
| Gateway event bus for plugins | `ctx.onEvent(type, listener)`; `apps/desktop/src/contrib/events.ts`. Backend→UI push is `plugin.<id>.<event>` via `hermes_cli/plugin_events.py:70` |
| Plugin's own storage is sanctioned | `plugins/plugin_storage.py:27,37` → `~/.hermes/plugin-data/<name>/`, WAL SQLite, FK on |
| Kanban is reachable through agent tools, not imports | `tools/toolsets.py:48-53` (15 `kanban_*` tools), **default-OFF** (`:731`); `hermes_cli.kanban_db*` is absent from `hermes_cli/data/plugin_api.json` |
| Generated gateway contract | `apps/shared/src/gateway-contract.generated.ts` |
| Kanban is SQLite and already lease-based | `~/.hermes/kanban.db`: `tasks`, `task_links`, `task_events`, `task_runs` (`claim_lock`, `claim_expires`, `worker_pid`), `task_comments`, `task_attachments`; per-board DBs under `~/.hermes/kanban/` |
| Working plugins to study | `kanban-gantt` (full source: `graph-core.js`, `install.sh`, tests, docs), `kanban-empowered`, `hermes-monitor`, `hermes-relay`, `corkboard`, `ai-usage-tracker` |
| Local agent profiles (fleet candidates) | `~/.hermes/profiles/`: alpha, code, kestrel-bewerbungs-bot, mica, musicvideobot, runa, sable, vela |
| Repo | `github.com/Noa3/hermes-orchestrator`, MIT, branch `main` |

Those four questions were the point of step 2 and are answered with evidence in
[`COMPATIBILITY.md`](COMPATIBILITY.md); the answers that change the design:

- Agent-facing tools: **yes**, `ctx.register_tool` (`hermes_cli/plugins_context.py:302`), names stored
  verbatim, so we prefix them `orchestrator_*` ourselves.
- OAuth/remote gateways refuse a plugin socket outright (`apps/desktop/src/api/plugins.ts:117`), so polling
  with a visible staleness marker is mandatory, not a fallback nicety.
- A plugin backend may **not** subscribe to gateway events; hooks fire in-process and Kanban's own DB module
  is off the import allow-list. Our log is written by hook handlers and read by our own routes.
- Nothing of ours survives the Desktop closing. Unattended means a named cron job
  (`cron/plugin_api.py:68`), and the UI must say so.

Step 3 read four installed plugins end-to-end, read-only (per-plugin notes in `notes/plugin-mining/`, decisions
in [`PLUGIN_MINING.md`](PLUGIN_MINING.md)). The answers that change the design:

- **Licence is the binding constraint.** `kanban-gantt` is GPL-3 and `hermes-relay` ships no licence file at all
  while `pinned: false` — both are design-only sources. `kanban-empowered` and `hermes-monitor` are MIT and
  quotable with attribution. `THIRD_PARTY_NOTICES.md` holds the rule, the verified inventory and the empty
  attribution slots.
- **The host does gate `/api/plugins/*`**, contrary to what this repo claimed: dashboard session token, a consent
  re-check per request, profile/secret scope, and a websocket gate that runs the Host/Origin/peer check and can
  close before our handler exists. `COMPATIBILITY.md` is corrected — the host decides *who*, we still decide
  *what*, and under `plugins.isolation: host` a proxied plugin cannot stream or use websockets at all.
- **A dependency-free graph pane is proven on this exact SDK**: ~1 000 pure lines of layered layout with
  deterministic ordering and non-hanging cycle handling. Our layout engine is specified by that prior art and
  re-implemented, never copied.
- **Kanban write discipline has a working precedent**: host functions only, zero raw SQL against `kanban.db`,
  optimistic concurrency keyed on the blocking event id, never trigger first-time init from a read path and never
  hold a connection open across a step.
- **Honesty fields are not UI honesty.** One audited plugin emits `generated_at` and named failures and never
  renders them, and advertises a button whose backend value is hardcoded to `None`. Presence is not enough: our
  checks assert that every honesty field is consumed.
- **One installer, both halves, and an honest list of what it did not do** — the shape is proven by the only
  installed plugin that ships `install.sh`: `--dry-run`/`--print-home`, home detection with no baked-in machine
  path, idempotent per-file copy, then printing the reload and `hermes plugins enable` steps it cannot do itself.
  What it does not guard: a hand-enumerated file list, and its own comment admits that a missing module makes
  the gateway log one line and serve polling only, with the page still looking healthy. Ours copies a
  manifest-listed file set and verifies after copy.
- **No installed plugin uses the host cron API**, so the Unattended named-job advisor has no prior art on this
  machine; it is built from the frozen contract and stays a probe item.

Step 4 fixed the shape of the system before any code ([`ARCHITECTURE.md`](ARCHITECTURE.md)). The decisions that
change the build:

- **The HTTP half is a reader.** `plugin_api.py` never receives a `PluginContext`, so every mutation lives in a
  `register_rpc` handler or the advisor loop, where the context exists. That retires the open "is the context
  populated in the router process?" risk by design instead of betting on it.
- **One writer per entity is a table, not a slogan.** `ARCHITECTURE.md` § 4 names the writer of every entity and
  forbids the rest; § 15 gives the cross-process rules (WAL, single-row appends, `is_sqlite_lock_error` retry,
  our own lock guarding only our writes).
- **No second scheduler, stated in code terms.** We create/link/unblock work; Hermes dispatches it. The native
  `POST /dispatch` nudge is offered in Manual and Assisted only, Unattended is one named cron advisor job, and
  restart safety comes from reconciling before advising — never from re-dispatching a running task.
- **Node state is a projection with a timestamp.** Kanban status + lease facts + our contract derive it, every
  render carries `seen_at`, and a transition with no explaining log event is labelled `inferred from read`.
- **Applying a graph revision is a plan, not an edit.** Immutable revisions, content-hash optimistic concurrency,
  fourteen validation rules, and an idempotency key plus a marker comment per created task, with the one residual
  crash window (create → bind) named openly and handled by the reconciler.
- **Autonomy is a server-side decision table**, one row per action, four modes, hard limits that fail validation
  before anything runs, audit rows for denials — and no mode answers a Hermes approval.
- **Poll is the default channel.** Push is earned per deployment variant by probe, because the same push is a
  logged no-op headless and our own websocket does not exist under hosted isolation.

## Source of truth

| Entity | Owner |
| --- | --- |
| Tasks, dependencies, board state, worker claims | Hermes Kanban DB |
| Workflows, task contracts, attempts, policies, autonomy mode | Plugin SQLite DB |
| Observed runtime facts | Append-only event log (normalised from gateway events) |
| Agent capability and health | Agent Registry, derived, never assumed available |
| Layout coordinates | Deterministic layout engine (LLM never emits pixels) |

One writer per entity. The graph derives its state from validated backend data only. The full ownership table,
including which component writes each row and what no one may write at all, is `ARCHITECTURE.md` § 4.

## Steps

| # | Step | Deliverable | Status |
| --- | --- | --- | --- |
| 1 | Clone repo, seed `PLAN.md` + `IDEA.md` | Repo in `/mnt/Development/hermes-orchestrator`, first docs committed and pushed | Tested |
| 2 | Verify the real Hermes 1.0.2 API surface | `COMPATIBILITY.md` with endpoint-by-endpoint evidence, version gates, gaps | Implemented |
| 3 | Mine existing plugins, clear the licence path | `PLUGIN_MINING.md` + 4 notes in `notes/plugin-mining/`; `THIRD_PARTY_NOTICES.md`; per-claim citations re-checked against the installed trees | Implemented |
| 4 | Architecture and integration strategy | `ARCHITECTURE.md`: 15 components, per-entity ownership, event schema, DAG validation and revisions, state machines, no-second-scheduler rule, autonomy decision table, variant deltas | Implemented |
| 5 | Scaffold the dual-layout package and CI | `backend/` + `desktop/` build, `install.sh --dry-run`, migrations, packaging, CI checks | Implemented |
| 6 | Phase 2 — read-only vertical slice | Orchestrator page: agent discovery, imported Kanban tasks, live graph, session inspector | Implemented |
| 7 | Phase 3 — interactive orchestration | Validated orchestrator tools, assignment and handoffs, Needs Attention replies, pause/resume | Implemented |
| 8 | Phase 4+ — autonomy, tests, docs, release | Reconciler + Advisor with bounded recovery on all three doors, the mandated test matrix (`TESTING.md`), `API.md` / `SECURITY.md` / `TESTING.md` / `TROUBLESHOOTING.md` / `CHANGELOG.md`, tagged `v0.1.0` | Tested |

Steps 1–5 are Phase 1 groundwork; 6 is Phase 2; 7 is Phase 3; 8 is Phase 4 plus the test matrix, the docs
and the `v0.1.0` tag. All eight steps are done, and the plan does not pretend that closes the project. It
did overstate one thing: the audit in [`REQUIREMENTS.md`](REQUIREMENTS.md) found that what remains is **not**
only verification and surface — one core door is missing.

* ~~**A door that creates a workflow**~~ (finding A1). **Done for the door side** in the commit after
  `b5f66d8`: `actions.define_workflow` stores an authored graph or commits an imported board behind the
  policy engine and the Validator, reached by the `define_workflow` / `import_board` RPC methods and the
  `orchestrator_define_workflow` agent tool — 19 new tests, including a new `tests/test_reachability.py`
  (category 16) that fails whenever a verb exists with no door, which is the class of bug A1 was. The
  remaining half of A1 is **the button**, now tracked with the DOM harness below rather than as a blocker.
* **Let a person record that they checked.** Step 12 ended the loop as far as a read model can: the detail
  view points at the branch or explains there is nothing to review, and the worker's own columns stay
  unread. What is missing is the verdict — A17 — and it pairs with A16's question about `completed`. Build
  them together or not at all: an acceptance record that cannot move the workflow's state is decoration,
  and a state move that pretends to be a human judgement is a lie about who decided.
* **Decide what "finished" means in our own status column.** Step 11 continued a real workflow to its last
  card and the read model now shows it (`progress.all_done`), but `workflow.status` still says `running`:
  `completed` and `abandoned` have no writer, and `validated`/`blocked` never get set either
  (`REQUIREMENTS.md` A16). That is a § 8 decision — may a sweep declare a workflow finished, and does a new
  revision reopen it — so it is written down rather than guessed at.
* **Build the door that performs a recovery — and spends the budget.** Step 10 proved the asking half end
  to end (a real failure, one proposal per open item, the person's answer landing as a real comment) and
  proved the other half is missing: no verb creates the bounded recovery or writes the `attempt` row the
  budget counts (`REQUIREMENTS.md` A14). Related, and cheaper: a card the host *force-trips* — iteration
  budget exhausted, timeout — sits one failure short of the counter we read as `failed`, so we never
  propose anything for it (`REQUIREMENTS.md` A15). That one is a reading change, not a new door, and it
  needs a § 8 decision about the node machine rather than a step-10 patch.
* **Say how long the gate has been held, honestly.** A blocked card now names its parents and their
  status (`… which is running, node 'hold' of this workflow`), but `tasks` carries no per-status timestamp:
  `started_at` is set by the worker's own start, so a card claimed and left idle shows no running age and
  we say only "running" (`kanban_view` reads `created_at`/`started_at`/`completed_at` and nothing else).
  The claim would be worth having for the stalled-run detector too; it needs a host timestamp we do not
  have, so the honest options are asking upstream or dropping the age rather than implying one.
* **Say in the editor what a reviewer name costs.** Proven live (`TESTING.md` 11b″): `kanban_create` takes
  any assignee string, but `kanban_request_review` refuses a reviewer that is not an installed profile —
  the one verb that changes who owns a card is the one where an invented name fails, and it fails only when
  the handoff is attempted. We cannot pre-check it: there is no verified read API for the profile registry
  (`REQUIREMENTS.md` A3), and inventing one is not allowed. The honest version is the one we now have — the
  host's refusal, with its own list of installed profiles, quoted verbatim — plus a line of pane copy where
  the reviewer field is filled in (belongs to A5).
* **Give a person a door to set the autonomy policy.** `store.set_policy` exists and is tested, and no
  door calls it: every workflow is Manual with `Limits()` (four cards in flight) forever. It surfaced while
  proving step 6 — a five-card fan-out is a reasonable plan that this plugin cannot authorise through any
  interface (`REQUIREMENTS.md` A13). Needs a mode + limits door with the same refusal discipline as the
  others, plus the toggle in the pane (A5).
* **Run the create door inside the live gateway.** The door has a real-host proof on an isolated board
  now (`TESTING.md` 11a): the host's own handler and schema, real ids, assignees taken from the stored
  choices, a working dependency gate, a retry that creates nothing. What is left of A6 is the last mile —
  enabling the plugin in this install's gateway and letting one confirmed `create_tasks` run against a board
  the user names, then one `handoff`, one sweep, one `advisor_job` tick. That changes their install, so it
  waits for them to say which board and when.
* **Let a person pick the agent from the page.** `assign_agent` (RPC) stores the choice as its own row,
  `create_tasks` honours it as their pick, and `GET /workflows/{id}` shows the live and superseded choices —
  13 new tests (`test_actions.TestAssignAgent`, `test_phase4_surface`, `test_migrations_upgrade`), plus
  migration 4, which turned `TESTING.md` category 14 from a gap into a test. What is missing is the picker:
  the page lists the Registry but offers no way to choose, and it gets no control until the DOM harness
  exists (A5).
* **Show the validation verdict, not only the findings.** The read the pane already polls
  (`GET /workflows/{id}/validate`) answers both questions now — is the plan sound, and could it start — and
  three doors answer them identically (`validate_revision` RPC, `orchestrator_validate_revision`;
  `test_phase4_surface.py`, 33 tests). What is missing is a person seeing the second half: the pane renders
  findings only, and it earns no new sentence until the DOM harness can click it.
* **Live write proof** (post-release, needs the plugin installed and enabled here): one confirmed
  `create_tasks` against a real board, one `handoff`, one `advisor_run` sweep, one `advisor_job enable` and
  its resulting cron tick. Until then `preflight` is unmeasured on a live host and no write path is proven.
* **Desktop DOM harness**, so the pane's four verbs stop being `Implemented` only
  (`TESTING.md` category 12).
* **Advisor surface in the pane** once that harness exists, and an autonomy-mode control with its own
  confirmation copy.
* **Event retention** and a migration-4 upgrade test (`TESTING.md` categories 14–15).
* **Prepared i18n** — `locales/en.yaml` plus `provides_locales` in `plugin.yaml`, and the page's strings
  behind one catalog (finding A3).

Prefer one complete vertical slice over many half-built features.

### Step 6 record — what shipped, and where it stops

Read side, `backend/orchestrator/`: `registry.py` (agent discovery from `hermes_cli.profiles.list_profiles`
plus an assignee probe, degraded-and-labelled when the module is absent) and `/agents`, `/board`
(board tasks read with `mode=ro`, plus a `preview_import` graph that is **never** written), both declared
`degradable` so they answer 503 with `gaps` instead of pretending to be healthy. 10 tests in
`tests/test_views_phase2.py` (70 total), verified against a real SQLite board and against a live host
interpreter: 9 real agents, 2 real blocked tasks, excluded columns (`workspace_path`, `claim_lock`)
provably absent from the payloads.

Page, `desktop/src/`: `api.ts` (typed `ctx.rest` reads), `graph.tsx` (deterministic layered SVG canvas,
cycle-tolerant, no layout library), `host-sessions.ts` (`session.list` / `session.active_list` and the
`sessions.changed` subscription), `index.tsx` (four tabs: graph + event log with a cursor, board +
import preview, agents, sessions). Status `Implemented`, not `Tested`: the desktop half is gated by
`tsc --noEmit` and the esbuild externals self-check, and has **no automated UI test**. Step 8's matrix
records that as an open gap (`TESTING.md` category 12): no DOM harness was built there either, so the
status stayed `Implemented` for the page and did **not** silently upgrade to `Tested`.

Deliberately not built, because the host says so (`COMPATIBILITY.md` § *Push, stated exactly*): there is
no `kanban.*` gateway event, and `ctx.socket` is inbound-only and needs a `@router.websocket` we do not
mount — so the graph is live by cursor polling, which is § 13's default and is badged as such rather
than apologised for. Carried into step 7/8: the package-install door for the desktop half
(`<package>/desktop/plugin.js` via the installer's `.hermes-package.json` marker) is not wired; the
supported path remains `install.sh`, which copies the built bundle to `<hermes home>/desktop-plugins/`.

### Step 7 record — the write path, and the door it had to be proven through

Backend, `backend/orchestrator/actions.py` (new). One engine, eight fixed steps per write: read the facts,
check the pause gate, validate, decide + audit, claim, dispatch, interpret the host's reply, settle. Every
Kanban effect leaves through the host's own `ctx.dispatch_tool` (`hermes_cli/plugins_context.py:574`) calling
five Kanban tools that were read in source before any write path existed — `kanban_create`, `kanban_comment`,
`kanban_link`, `kanban_request_review`, `kanban_unblock` — and their `_ok(...)` success shapes
(`tools/kanban_tools.py:351`) are what the engine interprets. A refusal is returned as data (`ok: false` +
`reason` + `gaps`), never raised, so a policy denial is a legible answer and not a broken pane.

`orchestrator.create_tasks` materialises only `is_task` nodes from the *head validated* revision, with an
assignee either picked per node or read from the node — an unassigned task is skipped, because Kanban never
dispatches one. `orchestrator.handoff` has exactly four kinds; there is no fifth, because there is no
re-assign, archive or status tool (`kanban_request_review(reviewer=…)` is the only sanctioned owner change).
`orchestrator.reply_attention` resolves an item **on the task that raised it**, routing to the `session_id`
the board reports now, and says so when the task is gone. `orchestrator.pause` writes only our own
`workflow.status`; it names, in the same sentence everywhere it appears, that the host's dispatcher keeps
running (§ 9). `PAUSE_SCOPE` lives in `policy.py` so engine, RPC and page quote one string.

Two hard cases were closed honestly rather than papered over. Claim and external effect commit in
**separate** transactions — holding `BEGIN IMMEDIATE` across a dispatch that spawns a worker would block
host writers — and that gap is closed by Kanban's own `idempotency_key` plus an intent row, a marker line in
every comment we write, and a `STALE_CLAIM_S` reclaim, so a repeat answers "already performed" instead of
creating a second task. And `validate.py`'s registry check no longer guesses: `probe_assignees()` returns
`None` when the registry module is absent, which becomes a gap and a warning, not a false failure.

Reads that the page needs for those writes: `GET /attention` (`views.attention`) — items grouped per board,
each with a fresh read of its task (`task_now`, `replyable`), the backend's own `routing_note`, the
reply-door names, and the pause scope; `/status` carries `attention` counts and `attention_totals`.
Mutations are mounted **only** via `ctx.register_rpc` (`rpc.py`, 7 methods) — no POST route was added,
because a POST would be a second mutation door reachable without the click that `confirmed` stands for.
`preflight` gained `mutations.door`, which reports whether a dispatch handle is actually bound.

Page, `desktop/src/index.tsx`: one `useMutation()` hook for all four verbs (an in-flight guard drops a
double press; it resolves only after the reply, so callers re-read after the write settled, never racing
it), a `ConfirmControl` where the tick *is* `confirmed: true` and the button cannot fire unticked, and
`MutationOutcomeView`, which prints `reason`, `policy.requires[]` and `gaps[]` verbatim — the engine's
sentence is the UI text. A transport failure is shown as "outcome unknown", not as a refusal. Fifth tab
**Needs Attention** with a reply box only where the backend says the item is replyable; create/handoff
controls in the Inspector, where assignee names come only from the `/agents` read and `link` parents only
from the revision's own bound edges; pause/resume in the header, badge read from a re-fetched `/status`.

Verified by running: `tests/test_actions.py` 38 tests and `tests/test_attention_view.py` 11 tests against
two real SQLite board files and a fake board that mimics the host's `_ok` replies; suite
**127 tests OK**; `tools/check_imports.py` 34 files clean; `tools/gen_manifest.py --check`;
`install.sh --dry-run` 25 files + desktop half; desktop `npm run typecheck && build && check` green,
externals unchanged (`@hermes/plugin-sdk`, `react`, `react/jsx-runtime`).

Where it stops. Status `Implemented`, not `Tested`, for the page: it is gated by `tsc` and the bundle
self-check and has no automated UI test (open gap, `TESTING.md` category 12). The door was proven by reading host source and
by `probe_mutation_door()` / `preflight` in an offline process; **no write has been executed against a live
host board**, and step 8 did not change that: its one live measurement was read-only (the cron door), so
the first end-to-end write proof is still ahead of this release. Assisted-mode handoff is refused by policy
until the advisor exists — `advisor_recommendation` is unreachable from the UI door by design, and the page
shows that refusal instead of forging the evidence. No dispatch, nudge, apply-revision, definition edit,
archive or re-assign control exists (§ 17 unchanged).

### Step 8 record — the autonomy loop, the matrix, and what a `v0.1.0` tag may honestly claim

Backend, two new modules and four new doors. `reconcile.py` answers one question — does the head revision
still match the board it pins — with cause classes `task_gone`, `unbound_node`, `intent_not_landed`,
`intent_ambiguous`, `orphan_task`, `board_unreachable`, node projections derived as a total function over the
nine real Kanban statuses, and a repair that is *offered* only when `node_task_intent`'s deterministic title
matches exactly one task. `advisor.py` runs seven detectors (`stalled_run`, `blocked_too_long`,
`failed_attempt`, `unbound_node`, `contract_unmet`, `policy_breach`, `silent_degradation`), opens Needs
Attention items deduped on `(node, cause class)`, and proposes recovery inside a budget: one automatic attempt
per node and cause class, a per-node cap from `max_automatic_retries` (0 by default), a global per-workflow
cap of 2, then a hard stop into the queue. It aligns to the host's own `DEFAULT_FAILURE_LIMIT = 2` and never
raises it, because a plugin that out-retries the native breaker is a second scheduler in disguise. **The
advisor never writes to Kanban, never dispatches, never pauses and never resolves its own items**; every
proposal carries `executed: false`, and every sweep logs its own cost (`board_reads`, our reads and writes)
into the event payload.

Surfacing was its own problem, and it was solved once: `views.drift` and `views.advisor` are the single read
models, and REST (`GET /drift`, `GET /advisor`), RPC (`reconcile`, `advisor`, `advisor_run`, `advisor_job`)
and the `orchestrator_reconcile` tool are thin doors over them, so the page, the API and an agent cannot
disagree. Two write verbs stayed gated exactly as § 9/§ 10 demand: a sweep needs a confirmed click (audited
as `source=ui`), and the one named job `hermes-orchestrator-advisor` is created only through
`advisor_job enable` → `cron.plugin_api.ensure_named_job`, idempotent by name, with refusals written to
`policy_decision` under workflow id `global`. `describe` installs nothing. Nothing is scheduled at load.

One real bug was found by the new tests and fixed: `reconcile.sweep_workflow` returned a short dict for an
unknown workflow id, so `reconcile.sweep` raised `KeyError: 'repairs'` and a mistyped id became a 500. The
unknown id is now reported and `GET /drift` answers 404 — an empty 200 for a workflow that does not exist is
the most convincing lie this surface could tell.

Verification, all re-run on the shipped tree: **206 tests OK** (`test_reconcile.py` 23, `test_advisor.py` 36,
`test_phase4_surface.py` 20, plus the earlier 127), `compileall` clean, `tools/check_imports.py` 39 files
clean, `tools/gen_manifest.py --check` silent, `install.sh --dry-run` 27 files and nothing written. The
mandated matrix is `TESTING.md`: 15 categories, each with the file that carries it or an explicit `Gap`,
including the desktop half's missing DOM harness. Docs added: `API.md`, `SECURITY.md`, `TESTING.md`,
`TROUBLESHOOTING.md`, `CHANGELOG.md`; README's status, door census and gap list rewritten to match.

What was measured live, and only that: a read-only cron-door probe inside this machine's Hermes 1.0.2 install
reported `available: true` with `ensure_named_job` present and `agent_scheduling_allowed: false` from the
gateway's own interpreter, and `available: false` (`ModuleNotFoundError: No module named 'ruamel'`) from a
bare system `python3`. `ensure_named_job` was **not** called; no board was opened; the plugin's own database
was not touched, because running `/preflight` there would have created a directory in the live Hermes home.

What this tag does **not** claim: no write has ever been executed against a live board, so the first
end-to-end write proof is still ahead (the plan's post-release smoke test). No advisor UI exists — the
findings land in the queue the page already lists, and `/advisor`, `advisor_run` and `advisor_job` have no
button, because a control that has never been exercised in a browser is the dead UI § 17 and the working
rules below both forbid. No visual revision editor, no autonomy-mode toggle, no event retention.

## Roadmap after 0.4.0

The third brief (advanced orchestration / resource governance / token efficiency, recorded as AO.1–AO.31 and
AT.1–AT.18 in `REQUIREMENTS.md` § 11), the alpha brief (hierarchical adaptive planning, HP.1–HP.17 in § 12)
and the four synchronised views (V.1–V.6 in § 13) are recorded, **not started**. The order below follows the
brief's own § 26 and adjusts it to what actually exists:

| Wave | Content | Why here |
| --- | --- | --- |
| **0.4.x** | Small fixes only: whatever the live run exposes. No new subsystem. | the release just went live (0.4.0 on the gateway); let it prove itself first |
| **0.5** | The four hinges the goal names, then per-project link/search/export leftovers (38.2). | closes the gap between "project exists" and "project is a working container" |
| **0.6** | Execution modes: Standalone / Kanban / Automatic with a real capability probe (38.3, ADR first). | a mode choice that cannot be probed would be a lie; needs the capability read to exist |
| **0.7** | Settings surface + agent allowlist (38.4/38.5). | AO.1 and AO.4 need a settings home; building limits before the surface would mean two homes |
| **0.8** | Planning doors: define / validate / assign / import with real buttons; the internal board view (V.4). | the pane can already show a plan; this makes it authorable and readable as a board |
| **before 0.9** | Foundations the brief calls data-model decisions: AO.2 vocabulary, AO.6 `check_capacity` seam, AO.7 atomic reservations, AO.9 measured host delegation, AO.15 project brief, AO.31 host verification. | retro-fitting these later means touching every mutation; they are cheap now and expensive after |
| **0.9** | Intelligent orchestration: AO.1/3/4/5 limits, AO.8 wait states, AO.10/11 provider health without burn, AO.12/13 orchestrator-core skill + progressive modules, AO.14/16/17/18 intake, environment, delegation contract, roles, AO.21–24 compact communication + context packs, AO.26/27 adaptive delegation and monitoring, HP.1–HP.13. | the feature wave the brief describes; depends on the 0.9 foundations |
| **0.9.x** | Optimisation: AO.19/20 deterministic ops + batching, AO.25 token budget manager, AO.28 benchmark harness, HP.14 planning token discipline. | measured only after there is something to measure |
| **1.0** | **Re-scoped on 2026-12-15** — see *Release 1.0.0 — scope and work breakdown* below: the walkthrough a person takes, proven end to end, with real desktop E2E, concurrency and crash tests, docs and installer/update (38.33, HP.15). The AO rows that need host interfaces a plugin does not have moved to *after 1.0*. | the gate; nothing is called production-ready before these pass |
| **after 1.0** | AO.29 learning from finished projects, advanced adaptive token optimisation, further skills. | needs a body of finished projects before it can learn from them |

**Views (V.1–V.6), my recommendation — the user said he follows it:**

- Left, permanent (~280 px): the **Workflow** column, vertical, top-down — navigator *and* the "who with
  whom" answer. Selecting a node focuses it in the main area.
- Right, main area: **one switcher for the other three** — Breakdown (tree), Timeline (Gantt), Board. The
  Workflow gets no fourth tab there; it is already on the left, and duplicating it would spend a third of
  the width on the same drawing.
- The **inspector** moves into a drawer (bottom/side) that opens on selection, so the main view keeps its
  width. Two full columns beside a navigator leave no room for a timeline.
- Order: V.1 (exists) → V.4 internal board (same nodes, grouped — cheap) → V.2 breakdown (needs HP.1/HP.6)
  → V.3 timeline (needs HP.8). A timeline before estimates exist would print dates nobody computed.

## Release 1.0.0 — scope and work breakdown (decided 2026-12-15)

**What 1.0.0 promises** (the iteration brief's § 21 Definition of Done, plus Noa3's mockup of the next screen): a
person gives the orchestrator bot a task from the Orchestrator tab, the bot plans it into checkable steps, the
steps run on Hermes' Kanban across several bots, and the person can see — without a terminal, SQLite or hunting
through sessions — what was planned, what runs now and who does it, why something waits, what went wrong and
what the orchestrator did about it, when a decision is needed, how far the work really is, and whether the end
result was checked. Hermes Kanban stays the only scheduler (ARCHITECTURE.md § 9).

**What 1.0.0 does not promise**, and why (each stays a numbered row in REQUIREMENTS.md, moved to *after 1.0*):

| Row | Why not in 1.0 |
| --- | --- |
| 38.7/38.8/AO.10/AO.11 provider health, model router | Hermes owns provider choice and fallbacks; a plugin has no read of quotas or auth state to build on, and a router of our own would be a second one |
| AO.3–AO.7 subagent and credential-pool limits | needs a measured view of Hermes' delegation and credential pools (AO.9/AO.31) that the plugin API does not expose today |
| A4/AO.25 token and cost budgets | no token or cost telemetry reaches a plugin; declared budgets stay labelled *declared, not metered* |
| AO.21–AO.24 compact communication, context packs | changes how agents talk, needs the benchmark harness (AO.28) to prove it does not cost quality |
| 39.1 worktrees, 39.3 learning selection, 39.5/39.6 escalation and alternatives, 38.22 knowledge store | each is a subsystem; none is needed for the walkthrough above |
| HP.8 estimates and a Gantt of the future | no estimates exist that are not invented; the 1.0 timeline shows measured times only |
| 38.3 execution modes without Kanban | an ADR first; Kanban is the scheduler 1.0 is built on |
| 38.9 automatic model/agent/orchestrator fallback | builds on 38.7/38.8, which Hermes owns; 1.0's recovery is the advisor trying a stopped step again within the limits a person set (R10), and Needs Attention for everything else |
| 38.31 extensibility seams | the brief's own rule: a seam only where a real alternative exists; 1.0 has one implementation per area |

**Work breakdown** (status kept here as it changes; *done* means tested and in a commit):

| # | Package | Acceptance | Status |
| --- | --- | --- | --- |
| R1 | Correctness leftovers | A15: a card Hermes force-tripped reads as failed with its reason; `retry_step` and the advisor treat it like a parked card | done |
| R2 | Plan steps a person can read | a step carries `phase`, a plain `summary`, `acceptance` criteria and an `expected_result` (all optional, stored only when given, so old plans hash the same); the planning brief asks for them; the validator checks their shape | done |
| R3 | Project plan as phases | the right column groups steps by phase, numbered (1, 1.1 …), with done/running/waiting marks and progress per phase and in total | done |
| R4 | Canvas like the mockup | the orchestrator bot as the plan's first node (real: the planning session's state); step cards show bot, state, what the worker does now (real tool calls only), why a blocked card waits; review and recovery edges drawn apart | done |
| R5 | Inspector like the mockup | task, bot, **why this bot** (who chose it, its role, the allowed list), summary and acceptance, live activity with times, *Open live session*, **Send instruction** (a comment on the card) | done |
| R6 | Timeline and next action | measured times per step from the board (nothing for steps that did not run, no forecast); *Next action* derived from open items, the lifecycle and the steps that can run next | done |
| R7 | Header like the mockup | project · plan title, lifecycle state, autonomy mode, an *N need attention* pill that opens the list | done |
| R8 | Needs Attention answers § 12 | each item says which steps wait on it and what happens after the answer, beside problem, cause, what was tried, options and recommendation | done |
| R9 | Acceptance and closing report | a person records the verdict on the end result (accepted, or changes needed with a note) — a human statement, labelled so; completing shows a report built from records: goal, steps and who did them, times, recoveries, open items, verdict (A17, HP.15) | done |
| R10 | Limits a person can set | the autonomy panel edits the per-plan limits that are enforced (parallel cards, automatic retries per step, recoveries per plan), validated on the server | done |
| R11 | Release hygiene | no personal hosts, ports or paths in shipped files or tool defaults; README install and first steps for a stranger; LICENSE/notices; docs agree with the code | done |
| R12 | Release proof | all gates, harness, the five E2E specs, the real-model E2E (local Strata), clean Ubuntu VM and Windows 11 checks on the 1.0.0 package; version 1.0.0, tag, push, merge to main, installed in alpha | done, except the real-model E2E and the VMs' agent turns: on release day Strata was up with no model loaded (`/api/models` → `loaded: null`), and loading one is Noa3's call — run them when a local model is loaded |

## Working rules

- Code, comments and commit messages in English.
- Commit early and push often; the repo is the record of progress.
- Feature-detect every SDK call (`ctx.socket?.()`) so an older host degrades honestly.
- No dead UI. A control ships only when it changes real backend state.
- Mocks are for automated tests and must be labelled as mocks; they are never evidence of
  a working live integration.
- Never invent a Hermes API, never claim a passing test that did not run.
- Read a plugin's own `LICENSE` file before reusing anything from it; a `license:` field in a manifest is a
  claim, not a grant. No copyleft or unlicensed text enters this MIT tree — see `THIRD_PARTY_NOTICES.md`.
- Every payload carries `generated_at` and machine-readable failure reasons, and something renders them. A
  missing value is `n/a`; "unavailable" and "empty" are different strings; a failed refetch clears the data.
- No destructive or force git actions; no changes to the user's live workflows or config
  without a backup and explicit approval.
