/**
 * GraphCanvas — the workflow-graph pane of the Hermes Visual Orchestrator.
 *
 * Why it looks like this:
 *  - The desktop runtime refuses every import outside `@hermes/plugin-sdk` and `react`
 *    (esbuild.config.mjs:30 EXTERNALS, asserted against the metafile at :77-85), and the project
 *    forbids graph libraries. So the layering below is ~70 lines of our own longest-path
 *    assignment instead of dagre/elkjs/React Flow, and there is no CSS: every style is an inline
 *    object because no stylesheet may ship next to plugin.js.
 *  - The data shapes mirror the Python read model one to one and are declared here on purpose:
 *    `src/api.ts` does not exist yet, and a component that cannot compile helps nobody. When that
 *    module lands, its types replace these — no field below was widened or invented, so the swap
 *    is mechanical.
 *
 * Determinism rule for this whole file: whenever the algorithm has a free choice, it takes the
 * lowest node id. A re-render must never shuffle the diagram.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { JSX } from 'react/jsx-runtime'
import type { Translate } from './i18n'

import { C, soft } from './theme'
import { canvasScale, minimap, minimapScroll, type CanvasView, type CanvasZoom } from './zoom'

// ----------------------------------------------------------------------------------------------
// Data contract (mirrors the Python read model; everything except nodes/edges is optional).
export type GraphNode = { id: string; type: string; title?: string; assignee?: string | null; summary?: string | null }
export type GraphEdge = { source: string; target: string; condition?: string | null }
export type GraphDoc = { nodes: GraphNode[]; edges: GraphEdge[] }
export type ProjectionRow = {
  node_id: string
  kanban_task_id?: string | null
  kanban_status?: string | null
  lease_state?: string | null
  derived_state?: string | null
  basis?: string | null
  seen_at?: string | null
}

/** A placed node: the input node plus its centre in layout space and its layer index. */
export type GraphLayoutNode = GraphNode & { x: number; y: number; depth: number }

/** What a node's worker is doing, already worded by the caller (`worker.ts` + the pane's translator): one short
 *  line drawn on the card. `live` marks a running attempt with a recent heartbeat — the only state that pulses. */
export type NodeActivity = { text: string; tone: 'live' | 'stale' | 'error' | 'plain'; live: boolean; detail?: string }

/** The orchestrator itself, drawn as the plan's first node (1.0.0 R4): who plans and steers this plan, and how the
 *  plan stands as a whole — real data from the caller (the orchestrator bot, the plan's lifecycle), never invented. */
export type CanvasRoot = { title: string; subtitle: string; tone: NodeActivity['tone']; live: boolean }

/** The id of that drawn node. Not a plan node: it is never selected, sent anywhere, or counted. */
export const ROOT_ID = '__orchestrator__'
const WORK_KINDS: ReadonlySet<string> = new Set(['task', 'review', 'recovery'])

/**
 * The content bounding box (`x`/`y` are always the origin, node coordinates are absolute inside
 * it) plus `cyclic`. `cyclic` is why a caller can badge a draft as invalid: our validator rejects
 * cycles (rule V2), but the pane is also shown imports and drafts that contain one, and it must
 * still draw them instead of hanging.
 */
export type GraphLayout = {
  x: number
  y: number
  width: number
  height: number
  cyclic: boolean
  nodes: GraphLayoutNode[]
}
// ----------------------------------------------------------------------------------------------

// ----------------------------------------------------------------------------------------------
// Geometry. Fixed box size keeps the collision maths and the layer pitch trivial; text is clipped
// rather than the box grown, so a column never pushes the canvas wider than one node per layer.
const NODE_W = 196
const NODE_H = 92
// Control nodes (split, merge, parallel, barrier, terminal …) are geometry, not work: a small pill, not a card.
const COMPACT_W = 104
const COMPACT_H = 26
const ROOT_W = 236
const ROOT_H = 56
const COL_GAP = 56
const ROW_GAP = 18
const PAD = 16
// Top to bottom: room between layers for the arrow, and between steps that run side by side.
const LAYER_GAP = 44
const SIDE_GAP = 24

/** Which way the plan flows on the canvas: down (the default — a plan reads like a list of steps) or right. */
export type GraphDirection = 'down' | 'right'

const TITLE_MAX = 30 // "truncated with an ellipsis at ~30 chars"
const CHIP_MAX = 16
const STATE_MAX = 24
const LINE_MAX = 34 // the worker line: fits the activity box at the small mono size
const SUMMARY_LINE = 36
const CONDITION_MAX = 22

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
const SMALL_FONT = 8.5
/** Advance width per character in `MONO` at SMALL_FONT, measured, so the label width estimate that
 *  feeds the collision grid is close to the rendered width instead of a guess. */
const CHAR_W = 5.1

// Every colour is a Hermes theme variable (theme.ts), so the graph repaints with the app's theme, its
// light/dark mode and a live accent change — the same strokes and fills the host's own surfaces use.
const EDGE_STROKE = C.strokeStrong
const NODE_FILL = C.card
const NODE_FILL_SELECTED = soft(C.primary, 14)
const CHIP_FILL = C.subtle
const CHIP_STROKE = C.stroke
const LABEL_FILL = C.elevated
/** The theme's own accent, so selection reads like selection anywhere else in Hermes. */
const ACCENT = C.primary
/** The four tones of a worker line, from the same theme roles the host's badges use. */
const TONE_COLORS = { live: C.green, stale: C.yellow, error: C.destructive, plain: C.textMuted } as const

/** Arrowhead length in user units (markerUnits is userSpaceOnUse, so this is literal). */
const ARROW = 9
/** Gap kept between the arrowhead tip and the node outline. */
const ARROW_INSET = 3

/**
 * Colour comes from `derived_state` only, through this fixed table. Unknown states get grey on
 * purpose: painting green or red for a state this pane does not know would assert a health signal
 * the read model never gave us.
 */
const NEUTRAL = C.textFaint
const STATE_COLORS: Record<string, string> = {
  done: C.green,
  completed: C.green,
  closed: C.green,
  merged: C.green,
  in_progress: C.blue,
  active: C.blue,
  running: C.blue,
  claimed: C.blue,
  in_review: C.purple,
  review: C.purple,
  needs_review: C.purple,
  blocked: C.red,
  failed: C.destructive,
  error: C.destructive,
  cancelled: C.orange,
  waiting: C.yellow,
  pending: C.yellow,
  queued: C.yellow,
  ready: C.cyan,
  todo: NEUTRAL,
  backlog: NEUTRAL,
  archived: NEUTRAL,
}

const WRAP: CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  minWidth: 0, // a flex child with min-width:auto would let a wide SVG push the pane sideways
  // A plan wider than the column at a readable scale scrolls here instead of shrinking past legibility.
  overflow: 'auto',
}

/** The minimap's room: the plan is scaled into this, keeping its shape. */
const MINIMAP_BOX = { width: 168, height: 120 }
const MINIMAP_PAD = 4

const EMPTY_TEXT: CSSProperties = {
  fontSize: 12,
  lineHeight: 1.5,
  opacity: 0.75,
  padding: '0.35rem 0',
  maxWidth: '64ch',
}

const BADGE: CSSProperties = {
  display: 'inline-block',
  fontSize: 11,
  lineHeight: 1.4,
  padding: '0.1rem 0.45rem',
  borderRadius: 5,
  marginBottom: 6,
  color: C.orange,
  border: `1px solid ${soft(C.orange, 50)}`,
  background: soft(C.orange, 12),
}
// ----------------------------------------------------------------------------------------------

// ----------------------------------------------------------------------------------------------
// Small pure helpers
/** Plain code-unit comparison. `localeCompare` would order by the host's locale and make the
 *  diagram differ between machines, which breaks the determinism requirement. */
function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Ellipsis clip. Keeps titles and labels from deciding the canvas size. */
function clip(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max - 1) + '…'
}

export function stateColor(state: string | null | undefined): string {
  if (!state) return NEUTRAL
  const key = state.trim().toLowerCase().replace(/[\s-]+/g, '_')
  return STATE_COLORS[key] ?? NEUTRAL
}

/** A normalised edge keeps its condition for the label; endpoints are already known-valid ids. */
type NormalizedEdge = { source: string; target: string; condition: string | null }

type NormalizedGraph = { nodes: GraphNode[]; edges: NormalizedEdge[]; cyclic: boolean }

/**
 * One pass that every consumer shares, so the drawn edges and the laid-out edges can never
 * disagree: drop duplicate ids, drop edges that point at a node we do not have, drop duplicate
 * edges, and treat a self-loop as what it is — a cycle with no direction worth drawing.
 * Arrays are read defensively because they arrive as parsed JSON.
 */
function normalizeGraph(graph: GraphDoc): NormalizedGraph {
  const rawNodes: GraphNode[] = Array.isArray(graph.nodes) ? graph.nodes : []
  const rawEdges: GraphEdge[] = Array.isArray(graph.edges) ? graph.edges : []

  const byId = new Map<string, GraphNode>()
  for (const node of rawNodes) {
    if (!node || typeof node.id !== 'string' || node.id.length === 0) continue
    if (byId.has(node.id)) continue // duplicate ids would collide in position, key and selection
    byId.set(node.id, node)
  }
  const nodes = [...byId.values()].sort((a, b) => compareIds(a.id, b.id))

  let cyclic = false
  const seen = new Set<string>()
  const edges: NormalizedEdge[] = []
  for (const edge of rawEdges) {
    if (!edge) continue
    if (!byId.has(edge.source) || !byId.has(edge.target)) continue
    if (edge.source === edge.target) {
      cyclic = true // V2 would reject this; the pane still has to place every node
      continue
    }
    const key = `${edge.source}\u0000${edge.target}`
    if (seen.has(key)) continue
    seen.add(key)
    edges.push({ source: edge.source, target: edge.target, condition: edge.condition ?? null })
  }
  edges.sort((a, b) => compareIds(a.source, b.source) || compareIds(a.target, b.target))
  return { nodes, edges, cyclic }
}

// ----------------------------------------------------------------------------------------------
// Min-heap of node indices. Because `nodes` is sorted by id, the smallest index is the smallest
// id — so "take the heap minimum" is the deterministic tie-break, at O(log n) per pop instead of
// a linear scan per pop (a 500-node complete graph does 500 pops and 249 500 relaxations).
function heapPush(heap: number[], value: number): void {
  let i = heap.length
  heap.push(value)
  while (i > 0) {
    const parent = (i - 1) >> 1
    const pv = heap[parent] ?? Infinity
    if (pv <= value) break
    heap[i] = pv
    i = parent
  }
  heap[i] = value
}

function heapPop(heap: number[]): number | undefined {
  const top = heap[0]
  if (top === undefined) return undefined
  const last = heap.pop()
  const n = heap.length
  if (last === undefined || n === 0) return top // the heap held a single entry
  let i = 0
  for (;;) {
    const left = i * 2 + 1
    const right = left + 1
    const lv = left < n ? (heap[left] ?? Infinity) : Infinity
    const rv = right < n ? (heap[right] ?? Infinity) : Infinity
    if (lv >= last && rv >= last) break
    if (lv <= rv) {
      heap[i] = lv
      i = left
    } else {
      heap[i] = rv
      i = right
    }
  }
  heap[i] = last
  return top
}

/**
 * Kahn layering with a deterministic forced pick when the frontier empties.
 *
 * `depth` is the longest-path depth: a node with no incoming edge is 0, and every other node is
 * one deeper than its deepest already-placed predecessor. If the ready set empties while nodes
 * remain, the rest of the graph contains a cycle (each remaining node still has an incoming edge
 * from a remaining node), so we adopt the lowest remaining id as a fresh root — that is the
 * back-edge break — set `cyclic`, and carry on. Each iteration marks exactly one node processed,
 * so the loop runs at most `nodes.length` times: a cycle can never spin it, and never recurses, so
 * it cannot overflow the stack either.
 */
function computeDepths(
  nodes: GraphNode[],
  edges: NormalizedEdge[],
): { depths: Int32Array; cyclic: boolean } {
  const n = nodes.length
  const index = new Map<string, number>()
  for (let i = 0; i < n; i++) {
    const node = nodes[i]
    if (node) index.set(node.id, i)
  }

  const outgoing: number[][] = []
  for (let i = 0; i < n; i++) outgoing.push([])
  const incoming = new Int32Array(n)
  for (const edge of edges) {
    const s = index.get(edge.source)
    const t = index.get(edge.target)
    if (s === undefined || t === undefined) continue // unreachable by construction; keeps arrays total
    outgoing[s]?.push(t)
    incoming[t] = (incoming[t] ?? 0) + 1
  }

  const processed = new Uint8Array(n)
  const depths = new Int32Array(n)
  const ready: number[] = []
  for (let i = 0; i < n; i++) {
    if ((incoming[i] ?? 0) === 0) heapPush(ready, i)
  }

  let done = 0
  let cyclic = false
  while (done < n) {
    let u: number | undefined
    if (ready.length > 0) {
      u = heapPop(ready)
    } else {
      for (let i = 0; i < n; i++) {
        if ((processed[i] ?? 0) === 0) {
          u = i // lowest remaining id == lowest remaining node id
          break
        }
      }
      cyclic = true // we only get here with nodes left and nothing ready: a cycle exists
    }
    if (u === undefined) break // defensive: cannot happen while done < n
    processed[u] = 1
    done += 1

    const depthU = (depths[u] ?? 0) + 1
    for (const v of outgoing[u] ?? []) {
      if ((processed[v] ?? 0) === 1) continue // this edge points backwards: it is a break point
      incoming[v] = (incoming[v] ?? 0) - 1
      if (depthU > (depths[v] ?? 0)) depths[v] = depthU
      if ((incoming[v] ?? 0) === 0) heapPush(ready, v)
    }
  }
  return { depths, cyclic }
}

/** Place a normalized graph. Split out so GraphCanvas can reuse the same normalized edge list. */
function placeGraph(graph: NormalizedGraph, direction: GraphDirection = 'down'): GraphLayout {
  const { nodes, cyclic: normalizeCyclic } = graph
  if (nodes.length === 0) return { x: 0, y: 0, width: 0, height: 0, cyclic: normalizeCyclic, nodes: [] }

  const { depths, cyclic } = computeDepths(nodes, graph.edges)
  const isCyclic = normalizeCyclic || cyclic

  // Column per depth, filled while walking `nodes` (already id-sorted) so each column is id-sorted.
  const columns = new Map<number, GraphLayoutNode[]>()
  let maxDepth = 0
  const placed: GraphLayoutNode[] = []
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    if (!node) continue
    const depth = depths[i] ?? 0
    const spot: GraphLayoutNode = { ...node, x: 0, y: 0, depth }
    let column = columns.get(depth)
    if (!column) {
      column = []
      columns.set(depth, column)
    }
    column.push(spot)
    if (depth > maxDepth) maxDepth = depth
    placed.push(spot)
  }

  if (direction === 'down') {
    // One row per depth; the steps of a row side by side, each row centred under the widest one.
    const widest = Math.max(...[...columns.values()].map((c) => c.length)) * (NODE_W + SIDE_GAP) - SIDE_GAP
    for (const [depth, row] of [...columns.entries()].sort((a, b) => a[0] - b[0])) {
      const rowWidth = row.length * (NODE_W + SIDE_GAP) - SIDE_GAP
      const left = PAD + (widest - rowWidth) / 2
      const y = PAD + depth * (NODE_H + LAYER_GAP) + NODE_H / 2
      row.forEach((spot, i) => {
        spot.x = left + i * (NODE_W + SIDE_GAP) + NODE_W / 2
        spot.y = y
      })
    }
    return {
      x: 0,
      y: 0,
      width: PAD * 2 + widest,
      height: PAD * 2 + (maxDepth + 1) * NODE_H + maxDepth * LAYER_GAP,
      cyclic: isCyclic,
      nodes: placed,
    }
  }

  const tallest = Math.max(...[...columns.values()].map((c) => c.length)) * (NODE_H + ROW_GAP) - ROW_GAP
  for (const [depth, column] of [...columns.entries()].sort((a, b) => a[0] - b[0])) {
    const columnHeight = column.length * (NODE_H + ROW_GAP) - ROW_GAP
    // Centre shorter columns against the tallest one: long edges stay closer to horizontal.
    const top = PAD + (tallest - columnHeight) / 2
    const x = PAD + depth * (NODE_W + COL_GAP) + NODE_W / 2
    column.forEach((spot, i) => {
      spot.x = x
      spot.y = top + i * (NODE_H + ROW_GAP) + NODE_H / 2
    })
  }

  return {
    x: 0,
    y: 0,
    width: PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * COL_GAP,
    height: PAD * 2 + tallest,
    cyclic: isCyclic,
    nodes: placed,
  }
}

/**
 * Deterministic layered layout: longest-path depth per node, one layer per depth, nodes inside a layer in
 * id order, layers centred against the largest one — rows from top to bottom by default, or columns from
 * left to right. Cyclic input is laid out on a back-edge-broken graph and flagged, never rejected.
 */
export function layoutGraph(graph: GraphDoc, direction: GraphDirection = 'down'): GraphLayout {
  return placeGraph(normalizeGraph(graph), direction)
}

// ----------------------------------------------------------------------------------------------
// Rendering helpers
/** Half the drawn size of a node: a card for work, a pill for a control node, a wider band for the orchestrator. */
function half(node: { id: string; type: string }): { w: number; h: number } {
  if (node.id === ROOT_ID) return { w: ROOT_W / 2, h: ROOT_H / 2 }
  if (!WORK_KINDS.has(node.type)) return { w: COMPACT_W / 2, h: COMPACT_H / 2 }
  return { w: NODE_W / 2, h: NODE_H / 2 }
}

/** Where a line leaving a box centre toward another box crosses that box's outline, pulled back by
 *  `inset` so the arrowhead tip does not disappear under the node. */
function borderToward(
  from: { x: number; y: number; id?: string; type?: string },
  to: { x: number; y: number },
  inset: number,
): { x: number; y: number } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) return { x: from.x, y: from.y }
  const size = from.id !== undefined && from.type !== undefined ? half({ id: from.id, type: from.type }) : { w: NODE_W / 2, h: NODE_H / 2 }
  const scale = Math.min(
    dx === 0 ? Infinity : size.w / Math.abs(dx),
    dy === 0 ? Infinity : size.h / Math.abs(dy),
  )
  const length = Math.hypot(dx, dy)
  return {
    x: from.x + dx * scale - (dx / length) * inset,
    y: from.y + dy * scale - (dy / length) * inset,
  }
}

/**
 * Occupancy grid for edge labels, in layout space. A label is dropped when its box would share a
 * cell with a label already placed; the box is shrunk by `TOLERANCE` on each side first, so a
 * couple of pixels of overlap is accepted and only real collisions cost a label. First label wins,
 * and edges arrive in (source id, target id) order, so the kept set is deterministic. Claiming a
 * slot mutates `occupied`, which is why this returns a boolean instead of being a pure predicate.
 */
const CELL_W = 46
const CELL_H = 12
const TOLERANCE = 3

function claimLabelSlot(occupied: Set<string>, cx: number, cy: number, text: string): boolean {
  const halfW = Math.min(clip(text, CONDITION_MAX).length * CHAR_W, NODE_W - 12) / 2 + 3
  const halfH = 5
  const x0 = Math.floor((cx - halfW + TOLERANCE) / CELL_W)
  const x1 = Math.floor((cx + halfW - TOLERANCE) / CELL_W)
  const y0 = Math.floor((cy - halfH + TOLERANCE) / CELL_H)
  const y1 = Math.floor((cy + halfH - TOLERANCE) / CELL_H)
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) {
      if (occupied.has(`${gx}:${gy}`)) return false
    }
  }
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) occupied.add(`${gx}:${gy}`)
  }
  return true
}

type RenderEdge = {
  key: string
  /** The connector as an SVG path: right-angled along the flow, straight for a back edge. */
  d: string
  /** Into a recovery step: drawn in the recovery colour. */
  recovery: boolean
  target: string
  source: string
  label: string | null
  lx: number
  ly: number
}

/** Turns normalized edges into drawable connectors plus the labels that survived the collision grid. Along the flow
 *  a connector leaves the bottom (or right side) of its source, turns once halfway, and enters the top (or left
 *  side) of its target — the plan reads like a chart, not a web of diagonals. A back edge (a cycle in a draft) stays
 *  a straight line, so it cannot be mistaken for the flow. */
function buildRenderEdges(nodes: GraphLayoutNode[], edges: NormalizedEdge[], direction: GraphDirection = 'down'): RenderEdge[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const occupied = new Set<string>()
  const out: RenderEdge[] = []
  for (const edge of edges) {
    const a = byId.get(edge.source)
    const b = byId.get(edge.target)
    if (!a || !b) continue
    const ha = half(a)
    const hb = half(b)
    let d: string
    let cx: number
    let cy: number
    if (direction === 'down' && b.y > a.y) {
      const sy = a.y + ha.h
      const ey = b.y - hb.h - ARROW_INSET
      const my = (sy + ey) / 2
      d = `M${a.x},${sy} V${my} H${b.x} V${ey}`
      cx = (a.x + b.x) / 2
      cy = my
    } else if (direction === 'right' && b.x > a.x) {
      const sx = a.x + ha.w
      const ex = b.x - hb.w - ARROW_INSET
      const mx = (sx + ex) / 2
      d = `M${sx},${a.y} H${mx} V${b.y} H${ex}`
      cx = mx
      cy = (a.y + b.y) / 2
    } else {
      const start = borderToward(a, b, 0)
      const end = borderToward(b, a, ARROW_INSET)
      d = `M${start.x},${start.y} L${end.x},${end.y}`
      cx = (start.x + end.x) / 2
      cy = (start.y + end.y) / 2
    }
    const condition = typeof edge.condition === 'string' ? edge.condition.trim() : ''
    let label: string | null = null
    let lx = 0
    let ly = 0
    if (condition.length > 0 && claimLabelSlot(occupied, cx, cy, condition)) {
      label = clip(condition, CONDITION_MAX)
      lx = cx
      ly = cy
    }
    out.push({ key: `${edge.source}\u0000${edge.target}`, d, recovery: b.type === 'recovery', source: a.id, target: b.id,
      label, lx, ly })
  }
  return out
}

/** Up to two lines of plain text, broken at spaces, the second clipped. */
function wrapTwo(text: string, width: number): [string, string] {
  const words = text.trim().split(/\s+/)
  let first = ''
  let i = 0
  while (i < words.length && (first + (first ? ' ' : '') + words[i]).length <= width) {
    first += (first ? ' ' : '') + words[i]
    i += 1
  }
  if (!first) return [clip(text.trim(), width), '']
  return [first, clip(words.slice(i).join(' '), width)]
}

/** Latest row per node id: `seen_at` decides, ties go to the later row in the payload. */
function projectionByNode(rows: ProjectionRow[] | undefined): Map<string, ProjectionRow> {
  const map = new Map<string, ProjectionRow>()
  if (!Array.isArray(rows)) return map
  for (const row of rows) {
    if (!row || typeof row.node_id !== 'string' || row.node_id.length === 0) continue
    const previous = map.get(row.node_id)
    if (!previous) {
      map.set(row.node_id, row)
      continue
    }
    const nextSeen = row.seen_at ?? ''
    const bestSeen = previous.seen_at ?? ''
    if (nextSeen >= bestSeen) map.set(row.node_id, row)
  }
  return map
}
// ----------------------------------------------------------------------------------------------

/**
 * Draws one workflow graph. It owns no data and fetches nothing: the caller hands it the read
 * model, and clicking reports an id back.
 */
export function GraphCanvas(props: {
  graph: GraphDoc | null
  projection?: ProjectionRow[]
  selectedId?: string | null
  onSelectNode?: (id: string) => void
  emptyReason?: string
  /** Per node id: its worker's latest attempt as one line (absent for a node no worker has touched). */
  activity?: Record<string, NodeActivity>
  /** `'fit'` (default): the column's width, between a readable floor and a cap (`zoom.ts`); or a fixed scale. */
  zoom?: CanvasZoom
  /** Told the scale actually drawn, so the caller's − / + step from it. */
  onScale?: (scale: number) => void
  /** The pane's translator, so labels and screen-reader descriptions follow the Hermes language. */
  t: Translate
  /** Fill the parent's height and scroll inside (the studio column, fullscreen); otherwise grow with the plan. */
  fill?: boolean
  /** Which way the plan flows: down (default) or right. */
  direction?: GraphDirection
  /** The orchestrator as the plan's first node, joined to every step that starts the plan (1.0.0 R4). */
  root?: CanvasRoot | null
}): JSX.Element {
  const { graph, projection, selectedId, onSelectNode, emptyReason, activity, zoom = 'fit', onScale, t, fill = false,
    direction = 'down', root = null } = props

  const layout = useMemo(() => {
    if (!graph) return null
    const plain = normalizeGraph(graph)
    // A graph whose nodes were all unusable has nothing honest to draw, so it renders as empty.
    if (plain.nodes.length === 0) return null
    let normalized = plain
    if (root) {
      const targets = new Set(plain.edges.map((e) => e.target))
      const starts = plain.nodes.filter((n) => !targets.has(n.id))
      normalized = {
        ...plain,
        nodes: [{ id: ROOT_ID, type: 'orchestrator', title: root.title }, ...plain.nodes],
        edges: [...starts.map((n) => ({ source: ROOT_ID, target: n.id, condition: null })), ...plain.edges],
      }
    }
    const result = placeGraph(normalized, direction)
    if (result.nodes.length === 0) return null
    return { normalized, result }
  }, [graph, direction, root?.title])

  const projectionRows = useMemo(() => projectionByNode(projection), [projection])
  // Where the work has arrived: a step with a state, a control node after a finished step (or a reached control node).
  const reached = useMemo(() => {
    const out = new Set<string>()
    if (!layout) return out
    const nodes = new Map(layout.normalized.nodes.map((n) => [n.id, n]))
    const into = new Map<string, string[]>()
    for (const e of layout.normalized.edges) into.set(e.target, [...(into.get(e.target) ?? []), e.source])
    const visit = (id: string, seen: Set<string>): boolean => {
      if (out.has(id)) return true
      if (seen.has(id)) return false
      seen.add(id)
      const node = nodes.get(id)
      if (!node || id === ROOT_ID) return false
      const state = projectionRows.get(id)?.derived_state
      const ok = WORK_KINDS.has(node.type) ? !!state : (into.get(id) ?? []).some((p) => {
        const parent = nodes.get(p)
        if (!parent || p === ROOT_ID) return false
        return WORK_KINDS.has(parent.type) ? projectionRows.get(p)?.derived_state === 'done' : visit(p, seen)
      })
      if (ok) out.add(id)
      return ok
    }
    for (const id of nodes.keys()) visit(id, new Set())
    return out
  }, [layout, projectionRows])
  const edges = useMemo(
    () => (layout ? buildRenderEdges(layout.result.nodes, layout.normalized.edges, direction) : []),
    [layout, direction],
  )

  const [focusedId, setFocusedId] = useState<string | null>(null)

  // The column's width, re-measured whenever it changes (a tab switch, a resized window), for "fit".
  const box = useRef<HTMLDivElement | null>(null)
  const [boxWidth, setBoxWidth] = useState(0)
  const [boxHeight, setBoxHeight] = useState(0)
  // What the scroll box shows right now, for the minimap (zoom.ts decides whether there is one).
  const [view, setView] = useState<CanvasView | null>(null)
  const measure = useCallback(() => {
    const el = box.current
    if (!el) return
    setView({ left: el.scrollLeft, top: el.scrollTop, width: el.clientWidth, height: el.clientHeight,
      scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight })
  }, [])
  const drawn = layout !== null
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver((entries) => {
      setBoxWidth(entries[0]?.contentRect.width ?? 0)
      setBoxHeight(entries[0]?.contentRect.height ?? 0)
      measure()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [drawn, measure])
  // In a column of fixed height (fill) the whole plan fits; a panel that grows with the plan fits its width only.
  const scale = layout ? canvasScale(zoom, boxWidth, layout.result.width, fill ? boxHeight : 0, layout.result.height) : 1
  useEffect(() => { onScale?.(scale) }, [scale, onScale])
  // A new scale or plan changes the content's size without a resize of the box.
  useEffect(() => { measure() }, [scale, layout, measure])

  // useId gives ':' characters, which are legal in an id attribute but hostile inside url(#…), so
  // the marker reference keeps only the safe characters. Two panes on screen must not share one id.
  const markerId = `hermes-graph-arrow-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`

  if (!layout) {
    // No skeleton and no spinner: there is no graph, and that is the whole message.
    return (
      <div style={WRAP}>
        <div style={EMPTY_TEXT}>
          {emptyReason && emptyReason.trim().length > 0
            ? emptyReason
            : t('graphCanvas.empty')}
        </div>
      </div>
    )
  }

  const { result } = layout
  const select = (id: string) => {
    // Always report the click, including on the already-selected node: clearing a selection is the
    // caller's decision, not the canvas's.
    onSelectNode?.(id)
  }
  const onKeyDown = (event: ReactKeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault() // Space would scroll the pane instead of selecting
      select(id)
    }
  }

  const map = view ? minimap(view, MINIMAP_BOX) : null
  return (
    <div style={fill ? { position: 'relative', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }
      : { position: 'relative' }}>
    <div style={fill ? { ...WRAP, flex: '1 1 auto', minHeight: 0 } : WRAP} ref={box} data-canvas-scale={scale.toFixed(2)}
      onScroll={measure}>
      {result.cyclic ? (
        <div style={BADGE}>
          Cycle detected — one back edge is broken to place every node; this graph is not valid yet.
        </div>
      ) : null}

      {/* height:auto lets the viewBox drive the aspect ratio, so the drawing shrinks to the pane
          width instead of scrolling sideways. */}
      <svg
        viewBox={`0 0 ${result.width} ${result.height}`}
        preserveAspectRatio="xMidYMin meet"
        role="group"
        aria-label={t('graphCanvas.aria', { count: result.nodes.length })}
        width={Math.round(result.width * scale)}
        height={Math.round(result.height * scale)}
        style={{ display: 'block', flex: 'none', margin: '0 auto' }}
      >
        <defs>
          <style>{`@keyframes hermes-graph-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.25 } }
            .hermes-graph-live { animation: hermes-graph-pulse 1.6s ease-in-out infinite }
            @media (prefers-reduced-motion: reduce) { .hermes-graph-live { animation: none } }`}</style>
          <marker
            id={markerId}
            viewBox={`0 0 ${ARROW} 6`}
            markerWidth={ARROW}
            markerHeight={6}
            refX={ARROW}
            refY={3}
            orient="auto-start-reverse"
            markerUnits="userSpaceOnUse"
          >
            <path d={`M0,0 L${ARROW},3 L0,6 Z`} style={{ fill: EDGE_STROKE }} />
          </marker>
        </defs>

        <g>
          {edges.map((edge) => {
            // Dashed: where the work has not arrived yet. A control node has no state of its own, so it counts as
            // reached once a step before it is done (or a reached control node leads into it).
            const pending = !reached.has(edge.target)
            return (
              <path
                key={edge.key}
                d={edge.d}
                fill="none"
                data-edge={edge.recovery ? 'recovery' : pending ? 'pending' : 'flow'}
                style={{ stroke: edge.recovery ? C.orange : EDGE_STROKE }}
                strokeWidth={edge.recovery ? 1.5 : 1.2}
                strokeDasharray={edge.recovery || pending ? '5 4' : undefined}
                strokeLinejoin="round"
                markerEnd={`url(#${markerId})`}
              />
            )
          })}
        </g>

        <g>
          {edges.map((edge) => {
            if (edge.label === null) return null
            const width = edge.label.length * CHAR_W + 6
            return (
              <g key={`label-${edge.key}`}>
                <rect
                  x={edge.lx - width / 2}
                  y={edge.ly - 6}
                  width={width}
                  height={12}
                  rx={3}
                  style={{ fill: LABEL_FILL }}
                />
                <text
                  x={edge.lx}
                  y={edge.ly + 3}
                  textAnchor="middle"
                  fill="currentColor"
                  style={{ fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.85 }}
                >
                  {edge.label}
                </text>
              </g>
            )
          })}
        </g>

        <g>
          {result.nodes.map((node) => {
            if (node.id === ROOT_ID && root) {
              const left = node.x - ROOT_W / 2
              const top = node.y - ROOT_H / 2
              return (
                <g key={node.id} role="img" aria-label={`${root.title}, ${root.subtitle}`} data-canvas-root>
                  <rect x={left} y={top} width={ROOT_W} height={ROOT_H} rx={8}
                    style={{ fill: soft(C.yellow, 9), stroke: C.yellow }} strokeWidth={1.5} />
                  <text x={node.x} y={top + 23} textAnchor="middle" fill="currentColor"
                    style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.6 }}>{clip(root.title.toUpperCase(), 26)}</text>
                  <circle cx={node.x - Math.min(ROOT_W / 2 - 14, clip(root.subtitle, 40).length * 2.9 + 10)} cy={top + 39} r={3.2}
                    style={{ fill: TONE_COLORS[root.tone] }} className={root.live ? 'hermes-graph-live' : undefined} />
                  <text x={node.x + 4} y={top + 42} textAnchor="middle" fill="currentColor"
                    style={{ fontSize: SMALL_FONT + 1, opacity: 0.8 }}>{clip(root.subtitle, 40)}</text>
                </g>
              )
            }
            const row = projectionRows.get(node.id)
            const color = stateColor(row?.derived_state)
            const doing = activity?.[node.id] ?? null
            const isSelected = selectedId != null && selectedId === node.id
            const isFocused = focusedId === node.id && !isSelected
            const work = WORK_KINDS.has(node.type)
            const size = half(node)
            const left = node.x - size.w
            const top = node.y - size.h
            const started = !!row?.derived_state
            const stateWord = row?.derived_state ? t(`node.state.${row.derived_state}`) : t('node.state.not_started')
            const describe = [
              node.title ?? node.id,
              t('graphCanvas.type', { type: node.type }),
              node.assignee ? t('graphCanvas.agent', { agent: node.assignee }) : null,
              row?.derived_state ? t('graphCanvas.state', { state: row.derived_state }) : null,
              row?.lease_state && !doing ? t('graphCanvas.lease', { lease: row.lease_state }) : null,
              doing ? doing.text : null,
              doing?.detail ?? null,
              isSelected ? t('graphCanvas.selected') : null,
            ]
              .filter((part): part is string => typeof part === 'string' && part.length > 0)
              .join(', ')
            const focusRing = isFocused ? (
              <rect x={left - 4} y={top - 4} width={size.w * 2 + 8} height={size.h * 2 + 8} rx={9} fill="none"
                style={{ stroke: ACCENT }} strokeWidth={1.5} strokeDasharray="3 3" opacity={0.8} />
            ) : null
            const shell = {
              tabIndex: 0, role: 'button' as const, 'aria-label': describe, 'aria-pressed': isSelected,
              onClick: () => select(node.id), onKeyDown: (event: ReactKeyboardEvent<SVGGElement>) => onKeyDown(event, node.id),
              onFocus: () => setFocusedId(node.id),
              onBlur: () => setFocusedId((current) => (current === node.id ? null : current)),
              style: { cursor: 'pointer', outline: 'none' },
            }
            if (!work) {
              // Geometry, not work: a pill with its label, coloured only by a state the board actually gave it.
              const label = clip(node.title || node.type, 16)
              return (
                <g key={node.id} {...shell} data-node-kind="control">
                  {focusRing}
                  <rect x={left} y={top} width={COMPACT_W} height={COMPACT_H} rx={COMPACT_H / 2}
                    style={{ fill: isSelected ? NODE_FILL_SELECTED : CHIP_FILL, stroke: isSelected ? ACCENT : C.stroke }}
                    strokeWidth={isSelected ? 2 : 1} />
                  <text x={node.x} y={node.y + 3.5} textAnchor="middle" fill="currentColor"
                    style={{ fontSize: SMALL_FONT + 0.5, fontFamily: MONO, opacity: 0.8 }}>{label}</text>
                </g>
              )
            }
            const title = clip(node.title ?? node.id, TITLE_MAX)
            const agentText = node.assignee ? clip(`@${node.assignee}`, 16) : ''
            const agentWidth = agentText ? agentText.length * CHAR_W + 12 : 0
            const typeText = node.type === 'task' ? '' : clip(node.type, CHIP_MAX)
            const typeWidth = typeText ? typeText.length * CHAR_W + 12 : 0
            // The activity box: what the worker does now (real tool calls only), why a card waits, or — before anything
            // ran — what the step is for, from the plan's own summary. Nothing is filled in that was not read.
            const lineColor = doing && doing.tone !== 'plain' ? TONE_COLORS[doing.tone] : color
            const summary = !doing && node.summary ? wrapTwo(node.summary, SUMMARY_LINE) : null
            return (
              <g key={node.id} {...shell} data-node-kind="work" data-started={started ? 'yes' : 'no'}>
                {focusRing}
                <rect x={left} y={top} width={NODE_W} height={NODE_H} rx={7}
                  style={{ fill: isSelected ? NODE_FILL_SELECTED : NODE_FILL, stroke: isSelected ? ACCENT : started ? color : C.stroke }}
                  strokeWidth={isSelected ? 2 : started ? 1.2 : 1}
                  strokeDasharray={started || isSelected ? undefined : '5 4'} />
                {/* The status edge: the card's state at a glance, in the same colour as its state dot. */}
                <rect x={left + 1.5} y={top + 7} width={3} height={NODE_H - 14} rx={1.5}
                  style={{ fill: started ? color : C.stroke }} />
                <text x={left + 13} y={top + 19} fill="currentColor" style={{ fontSize: 12, fontWeight: 600 }}>{title}</text>
                {agentWidth > 0 ? (
                  <g>
                    <rect x={left + 13} y={top + 26} width={agentWidth} height={14} rx={7}
                      style={{ fill: soft(C.primary, 10), stroke: soft(C.primary, 35) }} strokeWidth={0.8} />
                    <text x={left + 13 + agentWidth / 2} y={top + 36} textAnchor="middle" fill="currentColor"
                      style={{ fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.9 }}>{agentText}</text>
                  </g>
                ) : null}
                {typeWidth > 0 ? (
                  <g>
                    <rect x={left + 17 + agentWidth} y={top + 26} width={typeWidth} height={14} rx={4}
                      style={{ fill: CHIP_FILL, stroke: CHIP_STROKE }} strokeWidth={0.8} />
                    <text x={left + 17 + agentWidth + typeWidth / 2} y={top + 36} textAnchor="middle" fill="currentColor"
                      style={{ fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.8 }}>{typeText}</text>
                  </g>
                ) : null}
                <text x={left + NODE_W - 10} y={top + 36} textAnchor="end"
                  style={{ fontSize: SMALL_FONT + 1, fontWeight: 600, fill: started ? color : NEUTRAL }}>
                  {clip(stateWord, 14)}
                </text>
                {doing || summary ? (
                  <g data-node-activity>
                    <rect x={left + 10} y={top + 46} width={NODE_W - 20} height={NODE_H - 54} rx={4}
                      style={{ fill: CHIP_FILL }} />
                    {doing ? (
                      <>
                        <circle cx={left + 19} cy={top + 59} r={3.2} style={{ fill: lineColor }}
                          className={doing.live ? 'hermes-graph-live' : undefined} />
                        <text x={left + 27} y={top + 62} fill="currentColor"
                          style={{ fontSize: SMALL_FONT + 0.5, fontFamily: MONO, opacity: 0.9 }}>{clip(doing.text, LINE_MAX)}</text>
                        {doing.detail ? (
                          <text x={left + 17} y={top + 76} fill="currentColor"
                            style={{ fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.6 }}>{clip(doing.detail, LINE_MAX + 2)}</text>
                        ) : null}
                      </>
                    ) : summary ? (
                      <>
                        <text x={left + 17} y={top + 61} fill="currentColor" style={{ fontSize: SMALL_FONT + 0.5, opacity: 0.75 }}>{summary[0]}</text>
                        <text x={left + 17} y={top + 74} fill="currentColor" style={{ fontSize: SMALL_FONT + 0.5, opacity: 0.75 }}>{summary[1]}</text>
                      </>
                    ) : null}
                  </g>
                ) : null}
              </g>
            )
          })}
        </g>
      </svg>
    </div>
      {map && (
        // The whole plan small, with a frame around what is visible; a click there brings that part into view.
        <div data-minimap role="img" aria-label={t('minimap.label')} title={t('minimap.hint')}
          onPointerDown={(event) => {
            const el = box.current
            if (!el || !view) return
            const r = event.currentTarget.getBoundingClientRect()
            const to = minimapScroll(map, view, { x: event.clientX - r.left - MINIMAP_PAD, y: event.clientY - r.top - MINIMAP_PAD })
            el.scrollTo({ left: to.left, top: to.top })
          }}
          style={{ position: 'absolute', right: 10, bottom: 10, padding: MINIMAP_PAD, cursor: 'pointer',
            width: map.width, height: map.height, boxSizing: 'content-box',
            background: C.elevated, border: `1px solid ${C.stroke}`, borderRadius: 6, opacity: 0.95 }}>
          <svg width={map.width} height={map.height} viewBox={`0 0 ${result.width} ${result.height}`}
            preserveAspectRatio="none" style={{ display: 'block' }}>
            {result.nodes.map((node) => {
              const size = half(node)
              return (
                <rect key={node.id} x={node.x - size.w} y={node.y - size.h} width={size.w * 2} height={size.h * 2} rx={10}
                  style={{ fill: node.id === ROOT_ID ? C.yellow : stateColor(projectionRows.get(node.id)?.derived_state), opacity: 0.55 }} />
              )
            })}
          </svg>
          <div style={{ position: 'absolute', left: MINIMAP_PAD + map.frame.x, top: MINIMAP_PAD + map.frame.y,
            width: map.frame.width, height: map.frame.height, boxSizing: 'border-box',
            border: `1.5px solid ${ACCENT}`, borderRadius: 3, pointerEvents: 'none' }} />
        </div>
      )}
    </div>
  )
}
