# SECURITY — what this plugin is allowed to reach, and how that is enforced

This is a control plane sitting on top of a task engine that other agents write to. The interesting risk
is not a stolen cookie; it is a component that reads untrusted text and then acts on a board. So the
design starts from reach, not from sanitisation: the smallest set of things we can touch, enforced by
tests rather than by intent.

Related: [`API.md`](API.md) (the surface), [`ARCHITECTURE.md`](ARCHITECTURE.md) § 16 (the section this
file expands), [`COMPATIBILITY.md`](COMPATIBILITY.md) (host evidence), [`TESTING.md`](TESTING.md) (which
claims are executed somewhere).

## Reach, stated exactly

| Resource | Access | Enforcement |
| --- | --- | --- |
| Hermes Kanban database | **Read-only.** `sqlite3` URI with `mode=ro`, plus a column allow-list; `tasks.body`, `workspace_path`, `claim_lock` and friends are excluded (`kanban_view.EXCLUDED_COLUMNS`) | Integration tests assert the excluded columns are absent from payloads; a byte-identical board file after every sweep is asserted, not assumed |
| Kanban run history | **Read-only**, same connection rules. `task_runs`: `id`, `task_id`, `profile`, `status`, `started_at`, `last_heartbeat_at`, `ended_at`, `outcome` — never `worker_pid`, `summary`, `error` or `metadata`. `task_events`: only rows of kind `owner_admitted`, and from their payload only `session_id` (never the `db` path, `pid` or `request_id`). Used for the worker line (latest attempt) and the replay (every attempt, at most 20 per card) | `kanban_view.RUN_COLUMNS` / `ATTEMPT_COLUMNS` / `_receipt_session`; `tests/test_current_run.py` asserts that no path, pid, summary or error text leaves either read |
| A worker's own session database | **Read-only** (`mode=ro`), the assignee profile's `state.db`, only for the session the board's `owner_admitted` receipt names: `messages.tool_name` of tool rows, and the latest assistant row's `tool_calls` JSON, which is parsed for the call **names** — its arguments are read into memory with it and dropped there; no message text, argument or tool output is returned, stored or logged. No gateway call: polling the host's session event API would be booked as a reconnect and steer the person's own next *Open session* | `orchestrator/worker_trail.py`; `tests/test_worker_trail.py` asserts that no content comes back from a session full of it |
| Kanban *writes* | Only through five host agent tools: `kanban_create`, `kanban_comment`, `kanban_link`, `kanban_request_review`, `kanban_unblock` | `orchestrator/actions.py` is the only module that dispatches them; the host owns the approval path for those tools |
| Our own database | Read-write, `<hermes home>/plugin-data/hermes-orchestrator/data.db` (host-managed per `plugins/plugin_storage.py`) | Migrations own the schema; every statement is parameterised — no user text reaches SQL as syntax |
| Hermes cron | `cron.plugin_api.ensure_named_job` / `agent_scheduling_allowed`, **only** from a confirmed `advisor_job` enable | Import happens inside the call, never at module load; the answer (including the failure) is written to `policy_decision` |
| Hermes profiles | `hermes_cli.profiles.list_profiles`, read-only, degraded and labelled when absent | `orchestrator/registry.py` |
| Network | **None.** No listener, no client, no telemetry | `tools/check_imports.py` forbids `socket`, `urllib`, `http`, and also `subprocess`, `threading`, `multiprocessing`, `asyncio`, `shutil` — in *every* shipped file, CI-gated |
| Filesystem beyond our own data dir | Nothing by design; the board path is resolved by the host (`kanban_view.board_path`) | No path is hardcoded; `HERMES_ORCHESTRATOR_DATA` is the documented override used by tests |
| Secrets | We neither store nor request any. Authentication of `/api/plugins/*` is the host web server's, and we add no token of our own | `API.md`; nothing in our schema has a credential column |

## Trust boundaries

**Task titles, board names, comments, hook payloads and agent output are untrusted input.** They arrive
from profiles we do not control and, in a multi-agent fleet, from text another model wrote. Three rules
follow:

* We never read `tasks.body`, so the marker text and any instruction inside a task description never
  enter our process at all. Re-binding a lost create rests on the deterministic title recorded in
  `node_task_intent`, and an ambiguous match is refused instead of guessed.
* Comments are not read either. There is exactly one question we put to `task_comments`, and only after
  a comment of ours died between the host call and our record of it: *does a comment with exactly the
  text we wrote exist on that task since then?* (`kanban_view.comment_present`). The comparison runs
  inside SQLite on the read-only connection; only the yes/no leaves it, never a comment's text.
* We quote, we do not execute. Findings embed observed text in quotes (`f"{quote!r}"`); nothing we read
  from a board becomes a tool argument except through a fixed verb with a fixed parameter set.
* A detector's conclusion never becomes an action by itself. The advisor writes attention rows, attempt
  rows, events and decisions; the verbs that act (`create_tasks`, `handoff`, `retry_step`) each go through
  their own door, policy decision and budget.

**An agent calling a tool is not a person.** `explicit_user_confirmation` is unreachable from the tool
door, so Manual mode answers with the unmet requirement instead of accepting a model's word. The advisor
and any agent caller are refused the scheduling action in every mode. Pausing is RPC-only for the same
reason: there is no `orchestrator_set_pause`. Accepting work is page-only too: there is no tool for
`record_verdict`, and the action refuses every door but the page's — an agent's word about its own work is no
check. A verdict is stored as what it is, a person's statement about one revision, never as a verification this
plugin ran (`tests/test_acceptance.py`).

**A worker's question is released by a person only.** When a worker stops its card as `needs_input`, Hermes keeps it blocked until a human unblocks it. Since 1.0.2 a person's confirmed answer in Needs Attention posts the comment *and* lets the card continue; an agent's answer through `orchestrator_attention_reply` stays a comment and the card keeps waiting, so an agent cannot answer a question meant for a person and set the work going again (`tests/test_worker_questions.py`).

**Which agent is calling decides how far it may reach** (`tests/test_agent_scope.py`). Five kinds of caller reach
the plugin, and only the page's door can confirm anything:

| Caller | How it is recognised | What it may change |
| --- | --- | --- |
| A person on the page | the RPC door with the literal `confirmed: true` (see below for what that proves) | what the plan's mode allows a person |
| A planning agent the orchestrator started | its session is recorded on the project's planning run | its own project only |
| A Kanban worker | its session's launch source is `kanban` (`hermes_cli.plugin_session.session_source`) and the dispatcher set the card it owns in the worker's interpreter after verifying the claim (`HERMES_KANBAN_TASK`) | the plan its card belongs to; nothing, if no plan of ours bound the card; it may not start a new plan or run the advisor for every plan |
| An agent another agent started | `hermes_cli.plugin_session.in_delegated_child(include_subprocesses=True)` | nothing — it reads, its parent or a person acts |
| An ordinary chat with the orchestrator bot | none of the above | what the plan's mode allows the tool door — and only after **Hermes' own approval** for each write (below) |

The last row is the boundary that remains. An ordinary chat with the orchestrator bot is a person's conversation,
narrowed by the mode: Manual refuses what needs a person on the page, Assisted and Autonomous allow what their table
says. If that chat reads text a worker wrote (a card's result, a file) and the model follows an instruction hidden
in it, it acts with the chat's authority — the plugin cannot tell a person's instruction from one the model picked
up, because both arrive as the same model's tool call.

**So a person decides each such write in Hermes itself** (since 1.0.8, `orchestrator/chat_gate.py`,
`tests/test_chat_gate.py`, `desktop/e2e/orchestrator.chat-approval.e2e.ts`). The plugin's `pre_tool_call` hook
answers `{"action": "approve"}` for its six write tools when an ordinary chat calls them, and Hermes holds the call at
its own approval card — the one a dangerous shell command gets — before the tool runs; the model cannot skip it. The
card says what would happen ("Orchestrator: store the plan “…” (2 steps); it starts no card. Asked because an
ordinary chat requested it."), with secrets scrubbed and text cut short. *Reject* stores nothing and the model hears
the refusal; *Run* lets this one call through; *Always allow* is the person's choice in Hermes, per tool
(`rule_key` `hermes-orchestrator:<tool>`). Without a person present Hermes fails closed.

Not asked: reads; the planning agent a person's *Plan & build* started (the click was the request — asking again
would stall every plan); Kanban workers and delegated agents (narrowed above); cron runs (the scheduled advisor is a
job a person created; Hermes' `approvals.cron_mode` governs cron); and a call the plugin refuses anyway because the
plan's mode wants a person on the page — its own refusal says so. Any doubt asks: a failed classification, an
unknown plan, an error in the hook on a write tool.

What it is not: a passed approval is a gate in front of the tool, never a confirmation — the tool door still cannot
meet `explicit_user_confirmation`. And Hermes' approvals can be switched off (`approvals.mode: off`, YOLO); the
plugin cannot tell a person's *Run* from that, and does not try to turn approvals back on (it never changes Hermes'
configuration). What still contains the chat then: Manual is the default, a person's step (verdict, pause, autonomy,
limits) has no tool at all, and every write is logged with its door and session.

**What `confirmed: true` proves — and what it does not.** Hermes serves a plugin RPC method to *any client the
gateway authenticated*: its own docstring says a plugin method "carries the trust of a plugin tool"
(`gateway/session_plugin_rpc.py`). The desktop window is such a client; so is anything else that holds a gateway
ticket for this user. So the literal `confirmed: true` every RPC write demands (`tests/test_rpc_policy.py`,
`tests/test_phase4_surface.py`) is an **intent marker**: the request came from the confirm of the host's own
confirmation window (`ConfirmDialog`, the one Hermes asks through before a guarded model switch), whose sentence
stated its effect. It is **not proof that a human clicked**, and this plugin does not treat it as
a security boundary on its own. What actually holds:

* The **agent tool door can never confirm** — `Origin.tool` hard-codes `confirmed=False`, and every requirement
  a confirmation satisfies (`explicit_user_confirmation`, `user_choice`) is unreachable from it
  (`tests/test_actions.py` `TestOriginDoor`). A model typing `confirmed: true` into a tool's arguments gets the
  unmet requirement back.
* For an agent to reach the RPC door instead, it would have to obtain a gateway ticket and speak the gateway
  protocol from a tool — in practice through the terminal, which **Hermes' own tool approvals** govern. Autonomy
  in this plugin never relaxes them: no mode here turns approvals off, starts a terminal, or calls the gateway.
* **Policy and limits are enforced on the server for every door**: allowed bots (V14), a workflow's mode, the
  recovery budget, the one-card-per-node reservation. A confirmation can satisfy a requirement; it cannot widen a
  limit.
* Every decision records its door, actor and session (`policy_decision`), so a write that came through the RPC
  door without the pane is visible as such afterwards.

There is no stronger native mechanism to use today: Hermes offers a plugin no "ask the human and prove the
answer" primitive (its approval flow belongs to tool calls in a session; `ctx.request_client` asks the plugin's
own desktop half, which is code, not a person). If Hermes adds one, the confirmation should move onto it.

**Work goes only to allowed bots.** When *Settings ▸ Allowed agents* names bots (globally or for a project),
the server refuses a plan that names another one (V14), an agent choice outside the list, and — checked on the
assignee each card would really get — any card for another bot, however it was chosen
(`tests/test_allowlist.py`). An empty list means every bot Hermes has.

**A planning agent works in its own project only.** The pane records the session that received a project's
brief (`project_run.session_id`), and Hermes hands every plugin tool the calling agent's session
(`agent/tool_executor.py`: `session_id=agent.session_id`; the two were seen equal in the real-app E2E). A call
from such a session that names another project, uses the key of another project's plan, or starts, hands off or
answers for a plan outside its project is refused before anything is written (`actions._outside_own_project`,
`tests/test_isolation.py`, mutation-checked); a plan it stores without a project lands in its own. Sessions this
plugin did not start — an ordinary chat, a Kanban worker — and the pane's own door are not narrowed by this;
that is the remaining gap (no agent allowlist).

**The one cron job is the user's clock.** Nothing is scheduled at plugin load, when the dashboard half
imports, or when a workflow is created. `advisor_job` with `action=describe` installs nothing; `enable`
requires a confirmed click, asks the host for the job idempotently by the exact name
`hermes-orchestrator-advisor`, and its prompt has the agent call `orchestrator_advisor_sweep` once and stay
read-only otherwise: it must not create, edit, reassign or dispatch Kanban tasks. The one thing that check may
write to Kanban is a retry of a stopped step where the plan allows automatic retries — bounded by the plan's
policy and budget, not by the prompt. If registration fails after the host created a row, the failure names
the exception type and quotes the row it returned — a half-created job must be visible, because it will
keep firing.

**What cannot be undone, and how it asks.** Every write from the pane asks first in the host's own
`ConfirmDialog` (the window Hermes shows before a guarded model switch): a question, a sentence that states the
effect, *Cancel* beside the action. Only the window's confirm sends `confirmed: true`; *Cancel*, Esc and the
backdrop send nothing (harness: *Pause … Cancel sends nothing*, *Löschen in a project's menu …*). The operations
below remove something or act on the shared board, so they are listed with what undoes them:

| Operation | What it removes or changes | Undo | How it asks |
| --- | --- | --- | --- |
| Delete a project (`project_delete`) | the project row, its project-only settings and planning records; its plans are kept and unlinked | none — export it first | destructive window naming the project, plus the literal `intent: "delete"` the RPC handler insists on |
| Delete a template (`template_delete`) | the template file | none | destructive window naming the template |
| Emergency stop (`pause_all`) | pauses every open plan at once | its own way back resumes exactly what it stopped | destructive window stating what it does not stop |
| Create a card (`create_tasks`) | a real Kanban task, assignee fixed at creation | on the board only (Hermes has no re-assign) | window naming the step and the bot |
| Hand-offs on a card (`handoff`: comment, link, review, unblock) | a comment, a parent link or a status on the shared board | on the board only; a comment cannot be taken back from the pane | window stating the board effect |
| Answer a worker / reply to an item (`attention_reply`) | a comment on the card; a worker's question also unblocks it | none for the comment | window stating that the card continues |
| Complete a plan (`workflow_complete`) | our status column only | nothing in the pane reopens it | window; unfinished cards are reported, not hidden |
| Archive / restore, rename, link, settings, autonomy, pause, backup | our own rows | the opposite action | window |

## Audit

Every decision, including denials, lands in `policy_decision` with the action, mode, allowed flag, reason
(listing unmet requirements and breached limits) and context. Kanban writes additionally carry an
idempotency key and an effect read-back. The advisor logs its own cost per sweep (`board_reads`, our
reads and writes) into the event payload, so "what did the autonomy loop do and what did it cost" is
answerable from our database alone.

## Privacy

Event payloads pass through `orchestrator/events.py::redact` before storage: keys matching known secret
and credential markers are removed, free text is length-bounded, and nested values are reduced to scalars
so a host row cannot smuggle a document into our log. We store no prompt text, no task bodies, and no
conversation content — but text the host hands over is kept, bounded: a worker's completion summary, a block
reason, a Kanban tool's error message.

Such text can quote a credential under an ordinary key ("401: invalid key sk-…", a worker summarising its own
config). Since 1.0.2 every text bound for storage or for an answer passes through Hermes' own redactor
(`agent.redact:redact_sensitive_text`, public plugin API, with `force=True` so a person's
`security.redact_secrets: false` for chats does not open our records, and the sentinel form `«redacted:sk-…»`
instead of a head/tail mask), and without Hermes through a small fallback for the common shapes (API keys,
GitHub/Slack/AWS/Google tokens, `Bearer …`, `*_KEY=…`). The sinks: the event log (payload and reason), Needs
Attention items, the idempotency ledger (result and error), attempt rows, every mutation answer, and the
diagnostics bundle. `tests/test_secrets_redacted.py` brings a credential in through each entry point — a tool
error on create, comment and unblock, a worker summary and a block reason from the hooks — and searches every
text column of every table, the bundle and the answers; it passes with and without Hermes importable.
Redaction is pattern-based: a credential in a shape neither redactor knows is stored like any other text.

## Known security gaps

1. **The cron registration has never run live.** The write paths that touch a board have: the desktop E2E
   runs `create_tasks` (Hermes' own `kanban_create` on a real Kanban database in a sandbox), a worker's
   `kanban_complete`, a real crash between the card and our binding, and the planning agent's tool calls.
   `ensure_named_job` has never been called, so no cron job has been created from this plugin. One
   *read-only* live measurement exists: the cron-door probe inside the installed Hermes 1.0.2 tree reported
   the door open (`available: true`, `ensure_named_job` present, `agent_scheduling_allowed: false` — a flag
   that governs a cron run chaining further jobs, not our registration). Everything else rests on
   file-and-line evidence and stubs, which proves our handling, not the host's behaviour
   (`TESTING.md` § *What was measured on the installed host*).
2. **Append-only means unbounded.** The event log has no retention or rotation policy yet, so a long-lived
   gateway accumulates rows — and a board with sensitive titles accumulates copies of them in our log.
   Until retention exists, treat `data.db` as holding board metadata.
3. **Authorisation is the host's.** If the operator exposes the dashboard, our read routes are as
   reachable as the host's own; we cannot add an auth layer the host does not ask for, and we do not.
4. **No integrity attestation.** Revisions are content-hashed, but there is no signed manifest of the
   shipped files; verifying a tampered install means comparing against the repository.
5. **A confirmation is an intent marker, not proof of a human** — see *What `confirmed: true` proves* above.
   A local process that can act as the user (and obtain a gateway ticket) can send what the pane sends.
6. **Desktop bundle trust.** The pane runs in the Desktop renderer with the SDK's privileges. We keep the
   externals list to `@hermes/plugin-sdk` and `react` (checked from the esbuild metafile by
   `desktop/check-externals.mjs`) so the bundle provably imports nothing else, but we do not ship a
   content hash the user can verify.

## Reporting a vulnerability

Use GitHub's *Report a vulnerability* form on
[`github.com/Noa3/hermes-orchestrator`](https://github.com/Noa3/hermes-orchestrator) rather than a public
issue, so the report is private until a fix exists. Include the output of
`GET /api/plugins/hermes-orchestrator/preflight` (it states what was actually probed, with evidence) and
the plugin version from `GET /health`. We treat "this plugin could write something it should not" as a
vulnerability even when the write succeeded — that is the class of bug this design is most exposed to.
