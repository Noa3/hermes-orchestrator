/** The project plan as phases (1.0.0 R3): the plan's work grouped by the phase each step names, in the order the
 *  dependencies let the work run, numbered the way a person writes a plan (1, 1.1, 1.2 …).
 *
 *  Pure and deterministic, over the same plan and projection every other panel reads (`studio.ts`): a phase is a
 *  label on the steps, not a second plan. A phase is *done* only when every step in it is; one stuck step marks the
 *  phase stuck; a running one marks it active. Control nodes are never steps. Steps without a phase in a phased plan
 *  are kept, under an unnamed group of their own — dropping them would make the plan look smaller than it is. */
import { bucket, planRows, type Bucket, type PlanRow, type StudioGraph, type StudioNode, type StudioProjection } from './studio'

export type PhaseNode = StudioNode & { phase?: string | null }
export type PhaseGraph = { nodes: PhaseNode[]; edges: StudioGraph['edges'] }

export type PhaseRow = PlanRow & { number: string; phase: string | null }
export type PhaseGroup = {
  /** 1-based position of the phase. */
  number: number
  /** The phase as the plan names it, or null for steps that name none. */
  name: string | null
  rows: PhaseRow[]
  done: number
  total: number
  mark: Bucket
}

function groupMark(rows: readonly PhaseRow[]): Bucket {
  if (rows.length > 0 && rows.every((r) => r.bucket === 'done')) return 'done'
  if (rows.some((r) => r.bucket === 'stuck')) return 'stuck'
  if (rows.some((r) => r.bucket === 'active')) return 'active'
  if (rows.some((r) => r.bucket === 'done' || r.bucket === 'waiting')) return 'waiting'
  return 'not_started'
}

export function phaseGroups(graph: PhaseGraph | null, projection: readonly StudioProjection[]): PhaseGroup[] {
  const phaseOf = new Map((graph?.nodes ?? []).map((n) => [n.id, (n.phase ?? '').trim() || null]))
  const ordered = planRows(graph, projection)
  const flat = ordered.every((row) => phaseOf.get(row.id) === null)
  const order: Array<string | null> = []
  const byPhase = new Map<string | null, PlanRow[]>()
  for (const row of ordered) {
    const phase = flat ? null : phaseOf.get(row.id) ?? null
    if (!byPhase.has(phase)) {
      byPhase.set(phase, [])
      order.push(phase)
    }
    byPhase.get(phase)!.push(row)
  }
  // Named phases first, in the order they start; steps without a phase last.
  const named = order.filter((p) => p !== null)
  const sequence = flat ? [null] : [...named, ...(byPhase.has(null) ? [null] : [])]
  return sequence.filter((p) => byPhase.has(p)).map((phase, i) => {
    const rows = (byPhase.get(phase) ?? []).map((row, j): PhaseRow => ({
      ...row, phase, number: flat ? String(j + 1) : `${i + 1}.${j + 1}`,
    }))
    return { number: i + 1, name: phase, rows, done: rows.filter((r) => r.bucket === 'done').length, total: rows.length,
      mark: groupMark(rows) }
  })
}

/** The mark a step or a phase shows beside its number, as text a screen reader can read too. */
export const PHASE_MARK: Record<Bucket, string> = { done: '✓', active: '●', waiting: '◐', stuck: '!', not_started: '○' }

export { bucket }
