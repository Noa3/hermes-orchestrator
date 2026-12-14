# REQUIREMENTS — the assignment, as a checkable contract

The development order for this project ("Entwicklungsauftrag — Hermes Visual Orchestrator") arrived as a
long free-text brief. Free text is not testable. This file turns it into numbered requirements, each with
the artifact that answers it and the evidence that it actually works, so that "done" means something a
reviewer can re-check instead of a mood.

**Provenance, stated plainly.** The original brief's full text is not stored in this workspace, so this
register is reconstructed from the project's own durable record — [IDEA.md](IDEA.md) (what was demanded and
why), [ARCHITECTURE.md](ARCHITECTURE.md) (§ 2 invariants, § 17 not-built list),
[PLAN.md](PLAN.md) (the steps and their records), [COMPATIBILITY.md](COMPATIBILITY.md) (the verified host
surface) and [TESTING.md](TESTING.md) (what has and has not been proven) — plus the release addendum and the
process rules that governed every step. Every line below cites something in this repository. Where a clause
of the original brief cannot be reconstructed from that record, it is listed under
*§ 9 Clauses this register cannot verify* rather than guessed at; re-supplying the brief's section list would
close that.

Statuses: **Met** · **Partially met** · **Not met** · **Not verifiable here**. A status with no evidence
behind it is a claim, and claims are what the working rules in [PLAN.md](PLAN.md) forbid.

## 1. Functional demands (`IDEA.md` § *What it must do*)

| # | Demand | Answer in the code | Evidence | Status |
| --- | --- | --- | --- | --- |
| F1 | Mirror reality: every node is a real task/session/agent/event, nothing invented | Read-only board access through a column allow-list; node state is a projection over the nine real Kanban statuses (`model.py:24`) | `kanban_view.py`, `views.py`; matrix categories 2–4 (`test_views_phase2.py`, `test_attention_view.py`, `test_phase4_surface.py`) | **Met in substance, unreachable in practice** — see finding **A1** |
| F2 | Show reasoning, never the mind | Every refusal and decision is stored with its reason and unmet requirements (`policy_decision`); hook payloads are redacted before insert | `policy.py`, `events.py`; category 8 (`test_events.py`); `ARCHITECTURE.md` § 17 "No reconstruction of chain-of-thought" | **Met** |
| F3 | Re-plan at runtime: split, swap, add dependencies, fan out, merge, branch, review, recover, skip, cancel — as a validated, versioned DAG | Ten node types (`model.py:18-19`: `task review recovery split dependency parallel merge branch barrier terminal`), full validator, append-only revisions with optimistic concurrency (`store.py:59-74`) | `validate.py`, `test_validate.py` (18 tests), `test_store.py` | **Partially met** — vocabulary and storage exist, the *verbs* do not cover it: no skip/cancel (`allow_skip_cancel` is declared in `policy.py:134` with nothing implementing it), no re-assign (the host has no such API, `COMPATIBILITY.md` § *What does not exist*), and no authoring door (A1) |
| F4 | Answer "what happened?" later — durable log, timeline, replay without re-running | Append-only, redacted event log with cursor paging: `GET /events?after&limit&workflow_id&types` | `events.py`, `api.py:125`; category 1–2 tests | **Partially met** — the log and the page are real, **replay is not built** (finding **A2**) |
| F5 | Ask the human at the right moment, with the concrete problem, cause, what was tried, options, recommendation; answer routes back | `attention` table opened by the advisor's seven detectors; `attention_reply` RPC and `orchestrator_reply_attention` tool bind the answer to the task that raised it | `advisor.py`, `rpc.py`, `tools.py`; `test_attention_view.py` (11 tests) | **Met** |
| F6 | Respect autonomy boundaries: Manual/Assisted/Autonomous/Unattended per workflow with hard limits, never bypassing Hermes approvals | Four modes as a decision table (`ARCHITECTURE.md` § 10), 20 declared limit dimensions (`policy.py:98-135`), server-side check on every door, refusals audited | `policy.py`, `test_policy.py` (10 tests), category 5 | **Partially met** — every dimension is *declared*; tokens, cost and wall-clock are **not observable** through the read allow-list (`advisor.py:656`), so those three are validated against a declared budget (`validate.py:364`) and cannot be enforced against real spend (finding **A4**) |
| F7 | Survive restarts; never dispatch a running task twice | WAL SQLite core, migrations, idempotency ledger keyed by `op_id` with effect read-back; plugin never dispatches at all | `db.py`, `migrations.py`, `idempotency.py`; `test_idempotency.py` (6 tests), category 13 | **Partially met** — durability is designed and unit-proven; category 13 is `Partial` (no two-process contention test) and no restart has ever been observed on a live host (A6) |

## 2. Non-goals (`IDEA.md` § *Non-goals*)

| # | Non-goal | Verified by |
| --- | --- | --- |
| N1 | Not a decorative visualisation, not a second Kanban | Category 3 asserts the board file is byte-identical after a reconcile and after a sweep |
| N2 | Not a competing scheduler | Kanban owns tasks, dependencies and claims; one named cron job, user-enabled, never installed at load (`ARCHITECTURE.md` § 9, `advisor.py:763-802`) |
| N3 | No invented Hermes APIs | `COMPATIBILITY.md` pins every call to file and line; `preflight.py` reports a door as missing instead of assuming it |
| N4 | No core patches | `plugin.yaml`: `pip_dependencies: []`, `python_dependencies: []`; `tools/check_imports.py` fails the build on forbidden or unlisted imports (43 files clean) |
| N5 | Not tied to personal hardware, host, OS, account or provider | Grep over `backend/ desktop/src tools install.sh plugin-files.json` for personal home paths, `localhost:<port>`, Windows paths and account names: **no matches**. All paths resolve through `paths.py`, every port and host comes from the host at runtime |

All five: **Met**.

## 3. Deployment variants (`IDEA.md` § *Deployment variants*)

| Variant | Status | Evidence |
| --- | --- | --- |
| Standalone, fully functional with no extra services | **Met** | Zero Python dependencies, one SQLite file, `install.sh` places both halves, CI installs it into a temporary `HERMES_HOME` and asserts the tree (category 10) |
| Distributed | **Not built**, by design | `ARCHITECTURE.md` § 14 designs it on the same core; the brief makes it optional and never a prerequisite |
| Hybrid | **Not built**, by design | as above |

## 4. The success walkthrough (`IDEA.md` § *Success looks like*)

The brief's acceptance picture, beat by beat, against what exists:

| Beat | Surface exists? | Proven? |
| --- | --- | --- |
| Submit one complex request and watch the graph grow | Partially — a graph can be validated and stored | **No.** No door creates a workflow (A1), so the first beat cannot be performed by a user |
| Two agents work in parallel from real session data | Yes — `/agents`, session list/active via `host-sessions.ts` | Read path unit-tested; never observed live |
| Click an edge, see who handed what to whom | Yes — `handoff`, event payloads | Unit-tested (`test_actions.py`); never observed live |
| Unplug a worker, see it resolve without a duplicate run | Kanban's own recovery, reported by `/drift` + advisor | Detection unit-tested against a real board file; the host half never observed |
| Answer a question inline, workflow continues | Yes — Needs Attention + `attention_reply` | Unit-tested; never observed live |
| Close the app, restart the gateway, same state intact | Durable by construction | **Not verifiable here** (no live host run) |

Overall: **Not met as a walkthrough.** This is the single most important line in the file: the product has
never been seen doing the thing it was commissioned to do.

## 5. Public-release demands (`IDEA.md` § *Public by default*)

| Demand | Status | Evidence |
| --- | --- | --- |
| Open source | **Met** | `github.com/Noa3/hermes-orchestrator`, visibility `PUBLIC` (checked with `gh repo view`) |
| Licence compatible with every dependency | **Met** | MIT (`LICENSE`), `THIRD_PARTY_NOTICES.md` licence gate, `react`/`@hermes/plugin-sdk` kept external, GPL-derived engine re-implemented from a description and never read as source |
| Installable through the native plugin system | **Met** | `plugin.yaml` manifest v2, `requires_hermes: ">=1.0.2"`, 27 shipped files, `install.sh --dry-run` then real install in CI |
| No mandatory side services | **Met** | Nothing to run but the gateway; advisor cron job is opt-in per `ARCHITECTURE.md` § 9 |
| English UI and docs, i18n prepared | **Not met** (finding **A3**) | English: yes. Prepared: no `provides_locales` in `plugin.yaml`, no `locales/*.yaml` in the shipped tree, while `ARCHITECTURE.md` C1 lists the field as part of the manifest |
| Marketplace publication | **Untouched, correctly** | Stretch goal; it has not driven any design decision |

## 6. Process rules that outrank features

| Rule | Status | How it is enforced |
| --- | --- | --- |
| Only interfaces verified against the installed version | **Met** | `COMPATIBILITY.md` file:line evidence; the one live probe this release cites is `advisor.probe_cron_door()` (`TESTING.md` § *What was measured on the installed host*) |
| Prefer public APIs over core changes | **Met** | No patch, no `sys.meta_path`, no monkeypatching (`ARCHITECTURE.md` § 17, import gate) |
| No fake buttons, no placeholder features | **Partially met** — see **A1** | Docs and descriptions now name only what exists; but a preview pane with no commit path, and a `store.put_revision` that only tests can reach, are the same failure wearing different clothes |
| Never claim a test passed that did not run | **Met** | `TESTING.md` carries `Gap` in categories 12, 14, 15 and `Partial` in 11, 13 rather than silence |
| Keep `PLAN.md` statuses honest | **Met** | Steps 1–8 recorded, each with a "where it stops" paragraph |

## 7. Findings — the distance between the brief and the build

Ordered by what blocks the brief's core scenario.

| # | Finding | Severity | Smallest honest fix |
| --- | --- | --- | --- |
| **A1** | **No door can create a workflow.** *(status: closed at the door, open at the button — see the fix cell)* `actions.import_board` (`actions.py:499`) is the only caller of `store.put_revision` (`actions.py:580`), and it is reached only from `tests/test_actions.py:533-556`. The RPC list (`version.py:80-90`), the HTTP surface (GET-only, `api.py:121-152`) and the agent tools (`version.py:56-62`) contain no import or define verb; the Desktop page calls exactly four mutations (`api.ts:459-462`) and its board pane is a *"what an import WOULD validate to"* preview (`index.tsx:8`). Consequence: `create_tasks`, `handoff`, `pause`, `reconcile`, `advisor_run` all take a `workflow_id` that no user can cause to exist | **P0 → P2** | **Fixed for the door side, this commit.** `actions.define_workflow` (new section 1 of `actions.py`) stores an authored graph as a content-hashed revision behind the `edit_workflow_definition` policy row and the Validator, refusing rather than improvising: a graph the Validator rejects stores nothing, an identical graph adds no revision, a superseded `base_revision` loses the race out loud, a board change is refused, and Unattended is denied — each audited (I5). Two RPC doors reach it, `define_workflow` and `import_board` (`rpc.py`), plus the `orchestrator_define_workflow` agent tool (`tools.py`). Evidence: 15 new tests — `TestDefineWorkflow` (9) in `test_actions.py` and six cases in `test_phase4_surface.py` — asserting no Kanban write, one identity per key, a refused draft that leaves no empty workflow behind, an audited denial, and an audit row that survives its own rolled-back transaction. **Remaining half: the button.** The board pane still previews an import with nothing to commit it and there is no "new workflow" affordance, so a person without a console cannot start a plan; that lands with the DOM harness (A5), per `ARCHITECTURE.md` § 17 — nothing untested gets a button
| **A2** | **Replay was promised and is not built.** It appeared in the shipped plugin description, the README headline and an `events.py` docstring that called it "a shipped feature". Corrected in this commit: the description now names reconciliation and the advisor, and `ARCHITECTURE.md` § 17 records replay as not built | **P1** | Keep it out of every user-facing string until the fold-up and its snapshot format exist; the log already carries the substrate |
| **A3** | **i18n is not prepared.** `plugin.yaml` has no `provides_locales` and no `locales/` ships, although the host auto-registers `locales/<lang>.yaml` before plugin code runs (`COMPATIBILITY.md:647`) | **P1** | Ship `locales/en.yaml` + declare the field, and move the page's strings behind one catalog so a second locale is a file, not a refactor |
| **A4** | **Three limit dimensions cannot be enforced.** Tokens, cost and wall-clock are outside the read allow-list (`advisor.py:656`), so a per-node token ceiling is a declaration the plugin cannot police | **P2** | Either find a real read path for usage or say in the UI that these limits are declared-and-validated, not metered |
| **A5** | **No DOM harness** (`TESTING.md` 12) | **P2** | A jsdom/playwright harness with one component test per verb; this is also what blocks an advisor surface, since nothing untested may get a button |
| **A6** | **The live write path was half-unexercised.** Nothing had ever called a real Hermes write tool (`TESTING.md` 11) | **P1 → P2** | **Create half closed by hand, 2026-12-14** (`TESTING.md` 11a): with `HERMES_HOME` pointed at a scratch directory and the host's own `tools.registry.dispatch` bound as our seam, one confirmed `create_tasks` produced three real cards with real ids, the step-4 agent choices arrived as their assignees, the child was gated on its parent, both readers agreed, and a retry created nothing. Running it against *this* install's real gateway still needs the plugin enabled there (a change to the user's install, so it is asked for, not assumed), and then one `handoff`, one sweep and one `advisor_job` tick |
| **A12** | **A workflow could name a board Hermes has never created.** `define_workflow` accepted any slug, and `create_tasks` handed the Validator `[board]` as the list of known boards — certifying the value under check — so a typo survived authoring, validation and assignment and died on the first card, where the host answers *create it with `hermes kanban boards create <slug>`* (`kanban_db_connect._refuse_dead_board_resurrection`) | **P2** | **Fixed in the commit after `2704a2d`.** V10 now checks the workflow's own board against the boards the host actually has (both doors), and `create_tasks` reads that list from the host instead of certifying its own. When nothing can be read — Standalone, no board directory — the board is used as named and the answer says it was never verified, because "we checked and it is wrong" and "we could not check" are different sentences |
| **A7** | **Graph vocabulary outruns the verbs.** `branch`, `merge`, `barrier` validated but had no runtime consequence, and `allow_skip_cancel` has no verb behind it | **P3 → P4** | **Gating half fixed in the commit after `d368565`: `Graph.task_ancestors` gives the control nodes their runtime meaning (a joined card waits for every branch — proven on a real board, `TESTING.md` 11a′), and `dependency_drift` reports when that gate is broken on the board. Still open: `branch` has no conditional evaluation, and skip/cancel still has no verb (`allow_skip_cancel` is read by nothing)**
| **A13** | **Nothing can set the autonomy policy.** `store.set_policy` is written and tested, and no door calls it — every workflow is Manual with `Limits()` (four cards in flight) forever. A plan of five parallel cards is refused by V11 with no way for a person to authorise it except writing SQLite by hand, which is how step 6's live proof had to shrink its own plan | **P2** | **Open.** Needs a policy door (mode + limits) with the same discipline as the others — audited decision, refusal reasons, no silent widening of Autonomous — and the pane toggle belongs to A5. Until then this row and `API.md` are the only honest answer |
| **A14** | **No door performs a recovery, so § 11's budget can never be spent.** `recovery_budget()` counts `attempt` rows marked `recovery = 1`; the only writer of that table is the advisor, which hard-codes `recovery = 0` on purpose ("the advisor recorded, it did not recover"). So `recovery_allowance()` answers "within budget (0/1)" from a ledger nothing in this product can move, and the guarantee that actually holds is the host's failure breaker plus our one-card-per-bound-node rule | **P2** | **Open.** Proven live with the rest of step 10 (`TESTING.md` 11d): the person is asked, answers, and the answer lands on the board as a real comment — that half works. The missing half is a door that performs a bounded recovery and *spends* the budget it is granted; until then the advisor's "within budget" text says what it counts rather than implying a guarantee (`advisor.recovery_allowance`) |
| **A15** | **A card the host force-trips is never read as failed.** `_record_task_failure` can trip on the caller's own bounded policy — iteration budget exhausted, timeout — and parks the card at `consecutive_failures=1`, one short of the counter our `derive()` needs for `failed`. We read it as `blocked`, so the only thing a person hears about a card that ran out of budget is `blocked_too_long`, an hour later, with no recovery proposed | **P3** | **Open.** Seen live in the step-10 proof. Changing the § 8 node machine is not a step-10 decision: the honest signal would be status `blocked` + no `block_kind` + a failure counter, which is the same evidence `_stopped_meaning` already reads for its text |
| **A16** | **Four of the seven workflow statuses have no writer.** `model.WORKFLOW_STATUSES` is `draft, validated, running, paused, blocked, completed, abandoned`; only `draft` (at creation), `running` (at `create_tasks`) and `paused` (at pause) are ever written, and resume restores the recorded status. Nothing sets `validated`, `blocked`, `completed` or `abandoned`, so a workflow whose every card is finished keeps reading `running` and a finished plan is indistinguishable from an abandoned one | **P2** | **Partly mitigated.** `/status` now carries a derived `progress` block (`all_done`, `states`, `seen_at`, `basis`) so the pane can say the work is finished without us inventing a status — proven live (`TESTING.md` 11e). What is still missing is the *decision*: whether a sweep may move `status` to `completed`, and what `abandoned` would mean, are § 8 control-plane questions, not a read-model patch |
| **A17** | **Nobody can record that the end result was checked.** Step 12 gives a person the pointer — assignee, completion time, workspace kind, branch, and where the worker's own summary lives — but there is no door that records their verdict. `handoff(kind="review")` can ask a reviewer profile (step 7, and the host reassigns the card), yet the reviewer's answer arrives as host review events we never subscribe to: our four Kanban hooks are `claimed`, `blocked`, `worker.exited`, `worker.stale_claim`. So a run ends with `progress.all_done=true`, a pointer, and no trace of whether anyone agreed it was right | **P3** | **Open.** Proven live in the step-12 proof. Closing it means either reading the host's review verdict through a verified interface we have not touched, or an explicit "I checked this" door on our side whose record says it is a human statement, not a host fact — and that decision, like A16's, is about the control plane rather than the read model |

## 10. The second assignment (§§ 38–39) — numbered, not prose

The follow-up brief added two blocks: a production-readiness order (§ 2–37) and a set of binding extras
(§ 39.1–39.7). Free text does not survive an agent handover, so both are recorded here as rows. **No row
below is claimed done unless its evidence column names something a reviewer can re-run.** Priority follows
the brief's own P0–P3 ladder.

| # | Demand (short form) | State now | Where it lands / how it is proven | Priority |
| --- | --- | --- | --- | --- |
| **38.1** | Own **Orchestrator** navigation entry beside New Session / Sessions / Kanban, own icon, light+dark, keyboard, persistent settings | **Met** — the entry is in the live rail next to Kanban (`docs/screenshots/navigation-rail.png`, `sidebar.nav` contribution); the rail is themed by the host, so light/dark follows it | `desktop/src/index.tsx` registration; verified on the running 1.0.3 desktop | P1 |
| **38.2** | Project management inside the tab: create, rename, duplicate, search, archive, restore, export, import, delete, switch, several at once | **Partially** — projects are real (migration 5) with create, rename, archive, restore, delete **and link/unlink** as doors *and* pane buttons, each confirmed and audited as an event, and a project's plans survive its deletion (`kept_workflows`); still missing: duplicate, search/filter, export/import, and running several at once | `tests/test_projects.py` (10), `tests/test_rpc_projects.py` (15), `desktop/src/index.tsx` ProjectBar | P1 |
| **38.3** | Kanban strictly optional: Standalone / Kanban / Automatic, one Execution-Adapter interface, no double execution | **Partially** — every read works without Kanban (`preflight` reports it missing instead of pretending), and the plugin never dispatches; the three-mode model and the adapter interface do **not** exist | `ARCHITECTURE.md` § 9 is the constraint; a new ADR is required before code | P1 |
| **38.4** | Central settings page (General … Advanced, 13 categories) with global defaults and per-project overrides | **Not met** — no settings surface; `policy` limits are per workflow and no door writes them (A13) | depends on 38.2; the policy door is the first half | P1 |
| **38.5** | Agent registry the user curates: import profiles, roles, enable/disable, allowlist, fallbacks | **Partially** — `/agents` reads the host's profiles and the board's assignees, and the inspector now assigns one (`assign_agent`, its pick derived from those reads, never typed); **nothing** is stored or curated — no allowlist, no roles, no enable/disable | `registry.py` reads; `desktop/src/index.tsx` NodeControls assigns | P1 |
| **38.6** | Agent health states (11 states) with the evidence behind each | **Partially** — busy/idle is derived from real board claims; provider, quota and auth states are unknown and are reported as unknown rather than guessed | `views.py`; the "unknown is not available" rule is enforced in `honesty` | P2 |
| **38.7** | Provider health without token burn: cache, backoff, cooldown, circuit breaker, no default paid probes | **Not met** — no provider probing exists, therefore nothing to cache | must reuse Hermes' own `fallback_providers` / provider runtime; never invent an endpoint | P2 |
| **38.8** | Model router: ordered providers, drag-and-drop, ten strategies, per-task-type rules, capability gates | **Not met** — routing is delegated entirely to Hermes, which is the correct default while this does not exist | `COMPATIBILITY.md` records what the host already does; a plugin router would have to justify itself | P2 |
| **38.9** | Automatic model / agent / orchestrator fallback from persisted state, no duplicate work, no widened permissions | **Not met** — there is no orchestrator agent of our own to fall back from; recovery is the advisor's proposal only | needs 38.2 (persistent project state) first | P2 |
| **38.10** | LLM plans a project from a request, validated before execution, four complexity levels | **Partially, with a door** — the pane creates a workflow (form, JSON parsed before send, confirmed) and `define_workflow` validates it; the planning step itself (an LLM writing the plan from a brief), complexity classification and the auto-decision whether a project is warranted are still missing | `desktop/src/index.tsx` CreateWorkflowForm; validator + revisions exist | P1 |
| **38.11** | Dynamic re-planning with revisions, visible reason and impact; conditional branches with real semantics | **Partially** — revisions are append-only and content-hashed with optimistic concurrency; skip/cancel/re-assign verbs do not exist (F3) and branch nodes have no execution semantics | `store.py`, `validate.py`; F3 lists the gap | P2 |
| **38.12** | Professional GUI: overview, workflow canvas (pan/zoom/minimap/fullscreen), live inspector, timeline, Needs Attention, project chat, real loading/empty/error states | **Partially** — graph (top-down, zoom, pan), inspector, event log and Needs Attention exist; no minimap, no project chat, no timeline view, no fullscreen | `desktop/src/graph.tsx`; no fake live data anywhere | P1 |
| **38.13** | Alternative views: board, list, timeline, agent, activity, milestone — one shared model | **Partially** — graph, board (Kanban read-only) and agent registry exist as panes; list/timeline/milestone do not | every view must read the same rows, never a second store | P2 |
| **38.14** | Autonomy modes Manual/Assisted/Autonomous/Unattended per project, server-side checked, never faked | **Partially** — the four modes and 20 limit dimensions exist as a decision table, are enforced on every door, and a person can now change the mode (`policy_set` + `PolicyControl`, audited with the mode it came from) — per workflow, not per project, and with no limits editor yet | `actions.set_policy`; `tests/test_rpc_policy.py` (8 tests) | P1 |
| **38.15** | Project controls incl. emergency stop, distinguishing "stop delegating" from "stop running sessions" | **Partially** — pause/resume of our own control plane exists and says what it does not stop, and **completing** exists as a door and a button: it writes our status and reports every bound card the last board read still shows unfinished as a gap; per-task pause, cancel, retry and a global emergency stop do not exist (the host has no such door) | `actions.set_pause`, `actions.complete_workflow`; `PAUSE_SCOPE` is the sentence | P1 |
| **38.16** | Recovery + self-healing with budgets, loop prevention, escalation | **Partially** — seven detectors and a bounded proposal exist; nothing *performs* a recovery (A14) | `advisor.py` | P2 |
| **38.17** | Notifications and user decisions, deduplicated, quiet hours, host channels only when configured | **Partially** — Needs Attention is the in-app channel and works; no desktop notification is sent, no dedupe window, no quiet hours | `attention` table; a notification must not be the only record | P2 |
| **38.18** | Durable execution: every listed fact persisted, restart reconciliation, atomic reservations, idempotency, OCC | **Partially** — WAL SQLite, migrations, idempotency ledger with effect read-back, append-only revisions. The crash *between* host mutation and local commit is now exercised (0.5.2, `tests/test_crash_recovery.py` against a fake board that follows the host's own idempotency rule): the key the host sees is per node and plan content (`kanban_create_key`), so a retry after such a crash — same click after the stale window, a new op id, or a different assignee — lands on the existing card; the dead attempt is closed (`superseded`) and the result says the card may be the earlier attempt's. Comments (handoff and Needs Attention reply) — the one write the host cannot dedupe — ask the board after a dead attempt whether the exact text already landed, post nothing when the board cannot answer, and a re-claimed attempt now starts its own clock so a second click cannot reclaim it mid-flight. **Open:** a crash test of the real process (only simulated by reproducing the state it leaves); review and unblock are not re-checked (a repeat changes no state twice, but may surface a host refusal) | `db.py`, `idempotency.py`, `actions.kanban_create_key`, `actions._comment_after_crash`; `TESTING.md` category 13 | P0 |
| **38.19** | One versioned handoff standard (12 fields), references instead of copies, no full worker transcripts in the main agent | **Partially** — `handoff` carries kind + body + task binding; the 12-field standard does not exist | `actions.handoff` | P2 |
| **38.20** | Token and cost discipline: deterministic logic for state/graphs/budgets, LLM only for planning and judgement; measured vs estimated vs unknown cost | **Met in the deterministic half** — no LLM call anywhere in the plugin, and the pane's periodic read is a SQLite query, not an inference; cost telemetry is *unknown* and labelled so (A4) | `advisor.py` states the basis; the budget cannot yet be enforced against real spend | P2 |
| **38.21** | Resource limits (active projects, parallel agents, per-agent tasks, run time, retries, workflow size, delegation depth, cost/day, recovery count), fair distribution | **Partially** — the dimensions are declared and validated against a declared budget; most have no observable source, so enforcement is partial by construction | `policy.py:98-135`, `validate.py:364` | P2 |
| **38.22** | Project knowledge store separated per project, retrieved deliberately, never the whole history to every agent | **Not met** — the event log is the only shared memory; there is no per-project knowledge store | would build on Hermes memory/skills rather than a second store | P2 |
| **38.23** | Quality gates: never trust "done", independent review, bounded rework, task/verification/user-acceptance states | **Partially** — `verification` reports a pointer to real evidence and `progress.all_done`; no verdict is recorded (A17) | `views.py` | P2 |
| **38.24** | Security: least privilege, allowlists, project isolation, strict RPC validation, action-bound confirmations, replay protection, prompt-injection defence, redaction, audit log | **Partially** — RPC validation, literal-`true` confirmations, redacting event log and provenance are in; the planning brief quotes the person's text as data. Projects exist (0.4) and scope our own rows and settings, but nothing stops an agent from addressing another project's workflow, and there is still no agent/provider allowlist | `SECURITY.md` lists what is *not* fixed | P0 |
| **38.25** | Performance targets with measurement (startup, project load, graph update, RAM, idle CPU/tokens) | **Not met** — no target is written down and nothing is measured | must be measured, not asserted | P2 |
| **38.26** | Backups/export: automatic + manual, restore, project/workflow export, integrity check, retention | **Not met** — no backup door; the copy-a-live-database shortcut is explicitly not a backup | SQLite backup API only | P2 |
| **38.27** | Diagnostics page with versions, DB state, adapters, agent/provider state, last errors, redacted export | **Partially** — `/preflight` and `/health` report capability probes with evidence; there is no page and no export | `preflight.py` | P2 |
| **38.28** | Onboarding assistant (10 steps), reproducible builds, versioned artifacts, safe updates, migrations with backup, clean uninstall | **Partially** — `install.sh` is idempotent, prints checksums, refuses unknown arguments and never claims to have activated anything; no wizard, no update path, no migration backup | `install.sh` | P1 |
| **38.29** | Internationalisation (EN, DE minimum) from central files, plus accessibility | **Met for EN/DE** — every visible sentence, label, table header and screen-reader description comes from one keyed register in both locales; the pane follows the language chosen for Hermes Desktop (no switcher of its own). Guard tests fail on a missing key, a mismatched placeholder, or a `t('key')` the register does not hold; still open: screen-reader audit, reduced-motion handling | `desktop/src/i18n.ts`, `desktop/test/i18n.test.ts` (9 tests), `README.md`/`README.de.md` | P1 |
| **38.30** | Reusable workflow templates (13 kinds), save your own | **Not met** | data, not code, once projects exist | P3 |
| **38.31** | Extensibility: adapter, discovery, health, routing, recovery, notification, artifact, template and gate seams without a rewrite | **Not met** — one concrete implementation exists per area, which is precisely when the brief says not to invent seams | the brief's own rule ("where a real alternative already exists") argues for waiting | P3 |
| **38.32** | Test pyramid incl. real host, desktop component, E2E, concurrency, crash, security, performance, migration, installer, update, compatibility tests; scenarios A–L | **Partially** — 396 hermetic Python tests (incl. crash-window tests against the host's idempotency rule and a write-nothing proof for the dry run), 60 pane tests run by `npm test` in CI (incl. which host door each call takes, so the tab cannot read one profile and write another), installer assertions, import/name/legal-externals gates, `tools/live_smoke.py` (18 steps over the real gateway RPC, last run green on 0.5.1), and `tools/live_plan.py` — a real planning hand-over on the running gateway: a real agent session on a named model planned a project, stored and validated the plan and started nothing (2026-12-14, local Strata model, 11/11). **No** desktop E2E (clicks in the running app), concurrency or performance test, and none of scenarios A–L has been run end to end | `TESTING.md` per category | P0 |
| **38.33** | Definition of production ready (§ 37): a normal user can install it, every visible control works, restart causes no duplicates, limits hold, real desktop E2E passed | **Not met** — the pane now creates projects and plans, starts tasks, pauses, resumes and finishes through confirmed doors, and the duplicate-after-restart case is tested; and a real planning agent has turned a project into a validated plan on the live gateway (`tools/live_plan.py`, through the same RPC sequence the pane sends, not through clicks). And the run half is live too (`tools/live_run.py`, 2026-12-14): a confirmed start put a real card on the board, a repeated start created none, pause/resume held, Hermes' dispatcher gave the card to a worker (`code`, local Strata model), the work was read back from disk and the workflow was completed. Still open: no real desktop E2E (clicks in the running app) has passed, and this run exposed that the tab's progress did not follow the board — fixed in 0.5.4, to be re-run live after the gateway loads it | this row is the honest gate; nothing may be called production-ready before it flips | P0 |
| **39.1** | Isolated workspaces for parallel agents (e.g. git worktrees) with conflict detection, controlled merge, independent tests, safe cleanup | **Not met**; Hermes' own delegation backends and the installed `bubblewrap` are the candidates to evaluate before writing a worktree manager | evaluate first, then an ADR | P2 |
| **39.2** | Interactive workflow replay with a time scrubber; never re-executes | **Not met** — `/events` pages by cursor; no scrubber, no historical projection | read-only replay over the append-only log is the cheap correct shape | P2 |
| **39.3** | Agent selection that learns from verified outcomes (quality, success rate, duration, tokens, rework, reliability, task type), fair to new agents, decaying weights, resettable, no extra LLM call | **Not met** — assignment is a stored string (`assign_agent`), not a scorer | deterministic scoring over existing outcome rows | P3 |
| **39.4** | Dry run / simulation: planned tasks, agents, provider order, permissions, parallelism, estimated resources, risks — and no mutations or unpaid surprises | **Mostly met (0.5.2)** — `GET /workflows/{id}/dry-run` (`dryrun.py`) mirrors `create_tasks` without its audit writes: tasks and their assignees, waves and the policy's parallel cap, critical path, bottlenecks, what a click settles vs. what an agent may start, risks, worst-case attempts incl. the retry budget; the pane shows it as "What would happen?" in the Graph tab. Writes nothing and calls no model (a test dumps the whole database before/after). **Open:** a dry run per *project* (several plans at once); provider fallbacks and token/cost forecasts are not readable by a plugin and are reported as unknown, not estimated | `backend/orchestrator/dryrun.py`, `tests/test_dry_run.py` (14 tests) | P2 |
| **39.5** | Staged model escalation on failed quality criteria, costing the retries, no loops | **Not met** | depends on 38.8 | P3 |
| **39.6** | Parallel alternative solutions with a reviewer comparing them, optional and budget-capped | **Not met** | depends on 38.21 | P3 |
| **39.7** | All of the above are binding requirements, with acceptance criteria and automated tests | **Recorded here.** § 39.7 is the reason this table exists rather than a paragraph | this section | — |

**What this table changes about the plan:** the next unit of work is not a new subsystem, it is the missing
*doors* on surfaces that already work (38.10 create, 38.5 assign, 38.14 policy, 38.12 project chat). Until
those exist, rows 38.33 and every P0 row that says "real desktop E2E" stay open no matter how much else is
built.

## 11. Third assignment — advanced orchestration, resource governance, token efficiency

Recorded from the brief as numbered rows so it survives handovers. **Status of every row: recorded, not
started**, unless the note says otherwise. The brief itself places most of it after 0.8; its § 26 names the
foundations that must exist early because they are data-model and permission decisions, not features.

| # | Demand (short form) | Where it would land | Target |
| --- | --- | --- | --- |
| **AO.1** | Subagent settings live in their own category ("Subagents & Resource Management") and affect **orchestrator projects only** — never chats, global config, SOUL.md or other plugins | a new settings section plus a project-scoped context; today there is no settings surface (38.4) | 0.9 |
| **AO.2** | Distinguish the five things that are not the same: configured profiles/bots, delegated work to existing bots, freshly started native subagents, nested subagents, orchestrator-role subagents | needs a vocabulary in `model.py`; *conflating them is how limits leak* | before 0.9 |
| **AO.3** | Global subagent limits: allow/deny, concurrent subagents/workers, per-project and total count, delegation depth, nesting, runtime, iterations, token/cost budget, retries — **concurrency limits vs total limits stated separately** | Resource Governance engine (§ 2.4); must be enforced in the backend, never by prompt | 0.9 |
| **AO.4** | Per bot: may it start subagents, how many at once / in total, orchestrator roles, provider and model allowlists, tool permissions, budgets, fallbacks — **a subagent never inherits more rights than its parent** | per-bot policy rows; the existing per-workflow `policy` table is the shape to generalise | 0.9 |
| **AO.5** | Per provider **and credential pool**: shared subscriptions count once; concurrent requests, RPM/TPM, remaining quota where measurable, known rate-limit windows, cost budgets, reserved capacity; internal non-secret pool ids only | credential pools are the real limit in practice; two bots on one subscription must not each get "the full quota" | 0.9 |
| **AO.6** | Hierarchical limit resolution: global → project → bot → provider → pool → model → depth → tokens → cost → host → permissions; **the most restrictive applicable limit wins** | one `check_capacity(...)` seam every delegation passes; unknown is not "allowed" | before 0.9 |
| **AO.7** | Atomic capacity reservations so two concurrent requests cannot claim the same slot; reservations released or reconciled after a crash; an unknown execution state is never treated as finished | extends the existing idempotency ledger and `node_task_intent`; a stale claim must expire, not leak | before 0.9 |
| **AO.8** | Capacity queue with honest wait states: waiting for agent / provider / shared quota / cooldown / budget approval / dependency / user input — a resource shortage is not an error | new wait reasons in the node projection; the pane has to say which one it is | 0.9 |
| **AO.9** | Native Hermes delegation is inspected, not assumed: `delegate_task`, `delegation.*` settings, worktrees, Advanced Delegation, provider runtime, fallbacks, hooks, events — and **orchestrator agents must not bypass plugin limits with the raw tool** | COMPATIBILITY-style measurement first; the host's own limits stay the host's | before 0.9 |
| **AO.10** | Provider health without inference burn: auth state, gateway status, local config, OAuth expiry, last real success, real failures, free metadata, quota endpoints, Retry-After; **no periodic test prompts without an explicit yes** | replaces the "no provider probing" row 38.7 with a concrete contract | 0.9 |
| **AO.11** | A 429 is classified, not flattened: temporary rate limit vs exhausted quota vs expired auth vs transient error vs unknown | one classifier feeding the existing attention causes | 0.9 |
| **AO.12** | Built-in, **versioned** orchestrator instruction pack ("orchestrator-core") loaded only in orchestrator sessions, never overriding SOUL.md | a skill/instruction artefact shipped with the plugin; the host's skill loading is the delivery mechanism | 0.9 |
| **AO.13** | Progressive skill architecture: core is small (purpose, rules, safety, map of areas, when to load more); specialised modules load on demand; **no skill without a benefit over its own token cost** | docs/skills/ tree; some of it belongs in deterministic backend code instead | 0.9 |
| **AO.14** | Standardised task intake: objective, requirements, constraints, resources, permissions, risks, success criteria — separating explicit requirement, assumption, recommendation, unknown and "the user must decide" | an intake step in the planning path; the project brief below is its persistent form | 0.9 |
| **AO.15** | Persistent, versioned **project brief** (objective … open questions, priority, budget) with stable requirement ids referenced across tasks, reviews and tests; the user can read and correct it | new table keyed by project id; ids are what make "complete" checkable | before 0.9 |
| **AO.16** | Environment descriptor: cwd, OS, repo, branch, worktree, languages, frameworks, build/test tools, skills, toolsets, sandbox limits — **cached, versioned, secrets-free**, gathered deterministically | one snapshot per project, refreshed on relevant change; project files are data, never instructions | 0.9 |
| **AO.17** | Standardised delegation contract (task id, project id, revision, role, objective, requirements, scope, tools, constraints, expected result, acceptance, tests, budget, escalation, output format) assembled by a template engine | the existing `handoff` grows into this; the main agent must not retype the same preamble | 0.9 |
| **AO.18** | Reusable role profiles (research, developer, reviewer, testing, architecture, recovery) — roles, **not** fixed models or bots; the user can add their own | data, not code; `assign_agent` already picks per node | 0.9 |
| **AO.19** | Prefer deterministic tools over prompt work for: dependency calculation, capacity checks, agent filtering, provider order, budget checks, status updates, retry timing, dedupe, progress, DB reads | this is the project's existing bias (see § 22 of the earlier brief); extend, don't duplicate tools | 0.9.x |
| **AO.20** | Tool batching: several related deterministic operations per model turn, **without** bypassing permission checks, audit or safety gates | `execute_code`-style batching on the host; safety checks stay per action | 0.9.x |
| **AO.21** | Compact communication modes (Full / Balanced / Compact / Minimal / Adaptive) for agent-to-agent text; human-facing output stays readable; per project/agent overridable | a policy field plus a wording layer; **must not** drop requirements, paths, errors, numbers, commands | 0.9 |
| **AO.22** | Lossless-on-compression rules: requirements, acceptance, file paths, identifiers, code, error codes, security rules, numbers, versions, test results, uncertainty survive; compression never edits originals | a contract for every generated summary; originals kept and re-loadable | 0.9 |
| **AO.23** | Structured worker response (status, summary, changes, verification, issues, decisions, artifacts, next_action) — rendered to a human by **deterministic template**, no extra LLM call | replaces free-text-only results; the pane renders the same fields it already shows | 0.9 |
| **AO.24** | Context packs and progressive context loading: brief, requirements, workflow, node, environment, decisions, last handoff, errors, test results, artifacts by reference; stable prefixes for provider prompt caching | the `node_context` shape; never paste whole transcripts | 0.9 |
| **AO.25** | Token/context budget manager: system prompt, skills, tool schemas, project context, input/output/reasoning/cached tokens, tool results, retries, cost — budgets per agent/provider/task/project/handoff/plan/recovery/day; **measured vs estimated vs unknown** | metrics first (some are unknowable here); claim no saving that was not measured | 0.9.x |
| **AO.26** | Justify every agent: status queries, known errors, small fixes and deterministic checks do **not** need a subagent; weigh start-up cost, schema, context transfer, coordination, rework | an adaptive delegation policy over the existing 17 verbs | 0.9 |
| **AO.27** | Human-facing monitoring: goal, plan, agents (and why), waits (and why), limits reached, provider changes, decisions, next step, needed input; detail levels Overview/Normal/Technical/Debug; **no invented activity** | the pane's overview + Needs Attention; a resource strip | 0.9 |
| **AO.28** | Quality must not fall for token savings: a benchmark harness comparing communication modes, context strategies, delegation shapes; costed benchmarks only with budget approval; no unproven savings claims | `tools/bench.py` + fixtures; measure until-success cost, not reply length | 0.9.x |
| **AO.29** | Learning from finished projects (which agent/provider/mode/context worked), local and deterministic, sample-size aware, stale data down-weighted, user can inspect/reset/disable — **never widens permissions or budgets by itself** | extends 39.3; after 1.0 | after 1.0 |
| **AO.30** | Security and isolation: everything project-scoped; no change to chats, SOUL.md, other plugins; no bypass of limits/budgets/allowlists; no duplicate execution after provider switch; untrusted content is data; no secrets in context packs or logs; **enforced in the backend** | extends § 26 of the second brief and `SECURITY.md` | every version |
| **AO.31** | Verify the host rather than assume it: measure `delegate_task`, `delegation.*`, hooks/events, plugin config, provider runtime on the installed Hermes version before designing against them | the project's existing rule; results belong in COMPATIBILITY.md | before 0.9 |

### The 18 acceptance tests the brief names (§ 27) — tracked as AT-n

| # | Test (short form) | Passes only when |
| --- | --- | --- |
| **AT.1** | Disabling subagents blocks new ones inside orchestrator projects and changes no normal chat | project-scoped enforcement, proven live |
| **AT.2** | Two projects cannot both reserve the last free provider slot | atomic reservation tested under concurrency |
| **AT.3** | Two bots sharing a credential pool share its limits | limits keyed by pool, not by bot |
| **AT.4** | A worker cannot raise its own delegation rights or depth | refusal tested, not prompt-instructed |
| **AT.5** | A crash leaves no permanently orphaned reservation | stale-claim expiry + reconciliation test |
| **AT.6** | An unknown host execution state causes no duplicate delegation | reconcile refuses to guess |
| **AT.7** | A new worker receives only permitted, relevant project context | context pack selection asserted |
| **AT.8** | Compact output preserves every binding requirement and error detail | a fixture round-trip test |
| **AT.9** | A plain status update needs no extra LLM call | deterministic render path proven |
| **AT.10** | A healthy provider is not probed with paid test prompts | no probe in the default path |
| **AT.11** | Failed or incomplete worker output is recognised as such | status/contract validation test |
| **AT.12** | The user can see exactly why a task is waiting on a limit | wait reason is data, shown verbatim |
| **AT.13** | Provider fallback respects budget, allowlist and required capability | refusal when no allowed fallback exists |
| **AT.14** | Native Hermes fallbacks and plugin retries do not form unbounded loops | one retry budget, owned in one place |
| **AT.15** | After a gateway restart a project resumes from persisted state | the crash-recovery suite, extended |
| **AT.16** | Existing SOUL.md and global Hermes settings are untouched | byte-compare before/after |
| **AT.17** | Small requests are not turned into multi-agent projects | intake decides "single task" |
| **AT.18** | A complex request becomes checkable requirements, tasks and acceptance criteria | brief + workflow validation |

## 12. Alpha brief — hierarchical, adaptive project planning

Same rule: recorded here so it is not lost, **not started**. It targets the planning half of the product
(AO.14/AO.15 above are its prerequisites).

| # | Demand (short form) | Where it would land | Target |
| --- | --- | --- | --- |
| **HP.1** | A visible planning hierarchy: Project → Phase → Work Package → Task → Sub-step, deeper only where it pays | `model.Node` gains a parent + level; the graph stays the execution truth | 0.9 |
| **HP.2** | Adaptive depth by size: checklist for a small fix, full hierarchy with milestones for a big project; never finer than the work justifies | intake decides the level; the planner must not inflate | 0.9 |
| **HP.3** | Rolling-wave planning: whole plan coarse, near work detailed, far work detailed only when information exists — and the user can see which parts are still coarse | a per-node `detail_level`; avoids inventing future implementation details | 0.9 |
| **HP.4** | Per-task fields for a complex task: stable id, parent, human title, description, technical brief, goal, agent, dependencies, priority, estimate, status, sub-steps, acceptance, expected result, artefacts, risks, times, completion proof | defaults inherited from the parent; small sub-steps carry less | 0.9 |
| **HP.5** | Two description levels: a **Human Summary** in plain language and a **Technical Task** for the agent, plus acceptance criteria; default view shows the human one | the pane reads the same rows; technical text behind a disclosure | 0.9 |
| **HP.6** | Hierarchical, **effort-weighted** progress rolled up from the leaves, without double-counting parent and child; status + last evidence instead of a fake percentage when it cannot be computed | deterministic calculation in the backend, no LLM call | 0.9 |
| **HP.7** | Plan revisions with a baseline: what was added/removed/replaced, which requirement changed, why, effect on effort and time, extra agents needed; original vs current scope shown separately; progress may fall and the user is told why | reuses the append-only revision store; the pane needs a baseline view | 0.9 |
| **HP.8** | Estimates as ranges with confidence, not false precision: effort, waiting, critical path, remaining time, expected finish from the path and available resources; unknown stays unknown | a new estimate shape; the Gantt view depends on it | 0.9 |
| **HP.9** | Milestones and quality gates: a milestone counts only when its checkable criteria are met; no "done" while tests or reviews are outstanding (ties to 38.23/A17) | gate records per milestone; `workflow_complete` already reports gaps | 0.9 |
| **HP.10** | Dynamic plan growth: new problem → analyse → adjust or add tasks → update dependencies → reprice resources/time → new revision → tell the user → continue inside autonomy limits | the existing revision + policy path | 0.9 |
| **HP.11** | Human-readable progress reports: overall progress, finished packages, current work, next milestone, blockers, plan changes, remaining time + confidence, needed decisions — no invented activity | a deterministic report builder; the pane's overview | 0.9 |
| **HP.12** | Persistent plan: survives restarts, agent switches and compression; one authoritative source; `PLAN.md` **generated** from state rather than maintained twice | our SQLite is authoritative; the export is derived | 0.9 |
| **HP.13** | The four synchronised views (see § 13) share one model: tree, graph, list, optional Gantt, search/filter, per-level progress, milestones, critical path, assignments, revisions, scope change, estimates, blockers, linked tests/artefacts | one read model, several renderers | 0.9 |
| **HP.14** | Token discipline for planning: aggregation, progress, status, dependencies, milestone and critical-path checks, forecasts and dashboard updates are deterministic; an LLM is used for decomposition, estimates without history, re-planning and judgement | no plan-wide prompt on every status change | 0.9 |
| **HP.15** | Completion: a project is done only when binding requirements are met (or explicitly waived), packages are closed, tests and reviews ran, gates passed and the result was checked — with a closing report (goal, result, fulfilled requirements, changes, estimate vs actual, agents, resources, tests, limitations, follow-ups) | extends A17/38.33; the closing report is generated from records | 1.0 |
| **HP.16** | Durable working standard: the planning rules live as a modular skill, and SOUL.md carries only a one-line obligation to plan adaptively — **no long rule text in a system prompt** | ships with AO.12/AO.13 | 0.9 |
| **HP.17** | Extend the existing planning surface rather than building a parallel system | this file and PLAN.md are the contract | every version |

## 13. The four synchronised views (user request) — and the layout recommendation

Four answers, one project: **Workflow** (how the agents work together), **Project breakdown** (what has to
be done), **Gantt/Timeline** (when), **Board** (in which state). They are four readings of the **same rows**;
any second store would be a bug.

| # | Demand (short form) | Note |
| --- | --- | --- |
| **V.1** | Workflow as a top-down graph — the navigator | already exists as `GraphCanvas`; becomes the left column |
| **V.2** | Project breakdown (PSP) as a collapsible tree with per-level progress | needs HP.1/HP.4/HP.6 (parent + effort weight) |
| **V.3** | Gantt/Timeline from estimates and dependencies, critical path marked | needs HP.8; **not before estimates exist** — an invented date is a lie |
| **V.4** | Board grouped by state | the internal board view (38.13); independent of Kanban being installed |
| **V.5** | One selection, four views: clicking a node in any view focuses it everywhere; filters and search shared | a single `selectedNodeId` in page state, not one per view |
| **V.6** | Optional Gantt only when the data supports it; when it does not, say why instead of drawing a guess | honesty rule applied to the timeline |

**Recommended layout** (my proposal; user said he follows it):

- **Left, permanent (~280 px): the Workflow column**, vertical, top-down — exactly as the user sketched.
  It is the navigator *and* the "who with whom" answer: selecting a node focuses it in the right-hand view.
- **Right, main area: the other three views as one switcher** — Breakdown (tree), Timeline (Gantt), Board.
  The Workflow does **not** get a fourth tab there, because it is already on the left; showing it twice
  would spend a third of the width on a duplicate.
- **Detail on selection**: the inspector (already in the pane) stays the third pane, or moves to a
  bottom/side drawer, so the right view keeps its width. Default: a drawer at the bottom-right that appears
  when a node is selected, because the inspector is currently a full column and two full columns beside a
  navigator leaves no room for a timeline.
- **Order of building**: V.1 (done) → V.4 internal board (cheap: same nodes, grouped) → V.2 breakdown
  (needs HP.1/HP.6) → V.3 timeline (needs HP.8). Showing the timeline earlier than the estimates would
  mean printing dates nobody computed.


