/** What a node's worker is doing, as one honest line — from the board's record of the card's CURRENT run.
 *
 *  The backend reads `task_runs` and the run's `owner_admitted` receipt (kanban_view `_current_runs`); this turns
 *  that record into words without guessing: a heartbeat is only "recent" against the read's own clock, a run
 *  with no owner yet says so, and a finished attempt names its outcome. No SDK import, so
 *  `desktop/test/worker.test.ts` covers it.
 */

/** `kanban_view._current_runs` — one card's current run. Epoch seconds, as the board stores them. */
export type RunNow = {
  run_id: number
  attempt: number
  status: string
  profile: string | null
  started_at: number | null
  last_heartbeat_at: number | null
  ended_at: number | null
  outcome: string | null
  session_id: string | null
  /** The backend's clock when it read the board, so "ago" is measured on one clock, not two. */
  read_at_epoch: number
}

export type WorkerTone = 'live' | 'stale' | 'error' | 'plain'

export type WorkerLine = {
  tone: WorkerTone
  /** i18n key under `worker.` and its values. */
  key: string
  vars: Record<string, string | number>
}

/** A heartbeat older than this, on a running attempt, is shown as overdue. Hermes' worker client beats about
 *  once a minute while a turn runs (hermes_cli/kanban_worker_client.py:103-130); five beats missed is a sign,
 *  not noise. It does not say the worker died — the dispatcher decides that. */
export const HEARTBEAT_OVERDUE_S = 300

/** `90` → `1 min`, `45` → `45 s`, `7200` → `2 h`. */
export function span(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.floor(s / 60)} min`
  return `${Math.floor(s / 3600)} h`
}

export function workerLine(run: RunNow | null | undefined): WorkerLine | null {
  if (!run) return null
  const now = run.read_at_epoch
  const attempt = run.attempt
  if (run.status === 'running') {
    if (!run.session_id) {
      return { tone: 'stale', key: 'worker.claimed', vars: { attempt, for: span(now - (run.started_at ?? now)) } }
    }
    const beat = run.last_heartbeat_at ?? run.started_at ?? now
    const quiet = now - beat
    if (quiet > HEARTBEAT_OVERDUE_S) {
      return { tone: 'stale', key: 'worker.quiet', vars: { attempt, quiet: span(quiet), profile: run.profile ?? '—' } }
    }
    return {
      tone: 'live', key: 'worker.running',
      vars: { attempt, for: span(now - (run.started_at ?? now)), beat: span(quiet), profile: run.profile ?? '—' },
    }
  }
  const ago = run.ended_at !== null ? span(now - run.ended_at) : '—'
  const outcome = run.outcome ?? run.status
  const failed = ['crashed', 'timed_out', 'failed', 'spawn_failed', 'gave_up'].includes(outcome)
  return { tone: failed ? 'error' : outcome === 'blocked' ? 'stale' : 'plain', key: 'worker.ended',
    vars: { attempt, outcome, ago } }
}


/** One recent tool call of a running worker, by name: what `GET /worker-trail` returns (backend/orchestrator/
 *  worker_trail.py reads it read-only from the worker profile's session store; never arguments or results). */
export type TrailStep = { name: string; running: boolean; at?: string | null }

/** The one step a node card shows: the call in flight, else the latest finished one. */
export function cardStep(steps: readonly TrailStep[]): TrailStep | null {
  const running = [...steps].reverse().find((s) => s.running)
  return running ?? steps[steps.length - 1] ?? null
}

/** A step as the card writes it: the call in flight by name, a finished one with a tick. */
export function stepLabel(step: TrailStep): string {
  return `${step.name}${step.running ? '' : ' ✓'}`
}
