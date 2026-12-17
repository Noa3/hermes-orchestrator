# Changelog

All notable changes to Hermes Visual Orchestrator are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). The version the code reports is
`backend/orchestrator/version.py`; `plugin.yaml` and `plugin-files.json` are generated from it.

## 1.0.8 — A chat's writes wait for Hermes' own approval

Noa3's decision on M102-12 ("ich würde ja sagen"). Backend only — no pane, schema or setting change.

### Changed

- **Writes from an ordinary chat ask the person in Hermes first.** When a chat with the orchestrator bot calls one of
  the six write tools (store a plan, create cards, hand off, answer an item, retry a step, the advisor check), the
  plugin's `pre_tool_call` hook asks Hermes for its own approval card — the one a dangerous shell command gets —
  before the tool runs. The card says what would happen, e.g. *"Orchestrator: store the plan “Release notes”
  (2 steps); it starts no card. Asked because an ordinary chat requested it."* *Reject* stores nothing and the model
  is told; *Run* lets this call through; *Always allow* is the person's choice in Hermes, per tool. This closes the
  boundary SECURITY.md named: a chat that read a worker's text and followed an instruction hidden in it.
- **Not asked:** reads; the planning agent a person's *Plan & build* started; Kanban workers and delegated agents
  (the plugin narrows them already); cron runs (Hermes' `approvals.cron_mode`); a call the plan's mode refuses
  anyway (its own refusal says why). Any doubt asks.
- **Hermes' approvals must be on.** With `approvals.mode: off` (the Desktop "Approvals: off" toggle) or YOLO, Hermes
  skips every approval, this one included; the plugin does not change that setting.

### Tests

`tests/test_chat_gate.py` (15): every write tool from a chat asks, reads and other tools never do; the prompt names
the plan and steps, scrubs secrets and is short; the planner, a worker, a delegated child and a cron run are not
asked; what is not asked about is exactly what the real actions refuse for want of a person; failures ask; the hook
registers and is declared. A new end-to-end spec in the real Hermes Desktop with approvals on: a chat's
`orchestrator_define_workflow` (through Hermes' `tool_call` bridge) shows Hermes' card — *Reject* stores nothing and
the model hears the refusal, *Run* stores the plan — and *Plan & build* stores its plan with nobody clicking. It
fails against 1.0.7. The mock model gained an `offers` condition and the rig an `approvals` option.

## 1.0.7 — No project, no plan on the Workflow tab

Asked for after 1.0.6: with every project deleted, the Workflow tab still showed an old plan — deleting a project
keeps its plans and only decouples them, and the tab showed whatever plan came first. Pane only — no backend or
schema change.

### Changed

- **The Workflow tab follows projects.** In the simple view it shows only plans that belong to a project. With no
  project it says **"No project yet"** with a *New project* button; with projects but none planned yet, **"No
  project with a plan yet"** and a way to the projects. No canvas, no progress cards and no plan actions are shown
  for nothing; the first steps follow below.
- **Kept plans are not hidden silently.** A plan whose project was deleted (or one typed in as JSON) is kept: the
  empty Workflow tab says how many there are, the expert view shows them, and under *Projects* a plan can be linked
  to a project again. The first steps count only a plan that belongs to a project.
- The plan chooser in the header reads *Project · plan*, with the plan's state (translated) in the open list.

### Tests

`studio.shownWorkflows` (1 test, red before it existed). Harness 71/71: a new check deletes a project with a plan
on a fresh server — the simple view says "No project yet" and counts the kept plan, shows no canvas, progress cards,
actions or plan chooser, *New project* opens *Projects*, and the expert view shows the kept plan; it was red against
1.0.6.

## 1.0.6 — The orchestrator bot is one dropdown

Asked for after 1.0.5: the *Orchestrator bot* card listed every bot Hermes has, each with a badge, a button and
two install lines — a long page for a choice of one. Pane only — no backend or schema change.

### Changed

- **One dropdown with the bots that can be the orchestrator.** It offers only the bots where the orchestrator's
  backend answers (with its version beside each), shows the one in use, and says so in a line under it. Choosing a
  bot the first time leads on to *Projects* with *New project* open, as before.
- **Moving the orchestrator asks first.** Picking another bot while one is in use opens the confirmation window:
  "Use “code” as the orchestrator?" — the projects and plans in the old one stay there, the tab shows the new
  one's from then on. *Cancel* keeps the choice.
- **Setting it up elsewhere is one link away.** *Set it up in another bot* opens a small dropdown of the bots
  without the backend (or where it fails, with the reason) and the two lines for the one picked. When no bot has
  the backend yet, that part is open from the start and the dropdown is off.
- *Follow the focused chat instead* is an entry of the dropdown in the expert view, once a bot is chosen.

### Tests

`orchestrator.choiceLists` (2 tests, red before it existed) splits the probes into the dropdown's entries — the chosen
bot always first, even while it does not answer — the bots to set up, and how many are still being checked.
Harness 70/70; three checks are new or rewritten and were red against 1.0.5: the dropdown offers only the bots
that answer and leads on; moving to another bot asks and *Cancel* keeps the choice; with no backend anywhere the
dropdown is off and the setup lines follow the bot picked. E2E: the three specs that choose the orchestrator pick
it in the dropdown, *second-bot* checks that only *alpha* is offered. The E2E sandbox now marks Hermes' first-run
splash as seen, as Hermes' own E2E harness does: in two specs the "Welcome to Hermes" splash had opened over
the Orchestrator tab.

## 1.0.5 — Every bot in its own row: a switch and what it is for

Asked for after 1.0.4: "What each bot is for" was one text box in which a person had to know the bot names and
write `bot: role` lines. Now the bots are found on their own and each gets a row, the way Hermes' Kanban plugin
lists its profiles with a description each. Pane only — no backend or schema change; the two settings are stored
and enforced exactly as before.

### Changed

- **Settings ▸ Bots and what each is for.** One row per bot Hermes has, found automatically (the same read as the
  Agents tab; Hermes' own profile description shows under the name when there is one). Each row has a **switch** —
  may the orchestrator give this bot work — and a **line** for what it is for. An empty line means the bot is
  still used, just without a role; the switch is what takes a bot out. This replaces the two separate settings
  *Allowed agents* (tick boxes) and *What each bot is for* (a text box of `bot: role` lines); underneath they
  are still `allowed_agents` and `agent_roles`.
- A switch asks in the confirmation window at once ("Stop giving work to “vela”?" — a plan that names it is
  refused, no new card goes to it, cards it already has keep running). All switches on is stored as "every
  bot", so a bot added later may get work too; the last bot that may get work cannot be switched off, because an
  empty list would mean every bot.
- Typed roles are saved together: *Save* opens one window that lists each change ("runa → “rules and game
  state”", "vela → no role"); *Cancel* puts the lines back. A name the settings still mention but Hermes no longer
  reports keeps its row, marked, so it can be switched off or cleared.

### Tests

`desktop/test/bots.test.ts` (7) holds the table's rules: Hermes' order first, "all on" stored as every bot, the last
bot stays on, roles written back as `bot: role` lines and read the way the backend reads them; red before the module
existed. Harness: switching *vela* off asks (*Abbrechen* sends nothing; *Speichern* sends the other four) and a plan
for *vela* is then refused; roles typed beside two bots are saved in one window and reach the planning brief — both
red against 1.0.4. E2E (`rig.setRoles`): the features tour finds the single bot locked on and saves its role;
*real-multi* types the roles beside *writer*, *checker* and *default*, and the real agents assign the work by them.
All nine specs passed in the real app, the four real-model ones against the local Strata model.

## 1.0.4 — Settings in Hermes' own rows: pick a value, the window asks

Asked for after 1.0.3: changing a setting took a *Change* button, a browser dropdown in a monospace font and a
*Save* before the window. Now a setting looks and works like Hermes' own Settings. Pane only — no backend or
schema change; the version moves so the pane and backend report the same release.

### Changed

- **Pick the value where it is shown.** Each setting is one row of Hermes' own settings layout (`ListRow` from
  `@hermes/plugin-sdk`): its name and what it does on the left, the control on the right — the host's dropdown for
  a choice (*Autonomy for new plans*), the host's switch for on/off (*Plan automatically …*). Picking a value opens
  the confirmation window at once ("Change “Autonomy for new plans”?", both ends of the change, *Cancel* /
  *Save*); *Cancel* leaves the control on the value in force. Settings that are typed (allowed bots, roles, quiet
  hours, planner instructions) keep *Change*, show their value as "Now: …", and get a *Cancel* beside *Save*.
  Where a value comes from shows beside its name only when it is not the built-in default; *Reset to …* is a quiet
  link under the row. After a write the row says *Saved.* (the full report stays in the expert view).
- **Every dropdown is Hermes' own.** All twelve browser `<select>`s — the scope and the two choices in Settings,
  the plan chooser in the header, the inspector's step, assignee, reviewer and parent, the policy mode, the board,
  the template and the plan a project links — are the host's `Select` now: the app's font and input frame, the list in the app's menu surface with a
  check on the chosen entry. The old ones inherited a monospace font in places and drew the system's list.

### Fixed

- German showed the autonomy modes in English ("Manual", "Assisted", "Autonomous", "Unattended"); they read
  *Manuell*, *Assistiert*, *Autonom*, *Unbeaufsichtigt* now. 22 German strings closed „…" with a straight quote;
  they close with “ now.
- The inspector's step chooser was labelled with the untranslated word "node"; it says *Step* in every language.

### Tests

Harness: a new check walks the setting as a person does — the value in force in the dropdown, no *Change* step,
a pick opens the window with both ends, *Abbrechen* sends nothing and keeps *Manuell*, *Speichern* sends one
confirmed write and the dropdown shows *Assistiert*, the switch's *Abbrechen* keeps it off. It was red against
1.0.3. The harness stand-ins model the host's Select, Switch and ListRow; every other check picks through the
combobox. E2E: `rig.pick` / `pickOptions` / `setChoice` / `settingRow` drive the real dropdowns and switch in
Hermes Desktop; the features tour photographs the open list. The crash spec re-picked the plan it was already on
to clear an old refusal — a browser `<select>` fired a change for that under Playwright, a real dropdown does
not — so it now presses *Dismiss answer*, as a person would.
All nine specs passed in the real app — the five scripted ones and the four real-model ones against the local
Strata model.

## 1.0.3 — Delete asks in a small window, and the page opens simple

Two things a person notices at once, asked for after 1.0.2: every write now asks in Hermes' own confirmation window,
and the page leaves out what only someone debugging it needs. No schema change; the backend changed only in the
wording of its refusals.

### Changed

- **Every write asks in a small window — the one Hermes shows before a guarded model switch.** *Delete* in a
  project's menu opens it at once: "Delete the project “…”?", what happens (its plans are kept), **Cancel** beside
  a red **Delete**. The same window asks before every other write — *Pause*, *Plan & build*, the emergency stop,
  a reset, a backup, *Check now* open it straight away; a write that needs typing first (a rename, an answer, a
  setting) opens it from its button. It replaces the tick-a-line-then-press-send form. Esc, the backdrop and
  Cancel send nothing; only the window's action sends the `confirmed: true` the backend demands, so nothing about
  what is allowed changed. The pane uses the host's `ConfirmDialog` from `@hermes/plugin-sdk` (declared in
  `sdk.d.ts` with its source line). A destructive confirm (delete, emergency stop) is red and, in Hermes' portal
  shell, opens with focus on Cancel.
- **Buttons say what they do.** "Send project_delete", "Send policy_set (manual)" and their kind became *Delete*,
  *Apply*, *Create card*, *Send answer*, *Save the plan* … — in all nine languages. The sentences in the window
  are statements ("This deletes …", "Your answer is posted …") instead of "I understand …". The inspector's
  section titles lost their method names ("Write · create_tasks" → *Create the card for this step*).
- **The page opens in a simple view.** A switch at the top right (*Simple* / *Expert*, kept for the app) hides
  what a person planning work does not need: the pane and API versions, the poll/cursor badge, the revision,
  board and version badges, the event log, the order panel, revision hashes, the *Board & Import* and *Sessions*
  tabs, the dry run, the JSON editor (*New workflow*) and *Save as template*. The backend badge shows up only
  when something is wrong with it. Nothing a write sends or checks depends on the view.

### Fixed

- The pause and resume sentences were English in every language (hard-coded in the pane); they are translated now.

### Tests

Harness: the pause window (*Cancel* sends nothing, the panel closes), *Löschen* in a project's menu (title,
destructive confirm, Cancel sends nothing, Delete sends `confirmed` + `intent: "delete"` and the project is gone),
the simple view as default and the switch kept across a reload; every other write check now confirms through the
window. E2E: `confirmAndSend` confirms in the window; the specs that drive the JSON editor or templates switch to
the expert view first, everything before that runs in the simple view a new user gets; the features tour deletes a
project through the real Hermes window (Cancel keeps it, Delete removes it). All nine specs passed in the real app,
the four real-model ones against the local Strata model.

## 1.0.2 — a worker's question reaches you, and real agents prove the path

Stability and release validation (MASTER_ROADMAP.md, milestone 1.0.2). The first runs with a real model since 0.5.x
— a local model on Strata, four opt-in specs in the real Hermes Desktop — passed: one agent planning and working,
the same in Autonomous with no click after *Plan & build*, two bots with a parallel step and a check that waits on
both, and a worker that stops to ask a person. They also found the most important fix of this release: a worker's
question was neither shown nor released by an answer. Every requirement now has a status with evidence
(REQUIREMENTS.md § 0). Behaviour that changes for an existing install: *Cards at once* now holds at a start (cards
beyond it wait, said in the answer and the dry run); validating a started plan no longer calls it invalid; an
answer to a waiting worker lets its card continue.

Not run for this release: macOS (no machine), the Windows and Ubuntu VM checks (run for 1.0.0; the install path
changed only by `--check`/`--uninstall` and the install record, which the scratch-home tests cover), the real-model
scenarios still open in MASTER_ROADMAP M102-3 (a failed task with recovery, a failed review, a gateway restart
under a real model, several projects at once, a longer workflow).

### Fixed

* **CI on `main` was red for every release since 0.5.21**, and the releases were made on local gates alone.
  `test_install_profile`'s "desktop half at the app root" test used the repository's own `desktop/dist`, so it passed
  where a developer had built the pane and failed in CI's backend job, which builds none (run 49504038256). Both
  install tests now copy a checkout of their own, one with a built pane and one without; the first also checks that
  the pane lands at the app root and not in the bot, which it never did. CI now also rebuilds the release package in
  the job that built the pane and fails when `release/` differs from the source, installs the locked toolchain
  (`npm ci`), and runs the name gate over `tools/` as locally.

* **The dry run never showed a step's observed state.** A local `import … db as db_mod` further down `simulate` made
  the module-level name local to the whole function, so the read raised `UnboundLocalError`, which the surrounding
  `except` reported as "observed task states could not be read"; and the read itself used the table only a sweep
  writes. It now reads the board (`reconcile.board_projection`, read-only) (`tests/test_dry_run.py`, red first). No
  other function shadows a module-level import (checked over the whole backend).

* **A worker's question went unseen, and an answer would not have let it go on.** Found with a real worker (spec
  `real-decision`): it stopped its card as `needs_input` and asked "Which colour?" — and the pane said "Needs
  Attention (0)" and "Nothing needs you right now". A question became an item only through an advisor sweep plus its
  waiting window (an hour; the schedule is off by default). And a reply wrote the comment only, while Hermes keeps a
  `needs_input` card blocked until a human unblocks it. Now every read of Needs Attention and the status asks the
  board: such a card is listed at once as a question (with the worker's words when its hook reached us), counted
  in the tab and the header, first in the next action, and announced by the desktop notification. A person's
  confirmed answer records it, posts the answer on the card and lets the card continue — not counted as a
  recovery; the same now holds for answering an older stored item. An agent's answer stays a comment
  (`tests/test_worker_questions.py`, 9 cases, red first; harness check *a worker asks*; the real-model spec now
  answers in Needs Attention and passed: the question was counted and pointed at, one answer, the card went on).
  New keys in all nine languages.
* **"Cards at once" did not hold.** The limit a person sets in Autonomy was checked by nobody at the start: at a
  limit of one, one confirmed click on a plan with three independent steps made three cards, Hermes ran all three,
  and the advisor reported the breach afterwards — while the dry run promised "up to 1 at once". A start now makes
  cards, in flow order, only while no more of the plan's unfinished cards could run at the same time than the limit
  allows (the largest set of them with no dependency between them); the rest are listed as held, with the reason,
  and start on a later click once a card has finished. A chain is still created whole — its cards never run
  together. The check is repeated inside the node's reservation, so two starts at once cannot both take the last
  place (two real processes, red first). The dry run shows the held steps (new line, all nine languages) and the
  limit's hint now says what it does. Not covered: a limit across several plans.
* **A real worker asks and a person answers (opt-in spec `real-decision`).** The worker stopped its card as
  `needs_input` with "Which colour?"; the person answered and the worker wrote the colour it was given (2.0 min on
  Strata `nvfp4-nvfp4`). Its first run is what found the unseen question above.
* **Real agents, several of them (opt-in spec `real-multi`).** Two more bots, `writer` and `checker`, with their
  roles in Settings; one *Plan & build* click in Autonomous. On Strata `nvfp4-nvfp4` the real planner stored two
  independent writing steps for `writer` and a check for `checker` that waits on both; Hermes ran both writing
  cards at the same time, the check only after both had finished; the checker read both files itself and accepted
  (2.1 min). The spec proves it from the stored plan, the board and each bot's own session store.
* **The real-model end-to-end specs looked for things that had moved.** They pressed a *New project* button the
  orchestrator choice no longer shows, expected the card's old tool-call wording, and searched the disk for the
  worker's file after Hermes had deleted the card's scratch workspace on completion (`kanban_db.complete_task` →
  `_cleanup_workspace`). They now follow the main spec, read the activity box, and take the write from the
  worker's own session record (path, content, Hermes' `verified`).
* **Validating a started plan called it invalid.** Rule V8 ("nothing may depend on a node already done") ran on
  the current revision, where a finished first step is simply progress, so *Validate* reported an error for every
  plan a sweep had seen past its first step. V8 now reads the board and only warns where a step waits on one that
  failed — it starts only if that step is tried again; the plan stays valid (`tests/test_validate.py`, red first).
* **Two sweeps at once could overrun a plan's recovery cap.** `retry_step` read the budget outside any write
  transaction and booked the attempt only after Hermes' unblock, so the schedule and *Check now* (or two gateway
  processes) working on different steps both retried with one recovery left — reproduced with two real processes,
  two unblocks at a cap of one. The attempt is now reserved where the budget counts it, in a write transaction that
  reads the budget again; a refused or failed call frees it, and a crash after Hermes' unblock leaves it counted
  instead of uncounted (`tests/test_recovery_concurrency.py`, red first).

### Added

* **Check, repair, clean updates and uninstall in `install.sh`.** `--check` compares every installed file with
  the checkout and names what is missing or differs (exit 1); a re-run repairs it. An install now records what it
  wrote (`.orchestrator-install.json` in the plugin folder), so an update removes exactly the files the new version
  no longer ships — an install from before this one gets its leftovers named, never deleted. `--uninstall` removes
  the plugin's files and caches, keeps the data unless `--purge-data`, keeps the app-wide tab while another bot
  still has the backend, changes no Hermes configuration and prints what is left to do (disable, reload, the
  advisor routine); `--dry-run` shows the list first (`tests/test_install_lifecycle.py`, 10 cases, red first).
* **Proof that the plugin leaves Hermes alone and spends nothing on its own** (`tests/test_host_untouched.py`):
  every RPC door and every read run once against a Hermes home seeded with SOUL.md, config.yaml, .env, memories,
  skills, a profile and cron jobs — the home is byte-identical afterwards, and no door opened a network connection,
  looked up a host name or started a process. Both checks were shown to catch a planted violation.
* **Traceability record** (REQUIREMENTS.md § 0): every requirement — 157 rows — with one of seven statuses, its
  evidence and its milestone; every named file, test and harness check confirmed to exist. A re-check of the host
  found public interfaces that unblock provider health and token accounting (MASTER_ROADMAP.md M120-5, M130-6).

### Security

* **A credential quoted in a host message was stored verbatim.** Redaction removed keys by NAME (`token`, `api_key`,
  `body` …) but kept text under ordinary keys: a Kanban tool's error ("401: invalid key sk-…"), a worker's
  completion summary, a block reason. Shown red first: one key from a failed create reached the answer, the event
  log (reason and payload), Needs Attention, the idempotency ledger and the diagnostics bundle. Every text bound
  for storage or an answer now passes Hermes' own redactor (`agent.redact:redact_sensitive_text`, public API,
  forced, sentinel form) and a fallback for the common shapes when Hermes is absent; the words around the
  credential stay. `tests/test_secrets_redacted.py` searches every text column of every table, the bundle and the
  answers after each entry point, with and without Hermes. Known limit: a credential in a shape neither redactor
  knows is kept like any other text.
* **A Kanban worker or an agent another agent started could act in any plan.** Planning agents were bound to their
  project; workers and delegated children were not, so text a worker read could steer it into another project's
  cards, and any session could run the advisor — automatic retries in every plan. Now a worker acts only in the
  plan its card belongs to (nothing, if no plan of ours bound the card; no new plans; no advisor run), and a
  delegated child reads but does not act. Recognised through Hermes' public plugin API
  (`hermes_cli.plugin_session.session_source` / `in_delegated_child`) and the worker's own card variable
  (`tests/test_agent_scope.py`, nine tests, six red first). SECURITY.md states the remaining boundary: an ordinary
  chat with the orchestrator bot acts with the plan's mode, and no plugin can tell a person's instruction from one
  the model picked up.
* **Fewer private Hermes imports.** `hermes plugins validate` lists imports outside Hermes' public plugin API as
  breakable on any release. The Hermes version is now read through the public `hermes_user_agent()` (Diagnostics,
  Preflight). Seven remain, each without a public alternative today; they are listed in MASTER_ROADMAP.md (M102-6).

## 1.0.1 — a second unblock reaches the board

Found by checking 1.0.0 on the running gateway. After installing, restart the gateway once.

### Fixed

* **A repeated handoff did nothing.** A handoff's idempotency key was its content alone, so unblocking a card a
  second time (after it blocked again), asking for a review again with the same summary, or sending the same
  instruction twice (*Send instruction*, e.g. "please continue") was answered *this identical handoff was already
  performed* and nothing reached the board. Each call is now its own intent: a repeat takes the next generation of
  the key, as `retry_step` already did. A claim still in flight keeps its key, so a double submit is refused, and
  a dead attempt is reclaimed and checked against the board exactly as before; ledger rows written by 1.0.0 count
  as the first generation (`tests/test_actions.py`, four tests, three red first).
* **A limits-only change no longer says "autonomy changed from assisted to assisted".** The answer names what
  changed — the mode, the limits as *from → to*, or *nothing changed* — and nothing that did not.

### Added

* **The live smoke test covers 1.0's new doors** on the running gateway: setting a limit, refusing a wrong one,
  keeping limits across mode changes, refusing a verdict without a tick or a note, recording *changes needed* and
  *accepted*, and the closing report on completion (`tools/live_smoke.py`; 26 steps, all green against 1.0.0).

## 1.0.0 — a plan you can follow, answer, accept and close

The screen from the mockup, with only real data behind it: the plan as a graph under the orchestrator bot, each
step saying what its worker does now; an inspector that says why a bot was chosen; phases, a timeline of what
actually ran, and the one next action; Needs Attention that says which steps wait and what follows an answer;
limits a person sets; and at the end a person's verdict and a closing report. What 1.0.0 does not promise, and why
(it needs host interfaces a plugin does not have), is in PLAN.md *Release 1.0.0*. After installing, restart the
gateway once.

### Added

* **Plan steps a person can read** (1.0.0 R2). A step may carry its `phase`, a plain-language `summary`, a list of
  `acceptance` criteria and the `expected_result` it should leave behind — all optional, checked when given (wrong
  shapes dropped and named, long text cut and said), and written only when set, so every plan stored before keeps
  its content hash and the key Hermes sees for its cards. The planning brief asks for them; the worker's own
  instructions stay in `prompt`. `tests/test_readable_steps.py` (5).
* **The project plan reads as phases** (R3, the mockup's right column): the revision and how many steps are done
  with a bar, then each phase numbered with its mark (✓ done, ● running, ! stuck, ○ not started) and its count, and
  its steps beneath as 1.1, 1.2 … A plan without phases is one numbered list; steps without a phase in a phased
  plan are kept under *Other steps*. `desktop/src/phases.ts` (4 tests); harness.
* **The canvas reads like the mockup** (R4). The orchestrator bot is the plan's first node, with the plan's state as
  a whole (the derived lifecycle — *running*, *awaiting acceptance* …), joined to every step that starts the plan.
  Control nodes (fan out, join, done …) are small pills instead of full cards; connectors are right-angled along
  the flow; what the work has not reached yet is dashed (a control node counts as reached once a step before it is
  done), and an edge into a recovery step is orange. Each step card shows its bot, its state in words, and an
  activity box: the worker's latest tool call (*toolcall: terminal*) with its heartbeat beneath, why a blocked
  card waits in the host's own word (*waiting for an answer*, *waiting for another step*, *Hermes gave up after
  failures* …), or — before anything ran — the step's summary from the plan. Nothing in the box is invented: tool
  names come from the worker's session store, the block kind from the board (`verification[].block_kind`).
  *Fit* now fits the whole plan into the studio column (width and height), never below the readable floor; past
  it the minimap takes over. 31 keys in nine languages; harness check; one zoom test.
* **The inspector says what a step is and why this bot** (R5, the mockup's left column). On top: the step, its
  state with how long the attempt has run (the board's own times), the bot, and **Why this bot?** — whether the
  plan names it or who chose it for which revision, its role as *Settings ▸ What each bot is for* states it, and
  whether the allowed list admits it (`detail.why_agent`, only stored facts; 6 tests). Then what the step is for
  and its acceptance criteria, the **live activity** — the worker's last tool calls with their times, from its
  session store (`worker_trail` now carries `at`) — and two actions: **Open live session** and **Send
  instruction**, a comment on the step's card through the confirmed `handoff` door (*it does not stop or restart
  the step*). The technical rows (ids, lease, basis …) moved into *Technical details*. 29 keys in nine languages;
  harness check (why, criteria, times, one `kanban_comment` with the text).
* **Timeline and next action** (R6, the mockup's lower right). The timeline draws what actually ran: a bar per
  phase from its first step's start to its last step's end as the board recorded them, a phase still at work ends
  at *now* (dashed line), a phase that never started has no bar — there is no forecast. *Next action* names the one
  thing to do, in the order a person has to act: an answer only they can give (with *Answer*, to Needs Attention),
  accepting a finished plan, a paused plan, the steps that can start now (every step before them done), what
  runs — each with *Show*. `desktop/src/timeline.ts` (5 tests); harness check; 19 keys in nine languages.
* **The header reads like the mockup** (R7): *Project / Orchestrator* above, *project · plan* as the title (once,
  when they share a name), then the plan's state in words (the derived lifecycle, its reason on hover), the autonomy
  mode, and an orange-ringed **N need attention** pill that opens the list. `/status` names each plan's project.
* **Every new Needs Attention item leaves one event** (`orchestrator.attention.opened`), whoever raised it — the
  Validator's refusal raised one silently. The page follows the event cursor, so an item, the header's pill and the
  progress show without waiting for a board poll; the advisor no longer writes its own copy of that event.
* **Needs Attention answers § 12 in full** (R8): besides problem, cause, what was tried, options and the
  recommendation, each item says **which steps wait on it** (its own step and every unfinished step after it in the
  plan) and **what happens after your answer** — one of a fixed set of outcomes worded per language (your reply goes
  to the worker as a comment; try again or change; unblock on the board; store a corrected plan; recreate the card;
  check the board; a person decides). `views.attention` (`waiting_steps`, `after_answer`); 4 tests; harness.
* **A person says whether the result is right, and a plan ends with a report** (R9; A17, HP.15). *Complete* now
  opens with **Is the result right?** — *Accept*, or *Changes needed* with a note — recorded with a confirmed click
  as a person's statement about the revision (`record_verdict`, table `acceptance`, schema 7, event
  `orchestrator.verdict.recorded`); the latest counts, earlier ones stay in the history. There is no agent tool for
  it: an agent accepting its own work would be no check. Completing returns, and the panel shows, the **closing
  report**, built from records and read-only board reads: the goal, every step with its bot, its state as the board
  has it now, acceptance criteria, how long it took and its card, the recoveries performed, what stays open, and
  the verdict (`GET /workflows/{id}/report`). 10 tests (red first), 26 keys in nine languages, a harness check
  walking changes needed → accepted → completed → report. Run on a copy of a real database: every finished plan
  reads its steps as done (a first version read our sweep-only table and said *0 of 1*; caught there, test added).
* **A person sets the limits** (R10). *Autonomy* now lists the limits the engine enforces — cards at once, bots at
  once, branches per split, steps in the plan, automatic retries per step, automatic recoveries per plan, seconds
  blocked before an item — as number fields with their bounds; the confirmation names each change (*from → to*).
  The server checks them (`policy.SETTABLE_LIMITS`, `check_settable`: whole numbers within bounds, unknown names
  refused, nothing written on a refusal) and the audit row carries the limits before and after. Token and cost
  budgets are not offered: no such figures reach a plugin to enforce them against.
* **First steps for a stranger** (R11): the README (EN/DE) walks from choosing the orchestrator to the closing
  report, in the page's own words, and says what costs tokens.

### Changed

* **The check scripts default to nobody's machine** (R11). `tools/vm/check.sh` and `check-windows.sh` used one
  person's local model, port and Windows VM when nothing was set; a model is now used only when `MODEL_PORT` and
  `MODEL` name it (otherwise the agent turns are skipped and said so), and the Windows check needs `WIN_VM_DIR` and
  `WIN_USER`. Examples in tool docstrings, E2E headers and TESTING use placeholders; COMPATIBILITY says `~/.hermes`.
  `tests/test_release_hygiene.py` keeps it so: no home directory, private address or mail address in `release/`,
  and no defaulted model, port or VM in the check scripts (red against the old scripts).
* **SECURITY.md** says that accepting work is page-only and stored as a statement, not a verification.
* **Upgrading from 0.5.22 is tested**: a schema-6 fixture written by 0.5.22's own code migrates to schema 7, keeps
  its project and plan, takes a verdict, reads a closing report and keeps its limits on a mode change
  (`tests/fixtures/upgrade/schema6-v0.5.22.sql`, `tests/test_upgrade.py`). A copy of a real database with nine
  plans migrated and read the same way.

### Fixed

* **Changing the autonomy no longer resets the plan's limits.** `set_policy` replaced the stored limits with
  whatever was sent, so a mode change alone (which sends none) put every limit back to its default, and a change
  of one limit dropped the others. It now merges, and a mode change keeps the limits (`tests/test_limits.py`).
* **Limits were not checked.** `"5"`, `0`, `2.5`, `true` or an unknown name went through to the store; the first
  two would have stopped all work or made a limit text. Refused now, with the reason.
* **A read that answers nothing no longer crashes the page.** `useResource` read `gaps` from a `null` answer.
* **The harness picks a workflow only once its option exists** (`chooseWorkflow`): setting the chooser right after
  a navigation raced the list and failed now and then.
* **A card Hermes gave up on reads as failed** (A15). Hermes force-trips a card on its own bounded policy (a
  timeout, the iteration budget) and parks it after one failure: blocked, no block kind. It read as *blocked* —
  waiting — so a step that had run out of budget looked like one waiting for something. Now: blocked, no kind, a
  counted failure, and the last run ended by Hermes (not by the worker's own block) reads as *failed*.

## 0.5.22 — the advisor acts; the page in modules

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session — this release adds `orchestrator_advisor_sweep`); after `install.sh`, restart the gateway once.

### Added

* **The advisor acts, and it has handles.** Until now nothing ran the advisor's check in real use: `advisor_run`
  existed as an RPC no button pressed, and the scheduled job only read the status. Now:
  * *Needs Attention ▸ Advisor* shows when it last looked and what it found and did, the plan's recovery budget,
    **Check now** (a confirmed click) and **On a schedule** (turn on Hermes' one named job — off until you do;
    each run is one agent turn, so it uses your model).
  * **Automatic recovery** (REQUIREMENTS § 11, A14): a check that finds a step Hermes' failure breaker stopped tries
    it again through the same door a person uses (`retry_step`, `kanban_unblock`) — only where the plan allows it
    (not Manual, a declared `max_automatic_retries`, once per step and cause, a cap per plan), counted against the
    budget and audited as the advisor. Anything else is escalated: the step's Needs Attention item says why the
    advisor did not act, once, not on every check. A card waiting for an answer, another card or a capability is
    never retried. `advisor.auto_recover`; 11 tests (red first).
  * The scheduled job's prompt calls the new tool `orchestrator_advisor_sweep` once. A job created by an earlier
    version keeps its old, read-only prompt: remove it under Routines in Hermes and turn it on again.

### Changed

* **The page is split into modules.** `desktop/src/index.tsx` had grown to 5 252 lines; it is now 127 lines that
  register the plugin, and the page lives in `components/`, `hooks/`, `features/` (projects, workflow, plan,
  inspector, agents, attention, advisor, settings) and `app/` — moved mechanically, unchanged, verified by the
  typecheck, the 143 pane tests, the harness (55/55) and all five E2Es. The static audits (every button has an
  action, no literal colour, every translation key exists) now walk `src/` instead of reading a list of two files.

## 0.5.21 — every language Hermes ships; the review's P0 findings fixed

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway; after
`install.sh`, restart the gateway once — the pane's version notice says when the running backend is older.

### Added

* **Every language Hermes Desktop ships.** The pane now speaks Chinese (simplified and traditional), Japanese,
  Arabic, Russian, French and Spanish besides English and German — the nine languages Hermes Desktop bundles,
  following the language chosen in Hermes' own settings. The register is one module per language
  (`desktop/src/locales/<code>.ts`, 724 keys each) instead of one 1 600-line file; a test pins the list to the
  host's own, and every language is checked for missing keys, placeholders and code spans (commands and tool
  names stay as they are). Asked for by Noa3.
* **The workflow lifecycle is derived, not guessed** (`backend/orchestrator/lifecycle.py`). The stored `status`
  stays a control state (draft, validated, running, paused, blocked, completed, abandoned — a decision); a read
  adds what the board says: `reviewing` (every step has a card and every card is done — the result awaits
  acceptance; an agent's *done* is not a check, so nothing completes on its own), `blocked`, `failed`, `waiting`,
  `running`. `GET /status` carries it per workflow as `lifecycle` with the reason in words. 10 tests.

### Fixed

* **Parallel creates of one step made several cards.** Hermes' `idempotency_key` is not an atomic guard —
  `kanban_db.create_task` looks the key up before its write transaction ("a concurrent-create race may insert
  twice"). Four processes creating the same node at once with different op keys made four cards (shown red by
  a new multi-process test). The create of a node is now reserved inside the claim's `BEGIN IMMEDIATE`
  transaction: a second create — another click, Alpha's tool call, a resent request, any op key — is refused
  while the first is in flight (`node_in_flight`, nothing sent) and finds the binding once it settled (`bound`).
  A crashed attempt holds the node for at most two minutes (`RESERVATION_LEASE_S`), then the crash path takes
  over as before. `tests/test_concurrency.py` (real processes, a shared board modelling the host's
  check-then-insert), and the crash tests gained the case *right after a crash, another key waits*.
* **An agent choice could land on a revision nobody checked.** `assign_agent` checked the node on one read and
  wrote the row in another transaction with a head it re-read. Now the write re-reads the head and the binding
  inside its own transaction and refuses on any change, and the pane sends the revision the person looked at
  (`expected_revision`) — a choice made for revision 1 is refused once the plan is at revision 2. 3 tests.
* **`assign_agent` was the one write door without the literal confirmation.** It now demands `confirmed: true`
  like every other RPC write; SECURITY.md says what that flag proves and what it does not.
* **A late answer could overwrite the workflow you switched to.** `useResource` only checked that the
  component still existed, and the event log's poll merged a page for the workflow you had left into the new
  one. Every read now takes a ticket and only the newest may write (`desktop/src/hooks/latest.ts`, 6 tests with
  answers settling out of order); a change of selection drops the old data instead of showing it as the new
  one's. Harness: the seeded plan's detail answers 2.5 s late after the person went back to the other plan —
  the canvas keeps the other plan (red with the old hook, green now).

## 0.5.20 — choose, then straight to the first project; the plan top to bottom

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway; after
`install.sh`, restart the gateway once — the pane's version notice says when the running backend is older.

### Added

* **Choosing the orchestrator leads on to the first project.** *Use this bot* (in Settings ▸ Plugins ▸
  Orchestrator, or in the tab's own settings) now sends you to the tab, which opens on *Projects* with *New
  project* already open in that bot — name it, describe it, send. The request is stored once for that bot only
  and dropped after ten minutes, so another bot's tab or a later visit is not surprised by it
  (`orchestrator.ts` `requestStartFlow` / `takeStartFlow`, 2 tests; the host's own `host.navigate`). The
  first-steps card's *Create a project* opens the form too, instead of only switching tabs. Asked for by Noa3.
* **The plan flows top to bottom.** The canvas lays a plan out in rows from top to bottom — each step below
  the one it waits for, steps that run side by side next to each other, each row centred — so it reads like a
  list of steps. *Richtung ↓ / →* in the canvas header turns it left to right and back; the choice is kept for
  the app. `layoutGraph(graph, direction)` (3 tests, red first); harness: plan above features by default, left
  of it after the turn, kept across a reload. Asked for by Noa3.

### Fixed

* **Pause no longer reopens a finished plan.** *Pause* on a completed or abandoned plan set it to *paused* — it
  then counted as open again, also for the emergency stop. The backend refuses it with the reason, and the
  header's *Pause* is disabled on a finished plan and says why. Seen in Noa3's screenshot of a completed live
  run. 1 test (red first); the main E2E now checks the disabled button after *Complete*.

## 0.5.19 — a parked step is tried again

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session — this release adds the tool `orchestrator_retry_step`); after `install.sh`, restart the gateway
once — the pane's version notice says when the running backend is older.

### Added

* **A parked step is tried again — performed, bounded, counted.** Until now the advisor only *proposed* a recovery,
  and the recovery budget counted rows nothing ever wrote. When Hermes' failure breaker parks a card (blocked after
  repeated failed attempts), its open *failed attempt* item in Needs Attention now offers *Try again*: one
  confirmed click runs `kanban_unblock` on that card (Hermes moves it back to ready and resets its failure counter,
  so the dispatcher tries again), counts it as a recovery (`attempt.recovery = 1`), resolves the item and audits it
  as `orchestrator.recovery.retried`. Only where it can work: a card that is ready, running, done, or blocked
  waiting for an answer, another card or a capability is refused with the reason, and the pane offers the button
  only for a card the board shows blocked right now. Agents get the same door as the tool
  `orchestrator_retry_step`, bounded: Assisted/Autonomous only, only for a step whose plan declares
  `max_automatic_retries > 0` (default 0), one retry per step and cause, at most two per plan by default — a
  refusal hands it to a person (escalation). A person's confirmed click is always allowed and counted. One op key
  per recovery: a repeated click or a crash cannot unblock twice, a later legitimate retry is not mistaken for a
  replay; a refused unblock spends nothing. 9 tests (red first); harness: card parked → one confirmed click →
  `kanban_unblock`, the item resolved. RPC `retry_step`, tool `orchestrator_retry_step` (API.md).

## 0.5.18 — the replay shows what really happened

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Fixed

* **The replay shows what really happened, not only what our hooks saw.** In real use the dispatcher runs cards in
  the workers' profiles, where this plugin's hooks never fire: `alpha`'s log held not one `kanban.*` event, so the
  replay of a finished plan showed only that its cards were made. The replay now also folds the board's own record
  of every attempt (`task_runs`: began, ended, outcome — crashed or timed-out attempts included), from a new
  read-only route `GET /workflows/{id}/runs` that is loaded only when *Verlauf* opens. What both the hooks and the
  board recorded counts once (same card and kind within two seconds), so nothing bounces from done back to
  running. A board that cannot be read leaves the log alone and says so. Step times are now local, like the rest
  of the pane. Checked on a copy of `alpha`'s real database against the real board: each of the four plans with a
  card now has its attempt (e.g. began 18:45:58, completed 18:46:29) where the replay had nothing. 3 backend tests
  (all attempts in order, no content; no `task_runs` → a gap, not invented attempts; the route maps attempts to
  nodes — a mutation without the ordering fails), 3 pane tests (red first); the harness board records attempts
  like Hermes, and the replay check's last step is now the board's (`board.attempt.ended → features: done`) for a
  card finished with no hook firing.

## 0.5.17 — when each step began and how long it took

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **When each step began and how long it took.** The plan's list has two more columns, *Started* and *Took*,
  from the board's own records: Hermes sets a card's `started_at` at its first claim and keeps it, and
  `completed_at` when it is done — so the time includes retries. The workflow detail's verification items now
  carry `started_at` (readable and raw) next to `completed_at`; the list reads them from the detail it already
  has, no extra read. A step without a card, or one never started, shows a dash; a running one says so. A first
  version took the times from our hook events — but `alpha`'s real log holds not one `kanban.*` event (the
  dispatcher's cards move in other profiles), so it would have shown nothing in real use; the board is the
  source. The harness board now follows the host here too (first start kept, completion stamped). 1 backend
  test, 2 pane tests (a mutation that drops the "no start" rule fails); harness: *plan* began 04:23, took 1 min.

## 0.5.16 — back up now, and the tour covers the newest features

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **Back up now.** *Settings ▸ Diagnostics ▸ Back up now* copies the plugin database into `backups/` next to it
  after a confirmed click — SQLite's online backup, consistent while the gateway writes — as
  `<db>-manual-<UTC time>.db`; the newest five are kept, and the copies taken before migrations are never touched.
  Audited as `backup.created`. The card's backup line now names the newest copy by time (manual and migration
  copies interleave by name) and says both kinds. README EN/DE: how to restore (stop the gateway, copy the file
  over `data.db`, drop `-wal`/`-shm`). `backup_now` RPC; 3 tests (red first: the copy opens, passes
  `integrity_check` and holds the plan; five kept; migration copies untouched); harness: the click, the answer,
  and the card naming the new copy.

### Tests

* The real-app features tour also clicks the plan's list view (four rows from *Reproduce the bug*, a row
  selected) and the two new settings: *What each bot is for* stored, a broken *quiet hours* value refused with
  its reason. Passes in the real Hermes Desktop (~35 s).

## 0.5.15 — quiet hours, the plan as a list, V15 without a dead end

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **Quiet hours for desktop notifications.** A setting, *Quiet hours* (`HH:MM-HH:MM`, the desktop's local time,
  overnight like `22:00-07:00` allowed, empty for none; checked on the server). Inside the window the pane sends
  no desktop notification and keeps its mark, so what came up meanwhile is announced **once** when the window
  ends ("… (2 new items)"). The window is read only when there is something new to announce and kept for ten
  minutes, so an idle tab reads no more than before. Needs Attention itself is unaffected. `notify.ts`
  `inQuietHours` / `deliver` (2 tests; a mutation that ignores the window fails them), a settings test;
  harness: two new questions inside a window around "now" — no notification; the window cleared — one
  notification for both.

### Fixed

* **An independent review is no dead end with a single bot.** V15 (0.5.14) refused a review by the author of the
  work, also at start time — with only one bot, such a plan could never be finished. It is now an error only when
  another bot could review (the allowed agents, else the bots Hermes reports); with a single bot it is a warning,
  and `create_tasks` makes the card and says in its answer that the review is not independent. 2 tests (red
  first). The planning brief says "while another bot is available".

### Added

* **The plan as a list.** *Graph | Liste* in the canvas header shows the same plan as a table: one row per node in
  the order the work flows (from where the plan starts; ties as the plan lists them; a cycle loses no node), with
  its kind, bot, state (the canvas's colour) and card, and a summary per state above it. Control nodes are muted.
  A click or Enter selects the step in the inspector, as on the canvas; during a replay the list shows the
  replayed states. Reads well with a screen reader. `listview.ts` (4 tests, red first); harness: rows from *plan*
  on, each state as its canvas node names it, a click selects *features*, back to the graph.

### Tests

* The harness server reported a newly raised Needs Attention item as `existed: true` (it unpacked
  `open_attention`'s `(id, created)` as `(id, existed)`); found when the quiet-hours check's items seemed to
  vanish. Fixed in `tools/pane_server.py`.
* Both real-model E2Es (Strata) pass with the single-bot V15 rule: a real planner and real workers get through.
* The size-limit check read the zoom value from the first pressed button on the page; with the Graph/List
  toggle before it, that was the wrong one. It now reads the zoom group's own button.

## 0.5.14 — roles, an independent review, the features tour

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older. **A plan stored before this version whose review node shares the assignee of the work it
reviews is now refused by V15** when it is re-validated or a new revision is stored; choose another reviewer.

### Added

* **What each bot is for.** A new setting, *What each bot is for*: one `bot: role` line per bot (for example
  `vela: review lane`). It is checked on the server — a line that is not `bot: role`, a name that is not a Hermes
  bot name, or a bot named twice is refused with the line number — and the planning brief lists each bot with its
  role and says that a review goes to a different bot than the work it checks (V15). A bot without a line stays
  usable. Global or per project, like the other settings. 3 tests (red first); harness: a bad line refused in the
  pane with its reason, two roles stored from the pane, and the brief *Plan & build* would send names both.

* **An independent review.** A `review` node is not given to the bot that did the work it reviews — its nearest
  work nodes, looking through merge, parallel and other control nodes. The Validator refuses such a plan (**V15**,
  also in the validation report and the dry run), and `create_tasks` checks the assignees the cards would really
  get (start dialog, stored choice or plan), so a review cannot be routed back to its author from the dialog
  either. 5 tests (red first); harness and all E2Es unchanged and green.

### Tests

* **The new features, clicked through in the real Hermes Desktop** (`orchestrator.features.e2e.ts`, part of
  `npm run e2e`, ~30 s): first steps on a fresh install, a new workflow from the built-in *Build with review*, a
  second revision from *Bug fix* and its panel (*+3 … −2 …*), the replay bar saying the log has no node change
  yet, fullscreen in Electron and back, *Save as template*, the emergency stop and its way back, allowed agents
  in Settings, the diagnostics card, and a project duplicated through its *More …* menu. Native save dialogs
  (export, saving diagnostics) are left out on purpose.

### Fixed

* **The way back after an emergency stop was one click too far.** After the stop, the panel still showed its
  answer and the top-bar button already read *Resume after the stop* — but a click on it toggled the panel shut.
  The button now always opens a fresh panel (stop or way back); the panel's own *Close* closes it. Found by the
  real-app tour above.

## 0.5.13 — templates and first steps

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **Workflow templates.** *Neuer Workflow* starts from a template if you like: four are built in (one task, build
  with review, research and report, bug fix) and your own follow. *Als Vorlage* in the header keeps the selected
  plan's current graph — no cards, no autonomy, no project — as one JSON file in the plugin's data folder
  (`templates/tpl_….json`, written atomically, so it can be copied to another bot by hand). A template only fills
  the form; nothing is stored until the form is sent. Key and title follow the chosen template until you type
  your own. Your own templates can be deleted from the picker; built-in ones cannot. Saving and deleting are
  confirmed clicks with an audit event; a saved graph passes the Validator. `templates.py` (5 tests, red first),
  `GET /templates`, RPC `template_save` / `template_delete`; harness: save the seeded plan, start a new workflow
  from it (and see a built-in one fill the form), delete it again.

* **First steps for a new install.** Until the first plan exists, the canvas's place shows a checklist read from
  this bot — the backend answers, one bot is the orchestrator (recommended), a Kanban board exists, bots can do the
  work, autonomy (optional), the first project, a plan for it — each done, open or unknown, with an arrow on what is
  next and a button where a click helps (choose the bot / open Settings / create a project). The open steps name the
  real Hermes commands (`hermes kanban init`, `hermes profile create`). Pure logic in `onboarding.ts` (4 tests, red
  first); harness: a second, empty server shows backend, board and bots done, the project as next step, and its
  button opens the Projects tab.

## 0.5.12 — replay, revisions with reason and impact, minimap and fullscreen

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **Replay.** *Verlauf* beside *Vollbild* turns the canvas into a look back: a scrubber with ◀ / play / ▶ walks
  every step at which a node's state changed, as this plugin's event log recorded it — our own
  `orchestrator.task.*` and the Kanban hooks' `kanban.task.*` / `kanban.worker.*`, mapped to nodes by their card —
  with the time, the event and the state under the scrubber. Nothing runs again, and nothing the log never saw (a
  gateway that was not running) is filled in; the bar says both. *Live-Ansicht* returns. Pure fold in `replay.ts`
  (4 tests, red first); the harness seed now records its two started cards through the real hook handlers, and the
  check walks 5 steps: at the end *plan* is done and *features* running, at step 1 *features* has no state, and the
  event cursor stays where it was (39 → 39).

* **Re-planning you can follow.** The revision badge on the canvas is now a button (*Rev. 2 ▾*) that lists the
  plan's revisions, newest first: the reason each was stored with (the planner's or your `note`), what it changed
  against the one before — nodes added, removed, changed with the field names, edges — and its impact: changed or
  removed nodes that already have a card, with the sentence that a revision never changes a card. A read,
  `GET /workflows/{id}/revisions` (`revisions.py`, 5 tests; without the impact computation one fails); harness:
  a second revision renames a finished node, and the panel shows its reason, the changed title and the card.

* **A minimap and fullscreen for the plan.** In the studio the canvas is now its own scroll area, the height of
  its column. When the plan is larger than that, a small map in its corner shows the whole plan in the nodes'
  state colours with a frame around what is visible; a click there brings that part into view. When the whole
  plan fits, there is no map. *Vollbild* (beside − / Fit / +) shows the plan panel alone on the whole screen
  through the browser's Fullscreen API; Esc or *Vollbild beenden* leaves it; a window without that API gets the
  button disabled with the reason. Geometry in `zoom.ts` (`minimap`, `minimapScroll`, 2 tests); harness: no map
  while the seeded plan fits, a 21-node plan gets one, a click in its middle scrolled to 1413 of 2780 px, and
  fullscreen filled 1080 px and was left again.

## 0.5.11 — allowed agents, diagnostics, a copy before every migration, native Windows

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Security

* **Allowed agents.** *Settings ▸ Allowed agents* (global, overridable per project) names the Hermes bots the
  orchestrator may give work to; none ticked means every bot, so nothing changes until someone sets it. The
  server enforces it wherever work gets an assignee: a plan that names another bot is not stored (new validator
  rule **V14**, also shown in the validation report and the dry run), an agent choice outside the list is
  refused, and `create_tasks` checks each card's resolved assignee — the start dialog's pick, a stored choice or
  the plan — so a plan stored before the list changed, a planning agent or an imported file cannot route work
  past it. The planning brief names the list. Before this, a card for any bot Hermes has was created (the first
  test run showed `kanban_create` for a bot outside the list). 8 backend tests, 2 pane tests, harness: ticked in
  the real Settings UI, then a plan for another bot is refused with V14 and one for the ticked bot is stored.

### Tests

* **"Created with a description, it plans and builds by itself", as an E2E in the real app.** The setting
  *Plan automatically when a project is created* was wired in the pane but only its storage was tested. The
  autonomous spec now turns it on (with Autonomous) and then only creates the project: the confirmation says a
  planning session will start, the brief goes to a Hermes agent session, the plan is stored and started, the
  gateway's dispatcher hands the card to a worker, 100 %, Complete — no *Plan & build* click (that button stays
  covered by the main spec). Green on the first run, 60 s.
* The clean-machine scripts ran `hermes plugins remove … -y`; `remove` takes no `-y`, so on a reused VM nothing
  was removed and the "fresh" install reported *already exists*. Fixed in `check.sh` and `check-windows.ps1`.

* **Native Windows 11.** Official Hermes via its PowerShell installer, this plugin installed as the README
  says, the plugin doctor green (8 tools, 8 hooks), and real agent turns through the plugin's tools that read the
  status and store a plan, read back from the Windows plugin database (`tools/vm/check-windows.sh`). The whole
  unit suite passes there: 493 tests, OK. The first Windows run found 11 errors, all test-side: a test left a
  SQLite handle open (Windows cannot delete an open file), and the `install.sh` tests ran without a `bash` or
  started the script as if Windows knew shebangs — they now skip with the reason. Hermes' own Windows checker
  finds nothing in backend/, tools/ or tests/ (34 findings fixed in tests and tools before).

### Documentation

* README (EN/DE) brought up to date: it still described five panes, fifteen methods, "four writes", no button for
  a first workflow and a language switch in the header. Now: the seven tabs, what each does, a real screenshot
  from the real-model run, what the plugin deliberately does not do, and an honest *Status and limits*. API.md
  documented 15 of 31 RPC methods and 13 of 19 routes; it now names every door, and `tests/test_api_doc.py` fails
  when a method, route or tool is missing (or a row names one that does not exist).

### Added

* **A copy before every migration.** When an update has to change an existing database's schema, the plugin
  first copies it with SQLite's online backup into `backups/` next to the database
  (`data-schema5-20261215T001500Z.db`), keeps the newest three, and goes on; a new database is not copied, a
  current one not again. A failed copy is logged and shown, and does not block the update. *Diagnose* lists the
  copies. 5 tests (each old release's database is copied with its old schema and rows; a new database is not;
  pruning keeps three); without the copy, 4 fail.

### Tests

* **Updating from an older release keeps everything, without duplicate work** (`tests/test_upgrade.py`, 13
  tests). The fixtures were written by the real code of 0.1.0 (schema 3), 0.3.0 (schema 4) and 0.4.0 (schema 5),
  run from git by `tools/make_upgrade_fixture.py`: a plan with two revisions, its first card created, the plan
  paused, and a project holding it. The current code migrates each to schema 6 and then shows the same plan,
  card and pause, resumes it, does **not** create the card again, takes a third revision, and accepts projects
  and settings. Mutation-checked: a migration that resets plan states and drops bindings fails 9 of the 13.

* **The autonomous promise with a real model** (`orchestrator.real-autonomous.e2e.ts`, opt-in like the other
  real-model spec): Autonomous in Settings, a project with a one-sentence description, one *Plan & build* click —
  then no click. A real local model (Strata `nvfp4-nvfp4`) stored a valid plan **and started it** through this
  plugin's tools, Hermes' dispatcher handed the card to a real worker on its tick, and the worker wrote
  `NOTE.md` (`hello from the orchestrator`) and closed the card: 100 %, *Complete* offered, 1.7 min, seen in the
  real app. What it does not prove: that a plan is a good plan.

### Added

* **Settings ▸ Diagnose.** One card shows the plugin, schema and Hermes versions, how big the data is and where it
  lives, how many capability probes are fine, and the newest problems from the event log (failed creates,
  refusals, stale bindings …). *Diagnose speichern* saves the same as a JSON file for a support case — a read
  (`GET /diagnostics`, `diagnostics.py`). Not in the file: plans, prompts, task bodies, comments, event payloads,
  tickets, keys; every path has the home folder written as `~`, probe details included (the first draft leaked a
  path there — the test caught it). A problem's reason can name a plan by its title, and the card says so.
  3 tests; harness: the file carries neither the seeded prompt nor the home path.

### Changed

* **A calm project list.** Each project card shows its name, state, id and *Planen & bauen*; the six less
  frequent actions — export, duplicate, rename, link a plan, archive or restore, and delete (set apart, in red) —
  sit in one *Mehr …* menu, the host's own dropdown. Each still opens its own confirmation underneath. The real-app
  E2E renames a project through it; the harness stand-in renders the menu in a portal like the host does.

## 0.5.10 — emergency stop, a planner bound to its project, a real crash survived

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Security

* **A planning agent works in its own project only.** The pane records the session that received a project's
  brief; Hermes hands every plugin tool the calling agent's session (seen identical in the real app). A call from
  such a session that names another project, reuses the key of another project's plan, or starts, hands off or
  answers for a plan outside its project is refused before anything is written; a plan it stores without a
  project lands in its own. Ordinary chats, Kanban workers and the pane are not narrowed. 6 tests
  (`test_isolation.py`; with the binding disabled, 4 fail); the planning paths of all E2Es stay green.
* SECURITY.md's first known gap said no live write had ever run; the E2Es write to a real Hermes board now (only
  the cron registration has never run), and it says so.

### Tests

* **A real crash in the critical window, in the real app** (`orchestrator.crash.e2e.ts`, part of `npm run e2e`):
  Hermes' `kanban_create` has committed the card, our binding is not committed — and the backend dies on the
  spot (`os._exit`, armed by `HERMES_ORCHESTRATOR_FAULT` in that sandbox only; Hermes' own exit diagnostics then
  record `gateway.previous_unclean_exit`). App and backend restart without the crash point; the same click is
  refused as *still in flight* while the dead attempt's claim is young, and — with the claim aged past the
  15-minute stale window in the sandbox database instead of waited for — takes the claim over, gets the same card
  back from Hermes for the same idempotency key, and binds the node to it. One card throughout, counted with
  `hermes kanban list`. Until now this window was only simulated (`tests/test_crash_recovery.py`).

### Added

* **Emergency stop.** *Notstopp* in the top bar (shown while a plan is open) pauses every open plan at once —
  drafts included, so no agent starts one — after one confirmed click that says what it does not stop: Hermes'
  dispatcher keeps starting cards that are already ready, and running workers finish their turn (to stop one
  now: open its session from the node inspector and stop it there). The way back, *Nach dem Notstopp
  fortsetzen*, resumes exactly the plans the stop paused, each to the status its pause recorded; a plan a person
  had paused on purpose stays paused. Every plan goes through the ordinary pause (same policy row, audit event,
  restore rule). `actions.pause_all` (4 tests), RPC `pause_all`, `/status` counts (`emergency.open`,
  `held_by_stop`) so the button only appears when it can do something; harness: stop, restore, the plan paused by
  hand stays paused.

## 0.5.9 — export, import and duplicate; a second bot, autonomy and performance proven

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **Export, import and duplicate a project.** *Exportieren* on a project card saves one JSON file — the
  project, its settings and every revision of every plan — through the desktop's own save dialog (a read; nothing
  is written on the backend). *Importieren* beside *Neues Projekt* reads a picked file in the pane, says what it
  holds (plans, revisions) and what a file never brings, and creates a new project after one confirmed click.
  *Duplizieren* is the same in one step, under a new name. A file never carries what would act on its own:
  no Kanban bindings (an imported plan starts unbound), no autonomy (every plan starts in Manual, and a project's
  *default_autonomy* override is not carried), no events or runs. Every graph of every revision passes the
  Validator before anything is written, so a broken file leaves nothing behind (mutation-checked: without that
  pass a half project stayed). Plans get new ids and keys (`<key>@<project>`), because a reused key would append
  the import to someone else's plan. Backend `transfer.py` (5 tests), pane `transfer.ts` (3 tests), doors
  `GET /projects/{id}/export`, `project_import`, `project_duplicate`; harness: exported, imported and duplicated
  through the real handlers, no card id in the file, the copies are drafts in Manual without cards.
* **Search in the project list** — every word typed must appear in the name, goal or id; *1 von 2* and a plain
  *no project matches* when nothing does.

### Fixed

* **A project action could show the previous action's answer instead of its own confirmation** (one answer is
  shared by the project list). Opening any project action now starts from a clean slate.

* **`/projects` read the Kanban board once per project** — the slowest read in the pane (60 ms at 40 projects,
  growing with each one). One board listing now serves every project of a read (25 ms; a test holds it to one
  listing for five started projects).
* **A bot without the backend showed an error instead of the way forward.** In the real app the Orchestrator
  page on such a bot said *backend unreachable /events: 404: {"detail":"Not Found"}* next to tabs that could not
  work, instead of *Not set up in profile "default"* with the two install lines and *Choose the orchestrator
  bot*. The pane only recognised the host gate's *404 Plugin not found* (installed but not enabled); a plugin
  not installed in that profile at all has no route mounted, and FastAPI answers its own *404 Not Found*. Now
  `orchestrator.isNotInstalledHere` (pure, tested with all three real answers — gate, missing route, RPC
  *unknown method* — and with a 503 and a network error that are not it) decides, and the text no longer quotes
  one particular error.

### Changed

* **At 100 % the page points at the last step.** When the board reports every bound task done and the workflow
  is still open, *Complete* becomes the primary button (Pause steps back) and one line says why: *Every task is
  done, as the board reports it. Complete closes the workflow — nothing closes it on its own.* Completing stays
  the person's act, in every autonomy mode. The autonomous E2E now ends with it: the line shows at 100 %, one
  confirmed *Complete*, the workflow reads *completed*, the line is gone.

### Tests

* **Performance, measured against written budgets** (REQUIREMENTS 38.25 was *not met*: nothing was measured).
  `tools/perf_check.py` builds a large install on a real Kanban database and times every read the pane makes —
  all p95 ≤ 30 ms against budgets of 30–600 ms; the harness checks that the largest plan the Validator admits is
  drawn in 70 ms (budget 1.5 s) with a 24 MB page heap, and that the pane reads 15 times a minute when nothing
  runs. Numbers and method in TESTING.md § Performance.
* **An update while the gateway runs** (clean VM, `hermes serve` running since before the update): `hermes
  plugins update` replaced 0.5.6 by 0.5.8 and Hermes reloaded the plugin in place (*active in the running
  gateway now: hooks; deferred: tools (next session)*); `tools/live_smoke.py` against that same running gateway
  then read `plugin_version=0.5.8` and passed all 18 steps of the live path; the earlier plan was still there.
  Not checked: the plugin REST door after such a reload (it needs the desktop's authentication).
* **The orchestrator on a second bot, in the real app** (`orchestrator.second-bot.e2e.ts`, part of
  `npm run e2e`): the backend only in `alpha` (`install.sh --profile alpha`), the app's gateway serving
  `default`. The page says it is not set up in default; Settings ▸ Plugins ▸ Orchestrator shows alpha
  *ready*; chosen, a project, a planning agent running in alpha's own gateway, a plan, one card on the shared
  board assigned to alpha. Then the files: alpha's plugin database holds the project, the plan and the
  binding, and default has no plugin database at all. 51 s. This is the setup where the backend lives in one
  bot and the app serves another; it found the bug above.
* **The promise, end to end in the real app** (`desktop/e2e/orchestrator.autonomous.e2e.ts`, runs with every
  `npm run e2e`): Settings ▸ *Autonomy for new plans* → Autonomous, a project with a name and a description, one
  *Plan & build* click — and nothing else. The planning agent stores the plan and starts its task through the
  plugin's tools (policy: *autonomous, allowed, auto within policy limits*), the gateway's own dispatcher hands
  the card to a worker on its tick (nobody runs `kanban dispatch`; the sandbox ticks every 5 s), the worker
  closes it, and the tab shows 100 %. 51 s. The model is scripted: this proves the wiring and the policy, not
  planning quality (that is the opt-in real-model spec).
* Host observation on the way: in the first ~15 s after start Hermes re-runs plugin discovery several times and
  rebuilds the tool registry; a planner tool call inside the last run was told *Tool
  'orchestrator_define_workflow' does not exist.* The spec waits for discovery to settle; a person clicking
  *Plan & build* seconds after launch could see the same, and the planner then reports the missing tool.

## 0.5.8 — see what a running worker is doing

Backend and pane: `hermes plugins update hermes-orchestrator` reloads it in the running gateway (tools from the
next session); after `install.sh`, restart the gateway once — the pane's version notice says when the running
backend is older.

### Added

* **What a running worker is doing, in the inspector.** Under the worker line of a selected node whose attempt
  runs: *jetzt: terminal* and *zuletzt: search_files ✓ · read_file ✓* — tool NAMES only. The backend reads them
  (`GET /worker-trail`, `worker_trail.py`) strictly read-only (`mode=ro`) from the worker profile's own session
  store, where Hermes writes each tool call before any UI sees it; which session and which profile come from the
  board's run record for the card, never from the caller. No gateway call, no session attach: the host's
  `session.events.since` was tried first and dropped, because a read from a connection that never held the
  session is booked as a reconnect and would steer the next *Open session* on that connection. Arguments,
  results, message text and reasoning are never selected. Polled every 3 s only while the node is selected and
  the attempt runs. Tests: 8 against Hermes' own schema (names in order, the unanswered call is running, another
  session's calls never appear, the file is unchanged and writes are refused, finished attempts are not read,
  a refused profile name is a gap); harness: the trail shows, the seeded secrets in arguments and results do not,
  and no host session method is called; against real Hermes (E2E sandbox): the board's `owner_admitted` session
  is the store's `messages.session_id`, and the trail reads the worker's `kanban_complete`.
* The worker line sits right under *zuständig* in the inspector, so it is visible without scrolling.
* **The node card says it too:** *läuft 1 min · terminal*, *läuft 40 s · write_file ✓* — the running worker's
  latest call takes the pulse's place on the card line (a fresh call is itself a sign of life; a stale pulse
  keeps its own words and colour). One batched read for every running card (`GET /worker-trail?task_ids=…`,
  one board read, at most 20 cards) every 3 s, only while some node's attempt runs.
* **Seen with a real model in the real app** (opt-in E2E on Strata): while the worker ran, the inspector went
  *no tool call yet → recent: write_file ✓ → recent: read_file ✓ · write_file ✓*, and the card carried the
  call; the worker wrote NOTE.md and closed the card.

## 0.5.7 — the import preview tells the truth; calmer tabs

Backend and pane: reinstall into the orchestrator bot (or `hermes plugins update hermes-orchestrator`) and
restart the gateway once.

### Fixed

* **The board import preview reported two errors the import does not have.** It validated a bare pile of
  tasks — without the terminal node the importer adds and without the board's own links — and under a caller
  name the policy does not know (`'import-preview'`), so every preview said *V4: no terminal node* and *V12:
  unknown caller: denied*, and the pane told the person a plan that cannot start would be stored. The preview
  now builds the graph with the same function as the import (`views._import_graph`: tasks, the board's links,
  the added terminal) and judges it for the user who would click. Tests: the preview and the stored revision
  have the same nodes and edges and no errors (red on the old code with exactly the two findings seen).
* The rule table's headers are translated (*Regel · Knoten · Befund*).

### Changed

* **Tabs outside the studio use one readable column** (up to 1400 px) instead of a right column that showed the
  host state — profile, model, working directory and the window size — on every tab. That panel is now
  *Umgebung* at the end of Settings.

### Added

* **Side columns you can size.** In the three-column studio a handle sits between each side column and the
  canvas: drag it, or focus it and press ← / →; a double-click (or Enter) gives the column back to the automatic
  layout. The widths are kept app-wide in the plugin's storage and clamped so the canvas keeps at least 420 px
  (`studio.ts` `clampSides`, tested). Harness: +120 px by a real mouse drag, kept across a reload, reset on
  double-click.

* **A native notification when the orchestrator needs you.** Once a minute the pane reads the open Needs
  Attention items of the orchestrator bot (the same door as every read) and announces the ones that are new —
  *Der Orchestrator braucht dich: Release notes 0.5: Welches Dateiformat …*; a click opens the tab. A stored mark
  per bot means each item is announced once, and on first use the items already there count as seen. Delivery is
  Hermes' own plugin notification (`ctx.os.notify`): shown only while you are away from Hermes, throttled, and
  switchable under Settings ▸ Notifications. Reads back off to fifteen minutes when they fail (a bot without the
  backend); the timer stops with the plugin (`ctx.onDispose`). Logic in `desktop/src/notify.ts` (6 tests); the
  harness raises a real item and sees exactly one notification.
* **The clean-machine check** (`tools/vm/check.sh`): a fresh Ubuntu 24.04 VM, the official Hermes installer, the
  plugin installed with the README's one-liner from this checkout's committed state, Hermes' plugin doctor, and two
  real agent turns through the plugin's tools. Green: v1.0.4, *OK: … 8 tool(s), 8 hook(s)*, *Plugin version
  0.5.6; 0 workflows exist*, *revision 1 stored … reports 1 workflow*, and the row in the guest's database.

* **Node cards that say who is on them, live.** Every card on the canvas has a status edge in its state's
  colour, an agent chip (`@runa`) beside its type, and — for a node with a worker — the worker's line from the
  board's run record: *läuft 3 min · Puls vor 20 s*, *übernommen · Worker startet*, *seit 7 min kein Puls*,
  *completed · vor 2 min*, a retry numbered (*#2 …*). Only a running attempt with a recent heartbeat pulses,
  and not under `prefers-reduced-motion`.
* **A canvas that stays readable.** *Fit* no longer shrinks a wide plan to the column at any cost: it stops at a
  readable floor (80 %) and the canvas scrolls inside its panel; **− / Einpassen · NN % / +** in the canvas
  header zoom on purpose (`desktop/src/zoom.ts`, tested).
* **Answers that do not take over the page.** A successful write's answer opens folded — the engine's own
  sentence on two lines and the ids it wrote — with its full report (policy, requirements, Kanban writes,
  gaps) behind **Details**. A refusal still opens unfolded, because there the report is what to do next.
  Before, resuming a workflow put a half-screen report above the studio.

* **Install without Node.js.** `release/` holds the prebuilt package (agent half + pane), so
  `hermes --profile alpha plugins install Noa3/hermes-orchestrator#release --enable` is the whole install —
  Hermes names the plugin from `plugin.yaml`, puts the agent half into the bot and the pane into the app (where
  it starts off: Hermes Market ▸ Installed ▸ Orchestrator). `tools/build_package.py --release` writes it,
  `--check` and a suite test fail when it lags behind the code. The desktop E2E installs from the committed
  folder (`ORCH_E2E_INSTALL=release`).

### Fixed

* `install.sh` from a fresh clone (no build output) said the pane was "not built" and still sent the person to
  Settings ▸ Plugins ▸ Orchestrator, a page that would not exist; it now says the tab will not appear and how
  to build it. "Two steps remain" above three steps is gone.

## 0.5.6 — every node says what its worker is doing

Backend and pane: reinstall into the orchestrator bot and restart the gateway once.

### Added

* **The worker of every node, live from the board.** The inspector shows a bound node's latest attempt as
  Hermes records it — *running · attempt 2 on code for 3 min · heartbeat 20 s ago*, *waiting* (claimed, its
  worker session not started yet), *quiet* (no heartbeat for 5 min — a sign, not a verdict), or *ended:
  completed / crashed / blocked* — and **Open session** opens the worker's own session in the profile that
  runs it. Read from `task_runs` and the run's `owner_admitted` receipt with `mode=ro`: no gateway call, no
  polling of sessions, and from the receipt only the session id (never its state.db path, pid or the run's
  summary/error). The *latest* run, not `tasks.current_run_id`: Hermes clears that column when a run ends
  (`kanban_db.py:1846`), which the real-app E2E caught after the unit test — built on a hand-written
  lifecycle — had passed. The test now models the host's lifecycle, red first.
* **One Hermes package.** `tools/build_package.py` lays the plugin out the way `hermes plugins install`
  takes it — the agent half at the root, the pane as `desktop/plugin.js`, which Hermes Desktop copies into
  the app itself — and **`hermes plugins validate` passes it** (it did not before: the manifest now declares
  `provides_tools` and `provides_hooks`, derived from the code, which the validator requires; the old
  reason for leaving them out only applies to deferred platform plugins). `hermes plugins install
  file://…` installs and enables it in a fresh Hermes home; Hermes' install scan passes.
* **A real model in the real app** (`desktop/e2e/orchestrator.real-model.e2e.ts`, opt-in): a local model
  plans the project through the plugin's tool, a real worker does the task, the card ends `done` and the
  file is there. First run with Strata: green in 1.4 min, `NOTE.md` = `hello from the orchestrator`.

### Fixed

* **The inspector said "ready" while everything else said "done".** It kept its own copy of the workflow,
  which *Reload* never refreshed — seen in the real app after a worker closed the card. It now reads the
  page's single detail read, like the canvas, the plan and the order. Harness check, red on the old code.
* The activity panel's toggle is *Hold* / *Go live* (it was cut off in a narrow column), and the inspector's
  node count is translated.

### Added

* **The desktop E2E now covers the planning agent and the worker.** *Plan & build* is clicked in the real app
  and a real Hermes agent session stores the plan through `orchestrator_define_workflow`; later Hermes'
  dispatcher hands the card to a worker session that closes it with `kanban_complete`, and the tab shows
  100 %. The scripted model (`tools/mock_model.py`) learned `{{match:REGEX}}` arguments (to pass on the
  project id the brief names) and `"scope": "all"` (a worker gets its card outside the user message).

## 0.5.5 — one orchestrator for all bots

Backend and pane: install into the bot that becomes the orchestrator (`./install.sh --profile <bot>`), enable
it there, restart the gateway once, then pick it under Settings ▸ Plugins ▸ Orchestrator.

### Added

* **Choose which bot is the orchestrator — once, for the whole app.** Hermes discovers plugin backends per
  profile only, so "install it globally" is not something Hermes offers; instead the backend lives in one
  bot and the tab, which is app-wide, talks to it from every chat. The choice sits where people look for it,
  **Settings ▸ Plugins ▸ Orchestrator** (`ctx.registerSettingsPage`), and in the tab's own Settings; it lists
  every bot, probes each one (`/health` through that bot's route) and only offers *Use as orchestrator* where
  the backend answers, with the two lines to set it up elsewhere. It is kept in the plugin's app-wide storage
  (`ctx.storage`), so it survives restarts. With a choice, every read, write, session list and planning
  session goes to that bot through `host.requestProfile`; the header says *orchestrator: alpha*. Without one,
  the tab follows the focused chat as before and offers the choice.
* **`read`, a read-only RPC verb** answering every GET read through the same route table and handlers as the
  REST surface (`api.resolve_get`; nothing outside the GET table resolves, `..`/schemes/hosts are refused).
  Needed because the plugin REST door always follows the focused chat and cannot be pointed at another bot.
  A backend older than the verb is still read over REST where that reaches the same bot.
* **`install.sh --profile NAME`**: install into a bot by name (`default` is the root home); an unknown bot or a
  path is refused, nothing is created. The closing lines name the enable command for that bot and where to
  pick the orchestrator.

### Fixed

* **A workflow's cards stay on one board (I7).** A plan stored through the pane's form carries no board, and
  every start resolved "the board the host currently has selected" again without recording it: the tab said
  *no board pinned* next to a card on `default`, and switching boards in Hermes between two starts would have
  put the second card on another board. The first card now pins the workflow to its board (audited as
  `workflow.board.pinned`); a workflow that already has cards but no pin follows its cards, and cards on two
  boards refuse further starts instead of picking one. `tests/test_board_pin.py`, four tests, red before.
* **Found by clicking through the real app:** the empty studio showed three read errors ("no workflow
  selected") instead of saying what to do; disabled header buttons now say why (*Create or pick a workflow
  first*); the top row keeps clear of the window's own controls (the host's titlebar padding rule); the
  activity panel's toggle is *Pause live updates*, no longer a second button called *Pause*.
* **The canvas badge reads the board correctly.** `kanban_now.tasks` holds the bound *cards* by id; the pane
  declared and read it as counts per status. In the running app that never showed, because the real reader
  always adds an informational note ("state is a read, not a subscription") and the pane took any note for
  a failure — so the badge said "board unknown (see gaps)" for every workflow. It now counts this workflow's
  own cards (`studio.boardCounts`, tested): "board: 1 of 2 done · 1 running · 0 blocked"; a bound card the
  read did not return is reported as not on the board, and only a read that returned nothing while reporting
  gaps is "unknown".
* **Pause and resume keep their outcome.** After a pause was sent, the open panel re-derived its intent from
  the new status, turned into a resume form and wiped the outcome; the header button, now reading "Resume",
  closed that panel instead of opening one. Pause and resume are now separate header actions with a fixed
  intent per panel, and a send that would not change anything is disabled with the reason.
* **The studio fits its area.** The room was measured against the window and overshot by the page's bottom
  padding — and in the desktop by the status bar under the route. It is now measured against the nearest
  scrolling area, minus the padding.
* **`HERMES_ORCHESTRATOR_DATA` is honoured inside Hermes' own Python too.** The README promises it as the
  override; the resolver asked the host first, so in a shell inside Hermes' venv a scratch run wrote into the
  active profile's real database. An explicit override now wins for the path *and* the connection
  (`tests/test_paths.py`, red before the fix); without it nothing changes, and /preflight names the override.

### Added

* **Desktop E2E in the real Hermes Desktop** (`npm --prefix desktop run e2e`, `desktop/e2e/`): Playwright drives
  real Electron and a real `hermes serve` in a sandbox, with the plugin installed by `install.sh` — project,
  plan, start (one card, counted with Hermes' own CLI), no second card, pause, resume, restart of app and backend
  (new pid, still one card), complete. No window (headless ozone), no real model (`tools/mock_model.py`, a
  scripted OpenAI-compatible endpoint). See TESTING.md.
* **Browser harness** (`npm --prefix desktop run harness`, `desktop/harness/`, `tools/pane_server.py`): the
  unchanged `dist/plugin.js` in headless Chromium against the real backend handlers on a scratch database,
  21 checks and screenshots — see TESTING.md. `react-dom` 19.3.0 is a dev dependency for it only.
* The payload contract test also checks `Record<string, number>` values and one-line inline object types.

## 0.5.4 — a plan runs from "Start" to "Complete" on the real board, and the tab sees it

Backend and pane: after installing, restart the gateway once and reload the Orchestrator tab.

### Fixed

* **The tab and "Complete" now follow the board, not the last sweep.** Our record of each card's state
  (the projection) was written only by an applying sweep — the opt-in advisor job, a confirmed click, or
  our own Kanban hooks. In a real install the dispatcher and the worker run in other processes and
  profiles, so those hooks never see a card move: seen live, a card went ready → running → done, the work
  was on disk, and the tab still showed 0 % while `workflow_complete` reported the finished card as
  "never read". Every read that shows state (status, workflow detail, project progress) now lays a fresh,
  read-only board read over the stored rows, with the Reconciler's own derivation
  (`reconcile.board_projection`, `sweep_workflow(apply=False)`); the progress `basis` names the read time.
  A GET still writes nothing. `workflow_complete` reads the board before deciding and records what it
  read. An unreadable board keeps the stored state and says so — it never turns into "nothing outstanding".
* **The studio no longer crashes when a workflow is selected** ("d.events.filter is not a function").
  `DetailPayload.events` was declared a list of event rows since the first scaffold, while the backend has
  always returned the workflow's event *counts*; TypeScript believed the declaration, and the inspector's
  `d.events.filter(...)` shipped. The old layout rarely reached it; the studio selects a workflow on open, so
  every real profile hit it. The type now says what the backend returns (TypeScript then flagged the exact
  line), and the inspector takes a node's events from the event log the page already reads. New guard,
  `tests/test_payload_contract.py`: it reads the payload types from `api.ts` and holds them against the real
  read models — a field declared as a list must come back as one, a required field must be present. With the
  old declaration restored it fails with "DetailPayload.events is declared a list but returned dict".
* **The preflight no longer reports an installed pane as missing in a profile.** It looked for the desktop
  half under the profile home; the app loads it from the app root, which is where `install.sh` puts it.

### Changed

* **The Orchestrator tab is a Workflow Studio (design handoff V2, stage 1).** It opens on the workflow,
  uses the full width of the route, and lays itself out by the width it actually has (three columns from
  1180 px, canvas first with the side columns under it from 760 px, stacked below). A project head with
  breadcrumb, version/revision/status/board chips and the pause, autonomy and complete controls; four
  headline cards — verified progress (finished tasks only), tasks done of planned with running/waiting/
  stuck, agents at work, and remaining time, which says *unknown* because Hermes reports no run times; then
  inspector and activity on the left, the plan drawn in the middle with the dry run under it, and the
  workflow list, a compact project plan and the order the dependencies allow on the right. Selecting a node
  in the canvas, the plan list or the order moves all panels to it, and the activity can be narrowed to the
  selected node. The order panel is deliberately not a Gantt chart: a time axis needs run times. While cards
  of the shown workflow are out on the board, the studio reads the board again every 20 s and stops when they
  are done or another tab is open. Projects moved into their own tab. Numbers come from `desktop/src/studio.ts`
  (8 tests: control nodes are never work, a running agent is not progress, an unknown state is not done, an
  empty plan has no percentage, waves follow the dependencies and survive a cycle). Built only from Hermes'
  own components and theme variables. Not yet done from the design: top-down node cards with live agent
  feedback, zoom/fit/focus, resizable columns (stage 2).
* **Studio arrangement, after the first look in the running app.** The pause, autonomy and complete forms no
  longer sit open across the head: the title line carries compact buttons — dry run, new workflow, autonomy,
  complete, and pause/resume as the one primary action — and each opens its confirmation underneath, nothing
  acts on one click. The workflow is picked in the breadcrumb, so the right column holds the project plan and
  the order, as in the design. On a wide page the studio fills the window and every panel scrolls on its own
  with its header in view (inspector and activity | the plan drawn | plan and order); narrower pages keep the
  stacked layout. The drawing scales with its panel but never past 1.5× (a two-node plan filled the screen
  with 30 px type), and its metadata table became one quiet line. Native selects wear the host's own
  `desktop-input-chrome` class: `--ui-bg-input` alone is light in dark mode, which made them white boxes.

### Added

* **`tools/live_run.py` — one plan from "Start tasks" to "Complete", worked by a dispatched agent.**
  `create_tasks` puts a real card on the board, a repeated start must create no second card, pause and
  resume, then Hermes' own dispatcher hands the card to a worker, the tool reads the work back from disk,
  and the workflow is completed. Cost guard: before any card exists, the assignee profile's configured
  model is read from its own `config.yaml` and must equal `--expect-model`, or nothing is created.
  First run (2026-12-14, plugin in `alpha`, worker `code` on the local Strata model, free): the card went
  ready → running → done in 50 s, the file held exactly the requested line, no second card, pause/resume
  and completion worked — and one step failed: our own reads did not see the finished card. That is the
  first fix above.

## 0.5.3 — the first real planning run, and what it found

Backend and pane: after installing, restart the gateway once and reload the Orchestrator tab — the pane
says so itself until the backend has caught up.

### Fixed

* **The tab no longer reads one profile and writes another.** Hermes Desktop gives a plugin two doors:
  its REST reads go to the profile of the chat in focus, while `host.request` goes to the profile the
  window's gateway socket is homed on, which "does not follow the chat on screen". With a chat of a
  profile that has no orchestrator in focus, every read failed with `404 Plugin not found` while
  creating a project or a plan still worked — into the gateway's profile, where the tab could not show
  it; and "Plan & build" would have started its agent in that other profile too. Every host call now
  follows the reads (`desktop/src/scope.ts`): writes, the Sessions tab, the planning sequence (held open
  with `host.retainProfile` so the new session survives between `session.create` and `prompt.submit`)
  and "Open session". A desktop that cannot address the focused profile refuses instead of writing to
  the gateway's. The header shows the profile the tab acts on; switching chats starts the tab afresh for
  the new profile; and a profile without the orchestrator gets one card that says so, with the two lines
  that set it up there — no controls, no wall of red reads. Proven by 12 pane tests that record which
  door each call took (4 fail when the module falls back to the gateway socket).
* **Every door now agrees on who may be assigned (V6).** A Kanban assignee is a profile the host's
  dispatcher starts, and `define_workflow` validated against the host's profile list — but
  `validate_revision`, `assign_agent`, the import preview and the preflight read only the names already
  seen on the board. The same stored plan passed one door and failed the next (seen live: an agent's
  plan for `alpha` was accepted, then refused by its own validation), and on a fresh board nobody at all
  could be assigned. One source now answers for all of them (`registry.assignee_probe`): the host's
  profiles, plus names seen on the board; the board alone only when the profile list cannot be read, and
  then it says so. The preflight row reads "N profiles on this host, M assignees seen on this board".
* **The write-door check no longer calls a working door broken.** The probe behind
  `mutations.door` asks `kanban_list`, which answers with its task page and no `"ok"` key — unlike the
  write tools, which answer through the host's `_ok(...)`. Keyed on `"ok"`, the probe reported
  "kanban_list refused without giving a reason" for a door that worked; a planning agent read that and
  warned the person that starting tasks would probably fail. The unit test had fed the probe an invented
  reply with `"ok": true`; it now uses the host's real shape (`tools/kanban_tools.py` `_handle_list`).

### Added

* **`tools/live_plan.py` — "Plan & build" on the running gateway, on a model you name.** The pane's own
  sequence (`project_create` → `project_plan_start` → `session.create` → `prompt.submit` →
  `project_plan_record`), with the session created on `--model`/`--provider` and checked to report exactly
  that model before the brief is sent; otherwise nothing is sent and the run is recorded as failed. It
  then waits for the agent's turn, prints its tool calls and answer, and checks that the project holds a
  plan that validates and that nothing was started. First run (2026-12-14, profile `default`, local
  Strata model, free): 11 of 11 steps passed — the agent read the CHANGELOG, stored a one-task plan, was
  refused by V6, fixed the plan, stored it again, validated it and started nothing (`manual`). The two
  fixes above are what it found.

## 0.5.2 — see what a start would do before it happens

Backend and pane: after installing, restart the gateway once (`hermes gateway restart`) and reload the
Orchestrator tab — the pane says so itself until the backend has caught up.

### Added

* **Dry run (REQUIREMENTS 39.4).** "What would happen?" in the Graph tab, backed by
  `GET /workflows/{id}/dry-run`: which Kanban tasks a start would create and for whom, in which order and
  how many at once (capped by the policy), the longest chain, where work will queue, what can go wrong,
  the worst-case number of attempts including automatic retries, and whether your click is enough or an
  agent could start it on its own — with one overall answer that names every blocker. It mirrors the real
  start (`create_tasks`) but writes nothing and calls no model; tokens, cost and provider fallbacks are
  not readable by a plugin and are said to be unknown rather than estimated.

### Changed

* **A retry after a crash can no longer create a second Kanban card for the same node.** The key the
  host dedupes on was the ledger's op id, which carries the assignee and any op id the caller sent; after
  a crash between "the host created the card" and "we recorded it", a retry with another assignee or a
  fresh op id reached the host with a new key and got a second card. The key is now per node and plan
  content (`actions.kanban_create_key`), so every retry lands on the existing card; the dead attempt is
  closed as `superseded`, and the result says the card may be the earlier attempt's (with its assignee).
  Proven against a fake board that follows the host's own rule (`kanban_db.create_task`), counting cards
  rather than calls. One edge stays: a crash left unresolved from *before* this update used the old key,
  so a retry of that one cannot be matched by the host — it is reported as an unresolved earlier attempt.
* **A comment is never posted twice after a crash.** The host's `kanban_comment` has no idempotency key,
  so after an attempt died between posting and our record of it, reclaiming the claim used to post the
  same instruction to the worker again. Handoff comments and Needs Attention replies now ask the board
  first whether exactly that text landed on the task since the dead attempt (a yes/no read; the comment
  text never leaves SQLite — `SECURITY.md`); it is recorded instead of re-posted, posted once if it never
  landed, and nothing is posted while the board cannot be read. One limit: the host redacts secrets in
  comment text before storing it, so a text that contained one cannot be matched exactly and would be
  posted once more after such a crash.
* **A retried attempt starts its own clock.** `idempotency.begin` kept the failed attempt's timestamp,
  so a retry of something that failed more than 15 minutes earlier looked stale from its first moment —
  and a second click could reclaim it while it was still running.

* **The pane looks like Hermes Desktop and follows its theme.** Controls are the host's own components
  (`Button`, `Badge`, `Checkbox`, `Input`, `Textarea`, `Tabs`, `SegmentedControl`); every colour, type face
  and radius is a host theme variable (`desktop/src/theme.ts`), so light/dark mode, a theme switch and a
  live accent change repaint the tab. The graph's states use the theme's semantic colours. 74 literal
  colours are gone, and `desktop/test/theme.test.ts` keeps it that way.
* Eight sentences that bypassed translation now have keys in both locales.
* **The rest of the pane speaks your Hermes language too.** About 160 texts that were still English only
  — table headers, row labels, the node controls (create a task, the four handoffs and their confirmation
  sentences), Needs Attention, sessions, the graph's own labels and its screen-reader descriptions, the
  intro paragraph — now come from the register in both locales. The intro was also out of date ("four
  deliberate writes") and now describes what the pane does today. Developer references such as
  `actions.py:944-963` left the user-facing sentences; they stay in the code comments.
* `desktop/test/i18n.test.ts` now fails if the pane asks for a key that is not in the register (a raw
  key on screen), checked by planting a missing key once.

### Fixed

* An attention item without a workflow title or id showed the word "null"; it now shows "—".

## 0.5.1 — see the project move, and survive an update

### Added

* **Project card shows the live picture.** Progress from the projection (task nodes of each linked
  plan's head revision by last observed state; never-observed counts as "not started", a project without
  a plan says so), the planning agent's state from the host's live session list (working / waiting for
  you / finished its turn / not live / hand-over failed), **Open session** via the host's own
  `host.openSession`, and **Show plan** into the Graph tab. Re-reads on new events and on the host's
  `sessions.changed` push; no polling timer.
* **Version-skew notice.** After an update the pane is new at once, the backend only after a gateway
  restart. The pane now says which half is behind and the one step that fixes it, and the project card
  reads "unknown" instead of failing on fields an older backend does not send (`desktop/src/versionSkew.ts`).
* **`npm test` runs every pane test**, discovered by file name, and CI runs it (it ran none before).

### Fixed

* Deleting a project now also removes its project-scoped setting overrides and planning runs (rows of
  ours that would otherwise be unreadable and revive on id reuse). Plans and global settings stay.

## 0.5.0 — describe it, and an agent plans it

The user path is now: give a project a name and a description of what you want, press **Plan & build**,
and a Hermes agent plans it with the orchestrator's tools — visible as a session (where its questions land)
and as a plan under the project. A **Settings** tab decides how much it may do on its own.

### Added

* **Planning from a description.** `project_plan_start` records a planning run and returns a brief built
  by code (`backend/orchestrator/planning.py`) from the description, the effective settings and the tool
  contract; the pane opens an ordinary agent session (`session.create`) and sends it (`prompt.submit`),
  both keyed by the run id so a retried click reuses the session; `project_plan_record` stores which
  session got the brief, or why sending failed. The orchestrator makes no model call of its own.
* **Plans land in their project.** `define_workflow` (tool and RPC) takes `project_id`: the plan is filed
  under the project in the same transaction, and a *new* workflow starts with the autonomy configured for
  that project. An existing workflow is never re-moded by a settings change.
* **Settings tab** with global values and per-project overrides, each shown with where it came from:
  `default_autonomy` (manual / assisted / autonomous), `auto_plan_on_create` (off by default — it starts
  an agent on your model), `planner_instructions` (bounded text, guidance not a rule change). Only a
  person can change them (confirmed click); every value is validated against a declared spec.
* Migration 6: `setting` and `project_run`.

### Decided against

* **A separate "resolve problems automatically" switch.** Self-repair is the autonomy mode, which the
  policy enforces on every recovery action. A switch that could only reword the planner's prompt would be
  a control without enforcement, so it was removed before it shipped.

### Verified, and what is not

* 362 Python tests, 21 payload + 9 i18n + 6 planning-sequence tests, typecheck, build, import/name/manifest
  gates.
* **Not run live by the developer:** the planning hand-over itself. It opens a real agent session on the
  user's (paid) model, so the first live run is the user's own click.

## 0.4.0 — the two hinges the goal names, and the restart proof

A project could be created and could not hold a plan; a workflow had a status column and no door to
finish it. Both are what "create a project and run a workflow" and "abschließen" actually require, so this
release adds them — and proves the restart criterion the goal states, instead of asserting it.

### Added

* **`project_link` / `project_unlink`** — a plan can be filed under a project and taken out again. Both
  sides must exist, linking twice is not an error (while unlinking nothing is), and unlink says the plan
  is untouched: it removes one join row and nothing else. Pane: a `Link plan` button per project, whose
  plan list comes from the `/status` read rather than a typed id.
* **`workflow_complete`** — finishing a workflow. It writes *our* status column (I2 keeps Kanban the
  truth about the work) and reports what is unfinished **and what is unknown**, in three separate cases:
  a bound card read as `done` (nothing to say), a bound card read as anything else (`open_cards` plus a
  gap naming the state), and a bound card that was **never read** (`never_read` plus a gap saying the
  state is unknown). The third case is the one that matters: without it a workflow whose cards were bound
  but never read completes with an empty gap list, which reads exactly like a finished plan. "We never
  looked" is not "nothing is outstanding". Pane: `CompleteControl` beside pause and autonomy, showing the
  re-read status rather than "completed because it was clicked".
  * Deliberately **not** gated on `paused`: pausing means "stop delegating", completing means "I am done";
    forcing a resume first would be a fake ritual. The reasoning lives in the verb's docstring.
* **`tests/test_crash_recovery.py`** — the acceptance criterion as a test, not a promise:
  * the same `op_id` never dispatches a second `kanban_create`;
  * a lost binding with an intact ledger **replays** instead of recreating;
  * an in-flight claim (the state a killed process leaves) is refused rather than retried;
  * a fresh `op_id` still cannot duplicate a bound node, because the binding is the second guard.

### Fixed

* **The shared board fake moved to `tests/_support.py`.** `test_crash_recovery` imported `test_actions`,
  which the import gate refuses — and it was right to: a test importing another test module is how a
  suite grows hidden coupling. The gate caught it on the first full run.

### Changed

* `model.DONE_STATE` names the one node state that means finished, instead of the literal `"done"`
  appearing at each call site where a typo would silently make every completion check say "nothing is
  done".

## 0.3.0 — the four doors a person could not press

The backend had four verbs that worked, were tested, and were unreachable from the pane:
`define_workflow`, `import_board`, `assign_agent` and `set_policy`. That is finding A1's shape repeated
one layer out — a feature that exists and cannot be used — and it is exactly what § 37 refuses to call
production ready. All four now have a control, a confirmation sentence and a test.

`set_policy` had no handler at all: `store.set_policy` was written, tested and called by nothing, so every
workflow was Manual with the default limits forever and a plan with more parallel cards than Manual allows
could be authored and never started (A13). The door is a row on the policy table rather than a bypass —
manual can be left while in manual, an agent and the scheduled advisor are declined by name, and the audit
row records the mode the change came FROM, so a reader can tell which limits were in force when autonomy
was widened.

### Added

* **Create a workflow from the pane.** A form with a valid starter plan; the JSON is parsed before the
  send, so a half-typed document says so in the form instead of costing a refusal round-trip. Its tick
  states what the write does not touch: no Kanban task, no agent start, no repository.
* **Adopt the board the preview is showing.** The button disables itself while the preview reports
  validator errors, because storing a plan that cannot start is a refusal the backend would only repeat.
* **Choose who works a node.** The pick comes from `/agents` (host profiles plus the board's own history),
  never from typing. It disables for the three cases the backend refuses and names which: a bound node
  (Hermes has no re-assign), no options read, or no change.
* **`desktop/src/payloads.ts`** — every request body as a pure function, so "this button sends exactly
  these fields" is checkable without a host. Ten `node:test` cases, run through esbuild.
* **`desktop/test/i18n.test.ts`** — the guard the register needed: every key in every locale, and a
  translation keeps its English placeholders.

### Changed

* **Every sentence in the pane now comes from the register.** Fourteen card titles and tooltips were still
  hard-coded English, so German left half the pane untranslated. `grep -c 'title="[A-Z]'
  desktop/src/index.tsx` is the check: it was 14, it is 0.
* Reachability's verb inventory now names nine verbs (it exists to force that list to be updated).

## 0.2.0 — the half where the app loads it

The plugin could be installed and enabled and still show no tab. The cause was not the manifest and not
`hidden: true`: the desktop half was written into `<HERMES_HOME>/desktop-plugins/`, which for a
profile-scoped install is `profiles/<name>/desktop-plugins/` — a folder the app never reads. A desktop
plugin extends the *app*, so Electron loads standalone halves only from `<app root>/desktop-plugins/<id>/`
(`apps/desktop/electron/desktop-plugins-root.ts`). Proved on the running host: the Orchestrator entry now
appears in the navigation rail next to Kanban, and `/api/plugins/hermes-orchestrator/health` answers `200`
with `plugin_dir` naming the installed tree.

### Fixed

* **`install.sh` derived the wrong root for the desktop half.** It now resolves the app root from
  `$HERMES_HOME` — the root itself, or the grandparent when the home is `<root>/profiles/<name>` — and
  installs there. The agent half stays in the Hermes home. Both are printed, so an install says where
  each half went instead of leaving it to be discovered.
* **A pending P0 batch landed** (`cb23527`): every confirmed door compared with truthiness, so the string
  `"false"` from a JSON body authorized an advisor sweep; `attention_reply` had no server-side check at
  all; `pause` accepted a negated value. All of them now require literal `true`, `node_ids`/`assignees`
  are shape-checked before they can mean "apply to everything", and the offline suite pins `HERMES_HOME`
  so a fixture can never reach a real profile database.

### Added

* **English and German in the pane**, with a switcher in the header and a remembered choice. Text moved
  out of the JSX into `desktop/src/i18n.ts` as a keyed register with `{placeholders}`, so a further
  language is a data change. `missingKeys()` + a test keep a half-translated UI from shipping. Sentences
  that arrive from the backend as data (`reason`, `gaps[]`, `requires[]`) stay untranslated on purpose.
* `docs/screenshots/` with the first real capture: the navigation rail showing the Orchestrator entry.
* `README.de.md` as a full translation, with a language line at the top of both files.

## Unreleased

The first four steps of the brief's walkthrough, from a complex brief to work that may start: a fresh
install can now **create** a workflow, **validate** it, and **select the agents** who work its nodes. Each
of those had the same shape of gap — a backend that worked, tested and unreachable, or a door that answered
a different question than the one being asked. Every one of them writes only this plugin's rows: no Kanban
task is created, edited or reassigned anywhere in here. None of it has a pane control yet, because nothing
untested gets a button (`TESTING.md` category 12, `REQUIREMENTS.md` finding A5), so nothing below is claimed
as clickable.

### Fixed

* **Board timestamps are epoch seconds, and reading them as text silently aged nothing.**
  `tasks.created_at` / `started_at` / `completed_at` (and `claim_expires`) are integers — the host computes
  them from `int(time.time())` — while `advisor._parse_ts` understood only ISO-8601. Every duration we
  print therefore came back blank against a real board: § 9's *"which is running (running for 2 hour(s))"*
  never appeared, and no error was raised, because "cannot read it" is a legitimate answer. `model.host_timestamp`
  now reads both units (and refuses a bare `True` or an off-calendar number), the advisor delegates to it,
  and `workflow_detail.verification` returns the ISO form next to `completed_at_raw` instead of a number
  nobody can read. Found while proving step 12 (`TESTING.md` 12a, which also corrects 11c′).

### Added

* **`/workflows/{id}` now answers "where do I look?"** A `verification` block lists, per bound task, the
  host's own `assignee`, completion time, `workspace_kind`, `branch_name` and a `where_to_check` sentence —
  including the case the host actually produces for an unprovisioned card, `workspace_kind='scratch'`,
  which means *there is no branch to review* and is not the same answer as "we could not read the board".
  The block prints `columns_read` and `columns_never_read` from the allow-list itself, and a test plants a
  canary in `result`/`body`/`workspace_path` and fails if it ever reaches the payload: the end of a run is
  answered with a pointer, and the worker's output stays the profile that made it (§ 2).

### Changed

* **Resuming a workflow no longer announces work that does not exist.** Resume used to read "there is a head revision" as "this is running": define a plan, pause it, resume it, and the list said `running` over zero cards. Resume now restores the status the pause recorded (read back from our own `orchestrator.control.paused` event), and only when no such record exists falls back to `running` if a card was ever created and `draft` if not — naming the basis in `effect.restore_note`. A workflow that is genuinely `blocked` comes back `blocked` (`TESTING.md` 11e).
* **`/status` says how far the work got, separately from what the control state is.** Each workflow now carries `progress`: the derived states the last sweep saw, how many are `done`, `all_done`, and `seen_at` plus a `basis` saying the numbers are a read and not a subscription. It exists because `workflow.status` has no writer for `completed` or `abandoned` at all — four of the seven statuses in `model.WORKFLOW_STATUSES` are vocabulary without a speaker (REQUIREMENTS.md A16) — so without it a workflow whose every card is finished reads exactly like one that has not started.

* **A recovery proposal belongs to an item, not to a sweep.** `orchestrator.recovery.proposed` and its `create_recovery` policy_decision row were written on *every* sweep that still saw a failed node, and because the recovery budget can never be spent (see below) that never stopped: with the advisor job on, one stuck node wrote 96 rows a day for a decision no door had asked anyone to make. A node now earns one proposal per open item; resolving the item and still failing earns a fresh one, and the proposal carries the `attention_id` it belongs to. Proven live three-sweeps-at-once (`TESTING.md` 11d).
* **"Within budget" now says what it counts.** `recovery_allowance` reads `attempt` rows marked `recovery = 1` — and no door in this plugin writes one, so the number is a promise this product cannot keep. The text says so and points at the open item (`REQUIREMENTS.md` A14) instead of reading like an enforced cap; what actually bounds retries today is the host's failure breaker and the rule that one node gets one card.

### Added

* **A blocked card now says what it is waiting on.** The advisor takes the dependency edges the Reconciler already read and puts them in the finding: each parent's id, whether it is a task of *this* workflow, and what it is doing — `t_087dc032, which is running, node 'hold' of this workflow` — while a parent belonging to another workflow is named but left unjudged, because we do not read tasks that another workflow bound. If the links could not be read the text says the gate is unknown rather than absent, and `evidence.parents_read_ok` carries that distinction for the pane. A real gate now comes *before* the generic advice for the block kind: telling someone to answer a blocker on a card whose parent is mid-run is advice that cannot work. No extra board read — the links are the read `dependency_drift` already pays for, so a sweep still costs three. Proven live with a real `claim_task`, a real `block_task(kind='needs_input')` and a real `kanban_link` onto the stopped card, one parent ours and one foreign (`TESTING.md` 11c′).
* **Two host rules this setup made visible**, both now in the open: `block_task` refuses a card that is already `todo`, so a plan-gated card is not "blocked" twice, and `link_tasks` will not gate a *running* child — so the only reachable "blocked while gated" state is a card that stopped first and was linked afterwards, which is the shape the new text handles.

### Added

* **A stopped card now says which kind of stopped it is.** The advisor reads the board's own `block_kind` and `block_recurrences` and reads them out loud: a card waiting on a parent is "sequential work, not a failure" and the advice is to look at the parent; `needs_input` leads with answering it on the task; `transient` says let the host retry; and a card with no kind but a consecutive-failure count is named for what it is — the host's failure breaker stopped it, nobody asked a question, so reading the worker's session output comes first. Before this, a deliberate failure, a card waiting for a human and a card waiting for a parent produced one identical Needs Attention text ("no blocker text reached us on the kanban_task_blocked hook") — the kind of noise that makes an advisor get ignored. The kind lives only on the task row: the `kanban_task_blocked` hook carries `reason` but not `kind`, so the read-only view gained two columns, counters and labels only, still no content fields (`kanban_view.TASK_COLUMNS`). Verified against the real host, where a deliberate failure leaves `status='blocked'`, `block_kind=NULL`, `consecutive_failures=1` and no `blocked` event at all (`TESTING.md` 11c).

### Fixed

* **A refused handoff no longer reads as a handover.** The event row was typed `orchestrator.handoff.<kind>` whether the host accepted the write or refused it, so a log reader counting handovers counted refusals too. Refusals now carry a `.failed` suffix, matching `orchestrator.task.create_failed` and `attention.reply.failed`. Found by driving the real host: `kanban_request_review` refuses a card whose parents are still open and a reviewer that is not an installed profile, so refusals are normal traffic, not a corner case.
* **A failed write that raised no Needs Attention item left no event at all.** `_settle` appended the event only on success, or on a failure that also opened an attention item; a refused attention reply — the one place a person answers a worker — was therefore invisible in the audit log. It is recorded now, and the reply's failure branch has its own test.

### Added

* **Parallel and sequential work is now what the board enforces, not just what the plan draws.** A card
  whose incoming edge comes from a `merge` had no *direct* task parent, so it was created with an empty
  parent list — born `ready`, dispatchable while the branches the merge joins were still running, which made
  the whole fan-out-and-join vocabulary decorative. `Graph.task_ancestors` now walks through
  `parallel`/`merge`/`barrier`/`branch`/`split`/`dependency` to the nearest task on each path,
  `create_tasks` gates on that set and sends it as `parents`, and the refusal text names real task nodes
  instead of a control node that will never have a card. Proven against the real host: both branches
  released to `ready` together when their parent completed, and the joined card held in `todo` until both
  were done (`TESTING.md` 11a′).
* **The Reconciler notices a gate that is gone.** New cause class `dependency_drift`: the plan's task
  ancestors compared against the board's own `task_links`, because an unlink — deliberate, or a
  side-effect of archiving a card — silently turns sequential work into parallel work.
  `missing_from_board` is the dangerous direction and says so; `extra_on_board` is informational, and this
  plugin never unlinks anything. The read is counted: a sweep over bound tasks now costs 3 board reads
  instead of 2.
* **A finding with no door: the autonomy policy.** `store.set_policy` is written and tested and nothing
  calls it, so every workflow is Manual with four cards in flight forever, and a five-card fan-out is a
  reasonable plan this plugin cannot authorise through any interface (`REQUIREMENTS.md` A13). Recorded
  rather than quietly patched, because a policy door needs the same refusal discipline as the others.

* **A door that creates a workflow** (`actions.define_workflow`) — takes a graph as data, validates it, and
  stores it as a content-hashed revision, creating the workflow on the first call and appending revisions
  after that. It refuses instead of improvising: a graph the Validator rejects stores nothing and returns
  the findings; a graph identical to the head reports `unchanged` rather than padding the history; a
  superseded `base_revision` loses the race out loud instead of overwriting someone's newer plan; moving an
  existing workflow to another board is refused; and Unattended mode is denied, audited like every other
  denial (invariant I5). Unknown node and edge fields are dropped and *named* in the response rather than
  guessed at or silently ignored. Writes our tables only — no task is created, linked or commented on, so
  the board file stays byte-identical (invariant I2) and no confirmation is required to store a plan.
  Applying a plan remains `create_tasks`, which this does not touch.
* **Two ways to open it**: the RPC methods `define_workflow` and `import_board` (`rpc.py`), the latter
  requiring an explicit `confirmed: true` because it turns the board someone is looking at into "the plan";
  and the agent tool `orchestrator_define_workflow` (`tools.py`), which shares the one action so the RPC,
  the tool and any future button cannot drift apart (invariant I3). The agent path can never satisfy
  `explicit_user_confirmation`, so it still cannot create tasks, hand work off or pause a workflow.
* **Reachability as a test category** (`tests/test_reachability.py`, `TESTING.md` category 16). The verbs
  are enumerated from `actions.py` — a public function whose signature demands an `origin` is a verb,
  because an `Origin` records who asked — and the test fails if any of them is named by no door in `rpc.py`,
  `tools.py`, `api.py`, `views.py`, `advisor.py` or `hooks.py`. It also reads `desktop/src/api.ts` and fails
  if the pane spells out a method name this plugin does not register, the button-with-no-backend that
  arrives on screen as a transport error. `REQUIREMENTS.md` finding A1 survived 206 green tests precisely
  because no test asked this question.

* **A validation answer a reader can act on.** `GET /workflows/{id}/validate`, the new
  `validate_revision` RPC method and `orchestrator_validate_revision` now return the Validator's report
  *and* whether the workflow could be applied right now, as separate fields: `ok` is the plan,
  `policy.would_allow_apply` is the moment, and `policy.owed_right_now` names what still has to happen
  (in Manual that is `explicit_user_confirmation`). Before this, only the agent tool computed the second
  question, kept it to itself, and derived it from a table lookup that never sees confirmations — so it
  read as *allowed* for a Manual workflow that would refuse on the spot. The distinction is not
  decoration: a valid plan waiting on a person is the normal state of a healthy project, and a panel that
  renders that as invalid teaches people to ignore the panel. All three doors return an identical body,
  asserted by comparing whole payloads rather than selected fields.
* **The audit trail kept its meaning.** The RPC and the tool record the policy question they answered as
  one `policy_decision` row for `apply_revision`; the HTTP route records none, because the pane polls and an
  audit table that counts polls is how a refusal stops being findable. That asymmetry is tested in both
  directions instead of being a paragraph someone has to trust. A validation still writes no rows of ours
  and leaves the board file byte-identical (I2, I3, I5).
* **Two more reachability guards** (`tests/test_reachability.py`, now 6 tests): every public read view in
  `views.py` has to be named by a route, an RPC or a tool, and no HTTP handler may be defined twice in
  `api.py`. The second guard is not hypothetical — while adding this door I wrote a second `http_validate`,
  Python quietly let the later definition win, and the route table went on looking complete. The guard was
  falsified against a synthetic copy before being trusted.

* **Tasks getting created was made real, once.** The create door was driven against the actual Hermes
  write path — the host's own `kanban_create` handler, the host's own schema, a real board file in a
  scratch `HERMES_HOME`, `tools.registry.dispatch` bound as our seam — and it produced three real cards
  whose assignees came from step 4's stored choices, with the child gated on its parent, our read-only
  reader agreeing row for row, and a retry sending **zero** create calls. Isolated, and said as much: this
  was not the plugin running inside a live gateway, and no dispatcher was alive to pick the cards up
  (`TESTING.md` 11a, `REQUIREMENTS.md` A6).
* **A board that does not exist is refused before anything is created.** V10 now covers the workflow's own
  board in both doors, and `create_tasks` reads the board list from the host instead of certifying the one
  value under check. Hermes refuses to open a board it never created, so the old behaviour let a plan be
  authored, validated and *assigned* before failing on its first card. Where no board list can be read —
  Standalone, no Hermes install — the board is used as named and the answer says it was never verified:
  "we checked and it is wrong" is not the same sentence as "we could not check" (`REQUIREMENTS.md` A12).
* **A name gate** (`tools/check_names.py`, `TESTING.md` category 17, wired into CI): an AST pass over
  `backend/` that fails when a call site reads a name the file never defines. Byte-compiling and the import
  gate both accept such a call; only running that exact branch finds it, which is how the bug below survived
  251 green tests.
* **A door that selects an agent.** `assign_agent` (RPC) records that the person on the page chose a
  given agent for a given node, against the current head revision. Until then an agent could be named in
  exactly two places — inside the graph payload while authoring, or as an argument at the moment tasks were
  created — and nothing in the product could say "this node belongs to mica" and have it survive as a
  decision, even though § 10's policy table already carried an `assign_agent` row with no verb able to
  reach it (`REQUIREMENTS.md` finding A11). It writes one `assignment_choice` row and one event, so it asks
  no confirmation and fakes none. It refuses, with the reason in the answer: a node already bound to a
  Kanban task (Hermes fixes the assignee at creation and has no re-assign tool, so a plan-only change would
  manufacture the very drift the Reconciler reports), a control node, a completed or abandoned workflow, an
  agent the Registry probe cannot see once the workflow runs Unattended (P8), and any tool door in Manual
  (`user_choice`). There is deliberately **no** `orchestrator_assign_agent` tool: a registered tool that can
  only ever answer *denied* is a door painted on a wall.
* **A choice is a row, not a graph edit** — which is what makes it usable. `create_tasks` honours a live
  choice as the person's pick instead of making them choose twice, and the audit row names the source it
  used (`chosen in this call` / `chosen earlier by <who> on revision <n>` / `the definition, nobody chose
  it`). A choice made against an older revision is not honoured and is *named in the gaps*, because silently
  ignoring someone's decision is worse than refusing it. `GET /workflows/{id}` now returns
  `assignments.active` (each marked `current`) and `assignments.superseded`: a choice nobody can read back
  is not a choice the control centre has.
* **Migration 4** (`assignment_choice`, keeping history — a new pick supersedes the old row rather than
  overwriting it) brought the **first real migration-upgrade test**: `test_migrations_upgrade.py` builds a
  v3 database with an older migration list, fills it with a workflow, a revision, a policy, a decision and
  an event, upgrades it, and asserts every row survives and still reads through the public store API.
  `TESTING.md` category 14 was a gap only because there was one schema generation to upgrade *from*; it is
  now `Tested`.

### Fixed

* **The *stop and explain* path crashed.** When the Validator refused a revision at apply time,
  `create_tasks` called `_raise_attention(...)` — a helper that was never defined anywhere — so the plugin
  raised `NameError` at the exact moment it was supposed to write a Needs Attention item and tell the
  person why nothing had been created. It now raises the item through the helper that exists, in its own
  write transaction, and returns the `attention_id` inside the refusal. No test had ever made the Validator
  refuse there; two of them have to now, and `tools/check_names.py` fails the build on the shape of it.

* **A bad `caller` name was reported as a missing workflow.** `GET /workflows/{id}/validate` mapped any
  error without a revision to **404**, so asking whose permission a caller the plugin does not have holds
  answered "workflow not found" about a workflow that was there all along. The validator now names which
  client mistake it made (`bad_request`) and which workflow is missing (`unknown_workflow`), and the route
  answers **400** and **404** accordingly; **422** still means the plan is the problem, and an assignee the
  probe cannot see is still a V6 error rather than a quiet pass.

* **The declared schema version is a cap now.** `apply_migrations` looped over the entire migration list
  and merely *reported* `LATEST_VERSION`, so a database could be taken past the version the running process
  claims to understand whenever the list and the constant disagreed. Nothing shipped could hit it
  (`LATEST_VERSION` is the last entry by construction); the upgrade test found it by trying to simulate an
  older build, which is exactly the situation a cap exists for. Migrations above the declared version are
  skipped rather than applied.

* **`orchestrator_reconcile` showed the model no arguments.** Its schema carried its arguments under
  `input_schema` — the provider's wire shape — instead of `parameters`, which is the key the host reads
  when it builds the model's tool list (`tools/registry.py:793-800`,
  `agent/anthropic_message_convert.py:161`). The tool registered, and answered correctly when called by
  name, so nothing failed; a model simply never saw `workflow_id` or `board` and could not call it usefully.
  `test_phase4_surface.py` had asserted the wrong key, which is why the suite could not see it: the test is
  now written against the host contract rather than our own spelling, and one test asserts the shape of
  every tool schema we ship.

## 0.1.0 — 2026-12-14

First public release. The plugin works with **zero extra infrastructure**: no Redis, no queue, no second
server, no third-party Python dependency. Standalone is the default; the Distributed and Hybrid shapes are
documented as optional extensions of the same core, not shipped as features.

### Added

* **Plugin package** (`backend/`) — `register(ctx)` registers the read-only HTTP surface, the RPC methods
  and the agent tools; the module-level `router` never calls `ctx.*`, and nothing is scheduled, dispatched
  or spawned at load. Standard library only, host imports restricted to an allow-list that CI enforces.
* **Own state store** (`backend/orchestrator/db.py`, `migrations.py`, `store.py`) — WAL SQLite in the
  host-managed plugin data directory, forward-only migrations, immutable content-hashed workflow
  revisions with optimistic revision checks (`StaleRevisionError`), and an append-only event log with
  payload redaction.
* **Autonomy policy engine** (`policy.py`) — one table for `mode × caller × action` (Manual, Assisted,
  Unattended; the advisor and a tool-calling agent are distinct callers), explicit requirements such as
  `explicit_user_confirmation`, limits per workflow, and a `policy_decision` record for every decision
  *including denials*. Default mode is Manual.
* **Graph validator** (`validate.py`) — acyclicity, reachability, fan-out, depth, assignee and board
  binding checks; any `error` finding blocks task creation rather than warning about it.
* **Read-only Kanban view** (`kanban_view.py`) — board opened with the SQLite URI in `mode=ro`, a column
  allow-list that excludes `tasks.body` and the claim/lock columns, and `BoardUnavailable` instead of an
  empty answer when the board cannot be read.
* **Agent registry** (`registry.py`) — host profiles as capability, board assignees as presence, degraded
  and labelled when the profile API is absent.
* **Mutation engine** (`actions.py`) — the five host tools only (`kanban_create`, `kanban_comment`,
  `kanban_link`, `kanban_request_review`, `kanban_unblock`): create-and-bind a plan's tasks, hand off work
  with the four verbs the host actually offers, answer a Needs Attention item on the task that raised it,
  and pause/resume *this plugin's* next step. Idempotency ledger with replay, effect read-back, refusal
  sentences shown verbatim, and an `Origin` that records which door the call came through.
* **Needs Attention queue** (`attention` table + `/attention`) — deduped on
  `(workflow_id, node_id, cause_class)`, each item carrying the problem, the observed cause, what was
  tried and the options a human can act on.
* **Reconciler** (`reconcile.py`) — read-only drift between a head revision and the board it pins, with
  cause classes `task_gone`, `unbound_node`, `intent_not_landed`, `intent_ambiguous`, `orphan_task`,
  `board_unreachable`, node projections derived from the nine real Kanban statuses, and a repair that is
  *offered* only when the evidence is unambiguous.
* **Advisor** (`advisor.py`) — seven blocker detectors (`stalled_run`, `blocked_too_long`,
  `failed_attempt`, `unbound_node`, `contract_unmet`, `policy_breach`, `silent_degradation`), bounded
  recovery with one automatic attempt per `(node, cause class)`, a per-node cap and a global per-workflow
  budget, and hard stop into Needs Attention. **The advisor never writes to Kanban, never dispatches and
  never pauses**; recovery is proposed with `executed: false` and executed only through a permitted door.
  Each sweep logs its own cost.
* **Cron door** — exactly one named job, `hermes-orchestrator-advisor`, created idempotently through
  `cron.plugin_api.ensure_named_job` **only** from a confirmed `advisor_job` enable. Nothing is scheduled
  at load; `describe` installs nothing; refusals are recorded.
* **HTTP surface** — thirteen GET routes under the host's `/api/plugins/hermes-orchestrator` mount,
  including `/drift` and `/advisor`; a `false` answer always carries `error` and `gaps`, degradable routes
  answer 503 rather than 200-with-nothing, and `honesty` states what the answer is evidence *of*.
* **Plugin RPC** — eleven methods under `plugin.hermes-orchestrator.*`: `status`, `events`, `preflight`,
  `create_tasks`, `handoff`, `attention_reply`, `pause`, `reconcile`, `advisor`, `advisor_run`,
  `advisor_job`.
* **Agent tools** — seven `orchestrator_*` tools, four read-only and three write doors that cannot reach
  `explicit_user_confirmation`.
* **Desktop pane** (`desktop/`) — an **Orchestrator** entry in the Desktop sidebar: workflow graph with
  live node states, event log, Kanban board with import preview, agent registry, session tables, and the
  Needs Attention queue with its four write verbs behind ticked acknowledgements. `react` and
  `@hermes/plugin-sdk` stay external; `desktop/check-externals.mjs` proves it from the esbuild metafile
  instead of grepping the bundle.
* **Tooling** — `tools/gen_manifest.py` (single source of the shipped file set, `--check` in CI),
  `tools/check_imports.py` (import gate: no `socket`, `urllib`, `http`, `subprocess`, `threading`,
  `multiprocessing`, `asyncio`, `shutil`), `install.sh` for both halves with `--dry-run`.
* **Tests** — 206 stdlib-unittest tests (`TESTING.md` has the mandated matrix, including the categories
  this release does *not* cover), and `.github/workflows/ci.yml` running every gate plus a real install
  into a temporary `HERMES_HOME`.
* **Documentation** — `ARCHITECTURE.md` (invariants I1–I9 as normative), `COMPATIBILITY.md` and
  `PLUGIN_MINING.md` (file-and-line evidence for every host claim), `API.md`, `SECURITY.md`, `TESTING.md`,
  `TROUBLESHOOTING.md`, `PLAN.md`, `THIRD_PARTY_NOTICES.md`, and this file.

### Fixed

* `reconcile.sweep_workflow` returned a short dict for an unknown workflow id, so `reconcile.sweep` raised
  `KeyError: 'repairs'` and a mistyped id became a 500. The unknown id is now reported, and `GET /drift`
  answers **404** instead of an empty 200 that would read as a healthy board.
* `events.redact` recursed into mappings but not into scalars inside sequences, so a host row could carry a
  document into the event log. Values are now reduced to bounded scalars at any depth.
* The externals check scanned bundle *text* for import specifiers and could pass a bundle that imported
  something new. It now reads the esbuild metafile (`135badc`).

### Known gaps in 0.1.0 — read this before calling it a control centre

* **No live write path has been exercised.** No write has ever executed against a real `~/.hermes` board,
  and `ensure_named_job` has never been called, so no cron job has ever been created by this plugin. One
  read-only measurement was taken inside the installed Hermes 1.0.2 tree on 2026-12-14: the cron-door probe
  reported `available: true` with `ensure_named_job` present and `agent_scheduling_allowed: false`, and
  `available: false` from a bare system interpreter where `cron.plugin_api` cannot import (`TESTING.md`).
  Everything else rests on file-and-line evidence plus stubs. The first live smoke test is a milestone, not
  a formality.
* **No visual workflow editor.** The pane renders the graph and its live states; editing a revision from
  the UI does not exist. Revisions are created through the backend, and there is no fake "edit" affordance.
* **No advisor UI.** Advisor findings land in the same Needs Attention queue the pane already lists, but
  `/advisor`, `advisor_run` and `advisor_job` have no button. Shipping a button whose handler has never
  been exercised in a browser is the one thing the specification forbids twice.
* **No DOM/UI test.** The desktop half is gated by `tsc --noEmit`, the build and the externals check.
  `TESTING.md` category 12 states the gap and what closing it takes.
* **No autonomy toggle.** The stored mode is read from the plugin's own database and defaults to Manual;
  there is no endpoint and no control for switching modes.
* **No event retention.** The log is append-only with no rotation or pruning.
* **No WebSocket push.** The pane polls with a cursor because the host gives a plugin no outbound event
  channel and emits no `kanban.*` gateway events (`COMPATIBILITY.md`); the polling interval is visible in
  the UI.
* **Single-gateway.** One gateway process per Hermes home; two writing the same plugin database is not
  supported.
* **Assisted handoff is refused from the UI door** because its requirement
  (`advisor_recommendation`) cannot be satisfied by a click. The verb exists; the door does not reach it.

## Policy for later releases

Migration 4 and up must ship with an upgrade test (`TESTING.md` category 14). Any new write verb needs its
door, its refusal text, its idempotency key and a test that the agent tool door cannot confirm it. Anything
that changes a host contract needs the evidence line updated in `COMPATIBILITY.md` first, because the
document — not this changelog — is what keeps us from inventing Hermes APIs.
