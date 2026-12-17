/** The numbers and orderings the Workflow Studio shows, computed from the plan and the projection.
 *
 *  Pure and deterministic — no model call, no clock, no host — so the header cards, the plan list and the
 *  order panel are three projections of the same plan and cannot disagree (design handoff V2 § 2: "WBS and
 *  DAG are projections of the same plan"). Kept free of SDK imports so `desktop/test/studio.test.ts` runs
 *  without a desktop.
 *
 *  Honesty rules, from REQUIREMENTS § 10 and the handoff's acceptance list:
 *  * only task, review and recovery nodes are work (`model.TASK_NODE_TYPES`); control nodes never count;
 *  * progress counts finished work only — a running agent is not "50 %";
 *  * a node nobody has observed, or one in an unknown state, is "not started", never done;
 *  * a plan without work has no percentage at all.
 */

export type StudioNode = { id: string; type: string; title?: string | null; assignee?: string | null }
export type StudioEdge = { source: string; target: string }
export type StudioGraph = { nodes: StudioNode[]; edges: StudioEdge[] }
export type StudioProjection = { node_id: string; derived_state?: string | null }

/** `backend/orchestrator/model.py` TASK_NODE_TYPES. */
export const WORK_TYPES: ReadonlySet<string> = new Set(['task', 'review', 'recovery'])

/** The same buckets the backend's project progress uses (`views.py` _ACTIVE/_WAITING/_STUCK_STATES). */
const ACTIVE = new Set(['claimed', 'running'])
const WAITING = new Set(['pending', 'ready'])
const STUCK = new Set(['blocked', 'failed', 'stale'])

export type Bucket = 'done' | 'active' | 'waiting' | 'stuck' | 'not_started'

export function bucket(state: string | null | undefined): Bucket {
  const s = (state ?? '').trim()
  if (s === 'done') return 'done'
  if (ACTIVE.has(s)) return 'active'
  if (WAITING.has(s)) return 'waiting'
  if (STUCK.has(s)) return 'stuck'
  return 'not_started'
}

export type Metrics = {
  planned: number
  done: number
  active: number
  waiting: number
  stuck: number
  notStarted: number
  /** `null` when nothing is planned: an empty plan must not read as "0 % of something". */
  percent: number | null
}

function stateMap(projection: readonly StudioProjection[]): Map<string, string> {
  return new Map(projection.map((p) => [p.node_id, String(p.derived_state ?? '')]))
}

export function metrics(graph: StudioGraph | null, projection: readonly StudioProjection[]): Metrics {
  const states = stateMap(projection)
  const out: Metrics = { planned: 0, done: 0, active: 0, waiting: 0, stuck: 0, notStarted: 0, percent: null }
  for (const node of graph?.nodes ?? []) {
    if (!WORK_TYPES.has(node.type)) continue
    out.planned += 1
    const b = bucket(states.get(node.id))
    if (b === 'done') out.done += 1
    else if (b === 'active') out.active += 1
    else if (b === 'waiting') out.waiting += 1
    else if (b === 'stuck') out.stuck += 1
    else out.notStarted += 1
  }
  out.percent = out.planned ? Math.floor((out.done * 100) / out.planned) : null
  return out
}

/** Work nodes grouped by the order the dependencies allow: wave n can start once everything it waits on
 *  (through control nodes) has finished. Longest-path depth over the whole graph, counted in work nodes,
 *  so a split/merge does not add a wave of its own. A cycle cannot loop: each node is settled at most
 *  `nodes.length` times. */
export function waves(graph: StudioGraph | null): StudioNode[][] {
  const nodes = graph?.nodes ?? []
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const incoming = new Map<string, string[]>()
  for (const e of graph?.edges ?? []) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue
    incoming.set(e.target, [...(incoming.get(e.target) ?? []), e.source])
  }
  const depth = new Map<string, number>()
  const visiting = new Set<string>()
  const level = (id: string): number => {
    const known = depth.get(id)
    if (known !== undefined) return known
    if (visiting.has(id)) return 0 // a cycle: stop here rather than recurse forever
    visiting.add(id)
    let best = 0
    for (const parent of incoming.get(id) ?? []) {
      const p = byId.get(parent)
      const add = p && WORK_TYPES.has(p.type) ? 1 : 0
      best = Math.max(best, level(parent) + add)
    }
    visiting.delete(id)
    depth.set(id, best)
    return best
  }
  const grouped = new Map<number, StudioNode[]>()
  for (const node of nodes) {
    if (!WORK_TYPES.has(node.type)) continue
    const d = level(node.id)
    grouped.set(d, [...(grouped.get(d) ?? []), node])
  }
  return [...grouped.keys()].sort((a, b) => a - b).map((k) => grouped.get(k) ?? [])
}

export type PlanRow = {
  id: string
  title: string
  type: string
  assignee: string | null
  /** 1-based wave the node belongs to. */
  wave: number
  /** The derived state, or `not_started` when nobody observed one. */
  state: string
  bucket: Bucket
}

/** The work of a plan in execution order — what the plan panel lists. */
export function planRows(graph: StudioGraph | null, projection: readonly StudioProjection[]): PlanRow[] {
  const states = stateMap(projection)
  return waves(graph).flatMap((wave, i) => wave.map((node) => {
    const raw = states.get(node.id)
    const b = bucket(raw)
    return {
      id: node.id,
      title: (node.title ?? '').trim() || node.id,
      type: node.type,
      assignee: (node.assignee ?? '').trim() || null,
      wave: i + 1,
      state: b === 'not_started' ? 'not_started' : String(raw),
      bucket: b,
    }
  }))
}

/** What the board says about the cards bound to one workflow. A bound card the read did not return is
 *  `missing` — never counted as any status — and `unread` says the read itself failed, so "not found" and
 *  "could not look" are not confused. */
export type BoardCounts = { bound: number; found: number; missing: number; unread: boolean; counts: Record<string, number> }

export function boardCounts(
  boundTaskIds: readonly (string | null | undefined)[],
  cards: Readonly<Record<string, { status?: string | null }>> | null | undefined,
  readFailed: boolean,
): BoardCounts {
  const ids = [...new Set(boundTaskIds.filter((id): id is string => typeof id === 'string' && id.length > 0))]
  const counts: Record<string, number> = {}
  let found = 0
  for (const id of ids) {
    const card = cards?.[id]
    if (!card) continue
    found += 1
    const status = card.status ?? 'unknown'
    counts[status] = (counts[status] ?? 0) + 1
  }
  return { bound: ids.length, found, missing: ids.length - found, unread: readFailed && found === 0 && ids.length > 0, counts }
}

export type StudioColumns = 'three' | 'canvas-first' | 'stacked'

/** Layout by the width the studio actually has (the handoff: container, not screen; Hermes' own sidebar
 *  and panels take their share). Breakpoints from the reference design: three columns from 1180 px, the
 *  canvas first with the two side columns under it from 760 px, everything stacked below that. */
export function studioColumns(width: number): StudioColumns {
  if (width >= 1180) return 'three'
  if (width >= 760) return 'canvas-first'
  return 'stacked'
}


/** The studio's side columns as the person sized them (px), or the automatic layout when none is stored. */
export type StudioSides = { left: number; right: number }

/** Bounds of a side column, and what the canvas between them keeps whatever the sides ask for. */
export const SIDE_BOUNDS = { left: [240, 560], right: [220, 520], canvasMin: 420, gaps: 30 } as const

const within = (value: number, [low, high]: readonly [number, number]): number => Math.min(high, Math.max(low, value))

/** Widths that fit: each side within its bounds, and — on a page too narrow for both — the two sides shrunk in
 *  proportion so the canvas keeps its minimum. `total` 0 (not measured yet) applies only the bounds. */
export function clampSides(total: number, wanted: StudioSides): StudioSides {
  let left = within(wanted.left, SIDE_BOUNDS.left)
  let right = within(wanted.right, SIDE_BOUNDS.right)
  const room = total - SIDE_BOUNDS.canvasMin - SIDE_BOUNDS.gaps
  if (total > 0 && left + right > room) {
    const over = left + right - room
    const shrinkLeft = Math.min(left - SIDE_BOUNDS.left[0], over * (left / (left + right)))
    left -= shrinkLeft
    right = Math.max(SIDE_BOUNDS.right[0], right - (over - shrinkLeft))
  }
  return { left: Math.round(left), right: Math.round(right) }
}

/** A stored value read back defensively: anything but two finite numbers is "no choice". */
export function readSides(value: unknown): StudioSides | null {
  if (!value || typeof value !== 'object') return null
  const { left, right } = value as { left?: unknown; right?: unknown }
  return typeof left === 'number' && Number.isFinite(left) && typeof right === 'number' && Number.isFinite(right)
    ? { left, right }
    : null
}


/** The project list's search: every word typed must appear (case-insensitive) in the name, the goal, the
 *  description or the id. An empty query keeps everything; nothing is ranked or reordered. */
export function matchesProject(project: { name: string; goal?: string | null; description?: string | null;
  project_id: string }, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = [project.name, project.goal ?? '', project.description ?? '', project.project_id].join('\n').toLowerCase()
  return words.every((w) => text.includes(w))
}

/** The plans the Workflow tab offers. The simple view follows projects: a plan that belongs to no project — its
 *  project was deleted (the plan is kept, only decoupled) or it was typed in as JSON — is left out there, so a page
 *  without projects is empty and says so instead of showing an old plan. The expert view offers every plan.
 *  `withoutProject` counts the plans without a project either way, for the sentence that says where they are. */
export function shownWorkflows<W extends { project?: { id: string; name: string } | null }>(
  all: readonly W[],
  expert: boolean,
): { shown: W[]; withoutProject: number } {
  const withProject = all.filter((w) => w.project != null)
  return { shown: expert ? [...all] : withProject, withoutProject: all.length - withProject.length }
}

/** A setting's value as the settings read returns it (settings.py SPEC kinds). */
export type SettingValue = string | boolean | string[]

/** Whether two setting values are the same by content — a list by its entries in order, everything else by value. */
export function sameSetting(a: SettingValue, b: SettingValue): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i])
  }
  return a === b
}
