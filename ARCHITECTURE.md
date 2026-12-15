# ARCHITECTURE — how Hermes Visual Orchestrator is built and what it refuses to do

Step 4 of [`PLAN.md`](PLAN.md). This document exists to make the expensive mistakes impossible before the first
line of step 5 is written: two schedulers racing, two owners of one entity, a UI that invents state, an autonomy
mode that bypasses an approval.

Inputs it is built from, in order of authority:

1. [`COMPATIBILITY.md`](COMPATIBILITY.md) — the frozen Hermes 1.0.2 surface. Nothing here contradicts it; where a
   Hermes fact matters, this file points at the section that carries the evidence.
2. [`PLUGIN_MINING.md`](PLUGIN_MINING.md) — patterns adopted (`P#`) and rejected (`R#`) from the four installed
   plugins, plus the licence gate.
3. [`IDEA.md`](IDEA.md) — what the product must do.

Every Hermes identifier used below is one that `COMPATIBILITY.md` verified. Where something is still unproven,
it is written as **probe** and carries the fallback this design already chose, so no open question can silently
become a runtime assumption.

---

## 1. The one sentence that decides most of this

**Hermes Kanban is the task engine; we are a policy and explanation layer above it.**

We create work, link it, unblock it and comment on it through the same agent tools a human's agent uses, and we
observe what the engine then does. We never become a second engine. `COMPATIBILITY.md` §
*Kanban access plan* and § *Hermes already owns orchestration primitives* are the evidence: the dispatcher runs
inside the gateway on a 60 s tick, machine-wide behind `kanban_home()/kanban/.dispatcher.lock`, and claims a
task with a single compare-and-set guarded by `claim_lock IS NULL` (`hermes_cli/kanban_db.py:2091,2097`), lease
TTL 15 min (`kanban_db.py:281`). A second writer of those columns does not "cooperate" with that — it races it.

## 2. Non-negotiable invariants

| # | Invariant | How it is enforced, not just asserted |
| --- | --- | --- |
| I1 | One writer per entity | § 4 ownership table; a table in our DB has exactly one named writer component; a review-visible grep gate rejects writes to an entity from any other module |
| I2 | We never write Kanban's control columns | No code path writes `tasks.status`, `claim_lock`, `claim_expires`, `worker_pid`; our SQLite has no mirror of them, only projections with a `seen_at` |
| I3 | No second scheduler | § 9: the advisor produces *readiness facts*, never dispatch calls. The native nudge is a user action in two of four modes |
| I4 | Every visible fact is traceable to a source | Each rendered value resolves to a Kanban read, a hook-observed event, or a probe result; `n/a` when absent, and honesty fields are rendered (P5/R: `hermes-monitor` proves producing them is not enough) |
| I5 | Autonomy never bypasses a Hermes approval | Our policy layer can only *narrow* what Hermes allows; approval hooks are observed, never answered on the user's behalf |
| I6 | Nothing on screen is a decoration | A control ships in the same commit as the backend mutation it triggers, or it does not ship |
| I7 | State survives the Desktop window, not our process | Durable state lives in `plugin_data_dir` SQLite and in Kanban; `spawn_task` work is best-effort and cancelled on unload (`plugins_context.py:264`); Unattended is a named cron job (`cron/plugin_api.py:68`) |
| I8 | Platform-independent, nothing personal | No host name, IP, absolute path, account or provider in code or docs; everything derives from `plugin_data_dir`, `kanban_home()`, profiles, and config |
| I9 | Reasoning is never reconstructed | `thinking.delta` / `reasoning.*` are never rendered as "what the agent is thinking"; we show tool calls, tool results, statuses, explicit reasons |

## 3. Process reality we design around

A plugin is not one program. Under Desktop, `register(ctx)` and `plugin_api.py` run in the same gateway
process, but they are two different loads with different powers (`COMPATIBILITY.md` § *Two doors, one process*).
The design keeps that boundary explicit instead of pretending the backend "has the context":

| Where | Handle | May do | Must not do |
| --- | --- | --- | --- |
| `__init__.py::register(ctx)` | `PluginContext` | `register_tool`, `register_rpc`, `register_hook`, `register_middleware`, `emit_to_session`, `spawn_task`, `on_unload`, `dispatch_tool`, cron door | Serve HTTP |
| `dashboard/plugin_api.py` | module-level `router` only | Read our SQLite, serve JSON, own a `@router.websocket` | Call `ctx.*` — it never receives a context (`NOT FOUND` in § *Two doors*) |
| Hook handlers | run in whatever process drove the work | Append to our event log; enqueue advisor work | Block the writer (Kanban tick hooks fire after the lock is released for a reason); mutate Kanban |
| Gateway RPC (`plugin.hermes-orchestrator.<name>`) | context present | Mutating operations that need `ctx.dispatch_tool` | — |

**Consequence (load-bearing):** the HTTP half is a **reader**; every **mutation** goes through a `register_rpc`
handler or the advisor loop, both of which hold a context. If the probe in `COMPATIBILITY.md` § *What the backend
audit closed* item 1 shows the context is absent from the router process — which the design already assumes —
nothing breaks, because we never wrote a mutation there.

Our plugin id is `hermes-orchestrator`: lowercase, hyphenated, ≤ 64 chars, because event names are validated
`plugin.<id>.<event>` and the id must be dot-free (`COMPATIBILITY.md` § *Four doors*). Tools are `orchestrator_*`
because the registry stores names verbatim and namespaces nothing (`tools/registry.py:778`).

## 4. Source of truth per entity, and the single writer

This is the table that stops double schedulers and double owners. It is repeated in code review for every new
table or route.

| Entity | Owner | Written by | Read by us through | We never |
| --- | --- | --- | --- | --- |
| Task record, status, dependencies (`task_links`), claims/leases, dispatch, runs | **Kanban DB** (`~/.hermes/kanban.db`, per-board under `~/.hermes/kanban/`) | Hermes dispatcher and workers | `kanban_list` / `kanban_show`, plus a read-only `mode=ro` view of the board DB for board-shaped queries | write control columns; import `hermes_cli.kanban_db*`; run a dispatcher; hold a connection open across a step (P3) |
| Kanban board/task *transitions* we observed | **Our event log** (append-only) | Hook handlers (`kanban_task_claimed`, `kanban_task_completed`, `kanban_task_blocked`, `on_kanban_worker_*`, `on_kanban_dispatch_tick`, `plugins.py:176,190`) | our routes, replay, graph projection | treat the log as the only truth — hooks give transitions, not state, so § 11 reconciliation re-reads |
| Workflow definition, revisions, node contracts, acceptance criteria | **Our SQLite** (`plugin_data_dir("hermes-orchestrator")/data.db`) | Workflow Store (single writer) | routes, advisor, graph | mutate Kanban implicitly from a definition edit |
| Attempt history, retry budgets, breaker state (ours, advisory) | Our SQLite | Attempt Recorder | advisor, Needs Attention, metrics | duplicate Kanban's `failure_limit` decision — we align to it (limit 2), we do not replace it |
| Autonomy mode, hard limits, per-action policy | Our SQLite | Policy Store (single writer, audited rows) | every mutation path, server-side | enforce policy by hiding a button (R: capability-gated power is backend-side) |
| Needs-Attention items | Our SQLite | Attention Engine | UI, replies route out via tools/comments | answer a Hermes approval on the user's behalf |
| Agent Registry | Derived, **never** a source of truth | Registry Builder (recomputed on probe) | assignment picker, advisor | assume a profile/tool/host exists because it was there last time (P8) |
| Layout coordinates | Deterministic layout engine (desktop half) | the engine only | SVG/DOM renderer | accept LLM-produced pixels or positions; the model emits graph intent, never geometry |
| UI preferences only | Desktop `storage` (localStorage) | UI | UI | put the event log or workflow state here (sync, app-global, no per-profile split, no quota) |

Every row obeys I1. Two SQLite writers coexist safely — the hook-side **appender** and the **store** — because
`plugin_db` gives us WAL with `foreign_keys=True` (`plugins/plugin_storage.py:37,46`) and the appender's
transactions are single-row inserts that never block a reader. Cross-process safety (gateway + a CLI process
firing hooks) comes from short transactions plus a `BEGIN IMMEDIATE` retry on `is_sqlite_lock_error`, never from
a long-lived connection.

## 5. Component map

Fifteen components, each with one job and one channel. Backend components live under `backend/` (mounted as
`dashboard/`), desktop ones under `desktop/`.

| # | Component | Half | Responsibility | Channel to the rest |
| --- | --- | --- | --- | --- |
| C1 | **Manifest & bootstrap** | both | `plugin.yaml` (v2, `requires_hermes`, `capabilities`, `provides_locales`) + `dashboard/manifest.json`; feature-detects and records a preflight report | `register(ctx)`, `hermes_fit_error` gate |
| C2 | **Preflight & Capability Probe** | backend + desktop | asserts each capability at `register()` time — `kanban` toolset present, `plugins.enabled` includes us, `ctx.socket?.()`, `ctx.onEvent`, WS-vs-poll viability, `kanban_list` shape — one row per capability, one-time owner alert (P8) | preflight table (our DB) → `/preflight` route → UI banner |
| C3 | **Workflow Store** | backend | versioned workflow definitions, node contracts, acceptance criteria | single-writer SQLite; RPC from UI |
| C4 | **Graph Validator & Reviser** | backend | pure function: definition + policy → validated revision or structured errors (§ 7) | called by C3 and the orchestrator tools |
| C5 | **Kanban Gateway Adapter** | backend | the only module allowed to touch Kanban: `dispatch_tool("kanban_*")` wrappers, read-only DB view, node↔task binding table | `ctx.dispatch_tool`, `sqlite3` + `read_only_db_uri` |
| C6 | **Event Log Writer** | backend (hook handlers) | normalise hook + tool + session events into the canonical record (§ 6) | append-only insert |
| C7 | **Reconciler** | backend | periodic + on-demand: re-read Kanban, diff against projection, heal drift (orphan node, unbound task, stale lease view), never mutate Kanban to "fix" a status | read-only view + C3 |
| C8 | **Advisor** (not a scheduler) | backend | decides readiness and next actions, proposes mutations, applies them only where the mode allows (§ 9) | C5, C3, C11 |
| C9 | **Attention Engine** | backend | blocker detection → items with evidence, options, recommendation; routes the user's answer back to the right task/session (§ 12) | event log + C5 |
| C10 | **Policy & Autonomy Store** | backend | mode per workflow, hard limits, per-action decision table, decision audit rows | consulted by every mutation path |
| C11 | **Orchestrator Tools** (`orchestrator_*`) | backend via `register_tool` | the agent-facing surface: propose/apply revisions, report status, ask for attention — schemas as JSON-Schema dicts, names self-prefixed | `ctx.register_tool` (`plugins_context.py:302`) |
| C12 | **Read API + Stream** | backend | `GET` routes (workflow, graph, events, attention, registry, preflight) + our `@router.websocket` fanout; degrades to polling with a staleness marker | `plugin_api.py` router |
| C13 | **Orchestrator Page (graph pane)** | desktop | workspace page: layered DAG from the deterministic layout engine, node/edge inspectors, `kanban.card.badges` for state on native cards | `register_rpc` + `rest` + `socket`/poll |
| C14 | **Live Session Inspector** | desktop | what a chosen agent is doing now: tool calls, tool results, statuses, explicit reasons, usage; poll fallback with explicit staleness | `ctx.onEvent`, session reads, C12 |
| C15 | **Replay & Timeline** | both | reconstruct past state from the log at time *t* without re-running anything; export | C12 read routes, C6 log |

Cross-cutting, not components: **i18n** — backend-served strings through `provides_locales` + an English
`FALLBACK` in the bundle (P12), one version constant generating both manifests (P11); **redaction** —
`agent.redact` on anything we persist or render from tool output; **installer** — manifest-listed file set,
`--dry-run`, `--print-home`, verify-after-copy (P14).

## 6. Event log: the schema that makes "what happened?" answerable

One table, append-only, no updates, no deletes except by explicit retention compaction that never drops the last
checkpoint.

```
event(
  id INTEGER PRIMARY KEY,            -- our monotonic cursor; the graph and UI page on this
  ts TEXT NOT NULL,                  -- ISO-8601 UTC, always rendered in the viewer's zone
  source TEXT NOT NULL,              -- hook | tool | session | cron | ui | reconciler
  source_ref TEXT,                   -- hook name / tool name / rpc id, verbatim
  workflow_id TEXT, node_id TEXT,
  kanban_task_id TEXT, run_id TEXT, board TEXT,
  session_id TEXT, profile TEXT, host TEXT,
  type TEXT NOT NULL,                -- orchestrator.task.claimed, orchestrator.graph.revised, …
  actor TEXT NOT NULL,               -- hermes-dispatcher | agent:<profile> | user | advisor
  reason TEXT,                       -- explicit, quoted from the source, never inferred
  payload TEXT NOT NULL,             -- JSON; redacted before insert
  honesty TEXT NOT NULL              -- JSON: {generated_at, evidence[], gaps[], confidence}
)
```

Rules:

- **Cursor, not clock.** Clients page by `id`; a reconnect says "give me everything after *n*". A gap is a
  `session.replay_gap`-style visible notice, never a silent hole (P4 fixed: our counter is a DB row id, so a
  gateway restart cannot reset it — the mined defect was an in-process counter).
- **Transition ≠ state.** Hook events prove a transition happened; the current state comes from C7's read.
  Every projection row carries `seen_at`, and the UI prints it.
- **Reasoning stays out.** `thinking.delta` / `reasoning.*` are not written and not rendered (I9). Tool calls,
  tool results, statuses, usage and explicit reasons are.
- **Retention.** Raw high-volume events (per-tool progress) compact after a configurable window into per-node
  rollups; state transitions, revisions, attention items and approvals are never compacted. Replay reconstructs
  from rollup + checkpoints.
- **Replay is pure** — *designed, not built; see § 17.* `GET /replay?at=<ts>` folds the log up to *t* and returns the same shape as `/graph`,
  plus `{"replay": true, "as_of": ts}`. It never calls a mutating tool; the route is registered read-only and a
  test asserts it holds no `dispatch_tool` reference.

## 7. DAG: node types, validation, versioned change

A workflow revision is an immutable, content-hashed document. Applying a change never edits history: the
Validator returns a **plan**, and the only writer applies it as a new revision with the observed results.

**Node types** (the spec's dynamic-workflow verbs, each with one Kanban mapping — nothing else is representable):

| Node type | Meaning | Kanban mapping |
| --- | --- | --- |
| `task` | one unit of work for one agent | one Kanban task |
| `split` | decompose a triage task into children | `kanban_create` children, or wrap `POST /tasks/{id}/decompose` where auto-decompose is on |
| `dependency` | ordering constraint | `task_links` parent/child via `kanban_link` / `kanban_unblock` |
| `parallel` | fan-out with a width | sibling tasks, distinct assignees |
| `merge` | join N siblings into one downstream task | child task linked to all N parents |
| `branch` | conditional next step | we create only the selected branch; the unselected one is *not created* (a UI-only conditional that exists in Kanban would be a fake) |
| `review` | quality gate before proceeding | `kanban_request_review` / `kanban_request_changes` |
| `recovery` | bounded repair work after a failure | child task created by the Advisor, flagged `recovery`, budget-limited |
| `barrier` | wait for external fact | task stays blocked until a comment/unblock arrives; we never fake completion |
| `terminal` | done / abandoned marker | projection only, no task |

**Validation** returns `{ok, errors[], warnings[], diff, estimated}` and refuses to be partial: an apply takes
the plan's content hash, and a stale hash is a conflict, not a warning.

| Rule | Check | Severity |
| --- | --- | --- |
| V1 | node ids unique; every edge endpoint exists | error |
| V2 | acyclic — iterative reachability, no recursion, depth cap; cycles reported as a band with the member ids | error |
| V3 | every non-`terminal` node has exactly one assignee candidate or `unassigned`, and `unassigned` is legal only in Manual | error / Manual-only |
| V4 | type legality: `merge` ≥ 2 parents, `branch` conditions mutually exclusive, `review` cannot be a leaf's child-less bypass when policy requires review | error |
| V5 | fan-out width, depth, total node count ≤ policy limits | error |
| V6 | assignee candidate exists in the **current** Registry probe, and its profile enables the tools the contract needs | error (P8: never assumed) |
| V7 | each node maps to at most one bound Kanban task; unbound nodes carry a create-intent with an idempotency key | error |
| V8 | a step waiting on a step that failed starts only if that step is tried again (states read from the board) | warning |
| V9 | nodes unreachable from any root | warning |
| V10 | titles ≤ Kanban limit; board exists and is the workflow's board | error |
| V11 | policy limits that the plan would exceed (parallelism, tokens, cost, retries, hosts, directories, network, git) | error |
| V12 | mode legality: the action set in § 10 permits this mutation right now, in this workflow, for this caller | error |
| V13 | estimated node count, fan-out and budget delta, computed by us from the plan | always shown; Hermes' own `POST /tasks/{id}/estimate` lives on Kanban's namespace-locked routes, which we cannot reach, so we never quote it as if we had |

**Crash-window honesty.** Creating Kanban tasks is not transactional with our DB. So an apply writes the intent
row first (`node_task_intent(node_id, op_id, deterministic_title, status=planned)`), then creates, then binds the
returned task id, and it leaves the marker comment `[hermes-orchestrator op=<op-id>]` on every task it creates.
On recovery the Reconciler looks for the binding; if it is missing it searches for the marker and binds instead
of creating a second task. A crash between create and marker can still leave one orphan task; the Reconciler
reports it as an attention item rather than pretending it cannot happen. This is the only duplicate-creation
risk we have, it is bounded to one task per crash, and the lease in Kanban is what guarantees no duplicate
*run*.

## 8. State machines

Two machines. The workflow machine is ours; the node machine is a **projection** of Kanban plus our contract.

**Workflow** — `draft → validated → running → paused → completed`, with `blocked` and `abandoned` reachable from
`running`/`paused`:

| From → To | Legal when |
| --- | --- |
| `draft → validated` | Validator returns no errors |
| `validated → running` | ≥ 1 node bound and applied; mode permits |
| `running → paused` | user action only; pausing writes nothing to Kanban — it stops the Advisor from acting (in-flight work keeps running, and the UI says exactly that) |
| `running ↔ blocked` | Attention Engine holds an open blocking item |
| `running → completed` | every non-skipped node terminal, per the Reconciler's read |
| `* → abandoned` | user action, with a confirmation listing bound tasks it will leave as-is |

**Node** — projection only, never a write:

| Our state | Derived from Kanban + our contract |
| --- | --- |
| `planned` | bound task not yet ready (deps open) or intent not applied |
| `ready` | Kanban says promotable (`ready`/`todo` with deps satisfied) |
| `running` | `status='running'` with a live `claim_lock`/`claim_expires` |
| `review` | review requested and not settled |
| `blocked` | `status='blocked'` or a live attention item we created |
| `done` | terminal success |
| `skipped` / `cancelled` / `failed` | our contract outcome for a node the user skipped, or Kanban failure signals |

Transitions are drawn as edges in the graph only when a log event explains them. `planned → running` with no
`claimed` event is a reconciliation artifact and is labelled `inferred from read`, in a different colour, with
`seen_at`. That distinction is the difference between a control centre and a decoration.

## 9. Why there is no second scheduler

This section is the reason the step exists.

**What Hermes already does** (`COMPATIBILITY.md` § *Kanban access plan*): in-gateway dispatcher, 60 s tick,
machine-wide `.dispatcher.lock`, non-blocking writer lock whose loser returns `skipped_locked` and writes
nothing, single-CAS claim, 15 min lease, heartbeat only while `running AND claim_lock=?`, `release_stale_claims`
that **extends** a live host-local worker instead of stealing it, deferred reclaim after a failed termination
"so no duplicate spawns beside it", and every TTL reclaim booked as a failed attempt against `failure_limit` 2.
The Kanban systemd unit is deprecated, and `--force` exists solely to stop two dispatchers racing.

**Therefore:**

1. We run no dispatch loop, no cron dispatch, no "kick" on our own timer. There is no code path that promotes a
   task, claims it, or spawns a worker (`kanban_create`/`kanban_link`/`kanban_unblock` make work *available*;
   only Hermes makes it *run*).
2. The Advisor's job is readiness and proposals: it reads the graph + Kanban projection + policy and produces
   either (a) an intent to create/link/unblock/comment, subject to the mode, or (b) an attention item. It never
   touches a lease.
3. The native nudge `POST /dispatch` is the user's button, not ours. It is offered in **Manual** and **Assisted**
   only, as an explicit "make the tick happen now" action, and its absence in Autonomous/Unattended is stated in
   the UI together with the 60 s expectation. Concurrent nudges are harmless by design (`skipped_locked`), which
   is why surfacing it is safe while owning it is not.
4. **Unattended** uses the one mechanism that survives the Desktop closing: a named cron job via
   `ensure_named_job(name="hermes-orchestrator-advisor", …)`, idempotent by name, whose prompt runs the Advisor
   sweep — readiness, attention escalation, reconciliation. It does not dispatch; the native tick does. Whether a
   plugin may schedule at all is a **probe** (`agent_scheduling_allowed()`); if it is refused, Unattended degrades
   honestly to "runs while the gateway is up, sweeps on tick" and says so in preflight. There is no prior art on
   this machine — no installed plugin uses the cron API (`PLUGIN_MINING.md`, open items).
5. Restart safety: after a gateway restart the Reconciler reads Kanban before the Advisor acts, so an
   already-running task is seen as running (live claim) and is never re-made ready. "Survive restarts" in
   `IDEA.md` is satisfied by that ordering plus the durable DB, not by a retry of our dispatch.

## 10. Autonomy modes as a decision table

Mode is per workflow, stored in C10, evaluated **server-side** on every mutation (I5, R: authorisation is never
a hidden button). One audit row per decision, including the denials.

| Action | Manual | Assisted | Autonomous | Unattended |
| --- | --- | --- | --- | --- |
| Read anything (graph, sessions, log, replay) | yes | yes | yes | yes |
| Create/edit a workflow definition locally | yes | yes | yes | no |
| Apply a validated revision to Kanban (create/link/unblock) | after explicit confirm | auto, then reported inline for veto | auto within limits | auto within limits |
| Assign / swap an agent | user picks | Advisor recommends, user confirms | auto if Registry probe confirms capability | auto if confirmed |
| Split / fan-out | confirm | confirm on width > 1 | auto ≤ policy fan-out | auto ≤ policy fan-out |
| Skip or cancel a node | yes | yes | only if policy lists it | never by default |
| Create `recovery` work | confirm | auto with report | auto within retry budget | auto within retry budget |
| Nudge `POST /dispatch` | yes | yes | no | no |
| Git / worktree actions (`session_worktree`) | yes with path preview | with path preview | only if policy allows, pinned to workflow workspace | never by default |
| Network use beyond policy allowlist | no | no | no | no |
| Answer a Hermes approval prompt | never | never | never | never |
| Start a new session/agent | confirm | auto | auto ≤ max agents | auto ≤ max agents |
| Hand off inside a workflow (`kanban_comment` / `_link` / `_request_review` / `_unblock`) | after explicit confirm of the target task *and* the text | Advisor proposes, user confirms before anything is written | auto only inside the workflow the node is bound to; an unbound task is refused | same as Autonomous |
| Reply to a Needs Attention item | allowed, and only routed to the task that raised it | same | same | same |
| Pause / resume this workflow's control plane | yes, with the scope acknowledged | yes, same tick | yes, same tick | yes, same tick |

Three things those last rows encode, and they are enforced in `policy._decide` rather than in the UI:

* **The door is part of the decision.** `unmet_requires` knows two doors. `explicit_user_confirmation` and
  `user_choice` can only ever be satisfied through `ui` — a click on a button that stated the effect. Through the
  `tool` door (`orchestrator_handoff`, called by a model) the same requirement is unreachable by construction, so a
  model cannot confirm on the user's behalf: the honest result there is a refusal naming the unmet requirement, not
  a silent pass.
* **The Advisor never writes.** `orchestrator_advisor` is denied on every row above. It is a scheduled reader whose
  output is a recommendation and an attention item; giving it the handoff door would put an unattended writer on
  someone else's task.
* **Pause is the human's switch.** `orchestrator_pause` is refused for `agent` *and* `advisor` callers: neither may
  pause the machinery it is itself subject to (§ 9). It writes exactly one column, our own `workflow.status`, and the
  acknowledgement the button requires is the sentence that already-ready Kanban tasks keep being dispatched — the
  host's dispatcher is not ours to stop.

Hard limits (all enforced in C10, none advisory): max agents, max parallel nodes, max wall-clock per node and per
workflow, token and cost budgets per node and workflow, retry budget, allowed models, allowed providers, allowed
toolsets, allowed hosts, allowed directories, network allowlist, git actions. A plan that would exceed one is a
V11 validation error before anything runs; a run that crosses one mid-flight raises an attention item and stops
further Advisor actions for that workflow (it cannot un-run what Hermes already dispatched — saying that is the
honest behaviour).

**Escalation ladder.** Budget available → act. Budget exhausted or evidence ambiguous → attention item with
options and a recommendation. Mode does not permit → attention item that names the mode and the exact setting
that would allow it. Hermes approval pending → we surface it and wait; we never answer it (I5).

**Token efficiency is a limit, not a feature.** The Advisor reads projections and event deltas, never whole
transcripts; re-planning requires a validation diff, not a re-read of the world; the graph pane subscribes to
deltas by cursor instead of re-fetching the workflow; polling intervals drop to a slow idle rate when no viewer
is attached. Every Advisor sweep logs its own cost into `honesty`, so the cost of the control plane is visible
next to the cost of the work.

## 11. Blocker detection and bounded self-healing

Detectors are pure reads over the log plus the reconciled projection; each emits evidence, not conclusions.

| Detector | Trigger | Evidence we show | Bounded response |
| --- | --- | --- | --- |
| Stalled run | `running` with lease expiring and no tool activity | last tool event age, lease `claim_expires` | alert only — `release_stale_claims` is Hermes' job, and it extends live workers deliberately |
| Blocked too long | `status='blocked'` past policy window | blocker task/agent/message quote | attention item; unblock only via `kanban_unblock` where mode allows |
| Failed attempt | Kanban failure signals | attempt rows, error quote | `recovery` child within retry budget, aligned to `failure_limit` 2 so we do not fight the native breaker |
| Unbound node / orphan task | Reconciler diff | node id, op id, marker presence | re-bind if marker found; else attention item |
| Contract unmet | terminal but acceptance criteria unevidenced | criteria list vs tool results | `review` request, never a silent pass |
| Policy breach | limit crossed mid-flight | which limit, observed value | stop further Advisor actions, raise attention |
| Silent degradation | probe failed (push unavailable, toolset off) | preflight row | route to the fallback and name it in the UI (R: never show a healthy page on a degraded path) |

Self-healing is bounded by design: at most one automatic recovery attempt per node per cause class, a global
per-workflow budget, and a hard stop into Needs Attention. Unbounded retry loops against a dispatcher we do not
own is precisely the failure this document exists to prevent.

## 12. Needs Attention centre

An item is `{id, workflow, node, task, session, problem, observed_cause, tried[], options[], recommendation,
mode_context, created_at, resolved_at, resolution}`. Replies route back through C5 (`kanban_comment` on the task,
`clarify`/approval **surfacing** on the session), and the answer never mutates Kanban state the dispatcher owns.
Duplicates are merged on `(node, cause-class)`. Resolving an item writes an event, so the timeline shows when the
human answered and what they chose.

## 13. Live Session Inspector, per variant

Push is a genuine, measured variable here, not a preference: `ctx.socket()` returns null against OAuth/remote
gateways, `broadcast_plugin_event` is a logged no-op in a process with no Desktop client, and hosted isolation
buffers proxied responses so our own websocket does not work at all (`COMPATIBILITY.md` § *What the host already
gates…*, § *What the backend audit closed*).

| Channel | Standalone (Desktop) | `hermes gateway run` (headless) | Distributed/Hybrid remote | Hosted isolation |
| --- | --- | --- | --- | --- |
| `plugin.<id>.<event>` push | yes (per-session viewers; reconnect replays) | no (logged no-op) | per-gateway | session events only |
| Our `@router.websocket` | yes | yes (own process, own router) | per-gateway | **no** — proxy buffers |
| Polling with `generated_at` + staleness badge | fallback | **default** | default until a probe succeeds | **only option** |

The rule: **poll is the default; push is an earned upgrade per variant.** Each probe result is a preflight row,
and the badge says which channel fed the view. Reasoning streams are never rendered as thoughts (I9).

What the Desktop pane implements, after checking each channel against the host rather than against hope
(`COMPATIBILITY.md` § *Push, stated exactly*):

| What the pane shows | Channel it actually uses | Why that and not push |
| --- | --- | --- |
| Workflows, graph, projection, node inspector, event log | cursor polling of **our own** `/events` (`after=<id>`), one read in flight at a time | our log is append-only, so a cursor is exact; the badge prints the live cursor and the poll interval |
| Board, import preview, agents | one `/board` / `/agents` read per user action plus the same poll tick | both degrade to 503 with `gaps` when the host module is absent (§ 14) — a poll that answers "unknown" beats a socket that answers nothing |
| Live + stored sessions | `host.request('session.list' / 'session.active_list')`, refetched on `sessions.changed` | that event is a refetch signal with no diff; `session.list` also denies sub-agent and kanban sources, so it is badged as *not* the worker list |
| Any graph push | **not built** | no `kanban.*` event exists, and `ctx.socket` is inbound-only (`contrib/plugin.ts:159` → `api/plugins.ts:284-288`) and would need a `@router.websocket` we do not mount |

An empty table is a rendered result, never a spinner pretending to be data: a host read that threw shows
the host's own message, and a degraded backend route shows its `gaps`. That is I5 ("no data" is a value)
applied to the UI, and it is why the pane has no loading skeletons.

## 14. Deployment variants

Same core, different reach. Nothing in Standalone requires a service that Distributed adds.

| Concern | Standalone | Distributed | Hybrid |
| --- | --- | --- | --- |
| Kanban | local `~/.hermes/kanban.db` | orchestrator-local board; workers pull/admit their own claims | same |
| Agent Registry | local profiles (probe) | local + declared remote workers, each probed | dynamic mix, probe per entry |
| Remote execution | n/a | `profiles_run_elsewhere` (`run_elsewhere`, `mark_profile_run_elsewhere`), allow-listed — **probe**: verified present, behaviour unmeasured | same, per-agent |
| Event log | one DB | orchestrator DB stays authoritative; remote workers push deltas through their own plugin instance, merged by cursor | same |
| Push vs poll | measured | measured per gateway | measured per gateway |
| Install | catalog or `install.sh` | same, plus one install per worker host | same |

Distributed is an extension, never a prerequisite (`IDEA.md` § *Deployment variants*): a component may not
require a remote worker to render its Standalone behaviour, and CI runs the Standalone slice on one machine.

## 15. Concurrency, lifetimes, reload safety

- The desktop loader hot-reloads per file and disposes prior registrations, with a 5 s disk poll; module-scope
  state stays ours. Therefore: no module-level mutable singletons that assume a single load, no un-disposed timer,
  everything registered gets a dispose path (`on_unload`).
- `spawn_task` work is cancelled on unload — so durable obligations are either Kanban tasks or cron jobs, never
  our coroutine.
- The Advisor runs as one in-process loop guarded by our own advisory lock in `plugin_data_dir` (P7: one
  coordinator owns the writes), so a second gateway process cannot double-apply revisions. This lock guards *our*
  writes only; it is not a dispatch lock and never named like one.
- Kanban reads: `sqlite3.connect(f"file:{path}?mode=ro", uri=True)` — `hermes_state.read_only_db_uri`
  exists upstream but is a deprecation-aliased wrapper, and `mode=ro` is the guarantee we actually need,
  `resolve(strict=True)`, `is_relative_to()` containment, name regex, `[]` on any error, one dedicated reader thread, never trigger first-time init from a read path, honour `HERMES_KANBAN_DB`
  (P3, P6, R: never a private `_INITIALIZED_PATHS`).
- Graph layout runs in a worker-ish path off the main loop with a deterministic seed; identical input yields
  byte-identical coordinates, which is what makes replay and screenshot tests meaningful.

## 16. Security boundary, stated once

Three host layers already stand in front of our routes — dashboard session token on every non-public `/api/`
path, per-request consent/enablement, profile/secret scope, plus a websocket gate that can refuse before our
handler exists — and none of it is per-user authorisation: the credential means "the local dashboard principal, in
a profile where this plugin is enabled" (`COMPATIBILITY.md`, rewritten in step 3). Above it, our own policy layer
decides *what* (§ 10). In addition: secrets through `agent.secret_scope`, never the data dir; `agent.redact`
before persisting tool output; `tools.url_safety.create_ssrf_safe_client` for any outbound URL; `agent.file_safety`
plus directory allowlist for workspace work; no `CORS ["*"]` (R); no loopback-equals-trusted shortcut (R);
canary secrets asserted absent from payloads and captured stdout in tests (P10).

## 17. Explicitly not built

The list a reviewer checks a diff against:

- No dispatcher, no dispatch loop, no lease writer, no `claim_*`/`worker_pid`/`tasks.status` write.
- No parallel task-status table; our DB holds contracts, attempts, policies, events — never a competing truth.
- No `hermes_cli.kanban_db*` import, no source patches, no `.pth`/`sys.meta_path` tricks, no monkeypatching of
  third-party libraries (R).
- No LLM-generated coordinates, no React Flow/elkjs/dagre (not in the host, unimportable): our own deterministic
  layered engine, re-implemented from the description in `PLUGIN_MINING.md` P9, GPL code never read as text.
- No vendor directory. No copyleft or unlicensed text (`THIRD_PARTY_NOTICES.md`).
- No feature whose backend is absent, no honesty field that nothing renders (R). The converse is equally
  forbidden: a backend with no door is unreachable, and an unreachable feature is still a fake feature.
- No replay mode and no `GET /replay` (§ 6 designs it): the log holds what a fold-up needs, but the fold-up
  and its snapshot format do not exist, so nothing here claims a timeline scrubber.
- No reconstruction of chain-of-thought, no rendering of `thinking.delta`/`reasoning.*` as thoughts.
- No answer to a Hermes approval on the user's behalf.

## 18. Open questions carried into step 5, each with its chosen fallback

| Probe | If it fails, the design already says |
| --- | --- |
| Is the `PluginContext` populated in the router process? | Mutations live in `register_rpc` handlers anyway (§ 3) — no change needed |
| Does the profile enable the `kanban` toolset? (`toolsets.py:731`, default OFF) | Preflight row + banner with the exact config line; mutation controls disabled server-side, reads still work |
| Does `kanban_list`/`kanban_show` return the parent/child graph, and what are the list limits? | Read-only DB view for board shape; paging with explicit cursor; never claim completeness |
| Push reach per variant (`broadcast_plugin_event`, our WS, hosted isolation) | Poll is the default; per-variant probe rows |
| May a plugin schedule a cron job at all? (`agent_scheduling_allowed()`) | Unattended degrades to gateway-lifetime sweeps and says so |
| `run_elsewhere` behaviour for Distributed workers | Distributed stays opt-in; Standalone is complete without it |
| Real `base_version` so `requires_hermes` states a true floor | Assert capability at `register()`, not the floor (P8); `scripts/compat-check.sh` records it on a live host |
| `plugin.card` as a notification path | Our own attention surface is primary; `plugin.card` is an optional addition |

## 19. Load-bearing decisions, one line each

1. Kanban owns tasks, deps, leases, dispatch; we own contracts, revisions, attempts, policies, the event log.
2. Mutations go through `ctx.dispatch_tool` on the `kanban` agent toolset, from a process that holds a context.
3. Log is written by hook handlers (in-process, post-commit), read by our routes; the HTTP half is a reader.
4. No second scheduler: advisor proposes readiness, Hermes dispatches, the nudge is the user's button in two modes.
5. Unattended = one named cron advisor job, and the UI states what it does and does not do.
6. Autonomy is a server-side decision table with hard limits and audit rows; approvals are never answered.
7. Graph revisions are immutable; apply is a validated, idempotency-keyed plan with a visible crash-window risk.
8. Node state is a labelled projection with `seen_at`, and inferred transitions look inferred.
9. Poll is the default channel; push is earned per variant by probe.
10. Layout is deterministic code; the model never emits pixels.

---

Next: step 5 scaffolds exactly these components — `backend/` + `desktop/` build, `plugin.yaml` +
`dashboard/manifest.json` from one version constant, migrations for the tables in § 4 and § 6,
`install.sh --dry-run`, and the CI gates that enforce I1–I9 mechanically.
