/** The plan as a list (REQUIREMENTS 38.13): every node as one row, in the order the work flows — the accessible,
 *  sortable-by-eye alternative to the graph. Pure, no SDK import, so `desktop/test/listview.test.ts` covers it. */

type Node = { id: string; type: string; title?: string | null; assignee?: string | null }
type Edge = { source: string; target: string }

export type PlanRow = {
  id: string
  title: string
  type: string
  /** Control nodes (fan out, join, branch, terminal …) route the work; they never get a card or a bot. */
  control: boolean
  assignee: string | null
  state: string | null
  card: string | null
}

/** Node kinds that do work; everything else only routes it. */
const WORK = new Set(['task', 'review', 'recovery'])

/** Topological order (Kahn), ties in the order the plan lists its nodes; a cycle's nodes follow in plan order. */
function flowOrder(nodes: readonly Node[], edges: readonly Edge[]): string[] {
  const position = new Map(nodes.map((n, i) => [n.id, i]))
  const indegree = new Map(nodes.map((n) => [n.id, 0]))
  const next = new Map<string, string[]>()
  for (const e of edges) {
    if (!position.has(e.source) || !position.has(e.target)) continue
    indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1)
    next.set(e.source, [...(next.get(e.source) ?? []), e.target])
  }
  const ready = nodes.filter((n) => indegree.get(n.id) === 0).map((n) => n.id)
  const out: string[] = []
  while (ready.length > 0) {
    ready.sort((a, b) => position.get(a)! - position.get(b)!)
    const id = ready.shift()!
    out.push(id)
    for (const target of next.get(id) ?? []) {
      const left = indegree.get(target)! - 1
      indegree.set(target, left)
      if (left === 0) ready.push(target)
    }
  }
  const placed = new Set(out)
  return [...out, ...nodes.filter((n) => !placed.has(n.id)).map((n) => n.id)]
}

export function planRows(
  graph: { nodes: readonly Node[]; edges: readonly Edge[] },
  projection: ReadonlyArray<{ node_id: string; derived_state: string | null }>,
  bindings: ReadonlyArray<{ node_id: string; kanban_task_id: string }>,
): PlanRow[] {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const state = new Map(projection.map((p) => [p.node_id, p.derived_state]))
  const card = new Map(bindings.map((b) => [b.node_id, b.kanban_task_id]))
  return flowOrder(graph.nodes, graph.edges).map((id) => {
    const node = byId.get(id)!
    const control = !WORK.has(node.type)
    const assignee = !control && node.assignee && node.assignee !== 'unassigned' ? node.assignee : null
    return { id, title: node.title || id, type: node.type, control, assignee,
      state: state.get(id) ?? null, card: card.get(id) ?? null }
  })
}

/** Work nodes per state (a node without one is "not started"); control nodes are not counted. */
export function stateCounts(rows: readonly PlanRow[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const row of rows) {
    if (row.control) continue
    const key = row.state ?? 'not started'
    out[key] = (out[key] ?? 0) + 1
  }
  return out
}
