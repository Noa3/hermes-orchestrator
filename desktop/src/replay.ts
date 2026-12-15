/** Replay (REQUIREMENTS 39.2): the plan's node states as this plugin's event log saw them, at any point in the log.
 *
 *  It never re-executes anything: it folds events that were already recorded — our own `orchestrator.task.*` and
 *  the Kanban hooks' `kanban.task.*` / `kanban.worker.*` — into a state per node, mapping a card to its node by
 *  the binding. What the log never saw (a gateway that was not running, a board change without a hook) is not
 *  invented: such a node simply keeps its last seen state. No SDK import, so `desktop/test/replay.test.ts` covers it.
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
      return 'running'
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
