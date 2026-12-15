/** Replay (REQUIREMENTS 39.2): the plan's node states as this plugin's event log saw them, at any point in the log.
 *
 *  It never re-executes anything: it folds what was already recorded — our own `orchestrator.task.*` events, the
 *  Kanban hooks' `kanban.task.*` / `kanban.worker.*` when they fired, and the board's own record of every attempt
 *  (`task_runs`, via `GET /workflows/{id}/runs`): the dispatcher moves cards in other profiles, where our hooks
 *  never see them, so in real use the board is where the history is. A card maps to its node by the binding.
 *  Nothing is invented: a node keeps its last recorded state. No SDK import, so `desktop/test/replay.test.ts`
 *  covers it.
 */

export type ReplayEvent = {
  id: number
  ts: string
  type: string
  node_id: string | null
  kanban_task_id: string | null
  payload: Record<string, unknown> | null
}

/** The state an event moves its node to; `keep` for an exit that does not undo a finished card. */
function stateFor(event: ReplayEvent, current: string | undefined): string | null {
  switch (event.type) {
    case 'orchestrator.task.created': {
      const status = event.payload?.status
      return typeof status === 'string' && status ? status : 'ready'
    }
    case 'orchestrator.task.create_failed':
      return 'failed'
    case 'kanban.task.claimed':
    case 'kanban.worker.spawned':
    case 'board.attempt.began':
      return 'running'
    case 'board.attempt.ended': {
      // Hermes' run outcomes (kanban_db.py task_runs): completed, blocked, or an attempt that ended without
      // either (crashed, timed out, failed, reclaimed, released) and leaves the card to be tried again.
      const outcome = event.payload?.outcome
      if (outcome === 'completed') return 'done'
      if (outcome === 'blocked') return 'blocked'
      return current === 'done' ? null : 'waiting'
    }
    case 'kanban.task.blocked':
      return 'blocked'
    case 'kanban.task.completed':
      return 'done'
    case 'kanban.task.updated': {
      const status = event.payload?.status
      return typeof status === 'string' && status ? status : null
    }
    case 'kanban.worker.exited':
    case 'kanban.worker.stale_claim':
      return current === 'done' ? null : 'waiting'
    default:
      return null
  }
}

function nodeOf(event: ReplayEvent, cardToNode: Record<string, string>): string | null {
  if (event.node_id) return event.node_id
  return event.kanban_task_id ? cardToNode[event.kanban_task_id] ?? null : null
}

/** Each node's state after every event with an id up to `upTo` (the log's order is its id order). */
export function replayStates(events: ReplayEvent[], cardToNode: Record<string, string>, upTo: number): Record<string, string> {
  const states: Record<string, string> = {}
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    if (event.id > upTo) break
    const node = nodeOf(event, cardToNode)
    if (!node) continue
    const next = stateFor(event, states[node])
    if (next) states[node] = next
  }
  return states
}

/** The steps a scrubber walks: every event that changed a node's state, in order. */
export function replayFrames(events: ReplayEvent[], cardToNode: Record<string, string>): Array<ReplayEvent & { node: string; state: string }> {
  const frames: Array<ReplayEvent & { node: string; state: string }> = []
  const states: Record<string, string> = {}
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    const node = nodeOf(event, cardToNode)
    if (!node) continue
    const next = stateFor(event, states[node])
    if (!next || next === states[node]) continue
    states[node] = next
    frames.push({ ...event, node, state: next })
  }
  return frames
}

/** One attempt as `GET /workflows/{id}/runs` answers it (only what the replay needs). */
export type BoardRun = {
  node_id: string
  kanban_task_id: string
  attempt: number
  outcome: string | null
  started_at: string | null
  ended_at: string | null
}

/** The log and the board's attempts as one history, in time order and renumbered 1…n (the scrubber walks ids).
 *  Each attempt adds "began" at its start and, once it ended, "ended" with its outcome. What our hooks also saw
 *  (same card, same kind, within two seconds) counts once. Events without a readable time sort last. */
export function withBoardRuns(events: ReplayEvent[], runs: readonly BoardRun[]): ReplayEvent[] {
  const board: ReplayEvent[] = []
  for (const run of runs) {
    if (run.started_at) {
      board.push({ id: 0, ts: run.started_at, type: 'board.attempt.began', node_id: run.node_id,
        kanban_task_id: run.kanban_task_id, payload: { attempt: run.attempt } })
    }
    if (run.ended_at) {
      board.push({ id: 0, ts: run.ended_at, type: 'board.attempt.ended', node_id: run.node_id,
        kanban_task_id: run.kanban_task_id, payload: { attempt: run.attempt, outcome: run.outcome } })
    }
  }
  const time = (e: ReplayEvent): number => {
    const t = Date.parse(e.ts)
    return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY
  }
  // What our hooks saw is the same moment the board recorded: a board entry with a hook event of the same kind for
  // the same card within two seconds is that event, not a second step (both clocks write whole seconds).
  const kind = (e: ReplayEvent): string | null => {
    switch (e.type) {
      case 'kanban.task.claimed': case 'kanban.worker.spawned': case 'board.attempt.began': return 'began'
      case 'kanban.task.completed': return 'completed'
      case 'kanban.task.blocked': return 'blocked'
      case 'kanban.worker.exited': case 'kanban.worker.stale_claim': return 'ended'
      case 'board.attempt.ended': {
        const outcome = e.payload?.outcome
        return outcome === 'completed' || outcome === 'blocked' ? String(outcome) : 'ended'
      }
      default: return null
    }
  }
  const seen = events.filter((e) => e.kanban_task_id && kind(e))
  const known = (b: ReplayEvent): boolean => seen.some((e) => e.kanban_task_id === b.kanban_task_id
    && kind(e) === kind(b) && Math.abs(time(e) - time(b)) <= 2000)
  // Log first at equal times: a card is made before it can be claimed.
  const all = [...[...events].sort((a, b) => a.id - b.id).map((e, i) => ({ e, rank: 0, i })),
    ...board.filter((b) => !known(b)).map((e, i) => ({ e, rank: 1, i }))]
  all.sort((a, b) => time(a.e) - time(b.e) || a.rank - b.rank || a.i - b.i)
  return all.map(({ e }, i) => ({ ...e, id: i + 1 }))
}
