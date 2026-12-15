/** The exact JSON each pane control puts on the wire, as pure functions.
 *
 *  Why this is separate from `api.ts`: `api.ts` imports `@hermes/plugin-sdk`, which exists only inside
 *  the running host, so nothing in it can be exercised by a test process. These builders import nothing
 *  at all, which is what makes "pressing this button sends exactly these fields" checkable with
 *  `node:test` instead of by eye.
 *
 *  The rule every function here keeps: `confirmed` is the literal boolean `true`, never a truthy string
 *  and never a variable that might be. The backend refuses anything else on every door (see
 *  `backend/orchestrator/rpc.py`, and commit `cb23527` for why), so a builder that could produce `"true"`
 *  would turn a security rule into a coin flip.
 */

export interface SetPolicyInput {
  workflowId: string
  mode: string
  limits?: Record<string, number>
}

export function setPolicyParams(input: SetPolicyInput): Record<string, unknown> {
  const params: Record<string, unknown> = {
    workflow_id: input.workflowId,
    mode: input.mode,
    confirmed: true,
  }
  // Omitted rather than sent as `undefined`: the handler distinguishes "no limits given" (keep what is
  // stored) from "limits given" (replace them), and JSON has no undefined.
  if (input.limits) params.limits = input.limits
  return params
}

export interface DefineWorkflowInput {
  key: string
  graph: { nodes: Array<Record<string, unknown>>; edges: Array<Record<string, unknown>> }
  title?: string
  board?: string
  baseRevision?: number
}

export function defineWorkflowParams(input: DefineWorkflowInput): Record<string, unknown> {
  const params: Record<string, unknown> = {
    key: input.key,
    graph: input.graph,
    confirmed: true,
  }
  if (input.title) params.title = input.title
  if (input.board) params.board = input.board
  if (input.baseRevision !== undefined) params.base_revision = input.baseRevision
  return params
}

export function importBoardParams(input: { board?: string; title?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { confirmed: true }
  if (input.board) params.board = input.board
  if (input.title) params.title = input.title
  return params
}

export interface AssignAgentInput {
  workflowId: string
  nodeId: string
  assignee: string
  reason?: string
  /** The revision the person was looking at: the backend refuses the choice if the plan moved since. */
  expectedRevision?: number
}

export function assignAgentParams(input: AssignAgentInput): Record<string, unknown> {
  const params: Record<string, unknown> = {
    workflow_id: input.workflowId,
    node_id: input.nodeId,
    assignee: input.assignee,
    confirmed: true,
  }
  if (input.reason) params.reason = input.reason
  if (typeof input.expectedRevision === 'number') params.expected_revision = input.expectedRevision
  return params
}

// ── projects ───────────────────────────────────────────────────────────────────
// Five verbs over the person's own filing system. Each carries the literal `true` the handler insists
// on; `delete` carries a second lock, because it is the only one that removes rows and a confirm alone
// says "I meant to press this", not "I meant this".

export interface CreateProjectInput {
  name: string
  goal?: string
  description?: string
  repoPath?: string
}

export function createProjectParams(input: CreateProjectInput): Record<string, unknown> {
  const params: Record<string, unknown> = { name: input.name.trim(), confirmed: true }
  if (input.goal) params.goal = input.goal
  if (input.description) params.description = input.description
  if (input.repoPath) params.repo_path = input.repoPath
  return params
}

export function renameProjectParams(input: { projectId: string; name: string }): Record<string, unknown> {
  return { project_id: input.projectId, name: input.name.trim(), confirmed: true }
}

export function retryStepParams(input: { workflowId: string; nodeId: string }): Record<string, unknown> {
  return { workflow_id: input.workflowId, node_id: input.nodeId, confirmed: true }
}

export function backupNowParams(): Record<string, unknown> {
  return { confirmed: true }
}

/** A person's verdict on the end result; a note is sent only when there is one (changes need it, the backend checks). */
export function recordVerdictParams(input: { workflowId: string; verdict: 'accepted' | 'changes_needed'; note?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { workflow_id: input.workflowId, verdict: input.verdict, confirmed: true }
  if (input.note && input.note.trim()) params.note = input.note.trim()
  return params
}

/** One advisor check now: the shown plan only, or every plan when none is shown. */
export function advisorRunParams(input: { workflowId: string | null }): Record<string, unknown> {
  return input.workflowId ? { workflow_id: input.workflowId, confirmed: true } : { confirmed: true }
}

/** Ask Hermes for the one scheduled advisor job (idempotent by name). There is no disable verb: a person removes the
 *  job where Hermes keeps its scheduled jobs. */
export function advisorJobEnableParams(): Record<string, unknown> {
  return { action: 'enable', confirmed: true }
}

export function templateSaveParams(input: { workflowId: string; name: string; description?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { workflow_id: input.workflowId, name: input.name.trim(), confirmed: true }
  if (input.description && input.description.trim()) params.description = input.description.trim()
  return params
}

export function templateDeleteParams(input: { templateId: string }): Record<string, unknown> {
  return { template_id: input.templateId, confirmed: true }
}

export function pauseAllParams(input: { paused: boolean }): Record<string, unknown> {
  return { paused: input.paused, confirmed: true }
}

export function importProjectParams(input: { document: Record<string, unknown>; name?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { document: input.document, confirmed: true }
  if (input.name && input.name.trim()) params.name = input.name.trim()
  return params
}

export function duplicateProjectParams(input: { projectId: string; name?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { project_id: input.projectId, confirmed: true }
  if (input.name && input.name.trim()) params.name = input.name.trim()
  return params
}

export function archiveProjectParams(input: { projectId: string; reason?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { project_id: input.projectId, confirmed: true }
  if (input.reason) params.reason = input.reason
  return params
}

export function restoreProjectParams(input: { projectId: string }): Record<string, unknown> {
  return { project_id: input.projectId, confirmed: true }
}

export function deleteProjectParams(input: { projectId: string }): Record<string, unknown> {
  return { project_id: input.projectId, intent: 'delete', confirmed: true }
}

export function projectLinkParams(input: { projectId: string; workflowId: string }): Record<string, unknown> {
  return { project_id: input.projectId, workflow_id: input.workflowId, confirmed: true }
}

export function projectUnlinkParams(input: { projectId: string; workflowId: string }): Record<string, unknown> {
  return { project_id: input.projectId, workflow_id: input.workflowId, confirmed: true }
}

/** Finishing a workflow. No second lock: `intent` was the exception for a verb that deletes rows, and
 *  completing one deletes nothing — it writes our status and reports what still looks unfinished. */
export function completeWorkflowParams(input: { workflowId: string; reason?: string }): Record<string, unknown> {
  const params: Record<string, unknown> = { workflow_id: input.workflowId, confirmed: true }
  if (input.reason) params.reason = input.reason
  return params
}

/** Parse the graph the person typed into the create form. Returns the payload or the reason it cannot be
 *  sent — never throws, because a half-typed JSON document is a normal state of a form, not a crash. */
export function parseGraphText(text: string):
  | { ok: true; graph: { nodes: Array<Record<string, unknown>>; edges: Array<Record<string, unknown>> } }
  | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return { ok: false, error: `not valid JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'the plan must be a JSON object' }
  const candidate = parsed as { nodes?: unknown; edges?: unknown }
  if (!Array.isArray(candidate.nodes)) return { ok: false, error: 'the plan needs a "nodes" array' }
  if (candidate.edges !== undefined && !Array.isArray(candidate.edges)) {
    return { ok: false, error: 'if given, "edges" must be an array' }
  }
  return {
    ok: true,
    graph: {
      nodes: candidate.nodes as Array<Record<string, unknown>>,
      edges: (candidate.edges as Array<Record<string, unknown>> | undefined) ?? [],
    },
  }
}

// ── settings ───────────────────────────────────────────────────────────────────

export interface SettingInput {
  key: string
  /** Omitted when `reset` is true: a reset removes the stored value, it does not send one. */
  value?: string | boolean | string[]
  /** Absent for the global value; a project id for that project's override. */
  projectId?: string | null
  reset?: boolean
}

/** One setting change. The value keeps its JSON type (a boolean stays a boolean): the server refuses a
 *  truthy string where a boolean is declared, so a builder that stringified would turn a switch into a
 *  refusal every time. */
export function settingsSetParams(input: SettingInput): Record<string, unknown> {
  const params: Record<string, unknown> = { key: input.key, confirmed: true }
  if (input.projectId) params.project_id = input.projectId
  if (input.reset) params.reset = true
  else params.value = input.value
  return params
}

// ── planning ───────────────────────────────────────────────────────────────────

export function planStartParams(input: { projectId: string }): Record<string, unknown> {
  return { project_id: input.projectId, confirmed: true }
}

export interface PlanRecordInput {
  runId: string
  state: 'submitted' | 'failed'
  sessionId?: string
  detail?: string
}

/** The outcome of handing a brief to a session. `session_id` is sent whenever it is known — including on
 *  a failed submit — so a half-started conversation stays findable. */
export function planRecordParams(input: PlanRecordInput): Record<string, unknown> {
  const params: Record<string, unknown> = { run_id: input.runId, state: input.state, confirmed: true }
  if (input.sessionId) params.session_id = input.sessionId
  if (input.detail) params.detail = input.detail
  return params
}
