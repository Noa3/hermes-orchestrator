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

