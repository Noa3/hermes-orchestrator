/** The timeline and the next action (1.0.0 R6, the mockup's right column), as pure functions.
 *
 *  The timeline draws **measured** time only: a phase's bar runs from its first step's start to its last step's end
 *  as the board recorded them (`tasks.started_at` / `completed_at`); a phase still at work ends at *now*; a phase
 *  that never started has no bar. There is no forecast — no estimate exists that would not be invented (PLAN.md
 *  1.0.0, HP.8 after 1.0).
 *
 *  The next action is derived from what is open, in the order a person has to act: an answer only they can give,
 *  then steps that may start, then what runs. Every line names its source; nothing is guessed. */

export type TimelineRow = { id: string; phase: string | null; started: string | null; finished: string | null }
export type TimelineLane = { name: string | null; start: number | null; end: number | null; open: boolean }
export type Timeline = { lanes: TimelineLane[]; spanSeconds: number; nowAt: number | null; from: string | null }

export function timelineBars(rows: readonly TimelineRow[], now = Date.now()): Timeline {
  const order: Array<string | null> = []
  const byPhase = new Map<string | null, TimelineRow[]>()
  for (const row of rows) {
    if (!byPhase.has(row.phase)) {
      byPhase.set(row.phase, [])
      order.push(row.phase)
    }
    byPhase.get(row.phase)!.push(row)
  }
  const starts = rows.map((r) => (r.started ? Date.parse(r.started) : NaN)).filter((n) => Number.isFinite(n))
  if (starts.length === 0) {
    return { lanes: order.map((name) => ({ name, start: null, end: null, open: false })), spanSeconds: 0, nowAt: null, from: null }
  }
  const t0 = Math.min(...starts)
  const ends = rows.map((r) => (r.finished ? Date.parse(r.finished) : r.started ? now : NaN)).filter((n) => Number.isFinite(n))
  const t1 = Math.max(now, ...ends)
  const span = Math.max(1, t1 - t0)
  const lanes = order.map((name): TimelineLane => {
    const phaseRows = byPhase.get(name) ?? []
    const started = phaseRows.filter((r) => r.started).map((r) => Date.parse(r.started!)).filter(Number.isFinite)
    if (started.length === 0) return { name, start: null, end: null, open: false }
    const finished = phaseRows.filter((r) => r.finished).map((r) => Date.parse(r.finished!)).filter(Number.isFinite)
    // Open: a step of the phase is still at work, so its bar ends at now and is drawn as unfinished.
    const open = phaseRows.some((r) => r.started && !r.finished)
    const end = open ? now : Math.max(...finished, Math.min(...started))
    return { name, start: (Math.min(...started) - t0) / span, end: (end - t0) / span, open }
  })
  return { lanes, spanSeconds: Math.round(span / 1000), nowAt: (now - t0) / span, from: new Date(t0).toISOString() }
}

export type NextAction = { key: string; vars?: Record<string, string | number>; attentionId?: number; nodeId?: string
  /** Leads to Needs Attention (a worker's question has no item id yet). */
  openAttention?: boolean }

export function nextActions(input: {
  attention: ReadonlyArray<{ id: number; node_id: string | null; cause_class: string; problem: string }>
  /** Workers asking a person right now (M102-13): first, because a worker waits on the answer. */
  questions?: ReadonlyArray<{ node_id: string; step_title: string }>
  lifecycle: string | null
  rows: ReadonlyArray<{ id: string; title: string; state: string | null; assignee?: string | null; ready?: boolean }>
}): NextAction[] {
  const { attention, lifecycle, rows } = input
  if (lifecycle === 'completed' || lifecycle === 'abandoned') return [{ key: `next.${lifecycle}` }]
  const out: NextAction[] = []
  const title = (id: string | null): string => rows.find((r) => r.id === id)?.title ?? id ?? '—'
  for (const q of (input.questions ?? []).slice(0, 2)) {
    out.push({ key: 'next.question', vars: { step: q.step_title }, nodeId: q.node_id, openAttention: true })
  }
  for (const item of attention.slice(0, 2)) {
    out.push({ key: 'next.answer', vars: { problem: item.problem, step: title(item.node_id) }, attentionId: item.id,
      ...(item.node_id ? { nodeId: item.node_id } : {}) })
  }
  if (lifecycle === 'reviewing') out.push({ key: 'next.accept' })
  if (lifecycle === 'paused') out.push({ key: 'next.paused' })
  const ready = rows.filter((r) => r.ready && !r.state)
  if (ready.length > 0 && lifecycle !== 'paused') {
    out.push({ key: ready.length > 1 ? 'next.start' : 'next.startOne', vars: { step: ready[0]!.title, more: ready.length - 1, agent: ready[0]!.assignee ?? '—' },
      nodeId: ready[0]!.id })
  }
  const running = rows.filter((r) => r.state === 'running')
  if (running.length > 0) {
    out.push({ key: running.length > 1 ? 'next.running' : 'next.runningOne', vars: { step: running[0]!.title, more: running.length - 1, agent: running[0]!.assignee ?? '—' },
      nodeId: running[0]!.id })
  }
  if (out.length === 0) out.push({ key: 'next.nothing' })
  return out
}

/** A step is ready when it has no card yet and every step it depends on is done (control nodes pass through). */
export function readySteps(graph: { nodes: ReadonlyArray<{ id: string; type: string }>; edges: ReadonlyArray<{ source: string; target: string }> } | null,
  projection: ReadonlyArray<{ node_id: string; derived_state?: string | null }>): Set<string> {
  const out = new Set<string>()
  if (!graph) return out
  const state = new Map(projection.map((p) => [p.node_id, p.derived_state ?? null]))
  const kind = new Map(graph.nodes.map((n) => [n.id, n.type]))
  const into = new Map<string, string[]>()
  for (const e of graph.edges) into.set(e.target, [...(into.get(e.target) ?? []), e.source])
  const work = (id: string): boolean => ['task', 'review', 'recovery'].includes(kind.get(id) ?? '')
  const done = (id: string, seen = new Set<string>()): boolean => {
    if (seen.has(id)) return false
    seen.add(id)
    if (work(id)) return state.get(id) === 'done'
    return (into.get(id) ?? []).every((p) => done(p, seen))
  }
  for (const node of graph.nodes) {
    if (!work(node.id) || state.get(node.id)) continue
    if ((into.get(node.id) ?? []).every((p) => done(p))) out.add(node.id)
  }
  return out
}
