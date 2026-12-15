# API — every door this plugin opens, and what each one refuses

Generated-by-hand from the code: the tables below are the declared surface in
`backend/orchestrator/api.py` (`ROUTES`), `backend/orchestrator/rpc.py` (`RPC_METHODS`) and
`backend/orchestrator/tools.py` (`TOOLS`). `tests/test_package.py` and
`tests/test_phase4_surface.py::test_declared_names_have_handlers_behind_them` fail if a name is
documented, declared or registered without the others, so this file cannot drift silently.

Identity: plugin id `hermes-orchestrator`, version `0.1.0` (`backend/orchestrator/version.py` is the
single source; `plugin.yaml` and the manifest are generated from it). HTTP mount prefix
`/api/plugins/hermes-orchestrator` — chosen by the host, which includes our router at that prefix
(`hermes_cli/web_server_dashboard.py:1478`). RPC wire names are `plugin.hermes-orchestrator.<name>`
because the host forces the namespace (`hermes_cli/plugin_rpc.py:18`). No port, no socket, no host
address is ever ours.

## Response contract

Every builder returns a JSON object with at least:

| Key | Meaning |
| --- | --- |
| `ok` | `true`/`false`. A `false` always carries `error` and usually `gaps` |
| `plugin_version` | So a stale pane cannot be mistaken for a current backend |
| `gaps` | What this answer could not establish, in plain sentences |
| `honesty` | `{evidence, gaps, confidence}` — `confidence` is `observed`, `read` or `inferred` |
| `writes` | On read models: literally what the call did not write, so the docs cannot oversell a GET |

A route marked *degradable* answers **503** with `gaps` when a host read it depends on is unavailable.
It does not answer 200 with an empty picture — an empty list that means "I could not look" is the most
convincing lie an orchestrator can tell.

## HTTP — read-only, by design rather than by phase

| Method | Path | Params | Answers |
| --- | --- | --- | --- |
| GET | `/health` | — | Liveness and version; opens no database |
| GET | `/status` | `workflow_id`, `preflight` | All workflows (or one): mode, event totals, a fresh read of the bound Kanban tasks |
| GET | `/events` | `after`, `limit`, `workflow_id`, `types` | One page of the append-only event log plus the cursor to continue from |
| GET | `/preflight` | — | Capability probe with evidence and fallbacks; nothing claimed that was not run |
| GET | `/workflows` | — | Same read model as `/status` without the per-workflow detail |
| GET | `/workflows/{workflow_id}` | — | Head revision, graph, stored policy, projection, and the agent choices: `assignments.active` (each marked `current` when it still speaks for the head revision) and `assignments.superseded`. `why_agent`: per work node `{assignee, source (choice|plan|none), chosen_by, chosen_at, revision, door, role, allowed, allowed_list}` — only stored facts. Plus `progress` (as in `/status`) and `verification`: one entry per bound task — `board_status`, `block_kind` (the host's word for which kind of stopped), `derived_state`, `assignee`, `completed_at` (ISO, with `completed_at_raw` untouched as the board gave it), `workspace_kind`, `branch_name` and a `where_to_check` sentence — built from a fresh board read of `columns_read` only, with `columns_never_read` naming the columns this plugin does not read (`body`, `result`, `workspace_path`, `tenant`, `claim_lock`). The end of a run is answered with a pointer, not with the worker's output (§ 2) |
| GET | `/workflows/{workflow_id}/validate` | `caller` | Re-validate the head revision with live probes, answering two questions in one body: `ok` is the **plan** (rules V1–V15; V14 is the allowed-agents list, V15 an independent review), `policy.would_allow_apply` is the **moment** (mode, limits, and what a person still owes). `caller` names whose permission is being *asked about*; it grants nothing. **400** on an unknown `caller` or a missing id, **404** when the workflow or its revision is missing, **422** when the graph is invalid, **503** when our own database cannot be read |
| GET | `/workflows/{workflow_id}/runs` | — | Every attempt the board recorded for the plan's bound cards (Hermes' `task_runs`): node, card, attempt number, status, outcome, began and ended (readable and raw epoch seconds), ordered by when it began; at most 20 attempts per card; no pid, summary, error or metadata. What the replay folds, because our hooks never see the dispatcher's cards. **404** for an unknown plan |
| GET | `/workflows/{workflow_id}/report` | — | The closing report (HP.15), from records only: `title`, `revision`, `status`, `project {id, name, goal}`, `steps[]` (`node_id`, `title`, `phase`, `assignee`, `acceptance`, `expected_result`, `kanban_task_id`, `state`, `started_at`, `completed_at` from one read-only board read), `done`/`total`, `recoveries` (performed), `open_items`, `verdict` (the latest, or null) and `basis`. The workers' own output is not read |
| GET | `/workflows/{workflow_id}/revisions` | `limit` | The plan's revisions, newest first: the reason each was stored with, what it changed against the previous one (nodes added, removed, changed with the field names; edges), and its impact — changed or removed nodes that already have a card, which a revision never alters. **404** for an unknown plan |
| GET | `/workflows/{workflow_id}/dry-run` | — | What a start would do — tasks, waves, agents, permissions, bottlenecks, risks — computed without writing anything |
| GET | `/agents` | — | Host profiles as capability, board assignees as presence (degradable) |
| GET | `/projects` | `include_archived` | Projects with their plan counts and progress; archived ones only when asked for. The board is read once per call, not once per project |
| GET | `/projects/{project_id}/export` | — | One project as a file: its settings and every revision of every plan. No Kanban bindings, no autonomy, no events; the document lists what it leaves out (`not_included`). **404** for an unknown project |
| GET | `/settings` | `project_id` | Every orchestrator setting with its effective value and where it came from (built-in, global, project) |
| GET | `/worker-trail` | `task_id` or `task_ids`, `board` | Running cards' recent tool calls — names, running or done, duration; never arguments or results — read-only from each worker profile's session store. Several cards, one board read |
| GET | `/templates` | — | Workflow templates: four built in, then your own (one JSON file each in `templates/` of the data folder), each with its graph; an unreadable file is named in `gaps` |
| GET | `/diagnostics` | — | A redacted support bundle: versions, data size and row counts, every probe, the newest problem events, copies kept before migrations. No plans, prompts, payloads, tickets or keys; the home folder as `~` |
| GET | `/board` | `board`, `status`, `assignee`, `limit`, `preview` | Read-only Kanban page plus what an import would validate into (degradable) |
| GET | `/policy` | `mode` | The autonomy table as the engine enforces it, plus stored policies |
| GET | `/attention` | `workflow_id`, `state`, `limit` | Needs Attention items, each with a live read of the task it points at Each item also carries `waiting_steps` (`[{node_id, title}]`: its step and every unfinished step after it) and `after_answer` (`reply_resumes`, `retry_or_change`, `unblock_or_change`, `fix_plan`, `recreate`, `check_board`, `decide`) Since 1.0.2 it also returns `questions`: cards of a plan that the board shows blocked as `needs_input` with no open item yet — a worker asking a person — read from the board on every read (no advisor run needed, nothing written), with the worker's own words when its blocked hook reached this plugin; `totals.questions` counts them, and `/status` adds `attention.questions` per plan and `attention_totals.questions`. |
| GET | `/drift` | `workflow_id`, `board` | Plan-vs-board drift. **404** for an unknown workflow id, **503** when a board or our own database cannot be read (degradable) |
| GET | `/advisor` | `workflow_id`, `limit` | Last sweep with its cost, open items by cause class, spent recovery budget, and whether the host's cron door exists (degradable) |

There is no POST/PUT/DELETE route, and that is a decision, not a missing phase. Mutations belong to
`ctx.register_rpc`: it is the channel the desktop actually uses, the one whose `session_id` we can audit,
and the only door the host documents for a plugin acting on a user's behalf. A mutation route here would
be a second write surface behind authentication we do not control and without the click that `confirmed`
stands for (`ARCHITECTURE.md` § 3, § 16).

## Plugin RPC — `plugin.hermes-orchestrator.<name>`

Handlers are called as `handler(params, *, session_id, **kwargs)` and must return JSON.

| Name | Kind | Params | Notes |
| --- | --- | --- | --- |
| `status` | read | `workflow_id?`, `include_preflight?` | Same builder as `GET /status`. Each workflow carries a `progress` block derived from the projection the last sweep wrote — `projected_nodes`, `states`, `done`, `all_done`, `cancelled_or_failed`, `seen_at`, `basis` — because `status` is a **control** state and nothing sets it to `completed` (REQUIREMENTS.md A16). `project`: `{id, name}` of the project the plan belongs to, or null. And `lifecycle`: `{state, stored, derived, reason}` — the state a person should see, from the stored control state and this read (`reviewing` when every step's card is done and the result awaits acceptance, `blocked`, `failed`, `waiting`, `running`; a decision such as `paused` or `completed` is never overridden — `lifecycle.py`). Second resolution: two sweeps inside one second share a `seen_at` |
| `events` | read | `after`, `limit`, `workflow_id?`, `types?` | Cursor is ours, not the board's |
| `preflight` | read | `persist?` | Capability probe. Over HTTP it never persists; over RPC the snapshot may be stored (`persist`, default true), because that is the mutation-capable door |
| `validate_revision` | read | `workflow_id`, `caller?` | The report `GET /workflows/{id}/validate` gives, byte for byte, plus one audit row: asking *"may this be applied now"* through a door an actor chose is worth recording (I5), and a policy question that leaves no trace is how a refusal gets rehearsed and then denied |
| `define_workflow` | **write (ours only)** | `key`, `graph`, `title?`, `board?`, `base_revision?`, `note?`, `confirmed?` | Creates the workflow on its first call and a new revision after that. Writes our rows and nothing else: no task is created, linked or commented on, so no confirmation is required to *store* a plan — applying it is `create_tasks`. Refusals: a graph the Validator rejects stores nothing and returns the findings; a graph identical to the head stores nothing and says `unchanged`; a `base_revision` that is no longer the head is refused instead of overwriting; moving an existing workflow to another board is refused; Unattended mode refuses outright; a `board` the host has never created is refused by V10 with the command that fixes it (when the board list cannot be read, the board is stored and the answer says it was never verified) |
| `assign_agent` | **write (ours only)** | `workflow_id`, `node_id`, `assignee`, `confirmed` (literal `true`), `expected_revision?`, `reason?` | Records that the person on the page chose this agent for that node, against the revision they looked at: `expected_revision` is refused once the plan moved, and the write re-reads the head and the binding inside its own transaction, so a choice checked on revision 3 is never stored against revision 4. One row in `assignment_choice` plus one event — no Kanban call. Refused for a node already bound to a task (Hermes fixes the assignee at creation and has no re-assign tool; the person changes it on the board), for a control node, for a completed or abandoned workflow, and for an unknown agent once the workflow is Unattended (P8). A tool door is refused too — Manual's requirement is `user_choice` — which is why there is deliberately **no** `orchestrator_assign_agent` tool rather than a door that can only ever answer *denied* |
| `import_board` | **write (ours only)** | `board?`, `title?`, `status?`, `assignee?`, `limit?`, `add_terminal?`, `confirmed` | Commits the import the pane previews: tasks are read with the allow-listed read path and become nodes plus bindings in **our** tables. `confirmed` is required by the handler even though the policy row would allow it — turning someone's board into "the plan" has to have been said out loud. Idempotent per board key: the same board again is a new revision, never a second workflow |
| `create_tasks` | **write** | `workflow_id`, `confirmed` | Creates the Kanban tasks a validated revision describes, for nodes that have none. Refuses in Manual mode without `confirmed`; refuses to create anything when the validator reports an error — including a workflow board the host does not have, checked against the host's own board list rather than the one this call is about to use; replay-safe per idempotency key Since 1.0.2 it creates cards, in flow order, only while no more of the plan's unfinished cards could run at the same time than *Cards at once* (`max_parallel_tasks`) allows — the largest set of them with no dependency between them; the rest come back in `skipped` with `limit: "max_parallel_tasks"`, decided again inside the node's reservation so two starts cannot both take the last place. |
| `handoff` | **write** | `workflow_id`, `verb` (`comment`/`link`/`review`/`unblock`), `node_id` or `kanban_task_id`, payload, `confirmed` | Only ever against a task bound to this workflow; the four verbs are the four the host actually offers. Each call is its own intent: the same verb with the same text a second time is written a second time (since 1.0.1); only a call whose claim is still in flight is refused, and a dead attempt is checked against the board before a comment is posted again |
| `attention_reply` | **write** | `attention_id`, `text`, `resolve?`, `confirmed` — or `workflow_id`, `node_id`, `text`, `confirmed` for a worker's question | Posts a `kanban_comment` on the exact task that raised the item. Needs a task-bound item and a live host tool. Since 1.0.2: when the card is blocked as `needs_input` (its worker asked a person), a person's confirmed answer also lets it continue (`kanban_unblock`; not a recovery) — Hermes keeps such a card blocked until a human releases it; an agent's answer stays a comment. With `workflow_id`/`node_id` it answers a question from `GET /attention` `questions` (no item yet): the question is recorded as an item first, nothing is written when the card no longer asks |
| `pause` | **write** | `workflow_id`, `paused`, `reason?`, `confirmed` | Ours only: it stops *this plugin* from taking its next step — both Kanban doors, `create_tasks` and `handoff`, refuse with *"the workflow is paused"* before any Kanban call; ready tasks keep being dispatched by Hermes. Resuming restores the status the pause recorded (`orchestrator.control.paused` → `from_status`); with no readable pause record it falls back to `running` if the workflow ever created a card and `draft` if it never did, and says which in `effect.restore_note` |
| `read` | read | `path` (with its query string) | Any GET route above through JSON-RPC (`host.requestProfile`), so the pane reaches the chosen orchestrator bot from another bot's chat. Reads only: a path that is not a GET route is refused |
| `policy_set` | **write (ours only)** | `workflow_id`, `mode`, `limits?`, `confirmed` | Change a plan's autonomy (Manual / Assisted / Autonomous) and limits. Audited with the mode it came from; unreachable for an agent tool or the advisor `limits` changes only the limits it names (merged into the stored ones; a mode change alone keeps them) and only those in `policy.SETTABLE_LIMITS`, as whole numbers within their bounds — anything else is refused with nothing written. `GET /policy` lists them as `settable` (`key`, `min`, `max`, `default`); `/status` carries each plan's `policy.limits` |
| `retry_step` | **write (Kanban, one tool)** | `workflow_id`, `node_id`, `confirmed` | Try a step again whose card Hermes' failure breaker parked: `kanban_unblock` (Hermes resets the failure counter, the dispatcher tries again). Only a `blocked` card without a block kind or with `transient`; a card that is ready, running, done or waits for an answer, another card or a capability is refused with the reason. A person's confirmed click is always allowed; counted as a recovery (`attempt.recovery = 1`), resolves the step's open failure item, audited as `orchestrator.recovery.retried`; one op key per recovery, so a repeated click cannot unblock twice |
| `backup_now` | **write (ours only)** | `confirmed` | Copy the plugin database into `backups/` next to it (SQLite online backup, consistent while the gateway writes) as `<db>-manual-<UTC time>.db`; the newest five are kept, copies taken before migrations are never touched; audited as `backup.created`. Restoring: README |
| `template_save` | **write (ours only)** | `name`, `workflow_id` or `graph`, `description?`, `confirmed` | Save a plan's head graph (or a graph) as a template file; the graph passes the Validator (without the registry check — a template names roles); written atomically; audited as `template.saved` |
| `template_delete` | **write (ours only)** | `template_id`, `confirmed` | Delete one of your own templates; built-in ones cannot be deleted; audited as `template.deleted` |
| `pause_all` | **write (ours only)** | `paused`, `confirmed` | The emergency stop: `true` pauses every open plan at once, `false` resumes exactly the plans it paused, each to its recorded status — a plan a person paused on purpose stays paused. It says what it does not stop: ready cards and a worker's current turn |
| `workflow_complete` | **write (ours only)** | `workflow_id`, `reason?`, `confirmed` | Mark a plan completed; the answer names bound cards the last board read still shows unfinished |
| `record_verdict` | **write (ours only)** | `workflow_id`, `verdict` (`accepted`/`changes_needed`), `note` (required for changes), `confirmed` (literal `true`) | A person's verdict on the end result, stored as a human statement about the head revision (`acceptance` table, event `orchestrator.verdict.recorded`); the latest counts, earlier ones stay as `verdict_history` in the detail read. No agent tool: an agent accepting its own work would be no check. `workflow_complete` now also returns `effect.report` (the closing report) |
| `project_create` | **write (ours only)** | `name`, `goal?`, `description?`, `repo_path?`, `confirmed` | Open a project — our own row; no board, file or profile is touched |
| `project_rename` | **write (ours only)** | `project_id`, `name`, `confirmed` | Rename a project |
| `project_archive` | **write (ours only)** | `project_id`, `reason?`, `confirmed` | Take a project out of the list; nothing is deleted |
| `project_restore` | **write (ours only)** | `project_id`, `confirmed` | Bring an archived project back |
| `project_delete` | **write (ours only)** | `project_id`, `intent` = `"delete"`, `confirmed` | Delete a project and its links only; the plans survive and come back as `kept_workflows` |
| `project_link` | **write (ours only)** | `project_id`, `workflow_id`, `confirmed` | Put a plan into a project; idempotent |
| `project_unlink` | **write (ours only)** | `project_id`, `workflow_id`, `confirmed` | Take a plan out of a project; the plan is untouched |
| `project_duplicate` | **write (ours only)** | `project_id`, `name?`, `confirmed` | A copy of a project and its plans — the import of its own export; the copies start as drafts in Manual, unbound |
| `project_import` | **write (ours only)** | `document`, `name?`, `confirmed` | A new project from an export. Every graph of every revision is validated before anything is written, so a broken file leaves nothing behind; plans get new ids and keys (`<key>@<project>`), start as drafts in Manual, unbound; a `default_autonomy` override is not carried |
| `settings_set` | **write (ours only)** | `key`, `value` or `reset`, `project_id?`, `confirmed` | Change or reset one orchestrator setting, globally or for one project; validated against the declared spec; unreachable for an agent |
| `project_plan_start` | **write (ours only)** | `project_id`, `confirmed` | Record a planning run and return the brief for a new Hermes agent session; the pane opens the session through the host. That session is then bound to this project (see `SECURITY.md`) |
| `project_plan_record` | **write (ours only)** | `run_id`, `state`, `session_id?`, `detail?`, `confirmed` | Record which session received a planning brief, or why sending it failed |
| `reconcile` | read | `workflow_id?`, `board?` | Drift report, nothing repaired |
| `advisor` | read | `workflow_id?`, `limit?` | The advisor's own read model |
| `advisor_run` | **write (ours; Kanban only to retry)** | `workflow_id?`, `confirmed` | Runs one check now — the pane's *Check now* (Needs Attention ▸ Advisor). Writes attention items, attempts, events and decisions, and — only where a plan allows automatic retries (not Manual, a declared `max_automatic_retries`, once per step and cause, a cap per plan) — tries a step Hermes stopped after repeated failures again through `retry_step` (`kanban_unblock`; `advisor.auto_recover`). Never creates, edits or reassigns a task, never dispatches. Answers like every write: `ok`, `action`, `reason` ("checked N plan(s): … step(s) tried again, … left to a person") and `effect.recoveries[]` (`node_id`, `performed`, `reason`, `attention_id` of the item that tells the person why nothing was done); the sweep's own fields stay in the answer |
| `advisor_job` | read / **write (host cron)** | `action` (`describe`/`enable`), `confirmed` | `describe` installs nothing and returns the exact name, schedule, prompt and toolsets the job would have. `enable` is the only path to a cron job in this plugin, is idempotent by name, and writes its answer — including the refusal and the reason — into `policy_decision` under workflow id `global` |

`advisor_job` has no `disable` verb. Removing a job is the user's act in the host's own cron surface; we
do not delete rows another component owns.

`define_workflow` and `import_board` are the answer to a question this file used to be unable to answer:
how a workflow gets created at all. They are deliberately *not* the same door as `create_tasks` — "we
agreed on a plan" and "the board now has work" are two claims, and only the second one touches anyone
else's data. Both have pane buttons: *New workflow* (with a JSON form validated before it is sent) and *Import*
on the board tab; *Plan & build* has an agent store the plan through `define_workflow`.

`confirmed` is only meaningful behind a button that stated its effect. An agent tool cannot produce it
(see below), and the mode check happens server-side regardless of what the caller claims.

## Agent tools — `orchestrator_*`

The host's tool registry has no namespace mechanism, so isolation is by name prefix. Eight tools. Every
schema carries its arguments under `parameters`, which is the key the host reads
(`tools/registry.py:793-800`, `agent/anthropic_message_convert.py:161`); a schema written under the
provider's own `input_schema` registers happily and shows the model no arguments at all, so the shape is
asserted by a test rather than trusted.

| Tool | Effect | Door note |
| --- | --- | --- |
| `orchestrator_status` | read | — |
| `orchestrator_events` | read | — |
| `orchestrator_validate_revision` | read | The Validator's report for a stored revision, with the same two verdicts as every other validation door. Records the policy question it answered — one `policy_decision` row and no other write |
| `orchestrator_define_workflow` | **write (ours only)** | Creates a workflow or a new revision of one from a graph the agent wrote; our rows only, so no confirmation is required and none is faked. Applying it is still `orchestrator_create_tasks`, which the agent cannot confirm |
| `orchestrator_retry_step` | write (Kanban) | `workflow_id`, `node_id`: the agent's door to the same retry, bounded: Assisted/Autonomous only, only a step whose plan declares `max_automatic_retries > 0`, one retry per step and cause, a cap per plan (`max_automatic_recoveries_per_workflow`, default 2); a refusal hands it to a person |
| `orchestrator_advisor_sweep` | write (ours; Kanban only to retry) | none: the scheduled job's one action — the same check as `advisor_run`, recorded with source `cron`. Each run of the job is one agent turn that calls this tool once (`advisor.ADVISOR_JOB_PROMPT`); the job exists only after a person turned it on (`advisor_job enable`) |
| `orchestrator_reconcile` | read | Drift only; states that a repair needs a sweep and creation needs its own verb |
| `orchestrator_create_tasks` | write | Refuses in Manual mode and names `explicit_user_confirmation` as the unmet requirement, because a model calling a tool is not a person pressing a button |
| `orchestrator_handoff` | write | Same refusal rule; only the four host verbs, only bound tasks |
| `orchestrator_reply_attention` | write | Same refusal rule |

There is deliberately no `orchestrator_set_pause`: pausing requires evidence of a human decision that a tool
call cannot supply, and registering a tool whose happy path an agent can never reach would be the fake button
the specification forbids. `orchestrator_advisor_sweep` is different: the check needs no human evidence — what
it may do is bounded by each plan's policy and recovery budget, whatever door it was called through.

## Advisor vocabulary

Detectors (`orchestrator.advisor.DETECTORS`) — one cause class each, used as the Needs Attention dedupe
key together with `node_id`:

`stalled_run`, `blocked_too_long`, `failed_attempt`, `unbound_node`, `contract_unmet`, `policy_breach`,
`silent_degradation`.

`blocked_too_long` reads the board's `block_kind` — the host's own word for which kind of stopped a card is (`dependency` / `needs_input` / `capability` / `transient`, or `NULL` when the failure breaker parked it) — and puts it in `observed_cause`, in the first entry of `options`, and in `evidence` as `block_kind`, `block_recurrences` and `consecutive_failures`. A word we have never seen stays the host's word: an unrecognised kind falls back to "the board does not say why it stopped" rather than to our nearest guess.

It also says **what the card waits on**, from the board's own `task_links` (the Reconciler's single read — a sweep still costs 3 board reads, not 4): each parent id, whether it is a task of this workflow, its status and how long it has been where it is. A parent belonging to another workflow is named but not judged, because we do not read tasks outside the workflow that bound them; if the links could not be read, `evidence.parents_read_ok` is `false` and the text says the gate is *unknown* rather than absent. When a real gate exists it becomes the first option, ahead of the generic advice for the block kind — an answer that lets a card start while its parent is mid-run is not an answer.

Reconciler cause classes (`orchestrator.reconcile`): `task_gone`, `unbound_node`, `intent_not_landed`,
`intent_ambiguous`, `orphan_task`, `board_unreachable`, `dependency_drift`.

`dependency_drift` compares what the plan gates a card on — its nearest **task** ancestors, read through `parallel`/`merge`/`barrier` nodes, which have no card of their own — against the board's own `task_links`. `missing_from_board` is the dangerous direction (the card can be dispatched before the work it waits for is finished); `extra_on_board` is reported in the same finding as information, and nothing is ever unlinked or rewritten by this plugin. Reading the links costs one extra read-only query per sweep, so `cost.board_reads` for a sweep over bound tasks is **3**, not 2.

Events this plugin appends (all `orchestrator.*` except the Kanban hooks it records verbatim):

| Type | Written when |
| --- | --- |
| `orchestrator.advisor.sweep` | End of an applying sweep; payload carries `cost`, `summary`, `workflow_ids`, `apply` and `source` is the trigger (`cron` or `ui`) |
| `orchestrator.observation.blocked` | First time we see a bound task blocked — our own clock for "blocked too long", because we do not own a status timestamp |
| `orchestrator.attention.opened` | A Needs Attention item opened (or found already open, which is how dedupe becomes visible) |
| `orchestrator.handoff.comment` / `.link` / `.review` / `.unblock` | A handoff the host accepted; the payload carries the tool and the reply it returned |
| `orchestrator.handoff.<kind>.failed` | The host refused the write. Refusals are ordinary traffic here — a gated card cannot be reviewed, a reviewer may not be an installed profile — so the outcome is in the *type*, not only in the reason string |
| `attention.reply.sent` / `attention.reply.failed` | Answering a Needs Attention item, including the refusal: a failed write that raises no attention item is still logged, because an audit log that is silent about a refusal is a log that says it never happened |
| `orchestrator.recovery.proposed` | A bounded recovery the advisor *proposes*; `executed: false`, always, from the advisor |
| `orchestrator.advisor.job_enabled` / `orchestrator.advisor.job_refused` | The outcome of a confirmed `advisor_job` enable, including the host's error type and the row it returned |
| `kanban.task.claimed`, `kanban.task.blocked`, `kanban.worker.exited`, `kanban.worker.stale_claim` | Host hooks, stored as observed with payload redaction applied |

`GET /advisor` returns `last_sweep` (trigger, time, cost, summary), `open_items`, `open_by_cause`,
`recovery_budget` per workflow (`used`, `per_node`, `per_node_cause`, caps, mode, whether unattended is
on), `job` (what `describe` shows), `cron_door` (`available`, `ensure_named_job`,
`agent_scheduling_allowed`, `detail`, `gaps`) and `meaning` — one sentence saying why an empty findings
list is not proof of health.

## What is not an API

* No WebSocket and no server-push event: `ctx.socket` is inbound-only without a `@router.websocket` we
  do not mount, and the host emits no `kanban.*` gateway events (`COMPATIBILITY.md` § *Push, stated
  exactly*). The pane polls with a cursor, and says so in the UI.
* No agent door that changes the autonomy mode. `policy_set` and `settings_set` are RPC methods behind a
  confirmed click; no agent tool and no scheduled sweep reaches them, so an agent cannot raise what it may do.
* No endpoint that creates, edits, reassigns, dispatches or deletes a Kanban task beyond the verbs above,
  and there is no general re-assign verb because the host has none — `kanban_request_review(reviewer=…)`
  is the closest thing and we call it only as `review`.
* No agent tool that picks agents. `orchestrator_assign_agent` does not exist: in Manual the requirement is `user_choice`, which no tool door can satisfy, and in Unattended the plugin lets nobody edit a definition on a schedule. Registering a tool that can only ever answer *denied* would be a door painted on a wall, so the choice has one door — the page's — and the audit trail says so.
* No audit row written by a route. The validation question is asked through three doors and answered
  identically by all three; only the RPC and the agent tool record it, because the pane polls and an audit
  table that counts polls buries the refusals it exists to keep. `test_phase4_surface.py` asserts both
  halves instead of leaving the difference to a comment.
* No HTTP route that writes. The two creation doors above are RPC methods and agent tools only; the router
  stays GET-only by design (`SECURITY.md`), so nothing a browser can reach by navigating can change state.
* No token, cookie or credential endpoint: authentication and authorisation of `/api/plugins/*` belong to
  the host web server, which sits in front of us.
