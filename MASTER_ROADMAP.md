# Master roadmap — 1.0.2 to 1.5.0

The forward plan for the Hermes Visual Orchestrator after 1.0.1. **This file holds the plan and its status**;
`REQUIREMENTS.md` holds every requirement with its evidence (the traceability record), `TESTING.md` the test
evidence, `CHANGELOG.md` what shipped. `PLAN.md` keeps the history up to 1.0.0 and points here.

Status words, used the same way everywhere below: **done** (built, tested, in a commit — the evidence is named),
**in progress**, **open**, **blocked** (with the reason and what would unblock it). A work package is *done* only after
its tests ran; a test that did not run is named as not run.

Rules that hold for every milestone (the roadmap's § 4, restated where they bind decisions): Hermes Kanban stays the
only scheduler; only Hermes interfaces verified in the installed source (`COMPATIBILITY.md`), public plugin API
first (`hermes_cli/data/plugin_api.json`; `hermes plugins validate` lists every private import); no core patches;
deterministic code before model calls; observed facts, model decisions, estimates and human decisions are shown
apart; missing telemetry is *unknown*, never a number; no mandatory extra service; nothing personal in shipped files.

Decisions taken (2026-12-15, reversible, the user was asked and did not answer in time):

- The roadmap's stability milestone "v1.0.1" ships as **1.0.2**: 1.0.1 was already released (handoff fix).
- **Publishing**: committing, tagging, pushing and fast-forwarding `main` are authorised standing practice. A
  GitHub *release page* is published only after the user says so for that milestone.
- **Real-model tests** need a local model loaded in Strata, which occupies the user's GPU: not loaded without the
  user. Until then those tests are **blocked (external)**, and scripted-model tests are never reported as proof of
  intelligent planning.

---

## M102 — 1.0.2 Stability and release validation

Goal: every claim 1.0.x makes is backed by CI, by tests that run where the user installs, and by documentation that
matches the code.

| ID | Work package | Depends on | Priority | Status | Evidence / next step |
| --- | --- | --- | --- | --- | --- |
| M102-1 | **CI correctness.** Fix the root cause of the red `main` (0.5.21–1.0.1); CI checks the release package against the source; locked toolchain | — | P0 | **done** | `ac1dbd3`; CI run 49547181578 green on `main`; the install test was red locally with `desktop/dist` moved aside, green after |
| M102-2 | **Install matrix.** Without a built pane ✓, with one ✓, release package ✓ (VM, 1.0.0), named profile ✓, fresh Hermes ✓ (Ubuntu + Windows VM, 1.0.0), update removing what a version dropped ✓, broken install found (`--check`) and repaired ✓, uninstall keeping or purging the data ✓ (scratch homes); `--check` and `--uninstall --dry-run` run read-only against alpha's real install. Open: the live update of alpha with the 1.0.2 release | M102-1 | P1 | in progress | `tests/test_install_profile.py`, `tests/test_install_lifecycle.py` (10, red first); TESTING.md *clean-machine check* |
| M102-3 | **Real-model end-to-end matrix** (roadmap § 6, twelve scenarios, several real worker profiles) | a loaded local model | P1 | in progress | Strata `nvfp4-nvfp4` loaded with the user's approval (2026-12-15). **Passed on `a932dcc`:** `real-model` (a real planner stores a one-task plan, a person starts it, a real worker writes and verifies NOTE.md and closes the card, 1.1 min) and `real-autonomous` (one *Plan & build* click in Autonomous, the planner stores AND starts the plan, the worker builds it, 1.8 min). Their first runs on 1.x failed on three stale spec assumptions, not on the product (CHANGELOG). **Passed:** `real-multi` (two more bots with roles; the planner gave two independent writing steps to `writer` and a check waiting on both to `checker`; Hermes ran both writing cards at once and the check after them; the checker verified both files and accepted; 2.1 min) — covers a medium project with specialised agents, parallel tasks, a task with several dependencies and a review by another bot. **Passed:** `real-decision` (a real worker blocks as `needs_input` and asks; the person answers; the worker writes what it was told; 2.0 min). Open: a failed task and a successful recovery, a failed review, a gateway restart, several projects at once, a longer workflow |
| M102-4 | **Security audit** (§ 7). Done: workers and delegated children bound to their scope, the advisor sweep refused to both. **Fixed:** a credential quoted in host text (tool errors, worker summaries, block reasons) reached six sinks verbatim; every stored or answered text now passes Hermes' redactor (`tests/test_secrets_redacted.py`, every table searched, with and without Hermes). **Done (1.0.3):** destructive operations listed with what undoes them and how they ask (SECURITY.md *What cannot be undone, and how it asks*). Open: manipulated definitions and policy changes per door | M102-1 | P0 | in progress | `e7b7b70`, `tests/test_agent_scope.py`; SECURITY.md *Which agent is calling* |
| M102-5 | **Reliability audit** (§ 8). Recovery budget and parallel-card limit under concurrent events (TOCTOU), the advisor job's real run, a failed migration, lost RPC answers, partial mutations; a multi-process test per finding. **Fixed:** the per-plan recovery cap was read outside any write transaction and the attempt booked only after Hermes' unblock, so two sweeps on different steps both retried with one recovery left (reproduced with two real processes: 2 unblocks at cap 1). The attempt is now reserved in a write transaction that reads the budget again; a failed call frees it, a crash leaves it counted. **Fixed:** *Cards at once* (`max_parallel_tasks`) was never checked at a start — at a limit of 1 one click made three cards and the advisor reported the breach afterwards, while the dry run promised "up to 1 at once". A start now creates cards only while the width of the plan's unfinished cards (the most that could run together) stays within the limit, decided again inside the node reservation (two real processes: one card, not two); the dry run shows the held steps. Open: the advisor job's real run, a failed migration, lost RPC answers | M102-1 | P0 | in progress | `tests/test_recovery_concurrency.py`, `tests/test_cards_at_once.py`, `tests/test_cards_at_once_concurrency.py` (all red first), harness check *the dry run holds back*; `tests/test_concurrency.py`, `test_crash_recovery.py` for creates |
| M102-6 | **Private host imports.** `hermes plugins validate` lists imports outside the public plugin API. Replaced: the Hermes version (`hermes_user_agent`). Remaining seven: `hermes_cli.kanban_db` (read-only board), `hermes_cli.kanban_db_dispatch.dispatch_once` (presence probe), `hermes_cli.plugins.VALID_HOOKS` (2×), `hermes_cli.profiles` (bot list), `hermes_cli.profiles.get_profile_dir`, `hermes_cli.profiles_run_elsewhere` — each to be replaced by a public surface where one exists, otherwise documented with a drafted upstream request | — | P1 | in progress | validate output; COMPATIBILITY.md *Storage, and the import boundary* |
| M102-7 | **Traceability record.** Every requirement in REQUIREMENTS.md classified in the seven statuses with code/test evidence and a milestone | — | P0 | **done** | REQUIREMENTS.md § 0: 157 rows — 36 verified, 9 implemented but not fully verified, 68 partial, 16 planned, 1 blocked (external), 27 excluded; all 516 evidence references confirmed to exist |
| M102-10 | **Small proofs the record found missing**: no paid provider probe on the default path (AT.10), SOUL.md and the global config untouched by any door (AT.16), the dry run's observed states (fixed: a local import made them unreadable since they were added, and they read the sweep-only table — `tests/test_dry_run.py`) | M102-7 | P1 | **done** | dry run; `tests/test_host_untouched.py` (AT.10, AT.16; both mutation-checked) |
| M102-11 | **V8 called every started plan invalid.** It ran only on GET /validate, over the head revision, and flagged "depends on a node already done" as an error — which is ordinary progress (shown by a red test with a sweep-recorded state). Now V8 reads the board (`board_projection`) and warns only where a step waits on one that FAILED (it starts only if that step is tried again); the plan stays valid. The unused `views._projection` helper, the stored-state trap, is removed | M102-7 | P2 | **done** | `tests/test_validate.py` AStartedPlanIsStillAValidPlan (both red first) |
| M102-12 | **Decide: Hermes' own approval for writes from ordinary chats.** A `pre_tool_call` hook can escalate any tool to Hermes' human-approval gate (verified). Asking it for this plugin's write tools when they come from an ordinary chat would turn SECURITY.md's remaining boundary into a real confirmation by the host — at the cost of one approval per write in Assisted/Autonomous chats | M102-4 | P1 | **done** — Noa3 decided yes (2026-12-17, "ich würde ja sagen"); shipped in 1.0.8 | `orchestrator/chat_gate.py`; `tests/test_chat_gate.py` (15); E2E `orchestrator.chat-approval` in the real app: Reject stores nothing, Run stores, *Plan & build* not asked with approvals on |
| M102-13 | **A worker's question reaches the person, and the answer lets the work go on.** Found by the first real `real-decision` run: a worker blocked as `needs_input` and the pane said "Needs Attention (0)" / "Nothing needs you right now"; a reply would only have commented, while Hermes keeps such a card blocked until a human unblocks it. Fixed: questions read from the board on every read, counted in tab and header, first in the next action, notified; a person's answer records, comments and unblocks; an agent's stays a comment | M102-7 | P0 | **done** | `tests/test_worker_questions.py` (9, red first), harness *a worker asks*, `desktop/e2e/orchestrator.real-decision.e2e.ts` |
| M102-8 | **Release documentation** (§ 9). One set of numbers across README/TESTING/REQUIREMENTS; tested platforms and Hermes versions; scripted vs integration vs real-model evidence told apart; tests not run named | M102-7 | P1 | **done** | TESTING.md *Current verified state* and *Real models, end to end*; CHANGELOG 1.0.2 names what was not run; PLAN.md stays the frozen record up to 1.0.1 |
| M102-9 | **Release 1.0.2.** All gates incl. GitHub CI, harness, five scripted E2E, the four real-model specs, alpha install (the live update of a 1.0.x install) | M102-1…8 | P0 | **done** — released 2026-12-15: tag `v1.0.2` = `aa9560f`, `main` fast-forwarded, [release page](https://github.com/Noa3/hermes-orchestrator/releases/tag/v1.0.2); CI 3/3 on the tagged commit; 8 of 9 E2E at `4928613` and the main spec at `aa9560f` (it gained the plugin-discovery wait); alpha updated from 1.0.1 (`--check` intact, `plugins list` 1.0.2), live once its gateway restarts | open items stay open and move on with 1.0.3: M102-3 (five real-model scenarios), M102-4 (manipulated definitions, destructive operations listed), M102-5 (the advisor job's real run, a failed migration, lost RPC answers), M102-6 (seven private imports with no public alternative), M102-12 (the user's decision) |

Acceptance (roadmap § 10): CI green on `main`; release package equals the source (checked in CI); install and
update work; migrations tested; real multi-agent tests run or their blocker documented; critical security findings
fixed; documentation matches the code.

## M103 — 1.0.3 Asked for after 1.0.2: the confirmation window and a simpler page

Goal (Noa3, 2026-12-15): "wenn ich auf löschen drücke, würde ich gerne ein kleines fenster bekommen wie als würde ich
das model bei hermes wechseln … und da dann löschen oder abbrechen drücken kann"; "das design für normale user
einfacher machen".

| ID | Work package | Depends on | Priority | Status | Evidence / next step |
| --- | --- | --- | --- | --- | --- |
| M103-1 | **Every write asks in Hermes' own confirmation window** (`ConfirmDialog`, the model-switch confirm). Delete, archive, restore, Pause/Resume, Plan & build, the emergency stop, a reset, a backup and *Check now* open it straight from their click; a write that needs typing first opens it from its button. The tick-and-send form is gone; plain button labels in nine languages; the dialog sentences are statements | — | P0 | **done** | `components/kit.tsx` ConfirmControl; harness *Löschen in a project's menu …*, *Pause: a window asks first …* (both red against 1.0.2); every other harness write and `rig.confirmAndSend` confirm through the window |
| M103-2 | **Simple view by default**, *Expert* one switch away (kept for the app): versions, the poll/cursor badge, revision/board/version badges, the event log, the order panel, revision hashes, *Board & Import*, *Sessions*, the dry run, the JSON editor and *Save as template* only in Expert; the backend badge only when something is wrong | — | P1 | **done** | `app/studio.tsx` (`SIMPLE_TABS`, `ExpertView`); harness *the simple view is the default …* (red against 1.0.2) |
| M103-3 | **Release 1.0.3** | M103-1, M103-2 | P0 | **done** — released 2026-12-15: tag `v1.0.3` = `b78f3f2`, `main` fast-forwarded, [release page](https://github.com/Noa3/hermes-orchestrator/releases/tag/v1.0.3) | CI 3/3 on `b78f3f2`; harness 67/67; all nine E2E specs (8 at `f5e51bb`, the autonomous spec after its window fix at `b78f3f2`; the features tour deletes a project through the real window); alpha updated from 1.0.2 (`--check` intact, `plugins list` 1.0.3), live once its gateway restarts |
| M103-4 | **Settings in Hermes' own rows, host dropdowns everywhere** (Noa3, 2026-12-17: "da wo der change button ist, den dropdown zum auswählen"; "die schrift ist fast unlesbar und passt nicht rein"). Each setting is a host `ListRow` with the control beside it (`Select` for a choice, `Switch` for on/off); a pick opens the confirmation window at once; the twelve browser `<select>`s are the host's `Select` (`kit.Pick`) | M103-1 | P1 | **done** | `features/settings.tsx`, `components/kit.tsx` (`Pick`, `ConfirmWindow`); harness *Settings: a dropdown pick asks in the window …* (red against 1.0.3); E2E `rig.pick`/`setChoice` |
| M103-5 | **Release 1.0.4** | M103-4 | P0 | **done** — released 2026-12-17: tag `v1.0.4` = `b9d7378`, `main` fast-forwarded, [release page](https://github.com/Noa3/hermes-orchestrator/releases/tag/v1.0.4) | CI 3/3 on `b9d7378`; harness 68/68; all nine E2E specs (scripted at `54c45f5`, the crash spec after its dismiss fix and the features tour at `9fdc135`, the four real-model specs at `9fdc135`); alpha updated from 1.0.3 (`--check` intact, `plugins list` 1.0.4), live once its gateway restarts |
| M103-6 | **Bots found on their own, one row each** (Noa3, 2026-12-17: "bei what each bot is for … automatisch die bots entdecken und dann rechts eine textzeile … oder ein on/off button"; "die idee vom kanban plugin"). Settings ▸ *Bots and what each is for*: per bot Hermes reports a switch (`allowed_agents`) and a role line (`agent_roles`); a switch asks at once, roles are saved together in one window that lists the changes; all on = every bot; the last bot cannot be switched off | M103-4 | P1 | **done** | `desktop/src/bots.ts` + `test/bots.test.ts` (7 tests, red before the module existed); harness *Settings ▸ Bots …* (2 checks, red against 1.0.4); E2E `rig.setRoles` |
| M103-7 | **Release 1.0.5** | M103-6 | P0 | **done** — released 2026-12-17: tag `v1.0.5` = `9f25a9a`, `main` fast-forwarded, [release page](https://github.com/Noa3/hermes-orchestrator/releases/tag/v1.0.5) | CI 3/3 on `9f25a9a`; harness 68/68; all nine E2E specs at `4418dc0` (four real-model ones on Strata); alpha updated from 1.0.4 (`--check` intact, `plugins list` 1.0.5), live once its gateway restarts |
| M103-8 | **The orchestrator bot is one dropdown** (Noa3, 2026-12-17: "beim bereich orchestrator bot … per drop down einfach die möglichen zeigen? weil es soll sowieso nur einen geben"). Only bots where the backend answers are offered; moving the choice asks in the window; setting it up elsewhere is one link away (a dropdown of the others + the two lines) | M103-4 | P1 | **done** | `features/settings.tsx` OrchestratorChoiceCard; `orchestrator.choiceLists` + 2 tests (red before it existed); harness: the choice offers only ready bots, moving asks (*Cancel* keeps it), no bot set up shows the lines |
| M103-9 | **Release 1.0.6** | M103-8 | P0 | **done** — released 2026-12-17: tag `v1.0.6` = `a2edbef`, `main` fast-forwarded, [release page](https://github.com/Noa3/hermes-orchestrator/releases/tag/v1.0.6) | CI 3/3 on `a2edbef`; harness 70/70; five scripted E2E specs at `773fd52`, the four real-model ones at `50dcc91` + the splash seed; alpha updated from 1.0.5 (`--check` intact, `plugins list` 1.0.6), live once its gateway and the app restart |
| M103-10 | **No project, no plan on the Workflow tab** (Noa3, 2026-12-17: "ich habe kein projekt mehr … müsste dann nicht der workflow dementsprechend leer sein? vielleicht mit einem hinweis"). The simple view shows only plans that belong to a project; with none it says so and leads to *New project*; kept plans are counted and shown in the expert view | M103-2 | P1 | **done** | `studio.shownWorkflows` + test; `features/projects.tsx` NoPlanCard; harness *no project left …* (red against 1.0.6) |
| M103-11 | **Release 1.0.7** | M103-10 | P0 | **done** — released 2026-12-17: tag `v1.0.7` = `9936509`, `main` fast-forwarded, [release page](https://github.com/Noa3/hermes-orchestrator/releases/tag/v1.0.7) | CI 3/3 on `9936509`; harness 71/71; all nine E2E specs at `577ef72` (four real-model ones on Strata); alpha updated from 1.0.6 (`--check` intact, `plugins list` 1.0.7), live once its gateway and the app restart |
| M103-12 | **Release 1.0.8** — Hermes' own approval for a chat's writes (M102-12) | M102-12 | P0 | in progress | |

## M110 — 1.1.0 Project planning and onboarding

Goal: a person who just installed the plugin is guided to a first plan without a terminal, and a plan reads as a
project — what, in which structure, when, and how far.

| ID | Work package | Depends on | Status | Notes |
| --- | --- | --- | --- | --- |
| M110-1 | First-run setup wizard, six steps (health check with mandatory/recommended/optional; choose the orchestrator; agent fleet roles from existing profiles; autonomy and limits; workspace and preferences; summary before anything is saved) — skippable, resumable, re-runnable from Settings, never overwrites without asking | M102 | open | builds on Preflight, the bot list and Settings that exist; reads Hermes settings before adding any |
| M110-2 | Tutorial A — simulation: a labelled demo workflow in a sandbox store, no model calls, no Kanban cards, never visible in real plans | — | open | the harness's scripted board is the model for the simulation |
| M110-3 | Tutorial B — a real example project, opt-in, isolated temporary workspace, cost and agents shown first | M110-1, M102-3 | open | needs a model the user approves |
| M110-4 | Contextual help and a Help & Learning Center (explain this status, why blocked, why this agent, what next, pause vs emergency stop, planned vs actual handoff), searchable, no permanent overlays | — | open | |
| M110-5 | Adaptive planning depth (simple / medium / large) from stated factors, user override | — | open | the planning brief chooses; the factors are recorded with the plan |
| M110-6 | Hierarchical work breakdown: groups vs executable packages, several levels, collapsible, aggregated progress without double counting, weighted by planned effort only when known (else labelled *by count*) | — | open | 1.0 has one phase level (R3) |
| M110-7 | Estimates (expert, analogy, bottom-up, three-point; parametric only from history), ranges for uncertain work, shown apart from measured times | M110-6 | open | |
| M110-8 | Gantt, baseline vs current, critical path and float by a deterministic CPM over valid dependencies and estimates; resource-constrained schedule shown apart; no dates for unestimated work | M110-7 | open | extends the measured timeline (R6) |
| M110-9 | Four synchronised views (Workflow, Breakdown, Gantt, Board) on one data source and one selection; saved layouts; small to 4K | M110-6 | open | REQUIREMENTS § 13 V.1–V.6 |
| M110-10 | Dynamic plan revision shown as a diff: added/removed/changed tasks and dependencies, reason, effect on effort, schedule and running work, approvals; executed side effects never re-run | — | open | revisions and the revision diff exist (0.5) |

## M120 — 1.2.0 Intelligent autonomous orchestration

| ID | Work package | Status | Notes |
| --- | --- | --- | --- |
| M120-1 | Agent capability registry with provenance and age per fact; states available/busy/queued/waiting/offline/unhealthy/disabled/unknown; manual corrections | open | profile existence is not availability |
| M120-2 | Agent selection in three stages (eligibility → ranking → semantic only when needed), every assignment explained with alternatives; user override | open | R5 records who chose and the allowed list |
| M120-3 | Adaptive delegation (self / specialist / split / parallel / reviewer / ask) through Hermes delegation and Kanban only | open | |
| M120-4 | Recovery engine: observed vs probable vs unknown cause; diagnose, safe retry, split, reduce context, switch agent, independent review, plan change, escalate — each with policy, budget, idempotency, proof, bounded attempts | open | 1.0 retries a stopped step within budget |
| M120-5 | Provider health without inference (quota, auth state, pool) and fallback through Hermes' own mechanisms only | open — unblocked | re-check 2026-12-15: `agent.account_usage`, `hermes_cli.auth:get_provider_auth_state`, `agent.credential_pool` are public; the `transform_api_error_classification` hook sees rate-limit/billing/auth reasons. Still no public way to reserve provider slots; no second router |
| M120-6 | Decision and escalation system; one Needs Attention queue across projects; stale and duplicate questions prevented; a question is resolved when its cause is | open | |
| M120-7 | Live workflow intelligence from observed session events only; a comment on a card told apart from a message into a live session | open | |
| M120-8 | Quality gates defined before work starts; automatic proof vs agent claim vs independent review vs human acceptance; one bounded improvement attempt | open | R9 records the human verdict |
| M120-9 | Pause, cancel and emergency stop described exactly as far as Hermes allows | open | re-verify the host for per-task stop |

## M130 — 1.3.0 Context, resources and cost efficiency

| ID | Work package | Status | Notes |
| --- | --- | --- | --- |
| M130-1 | Structured task contracts and structured worker results | open | |
| M130-2 | Context packs with references instead of copies; quality checked against full context | open | needs M130-8 to prove it |
| M130-3 | Optional project knowledge store, isolated per project, editable and deletable, no vector database | open | prefer Hermes memory where it fits |
| M130-4 | Planning rules as modular skills, loaded on demand as far as Hermes' skill lifecycle allows | open | verify the lifecycle first |
| M130-5 | Event-driven wakeups; deterministic logic for status, dependencies, budgets, dedupe | open | |
| M130-6 | Token and cost accounting | open — architecture decision first | the `post_api_request` hook passes `usage` (verified), but only in the process doing the work: a worker in another profile reports nothing unless the plugin is enabled there. Decide between a small observer installed per worker profile and labelling worker spend *unknown*; `agent.usage_pricing:CostResult` is public |
| M130-7 | Resource-aware orchestration (task requirements; no hardware defaults) | open | |
| M130-8 | Reproducible benchmark framework with repetitions and stated uncertainty | blocked (external) for real models | the harness side can start |

## M140 — 1.4.0 Advanced workflow studio

| ID | Work package | Status | Notes |
| --- | --- | --- | --- |
| M140-1 | Visual workflow editor: validated changes with an impact preview; layout apart from semantics (moving a node makes no revision) | open | |
| M140-2 | Navigation for large graphs: collapsible groups, search, filters, focus, compact/detailed nodes, stable layout | open | zoom, pan, fit, minimap, fullscreen exist |
| M140-3 | Semantic edges: planned dependency vs actual handoff vs data/review/recovery/condition/approval; animation only for observed activity, reduced motion respected | open | |
| M140-4 | Subworkflows with inputs, outputs, acceptance, version, limits; bounded nesting | open | |
| M140-5 | Conditional workflows with deterministic, non-executable conditions | open | |
| M140-6 | Full historical replay from snapshots: the graph of that moment, read-only, missing history labelled | open | today's replay shows the current graph |
| M140-7 | Workflow templates: fewer, tested, parameterised, versioned, import/export | open | four built-in today |
| M140-8 | Workspace isolation and Git through Hermes' public `hermes_cli.session_worktree` | open | verify the surface first |
| M140-9 | Project dashboard across projects | open | |

## M150 — 1.5.0 Production and public ecosystem

| ID | Work package | Status | Notes |
| --- | --- | --- | --- |
| M150-1 | Long-running and restart reliability, soak and load tests | open | |
| M150-2 | Retention, archive, export, cleanup with a preview of what goes | open | |
| M150-3 | Performance at 10/100/500/1000 tasks, measured targets | open | performance targets exist for smaller graphs |
| M150-4 | Distributed/hybrid: design or upstream proposal before any code | open | Standalone stays the default |
| M150-5 | Install, update, rollback, repair; compatibility matrix; macOS | blocked (external) for macOS | no macOS machine available |
| M150-6 | Diagnostics and support bundle, contents shown before export | open | a redacted bundle exists |
| M150-7 | Accessibility and i18n checks (keyboard, screen reader, contrast, reduced motion, long translations) | open | nine languages ship |
| M150-8 | Public documentation: quick start, user, advanced, developer guides, troubleshooting, real screenshots | open | |
| M150-9 | Extension points only with a concrete use, versioned | open | |
| M150-10 | Supply chain: checksums, lockfiles, dependency and licence checks, secret scanning, SBOM where sensible | open | CI already checks the package equals the source |

## Cross-version

- **UX review** at every milestone against the fifteen questions of roadmap § 60, recorded in TESTING.md.
- **Tests**: every bug gets a regression test that was red first; a button test checks its effect, not its presence.
- **Dogfooding** (§ 63) once a milestone is stable, on an isolated instance — never by changing the backend of the
  orchestrator that is running the work.
- **Release gates** (§ 64): GitHub CI green is a gate from 1.0.2 on; a release missing a gate is not called verified.

## Decisions the user made

| Decision | Date |
| --- | --- |
| GitHub release pages may be published per milestone without asking again | 2026-12-15 |
| A model may be loaded in Strata for the real-model tests (it occupies the GPU) | 2026-12-15 |

## What needs the user

| Decision | Why | Asked |
| --- | --- | --- |
| Hermes' approval gate for writes from ordinary chats (M102-12) | it changes a security boundary and adds a prompt per write | **decided: yes** (2026-12-17) — done in 1.0.8 |
| macOS test machine | none available | — |
