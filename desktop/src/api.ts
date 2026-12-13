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

import type { PluginContext } from '@hermes/plugin-sdk'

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

export type PolicySummary = { mode: string; unattended: boolean | null; source: string | null }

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
}

export type StatusPayload = {
  ok: boolean
  plugin_version: string
  workflows: WorkflowSummary[]
  not_found: string[]
  event_totals: EventCounts
  event_cursor: number
  kanban_now: { tasks: Record<string, number>; read_at: string | null; gaps: string[] }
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
  events: EventRow[]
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

/** `POST/GET /workflows/{id}/validate` — the engine's own findings for the stored head. */
export type ValidateReport = { ok: boolean; errors?: Finding[]; warnings?: Finding[] }

export type HealthPayload = {
  ok: boolean
  plugin_id: string
  plugin_version: string
  served_by: string
  [key: string]: unknown
}

/** A failed read, kept as data: status code + the message + whatever `gaps` the body carried. */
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

/** Reads never silently return `{}`: a failure becomes a `ReadFailure` the pane renders. A 503 from
 *  a degradable route is still a failure here — the pane shows the gaps, and the gap text is the
 *  product, not an error to hide. */
async function call<T>(ctx: PluginContext, path: string, params: Record<string, unknown> = {}): Promise<T> {
  const suffix = qs(params as Record<string, string | number | boolean | null | undefined>)
  try {
    return await ctx.rest<T>(`${path}${suffix}`, { method: 'GET', timeoutMs: 8000 })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new ReadFailure(`${path}: ${message}`, 0, gapsOf(error))
  }
}

export type Api = {
  health(): Promise<HealthPayload>
  status(): Promise<StatusPayload>
  events(input: { after?: number; workflowId?: string; limit?: number }): Promise<EventsPayload>
  detail(workflowId: string): Promise<DetailPayload>
  validate(workflowId: string): Promise<ValidateReport>
  agents(): Promise<AgentsPayload>
  board(input: {
    board?: string
    status?: string
    assignee?: string
    limit?: number
    preview?: boolean
  }): Promise<BoardPayload>
  preflight(): Promise<PreflightPayload>
  policy(): Promise<{ ok: boolean; modes: string[]; table: Array<Record<string, unknown>> }>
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
    policy: () => call<{ ok: boolean; modes: string[]; table: Array<Record<string, unknown>> }>(ctx, '/policy'),
  }
}

/** The one polling rule the pane follows, stated once (ARCHITECTURE.md § 13): the cursor is a
 *  position in our append-only log, never a wall clock, so a poll that overlaps a slow response
 *  cannot re-apply or skip events — it re-reads from the last id it actually kept. */
export function nextCursor(payload: EventsPayload, current: number): number {
  return payload.events.length ? payload.next_cursor : current
}
