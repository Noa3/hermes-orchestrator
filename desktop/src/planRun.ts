/** "Plan & build": hand a project's brief to a new Hermes agent session.
 *
 *  The sequence, and why each step is where it is:
 *
 *  1. `project_plan_start` (our backend) records the run and returns the brief. Nothing reaches the host
 *     before this succeeds — a refused start (no description, archived project, no confirm) costs nothing.
 *  2. `session.create` (the host) opens the agent session. `request_id` is the run id, so a retried click
 *     for the same run gets the same session back instead of a second one.
 *  3. `prompt.submit` (the host) sends the brief. `submission_id` is the run id for the same reason.
 *  4. `project_plan_record` (our backend) stores the outcome: `submitted` with the session id, or `failed`
 *     with the host's own error text. A failure after step 2 still records the session it got, so the
 *     person can find the half-started conversation instead of it vanishing.
 *
 *  The host calls are injected, which is what lets `desktop/test/planRun.test.ts` check the order and the
 *  failure paths without a running desktop. `host.request` is the documented gateway door
 *  ("sessions, config, skills, cron, kanban, everything the app itself uses").
 */

export type HostRequest = <T = unknown>(method: string, params: Record<string, unknown>) => Promise<T>

export type BackendAnswer = {
  ok: boolean
  reason?: string
  error?: string
  effect?: Record<string, unknown>
}

export interface PlanRunDeps {
  startPlan: (projectId: string) => Promise<BackendAnswer>
  recordPlan: (input: { runId: string; state: 'submitted' | 'failed'; sessionId?: string; detail?: string }) =>
    Promise<BackendAnswer>
  hostRequest: HostRequest
}

export type PlanRunResult =
  | { ok: true; runId: string; sessionId: string }
  | { ok: false; stage: 'start' | 'session' | 'submit' | 'record'; runId?: string; sessionId?: string; error: string }

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export async function runPlanning(projectId: string, deps: PlanRunDeps): Promise<PlanRunResult> {
  const started = await deps.startPlan(projectId)
  const runId = typeof started.effect?.run_id === 'string' ? started.effect.run_id : ''
  const brief = typeof started.effect?.brief === 'string' ? started.effect.brief : ''
  if (!started.ok || !runId || !brief) {
    return { ok: false, stage: 'start', error: started.reason ?? started.error ?? 'the backend returned no brief' }
  }

  let sessionId = ''
  try {
    const created = await deps.hostRequest<{ session_id?: unknown }>('session.create', { request_id: runId })
    sessionId = typeof created?.session_id === 'string' ? created.session_id : ''
    if (!sessionId) throw new Error('session.create answered without a session_id')
  } catch (error) {
    const detail = `session.create failed: ${message(error)}`
    await deps.recordPlan({ runId, state: 'failed', detail }).catch(() => undefined)
    return { ok: false, stage: 'session', runId, error: detail }
  }

  try {
    await deps.hostRequest('prompt.submit', { session_id: sessionId, text: brief, submission_id: runId })
  } catch (error) {
    const detail = `prompt.submit failed: ${message(error)}`
    await deps.recordPlan({ runId, state: 'failed', sessionId, detail }).catch(() => undefined)
    return { ok: false, stage: 'submit', runId, sessionId, error: detail }
  }

  const recorded: BackendAnswer = await deps.recordPlan({ runId, state: 'submitted', sessionId })
    .catch((error: unknown): BackendAnswer => ({ ok: false, reason: message(error) }))
  if (!recorded.ok) {
    // The brief WAS delivered; only our bookkeeping failed. Say exactly that rather than "planning failed".
    return { ok: false, stage: 'record', runId, sessionId,
      error: `the brief reached session ${sessionId}, but recording it failed: ${recorded.reason ?? recorded.error ?? ''}` }
  }
  return { ok: true, runId, sessionId }
}

/** What the project card says about the planning agent, from the latest run and the host's live list.
 *
 *  Each answer is a fact with a source, not a guess:
 *  * `none`    — this project was never handed to an agent;
 *  * `failed`  — the hand-over itself failed (the run row says why);
 *  * `working` — the session is live and busy (`starting`, `working`, `streaming`, `resuming`);
 *  * `waiting` — the session is live and waiting, which is where the agent's questions to the person are;
 *  * `idle`    — the session is live and finished its turn: read what it said;
 *  * `closed`  — the brief was delivered but the session is not in the live list (closed, or the gateway
 *                restarted). The conversation is still stored; nothing implies the work is done.
 */
export type AgentState = 'none' | 'failed' | 'working' | 'waiting' | 'idle' | 'closed'

export function agentState(
  run: { state: string; session_id: string | null } | null,
  live: ReadonlyArray<{ id: string; status: string }> | null,
): AgentState {
  if (run === null) return 'none'
  if (run.state === 'failed' || (run.state !== 'submitted' && !run.session_id)) return 'failed'
  const row = live?.find((s) => s.id === run.session_id)
  if (!row) return 'closed'
  if (row.status === 'waiting') return 'waiting'
  if (row.status === 'idle') return 'idle'
  return 'working'
}
