/**
 * Typed reads over the ONE host door this pane is allowed to use for its own data.
 *
 * `ctx.rest` is scoped by construction to `/api/plugins/hermes-orchestrator/…` and cannot reach a
 * core route or another plugin's namespace — verified in the host source, not assumed:
 *   /opt/hermes-agent/apps/desktop/src/api/plugins.ts:74  `pluginRest<T>(pluginId, path, opts): Promise<T>`
 *   /opt/hermes-agent/apps/desktop/src/api/plugins.ts:57-68  path-traversal guard + namespace scoping
 *   /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:396  where the context hands it to us as `rest`
 * It returns the parsed JSON body (it delegates to `hermesApi<T>`), so a non-2xx answer arrives as a
 * thrown error, which is why every reader below funnels through `call()` and reports the message
 * instead of pretending an empty result is a real one.
 *
 * Every type here mirrors a payload our own backend produces. Field lists were taken by calling the
 * read models and printing their keys, not by guessing: see docs note "read-model shapes" and
 * `tests/test_views_phase2.py`. A field we have not observed is not declared.
 */

import { host, type PluginContext } from '@hermes/plugin-sdk'

import {
  archiveProjectParams,
  assignAgentParams,
  completeWorkflowParams,
  createProjectParams,
  defineWorkflowParams,
  deleteProjectParams,
  importBoardParams,
  projectLinkParams,
  projectUnlinkParams,
  renameProjectParams,
  importProjectParams,
  pauseAllParams,
  templateSaveParams,
  backupNowParams,
  advisorRunParams,
  recordVerdictParams,
  advisorJobEnableParams,
  retryStepParams,
  templateDeleteParams,
  duplicateProjectParams,
  restoreProjectParams,
  setPolicyParams,
  settingsSetParams,
  planRecordParams,
  planStartParams,
  type PlanRecordInput,
  type CreateProjectInput,
  type SettingInput,
  type DefineWorkflowInput,
} from './payloads'
import type { RunNow } from './worker'
import { isUnknownMethod, makeChoiceStore, type ChoiceStorage, type ChoiceStore } from './orchestrator'
import { actingProfile, scopedRequest, scopedSequence, type Acting, type Request, type ScopeHost } from './scope'

// --- the orchestrator bot ------------------------------------------------------------------------------------
// One choice for the whole app, kept in this plugin's storage once `register(ctx)` binds it (until then, and on a
// host without storage, it lives for the session only). Every reader subscribes through `orchestratorChoice`.
let choiceStore: ChoiceStore = makeChoiceStore(null)
let boundStorage: ChoiceStorage | null = null
const choiceListeners = new Set<() => void>()

/** The plugin storage `register(ctx)` bound, for one-shot requests between pages (the start flow). */
export function pluginStorage(): ChoiceStorage | null {
  return boundStorage
}

/** Called once from `register(ctx)` with `ctx.storage`. */
export function bindChoiceStorage(storage: ChoiceStorage | null | undefined): void {
  boundStorage = storage ?? null
  choiceStore = makeChoiceStore(storage ?? null)
  choiceListeners.forEach((listener) => listener())
}

export const orchestratorChoice = {
  get: (): string | null => choiceStore.get(),
  set: (profile: string | null): void => {
    choiceStore.set(profile)
    choiceListeners.forEach((listener) => listener())
  },
  subscribe: (listener: () => void): (() => void) => {
    choiceListeners.add(listener)
    return () => { choiceListeners.delete(listener) }
  },
}

/** `host`, seen through the one question that matters for every host call: which profile does it act on.
 *  Members the running desktop does not have stay undefined, and `scope.ts` refuses a cross-profile call
 *  rather than send it to the gateway's profile. */
export const hostScope: ScopeHost = {
  owner: () => host.state.focusedSessionOwner?.get() ?? null,
  focusedProfile: () => host.state.profile.get() ?? '',
  // An older desktop without the atom also had `profile` = the gateway profile, so the two agree there.
  gatewayProfile: () => host.state.gatewayProfile?.get() ?? host.state.profile.get() ?? '',
  connectionId: () => host.state.connectionId.get(),
  chosen: () => orchestratorChoice.get(),
  request: (method, params, timeoutMs) => host.request(method, params, timeoutMs),
  ...(typeof host.requestProfile === 'function'
    ? { requestProfile: <T,>(route: Parameters<NonNullable<ScopeHost['requestProfile']>>[0], method: string,
        params: Record<string, unknown>, timeoutMs?: number) => host.requestProfile!<T>(route, method, params, timeoutMs) }
    : {}),
  ...(typeof host.profileRoutes === 'function'
    ? { profileRoutes: (connectionId?: string) => host.profileRoutes!(connectionId) }
    : {}),
  ...(typeof host.retainProfile === 'function'
    ? { retainProfile: (route: Parameters<NonNullable<ScopeHost['retainProfile']>>[0]) => host.retainProfile!(route) }
    : {}),
}

/** The profile this pane acts on right now (reads, writes, sessions). */
export function acting(): Acting {
  return actingProfile(hostScope)
}

/** `host.request` on the acting profile — for the host's own session tables (`host-sessions.ts`). */
export const scopedHost = {
  request: <T = unknown>(method: string, params: Record<string, unknown> = {}, timeoutMs?: number): Promise<T> =>
    scopedRequest<T>(hostScope, method, params, timeoutMs),
}

/** Several host calls held together on the acting profile (`session.create` → `prompt.submit`). */
export function inScopedSequence<T>(run: (request: Request) => Promise<T>): Promise<T> {
  return scopedSequence(hostScope, run)
}

/** "Not set up here": decided in `orchestrator.ts` (pure, tested), re-exported for the pane. */
export { isNotInstalledHere } from './orchestrator'

/** Whether `ctx.rest` reaches the acting profile: it always goes to the focused chat's owner, so it does
 *  exactly when no orchestrator is chosen, or the chosen one is that owner. */
function restReachesActing(): boolean {
  const where = acting()
  if (!where.chosen) return true
  const focused = host.state.focusedSessionOwner?.get()?.profile ?? host.state.profile.get() ?? ''
  const norm = (value: string): string => value.trim().toLowerCase() || 'default'
  return norm(focused) === norm(where.profile)
}

/** Our plugin id — the same string as `backend/orchestrator/version.py:PLUGIN_ID` and the default
 *  export's `id` in `src/index.tsx`. If these ever disagree, the pane's own reads 404 loudly. */
export const PLUGIN_ID = 'hermes-orchestrator'

/** `orchestrator.model.Honesty.to_dict()` — attached to the read models that carry real caveats. */
export type Honesty = {
  generated_at: string
  evidence: string[]
  gaps: string[]
  confidence: string
}

export type GraphNode = {
  id: string
  type: string
  title?: string | null
  assignee?: string | null
  prompt?: string | null
  max_automatic_retries?: number | null
  /** What a person reads about a step (1.0.0 R2); present only when the plan set it. */
  phase?: string | null
  summary?: string | null
  acceptance?: string[] | null
  expected_result?: string | null
}

export type GraphEdge = {
  source: string
  target: string
  condition?: string | null
  kind?: string | null
}

export type GraphDoc = { nodes: GraphNode[]; edges: GraphEdge[] }

/** `views._projection` — derived state per node, with the basis it was derived from. */
export type ProjectionRow = {
  node_id: string
  kanban_task_id: string | null
  kanban_status: string | null
  lease_state: string | null
  derived_state: string | null
  basis: string | null
  seen_at: string | null
}

export type BindingRow = {
  node_id: string
  kanban_task_id: string
  board?: string | null
  bound_at?: string | null
  [key: string]: unknown
}

/** `orchestrator.events.read_after` rows: the append-only log is the only task-state truth here. */
export type EventRow = {
  id: number
  ts: string
  source: string
  type: string
  source_ref: string | null
  workflow_id: string | null
  node_id: string | null
  kanban_task_id: string | null
  run_id: string | null
  board: string | null
  session_id: string | null
  profile: string | null
  host: string | null
  actor: string | null
  reason: string | null
  payload: Record<string, unknown> | null
  honesty?: Honesty
}

export type EventCounts = { total: number; latest_cursor: number; by_type: Record<string, number> }

export type PolicySummary = { mode: string; unattended: boolean | null; source: string | null
  /** The plan's enforced limits (1.0.0 R10); older backends send none. */
  limits?: Record<string, number | null> }

/** A limit a person may set on the page, with the bounds the server enforces (`policy.SETTABLE_LIMITS`). */
export type SettableLimit = { key: string; min: number; max: number; default: number }

export type WorkflowSummary = {
  workflow_id: string
  key: string | null
  title: string | null
  board: string | null
  status: string | null
  updated_at: string | null
  head: { revision: number; content_hash: string; created_at: string; created_by: string | null } | null
  policy: PolicySummary
  events: EventCounts
  bindings: BindingRow[]
  projection: ProjectionRow[]
  attention: Record<string, number>
  /** `views._progress`, read from the board when it answered (0.5.4). Optional for older backends. */
  progress?: {
    projected_nodes: number
    states: Record<string, number>
    done: number
    all_done: boolean
    cancelled_or_failed: number
    seen_at: string | null
    basis: string
  }
  /** `lifecycle.derive` (0.5.21): the state a person should see — stored decision or derived from the board. */
  lifecycle?: { state: string; stored: string; derived: boolean; reason: string }
  /** The project the plan belongs to (the first it was linked to), or null (1.0.0 R7). */
  project?: { id: string; name: string } | null
}

/** `GET /workflows/{id}/runs` (views.workflow_runs): every attempt the board recorded for the plan's cards. */
export type RunsPayload = {
  ok: boolean
  workflow_id: string
  board: string | null
  runs: Array<{ node_id: string; kanban_task_id: string; attempt: number; status: string; outcome: string | null;
    profile: string | null; started_at: string | null; ended_at: string | null }>
  gaps: string[]
  basis: string
}

/** `GET /templates` (templates.py): built-in templates first, then your own. */
export type TemplateRow = { id: string; name: string; description: string; graph: { nodes: unknown[]; edges: unknown[] }; builtin: boolean; created_at: string | null }
export type TemplatesPayload = { ok: boolean; templates: TemplateRow[]; folder: string; gaps: string[] }

/** `GET /workflows/{id}/revisions` (revisions.py): newest first, each with its reason, change and impact. */
export type RevisionRow = {
  revision: number
  created_at: string
  created_by: string
  content_hash: string
  nodes: number
  reason: string
  change: {
    added: Array<{ id: string; title: string }>
    removed: Array<{ id: string; title: string }>
    changed: Array<{ id: string; title: string; fields: string[] }>
    edges_added: number
    edges_removed: number
  }
  /** Changed or removed nodes that already have a card — a revision never alters a card. */
  impact: Array<{ node_id: string; task_id: string }>
}
export type RevisionsPayload = { ok: boolean; workflow_id: string; revisions: RevisionRow[]; total: number; note: string; error?: string }

/** `GET /diagnostics` (diagnostics.py): a redacted support bundle. */
/** One recovery a sweep performed or held back (`advisor.auto_recover`). */
export interface AdvisorRecovery {
  workflow_id: string
  node_id: string
  kanban_task_id: string
  action: string
  performed: boolean
  reason: string
  attention_id?: number
}

/** `GET /advisor` (views.advisor). */
export interface AdvisorPayload {
  ok: boolean
  last_sweep: {
    id: number
    ts: string | null
    trigger: string | null
    summary: Partial<Record<'findings' | 'items_opened' | 'items_existing' | 'recoveries_performed' | 'recoveries_held', number>> | null
  } | null
  open_items: Array<Record<string, unknown>>
  recovery_budget: Record<string, { used: number; workflow_cap: number; mode?: string | null }>
  job: { name: string; schedule: string; prompt: string } | null
  cron_door: { available: boolean; detail: string; gaps: string[] } | null
  gaps?: string[]
}

export interface DiagnosticsPayload {
  ok: boolean
  format: string
  generated_at: string
  versions: Record<string, string | number | null>
  data: {
    directory: string
    database_bytes: number | null
    rows: Record<string, number | null>
    /** Copies kept before a migration changed the database (0.5.10+), oldest first. */
    migration_backups?: Array<{ file: string; bytes: number }>
  }
  probes: Array<{ id: string | null; status: string; detail: string }>
  probe_summary: Record<string, number> | null
  recent_problems: Array<{ event: number; type: string; at: string; workflow_id: string | null; reason: string }>
  not_included: string[]
  note: string
  gaps: string[]
}

export type StatusPayload = {
  ok: boolean
  plugin_version: string
  workflows: WorkflowSummary[]
  not_found: string[]
  event_totals: EventCounts
  event_cursor: number
  attention_totals: Record<string, number>
  /** The emergency stop's counts (0.5.10+): open plans it would pause, plans it holds now. */
  emergency?: { open: number; held_by_stop: number }
  /** `kanban_view.tasks_snapshot` of every bound card: the CARDS by task id, not counts. Declared as
   *  `Record<string, number>` until 0.5.4, which drew "[object Object]" into the canvas badge. */
  kanban_now: { tasks: Record<string, BoardTask>; read_at: string | null; gaps: string[] }
  honesty: Honesty
}

/** One project row from `views.projects()`: our own table plus the live count of plans it holds. */
export type ProjectRow = {
  project_id: string
  name: string
  description: string
  goal: string
  status: string
  status_reason: string | null
  created_at: string
  last_activity: string
  archived_at: string | null
  repo_path: string | null
  policy_mode: string
  policy_limits: Record<string, number>
  workflow_count: number
  /** How far this project's plans got (task nodes of each linked plan's head revision, by last observed
   *  state). `percent` is null when nothing is planned. Absent from a backend older than 0.5.1. */
  progress?: {
    planned: number
    done: number
    active: number
    waiting: number
    stuck: number
    not_started: number
    percent: number | null
    workflows: Array<{ workflow_id: string; title: string | null; status: string | null; revision: number | null;
      planned: number; done: number }>
  }
  /** The most recent planning run for this project, or null when it was never planned. Absent from a
   *  backend older than 0.5.0 (gateway not restarted after an update). */
  latest_run?: {
    run_id: string
    session_id: string | null
    state: 'requested' | 'submitted' | 'failed'
    detail: string
    brief_hash: string
    created_at: string
    updated_at: string
  } | null
}

/** One setting from `settings.read()`: its effective value and where that value came from. */
export type SettingRow = {
  key: string
  /** `agents` (0.5.10+): a list of Hermes bot names; empty means every bot. */
  kind: 'choice' | 'bool' | 'text' | 'agents' | 'roles' | 'hours'
  value: string | boolean | string[]
  source: 'project' | 'global' | 'default'
  default: string | boolean | string[]
  choices: string[]
  max_len: number
  summary: string
}

export type SettingsPayload = {
  ok: boolean
  plugin_version: string
  project_id: string | null
  settings: SettingRow[]
  honesty: Honesty
}

export type ProjectsPayload = {
  ok: boolean
  plugin_version: string
  projects: ProjectRow[]
  honesty: Honesty
}

export type EventsPayload = {
  ok: boolean
  events: EventRow[]
  next_cursor: number
  has_more: boolean
  page_size: number
  cursor_semantics: string
}

import type { WhyAgent } from './stepview'

/** A person's verdict on the end result (1.0.0 R9): a human statement, kept as one. */
export type Verdict = { id: number; verdict: 'accepted' | 'changes_needed'; note: string; decided_by: string; door: string;
  revision: number; decided_at: string; basis?: string }

/** `GET /workflows/{id}/report` (views.closing_report): built from records only. */
export type ClosingReport = {
  ok: boolean
  workflow_id: string
  title: string | null
  revision: number
  status: string | null
  project: { id: string; name: string; goal: string } | null
  steps: Array<{ node_id: string; title: string; phase: string | null; assignee: string | null; acceptance: string[];
    expected_result: string | null; kanban_task_id: string | null; state: string | null; started_at: string | null;
    completed_at: string | null }>
  done: number
  total: number
  recoveries: number
  open_items: number
  verdict: Verdict | null
  basis: string
}

export type DetailPayload = {
  ok: boolean
  plugin_version: string
  workflow_id: string
  key: string | null
  title: string | null
  board: string | null
  status: string | null
  head_revision: number
  head_graph: GraphDoc | null
  head_content_hash: string | null
  policy: PolicySummary
  bindings: BindingRow[]
  projection: ProjectionRow[]
  recent_decisions: Array<Record<string, unknown>>
  /** `events_mod.counts` — totals for this workflow, NOT the rows: the rows are `/events`. Declared as a list
   *  until 0.5.4, which let `d.events.filter(...)` type-check and crash the inspector on a real payload. */
  events: EventCounts
  verification?: { items: VerificationItem[]; read_at: string | null; gaps: string[] }
  /** Per work node: who does it and on what evidence (views._why_agent, 1.0.0 R5). */
  why_agent?: Record<string, WhyAgent>
  verdict?: Verdict | null
  verdict_history?: Verdict[]
}

export type Finding = {
  rule: string
  severity: string
  message: string
  node_id?: string | null
  edge?: string | null
  [key: string]: unknown
}

/** `orchestrator.registry.registry()` merged with the view's honesty block. */
export type AgentRow = {
  name: string
  known_profile: boolean
  observed_on_board: boolean
  gateway_running: boolean | null
  model: string | null
  provider: string | null
  has_env: boolean | null
  skill_count: number | null
  display_name: string | null
  is_default: boolean | null
  description: string | null
  description_truncated?: boolean | null
}

export type AgentsPayload = {
  ok: boolean
  plugin_id: string
  plugin_version: string
  agents: AgentRow[]
  profiles: { agents: AgentRow[]; source: string; count?: number; gaps: string[] }
  observed_assignees: string[]
  capabilities: Record<string, unknown>
  boards: string[]
  run_elsewhere: { run_elsewhere: 'present' | 'missing'; detail: string; fallback: string }
  channel_note: string
  gaps: string[]
  honesty: Honesty
}

/** A task row from `kanban_view.task_list` + the derived lease. Raw `worker_pid` is never sent. */
export type BoardTask = {
  id: string
  title: string | null
  assignee: string | null
  status: string | null
  priority: number | null
  created_by: string | null
  created_at: string | null
  started_at: string | null
  completed_at: string | null
  workspace_kind: string | null
  branch_name: string | null
  consecutive_failures: number | null
  claim_expires: number | null
  lease: { state: string; claim_expires: number | null; observed_at: string; basis: string }
  /** The card's current run (backend 0.5.6+); absent from older backends, null for a card never claimed. */
  run?: RunNow | null
}

/** `views._verification` — one bound card, as far as this plugin may read it. */
export type VerificationItem = {
  node_id: string
  kanban_task_id: string | null
  board_status: string | null
  /** The host's word for which kind of stopped (null: parked by Hermes' failure path). */
  block_kind?: string | null
  derived_state: string | null
  assignee: string | null
  completed_at: string | null
  /** The card's first start (the board sets it at the first claim and keeps it); with completed_at, how long it took. */
  started_at?: string | null
  workspace_kind: string | null
  branch_name: string | null
  run?: RunNow | null
}

export type ImportPreview = {
  nodes: GraphNode[]
  edges: GraphEdge[]
  would_bind: Record<string, string>
  validation: { errors: Finding[]; warnings: Finding[] }
  estimate: Record<string, unknown>
  note: string
}

export type BoardPayload = {
  ok: boolean
  plugin_version: string
  board: string | null
  boards: string[]
  tasks: BoardTask[]
  total: number
  returned: number
  limit: number
  status_counts: Record<string, number>
  read_at: string
  writes: string
  gaps: string[]
  import_preview?: ImportPreview
  honesty: Honesty
}

export type PreflightCheck = {
  id: string
  component: string
  capability: string
  status: 'ok' | 'degraded' | 'missing' | 'unknown'
  detail: string
  evidence: string
  fallback: string
  checked_at: string
}

export type PreflightPayload = {
  plugin_id: string
  plugin_version: string
  served_by: string
  generated_at: string
  checks: PreflightCheck[]
  summary: { ok: number; degraded: number; missing: number; unknown: number }
  ready: boolean
  honesty: Honesty
}

/**
 * `GET /workflows/{id}/validate` (GET only — this plugin mounts no mutating route by design) — the
 * engine's own findings for the stored head. `ok` is the *plan*: can a graph like this be a workflow.
 * The same body also carries `policy.would_allow_apply`, which is the *moment*: could it start right now.
 * They differ in the normal case — a valid plan in Manual mode waits on a person — so a pane must not
 * render one as the other. Nothing here shows the policy verdict yet: that needs the DOM harness
 * (`TESTING.md` 12, `REQUIREMENTS.md` A5).
 */
export type ValidateReport = { ok: boolean; errors?: Finding[]; warnings?: Finding[] }

/** `GET /workflows/{id}/dry-run` (backend/orchestrator/dryrun.py): what a start would do, computed without
 *  doing it. Every number is counted from the stored plan; `spend_estimate` is always null because Hermes
 *  gives a plugin no token or cost forecast. */
export type DryRunPayload = {
  ok: boolean
  error?: string
  workflow_id: string
  title: string | null
  revision: number
  status: string | null
  board: string | null
  valid: boolean
  start: { possible: boolean; blocked_by: string[] }
  tasks: Array<{
    node_id: string
    title: string
    type: string
    wave: number
    depends_on: string[]
    assignee: string | null
    assignee_source: string | null
    assignee_known: boolean | null
    existing_task: string | null
    observed_state: string | null
    would_create: boolean
    /** Why a start would leave this step without a card for now (Cards at once), or null. */
    held_by_limit: string | null
    max_automatic_retries: number
  }>
  waves: Array<{ wave: number; node_ids: string[]; width: number; runs_at_once: number }>
  critical_path: string[]
  agents: Array<{
    name: string
    node_ids: string[]
    known: boolean | null
    model: string | null
    provider: string | null
    gateway_running: boolean | null
  }>
  permissions: {
    mode: string
    paused: boolean
    you: {
      allowed_by_mode: boolean
      reason: string
      requires: string[]
      settled_by_your_click: string[]
      still_owed_after_click: string[]
      limits_breached: string[]
      click_suffices: boolean
    }
    agent: { allowed_by_mode: boolean; reason: string; requires: string[]; still_owed: string[]; may_start_on_its_own: boolean }
  }
  bottlenecks: Array<{ kind: string; node_ids: string[]; count?: number; of?: number; name?: string; detail: string }>
  risks: Array<{ severity: 'error' | 'warning' | 'info'; code: string; message: string; node_ids: string[] }>
  resources: {
    task_nodes: number
    would_create: number
    already_created: number
    skipped_unassigned: number
    /** Steps a start would hold back so no more than `cards_at_once` of the plan's cards can run together. */
    held_by_limit: number
    cards_at_once: number | null
    sequential_steps: number
    max_parallel: number
    worst_case_attempts: number
    retry_budget: number
    declared_budget_usd: number | null
    max_cost_usd: number | null
    max_tokens_per_workflow: number | null
    max_wallclock_per_workflow_s: number | null
    spend_estimate: null
    spend_note: string
    model_calls_by_this_dry_run: number
  }
  would_write_on_start: { kanban_tasks: number; board: string | null; via: string; note: string }
  writes_performed: never[]
  honesty: Honesty
}

export type HealthPayload = {
  ok: boolean
  plugin_id: string
  plugin_version: string
  served_by: string
  [key: string]: unknown
}

/** A failed read, kept as data: status code + the message + whatever `gaps` the body carried. */
/**
 * Needs Attention, as `views.attention()` renders it (ARCHITECTURE.md § 12).
 *
 * Two of these fields decide whether the pane may offer a reply box at all, and both are reads the
 * backend did against the live board rather than assumptions: `task_now` (the Kanban task still exists)
 * and `replyable` (that task carries a `session_id`, the only evidence in this build that a comment can
 * reach a worker). An item with `replyable: false` is shown as unanswerable on purpose — posting into a
 * task nobody reads is worse than saying the routing is missing.
 */
export type AttentionItem = {
  /** § 12 (1.0.0 R8): the steps that wait on this item, and what follows its answer (a key the pane words). */
  waiting_steps?: Array<{ node_id: string; title: string }>
  after_answer?: string
  id: number
  workflow_id: string | null
  node_id: string | null
  kanban_task_id: string | null
  cause_class: string
  problem: string
  observed_cause: string | null
  tried: string[]
  options: string[]
  recommendation: string | null
  mode_context: string | null
  state: string
  created_at: string
  resolved_at: string | null
  workflow_title: string | null
  workflow_board: string | null
  workflow_status: string | null
  task_now: Record<string, unknown> | null
  task_missing: boolean
  replyable: boolean
  reply_door: string[]
  routing_note: string
}

/** `GET /worker-trail`: a running card's recent tool calls by name (backend/orchestrator/worker_trail.py). */
export type WorkerTrailPayload = {
  ok: boolean
  task_id: string | null
  running: boolean
  steps: Array<{ name: string; running: boolean; at?: string | null }>
  basis?: string
  gaps: string[]
}

/** `GET /worker-trail?task_ids=a,b`: several running cards' trails with one board read. */
export type WorkerTrailsPayload = {
  ok: boolean
  trails: Record<string, { steps: Array<{ name: string; running: boolean }>; running: boolean; gaps: string[] }>
  gaps: string[]
}

/** A worker asking a person right now: a card the board shows blocked as `needs_input` with no item yet
 *  (backend/orchestrator/views.py `_worker_questions`, MASTER_ROADMAP M102-13). Read from the board on every read. */
export type WorkerQuestion = {
  workflow_id: string
  workflow_title: string | null
  node_id: string
  step_title: string
  kanban_task_id: string
  assignee: string | null
  /** The worker's own words, from its blocked hook; null when it ran in a bot without this plugin (read it on the card). */
  question: string | null
  asked_at: string | null
  block_recurrences: number | null
  answer_door: string
}

export type AttentionPayload = {
  ok: boolean
  plugin_version: string
  state: string
  workflow_id: string | null
  items: AttentionItem[]
  /** Workers asking a person right now; empty when the read filters for resolved or dismissed items. */
  questions?: WorkerQuestion[]
  totals: Record<string, number>
  controls: { paused_means: string; pause_via: string[]; note: string }
  read_at: string | null
  gaps: string[]
  honesty: Honesty
}

/** `policy.Decision.to_dict()` — the answer the engine gave, quoted verbatim on screen. */
export type PolicyDecision = {
  action: string
  mode: string
  allowed: boolean
  reason: string
  requires: string[]
  limits_breached: string[]
}

/**
 * The uniform answer of every mutation (`actions._result`). A refusal is DATA here, not an exception:
 * `ok: false` with the policy sentence in `reason` and the missing requirement in `gaps`. The pane
 * shows both unchanged, because the point of the denial is that the user reads the real rule.
 */
export type MutationResult = {
  ok: boolean
  action: string
  plugin_id: string
  plugin_version: string
  door: string
  actor: string
  reason: string
  workflow_id: string | null
  gaps: string[]
  honesty: Honesty
  policy?: PolicyDecision
  effect?: Record<string, unknown>
  created?: Array<Record<string, unknown>>
  skipped?: Array<Record<string, unknown>>
  validation?: Record<string, unknown>
  node_id?: string
  task_id?: string
  board?: string
  [key: string]: unknown
}

/** Transport failure only (gateway not open, method not registered). A policy refusal never throws. */
export class MutationTransportFailure extends Error {
  readonly method: string
  readonly gaps: string[]

  constructor(method: string, message: string) {
    super(`${method}: ${message}`)
    this.name = 'MutationTransportFailure'
    this.method = method
    this.gaps = ['the mutation never reached the gateway, so nothing was written']
  }
}

export class ReadFailure extends Error {
  readonly status: number
  readonly gaps: string[]

  constructor(message: string, status: number, gaps: string[]) {
    super(message)
    this.name = 'ReadFailure'
    this.status = status
    this.gaps = gaps
  }
}

function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const parts: string[] = []
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }
  return parts.length ? `?${parts.join('&')}` : ''
}

function gapsOf(body: unknown): string[] {
  if (body && typeof body === 'object') {
    const gaps = (body as { gaps?: unknown }).gaps
    if (Array.isArray(gaps)) return gaps.filter((g): g is string => typeof g === 'string')
  }
  return []
}

/** `rpc.read_handler`'s answer: the status and body the REST route would have given. */
type ReadAnswer = { ok: boolean; status: number; body?: unknown; error?: string }

/** Reads never silently return `{}`: a failure becomes a `ReadFailure` the pane renders. A 503 from
 *  a degradable route is still a failure here — the pane shows the gaps, and the gap text is the
 *  product, not an error to hide.
 *
 *  Reads go through the `read` verb on the ACTING profile (`host.requestProfile` when it is not the gateway's),
 *  because that is the only door that reaches a chosen orchestrator bot from another bot's chat; `ctx.rest`
 *  always reads the focused chat's profile. A backend older than the verb answers "unknown method": where
 *  `ctx.rest` reaches the same profile, that read is used instead (and the version notice says to update);
 *  elsewhere it is reported as "not set up there", never answered from another profile. */
async function call<T>(ctx: PluginContext, path: string, params: Record<string, unknown> = {}): Promise<T> {
  const target = `${path}${qs(params as Record<string, string | number | boolean | null | undefined>)}`
  let answer: ReadAnswer
  try {
    answer = await scopedRequest<ReadAnswer>(hostScope, RPC.read, { path: target }, 8000)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (isUnknownMethod(message) && restReachesActing()) {
      try {
        return await ctx.rest<T>(target, { method: 'GET', timeoutMs: 8000 })
      } catch (restError) {
        const restMessage = restError instanceof Error ? restError.message : String(restError)
        throw new ReadFailure(`${path}: ${restMessage}`, 0, gapsOf(restError))
      }
    }
    if (isUnknownMethod(message)) {
      throw new ReadFailure(`${path}: 404: {"detail":"Plugin not found"} — profile "${acting().profile}" has no `
        + `orchestrator backend that answers the shared read (not installed, not enabled, or older than 0.5.5)`, 404, [])
    }
    throw new ReadFailure(`${path}: ${message}`, 0, [])
  }
  if (answer && answer.ok && answer.status >= 200 && answer.status < 300) return answer.body as T
  const status = Number(answer?.status ?? 0)
  const detail = answer?.body !== undefined ? JSON.stringify(answer.body) : String(answer?.error ?? 'no answer')
  throw new ReadFailure(`${path}: ${status}: ${detail}`, status, gapsOf(answer?.body))
}

export type Api = {
  health(): Promise<HealthPayload>
  status(): Promise<StatusPayload>
  events(input: { after?: number; workflowId?: string; limit?: number }): Promise<EventsPayload>
  detail(workflowId: string): Promise<DetailPayload>
  validate(workflowId: string): Promise<ValidateReport>
  /** Read-only preview of a start. Requested on demand: it reads the agent list and the board. */
  dryRun(workflowId: string): Promise<DryRunPayload>
  agents(): Promise<AgentsPayload>
  projects(input?: { includeArchived?: boolean }): Promise<ProjectsPayload>
  settings(input?: { projectId?: string | null }): Promise<SettingsPayload>
  mutate: typeof mutations
  board(input: {
    board?: string
    status?: string
    assignee?: string
    limit?: number
    preview?: boolean
  }): Promise<BoardPayload>
  preflight(): Promise<PreflightPayload>
  attention(input?: { workflowId?: string; state?: string; limit?: number }): Promise<AttentionPayload>
  workerTrail(input: { taskId: string; board?: string | null }): Promise<WorkerTrailPayload>
  workerTrails(input: { taskIds: string[]; board?: string | null }): Promise<WorkerTrailsPayload>
  projectExport(projectId: string): Promise<Record<string, unknown> & { ok: boolean; error?: string }>
  diagnostics(): Promise<DiagnosticsPayload>
  /** The closing report (1.0.0 R9). */
  report(workflowId: string): Promise<ClosingReport>
  /** The advisor's read model: last sweep, open items, the recovery budget per plan, the job and the cron door. */
  advisor(input: { workflowId: string | null }): Promise<AdvisorPayload>
  revisions(workflowId: string): Promise<RevisionsPayload>
  templates(): Promise<TemplatesPayload>
  runs(workflowId: string): Promise<RunsPayload>
  policy(): Promise<{ ok: boolean; modes: string[]; table: Array<Record<string, unknown>>; settable?: SettableLimit[] }>
}

export function makeApi(ctx: PluginContext): Api {
  return {
    health: () => call<HealthPayload>(ctx, '/health'),
    status: () => call<StatusPayload>(ctx, '/status'),
    events: (input) =>
      call<EventsPayload>(ctx, '/events', { after: input.after, workflow_id: input.workflowId, limit: input.limit }),
    detail: (workflowId) => call<DetailPayload>(ctx, `/workflows/${encodeURIComponent(workflowId)}`),
    validate: (workflowId) =>
      call<ValidateReport>(ctx, `/workflows/${encodeURIComponent(workflowId)}/validate`),
    dryRun: (workflowId) => call<DryRunPayload>(ctx, `/workflows/${encodeURIComponent(workflowId)}/dry-run`),
    agents: () => call<AgentsPayload>(ctx, '/agents'),
    board: (input) =>
      call<BoardPayload>(ctx, '/board', {
        board: input.board,
        status: input.status,
        assignee: input.assignee,
        limit: input.limit,
        preview: input.preview === false ? '0' : '1',
      }),
    preflight: () => call<PreflightPayload>(ctx, '/preflight'),
    settings: (input = {}) =>
      call<SettingsPayload>(ctx, '/settings', input.projectId ? { project_id: input.projectId } : {}),
    projects: (input = {}) =>
      call<ProjectsPayload>(ctx, '/projects', {
        include_archived: input.includeArchived ? '1' : '0',
      }),
    policy: () => call<{ ok: boolean; modes: string[]; table: Array<Record<string, unknown>>; settable?: SettableLimit[] }>(ctx, '/policy'),
    attention: (input = {}) =>
      call<AttentionPayload>(ctx, '/attention', {
        workflow_id: input.workflowId,
        state: input.state,
        limit: input.limit,
      }),
    workerTrail: (input) => call<WorkerTrailPayload>(ctx, '/worker-trail', { task_id: input.taskId, board: input.board ?? undefined }),
    diagnostics: () => call<DiagnosticsPayload>(ctx, '/diagnostics'),
    report: (workflowId) => call<ClosingReport>(ctx, `/workflows/${encodeURIComponent(workflowId)}/report`),
    advisor: (input) => call<AdvisorPayload>(ctx, '/advisor', { workflow_id: input.workflowId ?? undefined }),
    revisions: (workflowId) => call<RevisionsPayload>(ctx, `/workflows/${encodeURIComponent(workflowId)}/revisions`),
    templates: () => call<TemplatesPayload>(ctx, '/templates'),
    runs: (workflowId) => call<RunsPayload>(ctx, `/workflows/${encodeURIComponent(workflowId)}/runs`),
    projectExport: (projectId) =>
      call<Record<string, unknown> & { ok: boolean; error?: string }>(ctx, `/projects/${encodeURIComponent(projectId)}/export`),
    workerTrails: (input) => call<WorkerTrailsPayload>(ctx, '/worker-trail', { task_ids: input.taskIds.join(','), board: input.board ?? undefined }),
    mutate: mutations,
  }
}

/** The wire names our own backend registers (`backend/orchestrator/rpc.py` + `version.py`). The
 *  namespace is the host's — `plugin.<plugin_id>.<name>` (hermes_cli/plugin_rpc.py:18) — so a typo here
 *  fails as a transport error on screen, never as a silent no-op. */
export const RPC = {
  read: `plugin.${PLUGIN_ID}.read`,
  createTasks: `plugin.${PLUGIN_ID}.create_tasks`,
  handoff: `plugin.${PLUGIN_ID}.handoff`,
  attentionReply: `plugin.${PLUGIN_ID}.attention_reply`,
  pause: `plugin.${PLUGIN_ID}.pause`,
  setPolicy: `plugin.${PLUGIN_ID}.policy_set`,
  defineWorkflow: `plugin.${PLUGIN_ID}.define_workflow`,
  importBoard: `plugin.${PLUGIN_ID}.import_board`,
  assignAgent: `plugin.${PLUGIN_ID}.assign_agent`,
  projectCreate: `plugin.${PLUGIN_ID}.project_create`,
  projectRename: `plugin.${PLUGIN_ID}.project_rename`,
  projectImport: `plugin.${PLUGIN_ID}.project_import`,
  pauseAll: `plugin.${PLUGIN_ID}.pause_all`,
  templateSave: `plugin.${PLUGIN_ID}.template_save`,
  backupNow: `plugin.${PLUGIN_ID}.backup_now`,
  advisorRun: `plugin.${PLUGIN_ID}.advisor_run`,
  recordVerdict: `plugin.${PLUGIN_ID}.record_verdict`,
  advisorJob: `plugin.${PLUGIN_ID}.advisor_job`,
  retryStep: `plugin.${PLUGIN_ID}.retry_step`,
  templateDelete: `plugin.${PLUGIN_ID}.template_delete`,
  projectDuplicate: `plugin.${PLUGIN_ID}.project_duplicate`,
  projectArchive: `plugin.${PLUGIN_ID}.project_archive`,
  projectRestore: `plugin.${PLUGIN_ID}.project_restore`,
  projectDelete: `plugin.${PLUGIN_ID}.project_delete`,
  projectLink: `plugin.${PLUGIN_ID}.project_link`,
  projectUnlink: `plugin.${PLUGIN_ID}.project_unlink`,
  workflowComplete: `plugin.${PLUGIN_ID}.workflow_complete`,
  settingsSet: `plugin.${PLUGIN_ID}.settings_set`,
  projectPlanStart: `plugin.${PLUGIN_ID}.project_plan_start`,
  projectPlanRecord: `plugin.${PLUGIN_ID}.project_plan_record`,
} as const

/** One send for all four verbs: POST semantics over the gateway door, since this plugin has no POST
 *  routes by design (api.py docstring). `host.request` throws before the first socket opens
 *  (apps/desktop/src/sdk/index.ts:1463-1467), which becomes a visible failure, never a guess. */
async function send(method: string, params: Record<string, unknown>): Promise<MutationResult> {
  let answer: unknown
  try {
    // The acting profile — the one our reads come from — not the window's gateway profile (scope.ts).
    answer = await scopedRequest<unknown>(hostScope, method, params, 20000)
  } catch (error) {
    throw new MutationTransportFailure(method, error instanceof Error ? error.message : String(error))
  }
  if (!answer || typeof answer !== 'object' || typeof (answer as MutationResult).action !== 'string') {
    throw new MutationTransportFailure(method, `replied with ${JSON.stringify(answer)?.slice(0, 160) ?? 'nothing'} instead of a mutation answer`)
  }
  return answer as MutationResult
}

/**
 * The four verbs, each with the parameter its handler documents.
 *
 * `confirmed: true` is only ever passed after a person pressed the button that stated the effect —
 * that flag is the whole difference between this door and an agent calling the same verb as a tool
 * (ARCHITECTURE.md § 10). For `setPause` it means something narrower and stated on screen: the user
 * understood that pausing stops *our* next step and not Hermes' dispatch of tasks that are ready.
 */
export const mutations = {
  createTasks: (input: { workflowId: string; nodeIds?: string[]; assignees?: Record<string, string>; confirmed: boolean }) =>
    send(RPC.createTasks, {
      workflow_id: input.workflowId,
      node_ids: input.nodeIds,
      assignees: input.assignees,
      confirmed: input.confirmed,
    }),
  handoff: (input: {
    workflowId: string
    kind: 'comment' | 'link' | 'review' | 'unblock'
    nodeId?: string
    taskId?: string
    parentNodeId?: string
    parentTaskId?: string
    childNodeId?: string
    childTaskId?: string
    body?: string
    summary?: string
    reviewer?: string
    confirmed: boolean
  }) =>
    send(RPC.handoff, {
      workflow_id: input.workflowId,
      kind: input.kind,
      node_id: input.nodeId,
      task_id: input.taskId,
      parent_node_id: input.parentNodeId,
      parent_task_id: input.parentTaskId,
      child_node_id: input.childNodeId,
      child_task_id: input.childTaskId,
      body: input.body,
      summary: input.summary,
      reviewer: input.reviewer,
      confirmed: input.confirmed,
    }),
  attentionReply: (input: { attentionId: number; text: string; resolve?: boolean }) =>
    send(RPC.attentionReply, {
      attention_id: input.attentionId,
      confirmed: true,
      text: input.text,
      resolve: input.resolve ?? true,
    }),
  /** Answer a worker's question (no item yet): the backend records it, posts the answer and lets the card continue. */
  answerQuestion: (input: { workflowId: string; nodeId: string; text: string }) =>
    send(RPC.attentionReply, {
      workflow_id: input.workflowId,
      node_id: input.nodeId,
      confirmed: true,
      text: input.text,
      resolve: true,
    }),
  setPause: (input: { workflowId: string; paused: boolean; reason?: string; confirmed: boolean }) =>
    send(RPC.pause, {
      workflow_id: input.workflowId,
      paused: input.paused,
      reason: input.reason,
      confirmed: input.confirmed,
    }),

  /** Autonomy is the person's own decision; the payload builder guarantees the literal `true` the
   *  handler requires, and `limits` is omitted when the form did not change it (the backend then keeps
   *  what is stored rather than resetting it). */
  setPolicy: (input: { workflowId: string; mode: string; limits?: Record<string, number> }) =>
    send(RPC.setPolicy, setPolicyParams(input)),

  /** Store a plan as a new revision. Writes our rows only — no Kanban task is created here. */
  defineWorkflow: (input: DefineWorkflowInput) => send(RPC.defineWorkflow, defineWorkflowParams(input)),

  /** Adopt the board the preview is showing, as a workflow of our own. Confirmed click required. */
  importBoard: (input: { board?: string; title?: string }) =>
    send(RPC.importBoard, importBoardParams(input)),

  /** Name the agent for one node. Refused for a node already bound to a task (Hermes has no re-assign). */
  assignAgent: (input: { workflowId: string; nodeId: string; assignee: string; reason?: string; expectedRevision?: number }) =>
    send(RPC.assignAgent, assignAgentParams(input)),

  projectCreate: (input: CreateProjectInput) => send(RPC.projectCreate, createProjectParams(input)),
  projectRename: (input: { projectId: string; name: string }) =>
    send(RPC.projectRename, renameProjectParams(input)),
  pauseAll: (input: { paused: boolean }) => send(RPC.pauseAll, pauseAllParams(input)),
  templateSave: (input: { workflowId: string; name: string; description?: string }) => send(RPC.templateSave, templateSaveParams(input)),
  backupNow: () => send(RPC.backupNow, backupNowParams()),
  advisorRun: (input: { workflowId: string | null }) => send(RPC.advisorRun, advisorRunParams(input)),
  recordVerdict: (input: { workflowId: string; verdict: 'accepted' | 'changes_needed'; note?: string }) =>
    send(RPC.recordVerdict, recordVerdictParams(input)),
  advisorJobEnable: () => send(RPC.advisorJob, advisorJobEnableParams()),
  retryStep: (input: { workflowId: string; nodeId: string }) => send(RPC.retryStep, retryStepParams(input)),
  templateDelete: (input: { templateId: string }) => send(RPC.templateDelete, templateDeleteParams(input)),
  projectImport: (input: { document: Record<string, unknown>; name?: string }) =>
    send(RPC.projectImport, importProjectParams(input)),
  projectDuplicate: (input: { projectId: string; name?: string }) =>
    send(RPC.projectDuplicate, duplicateProjectParams(input)),
  projectArchive: (input: { projectId: string; reason?: string }) =>
    send(RPC.projectArchive, archiveProjectParams(input)),
  projectRestore: (input: { projectId: string }) =>
    send(RPC.projectRestore, restoreProjectParams(input)),
  /** The one project verb that removes rows: its payload carries `intent: 'delete'` as a second lock. */
  projectDelete: (input: { projectId: string }) =>
    send(RPC.projectDelete, deleteProjectParams(input)),

  /** Put a plan into a project. Both sides must exist; linking twice is not an error. */
  projectLink: (input: { projectId: string; workflowId: string }) =>
    send(RPC.projectLink, projectLinkParams(input)),
  projectUnlink: (input: { projectId: string; workflowId: string }) =>
    send(RPC.projectUnlink, projectUnlinkParams(input)),

  /** Finish a workflow. The answer names the bound cards that still look unfinished, as gaps. */
  completeWorkflow: (input: { workflowId: string; reason?: string }) =>
    send(RPC.workflowComplete, completeWorkflowParams(input)),

  /** Change or reset one setting. The backend validates the value against its declared spec. */
  setSetting: (input: SettingInput) => send(RPC.settingsSet, settingsSetParams(input)),

  /** Record a planning run and receive the brief (step 1 of `runPlanning`). */
  projectPlanStart: (input: { projectId: string }) => send(RPC.projectPlanStart, planStartParams(input)),
  /** Record which session received the brief, or why sending failed (step 4 of `runPlanning`). */
  projectPlanRecord: (input: PlanRecordInput) => send(RPC.projectPlanRecord, planRecordParams(input)),
}

/** The one polling rule the pane follows, stated once (ARCHITECTURE.md § 13): the cursor is a
 *  position in our append-only log, never a wall clock, so a poll that overlaps a slow response
 *  cannot re-apply or skip events — it re-reads from the last id it actually kept. */
export function nextCursor(payload: EventsPayload, current: number): number {
  return payload.events.length ? payload.next_cursor : current
}
