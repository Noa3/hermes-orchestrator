# IDEA — Hermes Visual Orchestrator

The product idea behind this repository. It states *what* we are building and *why*,
not how it is implemented. See [PLAN.md](PLAN.md) for the execution plan and
`ARCHITECTURE.md` (Phase 1 deliverable) for the design.

## One sentence

A Hermes Desktop plugin that turns a multi-agent job into a live, inspectable,
controllable workflow graph — a real control centre instead of a decorative dashboard.

## The problem

Handing a complex task to a fleet of agents is easy. Finding out five minutes later
*who is doing what, why they were chosen, what is stuck, and what it costs* is not.
Existing board views show tasks, not decisions. When something blocks, the user has to
read through session transcripts across several profiles and hosts to reconstruct state.

## What it must do

- **Mirror reality.** Every node is a real Hermes task, session, agent or event. Nothing
  on screen is invented, estimated, or a placeholder that pretends to work.
- **Show the reasoning, not the mind.** We surface explicit decision reasons, observable
  actions, status messages and actual tool results. Private chain-of-thought is never
  reconstructed or implied.
- **Let the orchestrator re-plan at runtime** — split tasks, assign and swap agents, add
  dependencies, fan out in parallel, merge, branch conditionally, insert reviews, spawn
  recovery work, skip or cancel — as a validated DAG with versioned changes.
- **Answer "what happened?" later.** Durable event log, timeline and a replay mode that
  reconstructs past state without re-running any action.
- **Ask the human at the right moment.** A Needs Attention centre with the concrete
  problem, the observed cause, what was already tried, the options and a recommendation;
  answers route back to the correct task and session.
- **Respect autonomy boundaries.** Manual / Assisted / Autonomous / Unattended per
  workflow, with hard limits on agents, parallelism, runtime, tokens, cost, retries,
  models, providers, tools, hosts, directories, network and git actions. Autonomy never
  bypasses Hermes approvals.
- **Survive restarts.** Workflows outlive the desktop window and a gateway restart; an
  already-running task is never dispatched a second time.

## Non-goals

- Not a static visualisation or a second Kanban board.
- Not a scheduler that competes with the Hermes Kanban dispatcher — Kanban stays the
  source of truth for tasks, dependencies and worker claims.
- No invented Hermes APIs: only interfaces verified against the installed version.
- No core patches; unavoidable gaps get an isolated, optional, version-pinned adapter.
- Not tied to any personal hardware, host, OS, account or model provider.

## Deployment variants

1. **Standalone** — orchestrator and all agents on one machine, fully functional with no
   extra services or databases.
2. **Distributed** — one orchestrator coordinating local and remote workers.
3. **Hybrid** — dynamic mix of local and remote agents.

Standalone must work alone. Distributed and Hybrid are optional extensions built on the
same core, never a prerequisite.

## Success looks like

A user submits one complex request, watches the graph grow as a real orchestrator agent
plans and delegates, sees two agents work in parallel from actual session data, clicks an
edge to learn what was handed from whom to whom, unplugs a worker mid-task and sees the
state resolved without a duplicate run, answers a question inline and watches the workflow
continue — then closes the app, restarts the gateway, and finds the same state intact.

## Public by default

Open-source release, English UI and docs with i18n prepared, installable through the
native Hermes plugin system, no mandatory side services, licence chosen so that it is
compatible with every dependency. Marketplace publication is a stretch goal, not a driver
of design decisions.
