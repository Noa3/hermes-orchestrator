// src/index.tsx
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Badge as HostBadge,
  Button,
  Checkbox,
  host as host2,
  Input,
  pluginSettingsHref,
  ROUTES_AREA,
  SegmentedControl,
  SIDEBAR_NAV_AREA,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  usePluginI18n,
  useValue
} from "@hermes/plugin-sdk";
import { createContext, useCallback as useCallback2, useContext, useEffect as useEffect2, useMemo as useMemo2, useRef as useRef2, useState as useState2, useSyncExternalStore } from "react";

// src/graph.tsx
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

// src/theme.ts
var v = (name, fallback) => `var(${name}, ${fallback})`;
var C = {
  /** Text, strongest to faintest. */
  text: v("--ui-text-primary", "currentColor"),
  textSecondary: v("--ui-text-secondary", "currentColor"),
  textMuted: v("--ui-text-tertiary", "rgba(128,128,128,0.95)"),
  textFaint: v("--ui-text-quaternary", "rgba(128,128,128,0.75)"),
  /** Surfaces. */
  card: v("--ui-bg-card", "transparent"),
  /** The window's own background — opaque, for a panel shown fullscreen (the browser's backdrop is black). */
  window: v("--ui-bg-chrome", "Canvas"),
  elevated: v("--ui-bg-elevated", "transparent"),
  input: v("--ui-bg-input", "transparent"),
  subtle: v("--ui-bg-tertiary", "rgba(128,128,128,0.08)"),
  hover: v("--chrome-action-hover", "rgba(128,128,128,0.12)"),
  /** Lines, strongest to faintest. */
  stroke: v("--ui-stroke-secondary", "rgba(128,128,128,0.35)"),
  strokeFaint: v("--ui-stroke-tertiary", "rgba(128,128,128,0.2)"),
  strokeStrong: v("--ui-stroke-primary", "rgba(128,128,128,0.6)"),
  /** The theme's accent, and the app's semantic colours (re-tinted per theme; dark has its own set). */
  primary: v("--dt-primary", "#0053fd"),
  ring: v("--dt-ring", "rgba(0,83,253,0.5)"),
  destructive: v("--dt-destructive", "#cf2d56"),
  green: v("--ui-success", v("--ui-green", "#1f8a65")),
  yellow: v("--ui-yellow", "#c08532"),
  orange: v("--ui-orange", "#db704b"),
  red: v("--ui-red", "#cf2d56"),
  blue: v("--ui-blue", "#0053fd"),
  cyan: v("--ui-cyan", "#4c7f8c"),
  purple: v("--ui-purple", "#7c5cff")
};
var FONT = {
  sans: v("--dt-font-sans", "inherit"),
  mono: v("--dt-font-mono", "ui-monospace, SFMono-Regular, Menlo, monospace")
};
var RADIUS = {
  sm: v("--radius-sm", "4px"),
  md: v("--radius-md", "6px"),
  lg: v("--radius-lg", "8px")
};
function soft(color, percent = 12) {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

// src/zoom.ts
var MIN_FIT = 0.8;
var MAX_FIT = 1.5;
var ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2];
function canvasScale(zoom, boxWidth, contentWidth) {
  if (zoom !== "fit") return zoom;
  if (boxWidth <= 0 || contentWidth <= 0) return 1;
  return Math.min(MAX_FIT, Math.max(MIN_FIT, boxWidth / contentWidth));
}
function zoomStep(current, direction) {
  const smallest = ZOOM_STEPS[0] ?? 1;
  const largest = ZOOM_STEPS[ZOOM_STEPS.length - 1] ?? 1;
  if (direction > 0) return ZOOM_STEPS.find((s) => s > current + 1e-6) ?? largest;
  return [...ZOOM_STEPS].reverse().find((s) => s < current - 1e-6) ?? smallest;
}
function minimap(view, box) {
  if (view.scrollWidth <= view.width + 1 && view.scrollHeight <= view.height + 1) return null;
  if (view.scrollWidth <= 0 || view.scrollHeight <= 0) return null;
  const scale = Math.min(box.width / view.scrollWidth, box.height / view.scrollHeight);
  const r = (n) => Math.round(n * 100) / 100;
  return {
    scale,
    width: r(view.scrollWidth * scale),
    height: r(view.scrollHeight * scale),
    frame: {
      x: r(view.left * scale),
      y: r(view.top * scale),
      width: r(Math.min(view.width, view.scrollWidth) * scale),
      height: r(Math.min(view.height, view.scrollHeight) * scale)
    }
  };
}
function minimapScroll(map, view, point) {
  const clamp = (n, max) => Math.max(0, Math.min(max, Math.round(n)));
  return {
    left: clamp(point.x / map.scale - view.width / 2, view.scrollWidth - view.width),
    top: clamp(point.y / map.scale - view.height / 2, view.scrollHeight - view.height)
  };
}

// src/graph.tsx
import { jsx, jsxs } from "react/jsx-runtime";
var NODE_W = 180;
var NODE_H = 76;
var COL_GAP = 56;
var ROW_GAP = 18;
var PAD = 16;
var LAYER_GAP = 44;
var SIDE_GAP = 24;
var TITLE_MAX = 28;
var CHIP_MAX = 16;
var STATE_MAX = 24;
var LINE_MAX = 30;
var CONDITION_MAX = 22;
var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
var SMALL_FONT = 8.5;
var CHAR_W = 5.1;
var EDGE_STROKE = C.strokeStrong;
var NODE_FILL = C.card;
var NODE_FILL_SELECTED = soft(C.primary, 14);
var CHIP_FILL = C.subtle;
var CHIP_STROKE = C.stroke;
var LABEL_FILL = C.elevated;
var ACCENT = C.primary;
var TONE_COLORS = { live: C.green, stale: C.yellow, error: C.destructive, plain: C.textMuted };
var ARROW = 9;
var ARROW_INSET = 3;
var NEUTRAL = C.textFaint;
var STATE_COLORS = {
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
  archived: NEUTRAL
};
var WRAP = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  // a flex child with min-width:auto would let a wide SVG push the pane sideways
  // A plan wider than the column at a readable scale scrolls here instead of shrinking past legibility.
  overflow: "auto"
};
var MINIMAP_BOX = { width: 168, height: 120 };
var MINIMAP_PAD = 4;
var EMPTY_TEXT = {
  fontSize: 12,
  lineHeight: 1.5,
  opacity: 0.75,
  padding: "0.35rem 0",
  maxWidth: "64ch"
};
var BADGE = {
  display: "inline-block",
  fontSize: 11,
  lineHeight: 1.4,
  padding: "0.1rem 0.45rem",
  borderRadius: 5,
  marginBottom: 6,
  color: C.orange,
  border: `1px solid ${soft(C.orange, 50)}`,
  background: soft(C.orange, 12)
};
function compareIds(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function clip(text, max) {
  return text.length <= max ? text : text.slice(0, max - 1) + "…";
}
function stateColor(state) {
  if (!state) return NEUTRAL;
  const key2 = state.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return STATE_COLORS[key2] ?? NEUTRAL;
}
function normalizeGraph(graph) {
  const rawNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const rawEdges = Array.isArray(graph.edges) ? graph.edges : [];
  const byId = /* @__PURE__ */ new Map();
  for (const node of rawNodes) {
    if (!node || typeof node.id !== "string" || node.id.length === 0) continue;
    if (byId.has(node.id)) continue;
    byId.set(node.id, node);
  }
  const nodes = [...byId.values()].sort((a, b) => compareIds(a.id, b.id));
  let cyclic = false;
  const seen = /* @__PURE__ */ new Set();
  const edges = [];
  for (const edge of rawEdges) {
    if (!edge) continue;
    if (!byId.has(edge.source) || !byId.has(edge.target)) continue;
    if (edge.source === edge.target) {
      cyclic = true;
      continue;
    }
    const key2 = `${edge.source}\0${edge.target}`;
    if (seen.has(key2)) continue;
    seen.add(key2);
    edges.push({ source: edge.source, target: edge.target, condition: edge.condition ?? null });
  }
  edges.sort((a, b) => compareIds(a.source, b.source) || compareIds(a.target, b.target));
  return { nodes, edges, cyclic };
}
function heapPush(heap, value) {
  let i = heap.length;
  heap.push(value);
  while (i > 0) {
    const parent = i - 1 >> 1;
    const pv = heap[parent] ?? Infinity;
    if (pv <= value) break;
    heap[i] = pv;
    i = parent;
  }
  heap[i] = value;
}
function heapPop(heap) {
  const top = heap[0];
  if (top === void 0) return void 0;
  const last = heap.pop();
  const n = heap.length;
  if (last === void 0 || n === 0) return top;
  let i = 0;
  for (; ; ) {
    const left = i * 2 + 1;
    const right = left + 1;
    const lv = left < n ? heap[left] ?? Infinity : Infinity;
    const rv = right < n ? heap[right] ?? Infinity : Infinity;
    if (lv >= last && rv >= last) break;
    if (lv <= rv) {
      heap[i] = lv;
      i = left;
    } else {
      heap[i] = rv;
      i = right;
    }
  }
  heap[i] = last;
  return top;
}
function computeDepths(nodes, edges) {
  const n = nodes.length;
  const index = /* @__PURE__ */ new Map();
  for (let i = 0; i < n; i++) {
    const node = nodes[i];
    if (node) index.set(node.id, i);
  }
  const outgoing = [];
  for (let i = 0; i < n; i++) outgoing.push([]);
  const incoming = new Int32Array(n);
  for (const edge of edges) {
    const s = index.get(edge.source);
    const t = index.get(edge.target);
    if (s === void 0 || t === void 0) continue;
    outgoing[s]?.push(t);
    incoming[t] = (incoming[t] ?? 0) + 1;
  }
  const processed = new Uint8Array(n);
  const depths = new Int32Array(n);
  const ready = [];
  for (let i = 0; i < n; i++) {
    if ((incoming[i] ?? 0) === 0) heapPush(ready, i);
  }
  let done = 0;
  let cyclic = false;
  while (done < n) {
    let u;
    if (ready.length > 0) {
      u = heapPop(ready);
    } else {
      for (let i = 0; i < n; i++) {
        if ((processed[i] ?? 0) === 0) {
          u = i;
          break;
        }
      }
      cyclic = true;
    }
    if (u === void 0) break;
    processed[u] = 1;
    done += 1;
    const depthU = (depths[u] ?? 0) + 1;
    for (const v2 of outgoing[u] ?? []) {
      if ((processed[v2] ?? 0) === 1) continue;
      incoming[v2] = (incoming[v2] ?? 0) - 1;
      if (depthU > (depths[v2] ?? 0)) depths[v2] = depthU;
      if ((incoming[v2] ?? 0) === 0) heapPush(ready, v2);
    }
  }
  return { depths, cyclic };
}
function placeGraph(graph, direction = "down") {
  const { nodes, cyclic: normalizeCyclic } = graph;
  if (nodes.length === 0) return { x: 0, y: 0, width: 0, height: 0, cyclic: normalizeCyclic, nodes: [] };
  const { depths, cyclic } = computeDepths(nodes, graph.edges);
  const isCyclic = normalizeCyclic || cyclic;
  const columns = /* @__PURE__ */ new Map();
  let maxDepth = 0;
  const placed = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;
    const depth = depths[i] ?? 0;
    const spot = { ...node, x: 0, y: 0, depth };
    let column = columns.get(depth);
    if (!column) {
      column = [];
      columns.set(depth, column);
    }
    column.push(spot);
    if (depth > maxDepth) maxDepth = depth;
    placed.push(spot);
  }
  if (direction === "down") {
    const widest = Math.max(...[...columns.values()].map((c) => c.length)) * (NODE_W + SIDE_GAP) - SIDE_GAP;
    for (const [depth, row] of [...columns.entries()].sort((a, b) => a[0] - b[0])) {
      const rowWidth = row.length * (NODE_W + SIDE_GAP) - SIDE_GAP;
      const left = PAD + (widest - rowWidth) / 2;
      const y = PAD + depth * (NODE_H + LAYER_GAP) + NODE_H / 2;
      row.forEach((spot, i) => {
        spot.x = left + i * (NODE_W + SIDE_GAP) + NODE_W / 2;
        spot.y = y;
      });
    }
    return {
      x: 0,
      y: 0,
      width: PAD * 2 + widest,
      height: PAD * 2 + (maxDepth + 1) * NODE_H + maxDepth * LAYER_GAP,
      cyclic: isCyclic,
      nodes: placed
    };
  }
  const tallest = Math.max(...[...columns.values()].map((c) => c.length)) * (NODE_H + ROW_GAP) - ROW_GAP;
  for (const [depth, column] of [...columns.entries()].sort((a, b) => a[0] - b[0])) {
    const columnHeight = column.length * (NODE_H + ROW_GAP) - ROW_GAP;
    const top = PAD + (tallest - columnHeight) / 2;
    const x = PAD + depth * (NODE_W + COL_GAP) + NODE_W / 2;
    column.forEach((spot, i) => {
      spot.x = x;
      spot.y = top + i * (NODE_H + ROW_GAP) + NODE_H / 2;
    });
  }
  return {
    x: 0,
    y: 0,
    width: PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * COL_GAP,
    height: PAD * 2 + tallest,
    cyclic: isCyclic,
    nodes: placed
  };
}
function borderToward(from, to, inset) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { x: from.x, y: from.y };
  const scale = Math.min(
    dx === 0 ? Infinity : NODE_W / 2 / Math.abs(dx),
    dy === 0 ? Infinity : NODE_H / 2 / Math.abs(dy)
  );
  const length = Math.hypot(dx, dy);
  return {
    x: from.x + dx * scale - dx / length * inset,
    y: from.y + dy * scale - dy / length * inset
  };
}
var CELL_W = 46;
var CELL_H = 12;
var TOLERANCE = 3;
function claimLabelSlot(occupied, cx, cy, text) {
  const halfW = Math.min(clip(text, CONDITION_MAX).length * CHAR_W, NODE_W - 12) / 2 + 3;
  const halfH = 5;
  const x0 = Math.floor((cx - halfW + TOLERANCE) / CELL_W);
  const x1 = Math.floor((cx + halfW - TOLERANCE) / CELL_W);
  const y0 = Math.floor((cy - halfH + TOLERANCE) / CELL_H);
  const y1 = Math.floor((cy + halfH - TOLERANCE) / CELL_H);
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) {
      if (occupied.has(`${gx}:${gy}`)) return false;
    }
  }
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) occupied.add(`${gx}:${gy}`);
  }
  return true;
}
function buildRenderEdges(nodes, edges) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const occupied = /* @__PURE__ */ new Set();
  const out = [];
  for (const edge of edges) {
    const a = byId.get(edge.source);
    const b = byId.get(edge.target);
    if (!a || !b) continue;
    const start = borderToward(a, b, 0);
    const end = borderToward(b, a, ARROW_INSET);
    const condition = typeof edge.condition === "string" ? edge.condition.trim() : "";
    let label = null;
    let lx = 0;
    let ly = 0;
    if (condition.length > 0) {
      const cx = (start.x + end.x) / 2;
      const cy = (start.y + end.y) / 2;
      if (claimLabelSlot(occupied, cx, cy, condition)) {
        label = clip(condition, CONDITION_MAX);
        lx = cx;
        ly = cy;
      }
    }
    out.push({ key: `${edge.source}\0${edge.target}`, x1: start.x, y1: start.y, x2: end.x, y2: end.y, label, lx, ly });
  }
  return out;
}
function projectionByNode(rows) {
  const map = /* @__PURE__ */ new Map();
  if (!Array.isArray(rows)) return map;
  for (const row of rows) {
    if (!row || typeof row.node_id !== "string" || row.node_id.length === 0) continue;
    const previous = map.get(row.node_id);
    if (!previous) {
      map.set(row.node_id, row);
      continue;
    }
    const nextSeen = row.seen_at ?? "";
    const bestSeen = previous.seen_at ?? "";
    if (nextSeen >= bestSeen) map.set(row.node_id, row);
  }
  return map;
}
function GraphCanvas(props) {
  const {
    graph,
    projection,
    selectedId,
    onSelectNode,
    emptyReason,
    activity,
    zoom = "fit",
    onScale,
    t,
    fill = false,
    direction = "down"
  } = props;
  const layout = useMemo(() => {
    if (!graph) return null;
    const normalized = normalizeGraph(graph);
    const result2 = placeGraph(normalized, direction);
    if (result2.nodes.length === 0) return null;
    return { normalized, result: result2 };
  }, [graph, direction]);
  const projectionRows = useMemo(() => projectionByNode(projection), [projection]);
  const edges = useMemo(
    () => layout ? buildRenderEdges(layout.result.nodes, layout.normalized.edges) : [],
    [layout]
  );
  const [focusedId, setFocusedId] = useState(null);
  const box = useRef(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [view, setView] = useState(null);
  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setView({
      left: el.scrollLeft,
      top: el.scrollTop,
      width: el.clientWidth,
      height: el.clientHeight,
      scrollWidth: el.scrollWidth,
      scrollHeight: el.scrollHeight
    });
  }, []);
  const drawn = layout !== null;
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return void 0;
    const observer = new ResizeObserver((entries) => {
      setBoxWidth(entries[0]?.contentRect.width ?? 0);
      measure();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [drawn, measure]);
  const scale = layout ? canvasScale(zoom, boxWidth, layout.result.width) : 1;
  useEffect(() => {
    onScale?.(scale);
  }, [scale, onScale]);
  useEffect(() => {
    measure();
  }, [scale, layout, measure]);
  const markerId = `hermes-graph-arrow-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  if (!layout) {
    return /* @__PURE__ */ jsx("div", { style: WRAP, children: /* @__PURE__ */ jsx("div", { style: EMPTY_TEXT, children: emptyReason && emptyReason.trim().length > 0 ? emptyReason : t("graphCanvas.empty") }) });
  }
  const { result } = layout;
  const select = (id) => {
    onSelectNode?.(id);
  };
  const onKeyDown = (event, id) => {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      select(id);
    }
  };
  const map = view ? minimap(view, MINIMAP_BOX) : null;
  return /* @__PURE__ */ jsxs("div", { style: fill ? { position: "relative", flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column" } : { position: "relative" }, children: [
    /* @__PURE__ */ jsxs(
      "div",
      {
        style: fill ? { ...WRAP, flex: "1 1 auto", minHeight: 0 } : WRAP,
        ref: box,
        "data-canvas-scale": scale.toFixed(2),
        onScroll: measure,
        children: [
          result.cyclic ? /* @__PURE__ */ jsx("div", { style: BADGE, children: "Cycle detected — one back edge is broken to place every node; this graph is not valid yet." }) : null,
          /* @__PURE__ */ jsxs(
            "svg",
            {
              viewBox: `0 0 ${result.width} ${result.height}`,
              preserveAspectRatio: "xMidYMin meet",
              role: "group",
              "aria-label": t("graphCanvas.aria", { count: result.nodes.length }),
              width: Math.round(result.width * scale),
              height: Math.round(result.height * scale),
              style: { display: "block", flex: "none", margin: "0 auto" },
              children: [
                /* @__PURE__ */ jsxs("defs", { children: [
                  /* @__PURE__ */ jsx("style", { children: `@keyframes hermes-graph-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.25 } }
            .hermes-graph-live { animation: hermes-graph-pulse 1.6s ease-in-out infinite }
            @media (prefers-reduced-motion: reduce) { .hermes-graph-live { animation: none } }` }),
                  /* @__PURE__ */ jsx(
                    "marker",
                    {
                      id: markerId,
                      viewBox: `0 0 ${ARROW} 6`,
                      markerWidth: ARROW,
                      markerHeight: 6,
                      refX: ARROW,
                      refY: 3,
                      orient: "auto-start-reverse",
                      markerUnits: "userSpaceOnUse",
                      children: /* @__PURE__ */ jsx("path", { d: `M0,0 L${ARROW},3 L0,6 Z`, style: { fill: EDGE_STROKE } })
                    }
                  )
                ] }),
                /* @__PURE__ */ jsx("g", { children: edges.map((edge) => /* @__PURE__ */ jsx(
                  "line",
                  {
                    x1: edge.x1,
                    y1: edge.y1,
                    x2: edge.x2,
                    y2: edge.y2,
                    style: { stroke: EDGE_STROKE },
                    strokeWidth: 1.2,
                    markerEnd: `url(#${markerId})`
                  },
                  edge.key
                )) }),
                /* @__PURE__ */ jsx("g", { children: edges.map((edge) => {
                  if (edge.label === null) return null;
                  const width = edge.label.length * CHAR_W + 6;
                  return /* @__PURE__ */ jsxs("g", { children: [
                    /* @__PURE__ */ jsx(
                      "rect",
                      {
                        x: edge.lx - width / 2,
                        y: edge.ly - 6,
                        width,
                        height: 12,
                        rx: 3,
                        style: { fill: LABEL_FILL }
                      }
                    ),
                    /* @__PURE__ */ jsx(
                      "text",
                      {
                        x: edge.lx,
                        y: edge.ly + 3,
                        textAnchor: "middle",
                        fill: "currentColor",
                        style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.85 },
                        children: edge.label
                      }
                    )
                  ] }, `label-${edge.key}`);
                }) }),
                /* @__PURE__ */ jsx("g", { children: result.nodes.map((node) => {
                  const row = projectionRows.get(node.id);
                  const color = stateColor(row?.derived_state);
                  const doing = activity?.[node.id] ?? null;
                  const isSelected = selectedId != null && selectedId === node.id;
                  const isFocused = focusedId === node.id && !isSelected;
                  const left = node.x - NODE_W / 2;
                  const top = node.y - NODE_H / 2;
                  const title = clip(node.title ?? node.id, TITLE_MAX);
                  const typeText = clip(node.type, CHIP_MAX);
                  const chipWidth = Math.min(NODE_W - 24, typeText.length * CHAR_W + 12);
                  const agentText = node.assignee ? clip(`@${node.assignee}`, Math.max(0, Math.floor((NODE_W - 30 - chipWidth) / CHAR_W) - 2)) : "";
                  const agentWidth = agentText.length > 1 ? agentText.length * CHAR_W + 12 : 0;
                  const stateParts = row ? [
                    row.derived_state ?? null,
                    row.lease_state ? t("graphCanvas.lease", { lease: row.lease_state }) : null
                  ].filter((part) => typeof part === "string" && part.length > 0) : [];
                  const stateText = clip(stateParts.join("  ·  "), STATE_MAX);
                  const lineText = doing ? clip(doing.text, LINE_MAX) : stateText;
                  const lineColor = doing && doing.tone !== "plain" ? TONE_COLORS[doing.tone] : color;
                  const describe = [
                    node.title ?? node.id,
                    t("graphCanvas.type", { type: node.type }),
                    node.assignee ? t("graphCanvas.agent", { agent: node.assignee }) : null,
                    row?.derived_state ? t("graphCanvas.state", { state: row.derived_state }) : null,
                    row?.lease_state && !doing ? t("graphCanvas.lease", { lease: row.lease_state }) : null,
                    doing ? doing.text : null,
                    isSelected ? t("graphCanvas.selected") : null
                  ].filter((part) => typeof part === "string" && part.length > 0).join(", ");
                  return /* @__PURE__ */ jsxs(
                    "g",
                    {
                      tabIndex: 0,
                      role: "button",
                      "aria-label": describe,
                      "aria-pressed": isSelected,
                      onClick: () => select(node.id),
                      onKeyDown: (event) => onKeyDown(event, node.id),
                      onFocus: () => setFocusedId(node.id),
                      onBlur: () => setFocusedId((current) => current === node.id ? null : current),
                      style: { cursor: "pointer", outline: "none" },
                      children: [
                        isFocused ? /* @__PURE__ */ jsx(
                          "rect",
                          {
                            x: left - 4,
                            y: top - 4,
                            width: NODE_W + 8,
                            height: NODE_H + 8,
                            rx: 9,
                            fill: "none",
                            style: { stroke: ACCENT },
                            strokeWidth: 1.5,
                            strokeDasharray: "3 3",
                            opacity: 0.8
                          }
                        ) : null,
                        /* @__PURE__ */ jsx(
                          "rect",
                          {
                            x: left,
                            y: top,
                            width: NODE_W,
                            height: NODE_H,
                            rx: 6,
                            style: { fill: isSelected ? NODE_FILL_SELECTED : NODE_FILL, stroke: isSelected ? ACCENT : C.stroke },
                            strokeWidth: isSelected ? 2 : 1
                          }
                        ),
                        /* @__PURE__ */ jsx(
                          "rect",
                          {
                            x: left + 1.5,
                            y: top + 7,
                            width: 3,
                            height: NODE_H - 14,
                            rx: 1.5,
                            style: { fill: row?.derived_state ? color : C.stroke }
                          }
                        ),
                        /* @__PURE__ */ jsx(
                          "text",
                          {
                            x: left + 13,
                            y: top + 20,
                            fill: "currentColor",
                            style: { fontSize: 11.5, fontWeight: 600 },
                            children: title
                          }
                        ),
                        /* @__PURE__ */ jsx(
                          "rect",
                          {
                            x: left + 13,
                            y: top + 28,
                            width: chipWidth,
                            height: 14,
                            rx: 4,
                            style: { fill: CHIP_FILL, stroke: CHIP_STROKE },
                            strokeWidth: 0.8
                          }
                        ),
                        /* @__PURE__ */ jsx(
                          "text",
                          {
                            x: left + 13 + chipWidth / 2,
                            y: top + 38,
                            textAnchor: "middle",
                            fill: "currentColor",
                            style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.8 },
                            children: typeText
                          }
                        ),
                        agentWidth > 0 ? /* @__PURE__ */ jsxs("g", { children: [
                          /* @__PURE__ */ jsx(
                            "rect",
                            {
                              x: left + 17 + chipWidth,
                              y: top + 28,
                              width: agentWidth,
                              height: 14,
                              rx: 7,
                              style: { fill: soft(C.primary, 10), stroke: soft(C.primary, 35) },
                              strokeWidth: 0.8
                            }
                          ),
                          /* @__PURE__ */ jsx(
                            "text",
                            {
                              x: left + 17 + chipWidth + agentWidth / 2,
                              y: top + 38,
                              textAnchor: "middle",
                              fill: "currentColor",
                              style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.9 },
                              children: agentText
                            }
                          )
                        ] }) : null,
                        lineText.length > 0 ? /* @__PURE__ */ jsxs("g", { children: [
                          /* @__PURE__ */ jsx(
                            "circle",
                            {
                              cx: left + 17,
                              cy: top + 59,
                              r: 3.5,
                              style: { fill: lineColor },
                              className: doing?.live ? "hermes-graph-live" : void 0
                            }
                          ),
                          /* @__PURE__ */ jsx(
                            "text",
                            {
                              x: left + 25,
                              y: top + 62,
                              fill: "currentColor",
                              style: { fontSize: SMALL_FONT + 0.5, fontFamily: MONO, opacity: 0.85 },
                              children: lineText
                            }
                          )
                        ] }) : null
                      ]
                    },
                    node.id
                  );
                }) })
              ]
            }
          )
        ]
      }
    ),
    map && // The whole plan small, with a frame around what is visible; a click there brings that part into view.
    /* @__PURE__ */ jsxs(
      "div",
      {
        "data-minimap": true,
        role: "img",
        "aria-label": t("minimap.label"),
        title: t("minimap.hint"),
        onPointerDown: (event) => {
          const el = box.current;
          if (!el || !view) return;
          const r = event.currentTarget.getBoundingClientRect();
          const to = minimapScroll(map, view, { x: event.clientX - r.left - MINIMAP_PAD, y: event.clientY - r.top - MINIMAP_PAD });
          el.scrollTo({ left: to.left, top: to.top });
        },
        style: {
          position: "absolute",
          right: 10,
          bottom: 10,
          padding: MINIMAP_PAD,
          cursor: "pointer",
          width: map.width,
          height: map.height,
          boxSizing: "content-box",
          background: C.elevated,
          border: `1px solid ${C.stroke}`,
          borderRadius: 6,
          opacity: 0.95
        },
        children: [
          /* @__PURE__ */ jsx(
            "svg",
            {
              width: map.width,
              height: map.height,
              viewBox: `0 0 ${result.width} ${result.height}`,
              preserveAspectRatio: "none",
              style: { display: "block" },
              children: result.nodes.map((node) => /* @__PURE__ */ jsx(
                "rect",
                {
                  x: node.x - NODE_W / 2,
                  y: node.y - NODE_H / 2,
                  width: NODE_W,
                  height: NODE_H,
                  rx: 10,
                  style: { fill: stateColor(projectionRows.get(node.id)?.derived_state), opacity: 0.55 }
                },
                node.id
              ))
            }
          ),
          /* @__PURE__ */ jsx("div", { style: {
            position: "absolute",
            left: MINIMAP_PAD + map.frame.x,
            top: MINIMAP_PAD + map.frame.y,
            width: map.frame.width,
            height: map.frame.height,
            boxSizing: "border-box",
            border: `1.5px solid ${ACCENT}`,
            borderRadius: 3,
            pointerEvents: "none"
          } })
        ]
      }
    )
  ] });
}

// src/i18n.ts
var en = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Workflows, live state and Needs Attention over the Hermes board.",
  "pane.reload": "Reload",
  "action.pauseFinished": "This plan is {status}: there is nothing left in it to pause",
  "direction.label": "Flow {arrow}",
  "direction.toRight": "The plan flows top to bottom — show it left to right",
  "direction.toDown": "The plan flows left to right — show it top to bottom",
  "retry.what": "Hermes stopped trying card {task} after repeated failures. Trying again resets its failure counter, so the dispatcher gives it new attempts.",
  "retry.ack": "I understand this unblocks card {task} so step {node} is tried again; it counts against this plan’s recovery budget.",
  "replay.boardGap": "The board’s attempts could not be read ({gap}); this shows this plugin’s log only.",
  "view.col.started": "Started",
  "view.col.duration": "Took",
  "view.stillRunning": "still running",
  "view.timesBasis": "Started and Took come from the board: the card’s first claim to its completion, retries included. A step without a card has none.",
  "backup.button": "Back up now",
  "backup.hint": "Copy the plugin’s database into its backups folder now",
  "backup.ack": "I understand this copies the plugin’s database into backups/ under {dir}; the newest five copies are kept. Restoring is a file copy with the gateway stopped (README).",
  "view.group": "Show the plan as",
  "view.graph": "Graph",
  "view.list": "List",
  "view.count": "{n} {state}",
  "view.noWork": "No work steps in this plan.",
  "view.notStarted": "not started",
  "view.unassigned": "not assigned",
  "view.col.step": "Step",
  "view.col.kind": "Kind",
  "view.col.bot": "Bot",
  "view.col.state": "State",
  "view.col.card": "Card",
  "action.template": "Save as template",
  "template.saveHint": "Keep this plan’s graph as a template for new workflows",
  "template.saveWhat": "Keeps the current revision’s graph — no cards, no autonomy, no project — as a file in the plugin’s data folder.",
  "template.name": "Template name",
  "template.description": "What it is for (optional)",
  "template.nameRequired": "Name the template first",
  "template.ack.save": "I understand this saves the plan’s graph as the template “{name}” (a file in the plugin’s data folder).",
  "template.pick": "Start from a template",
  "template.none": "— none: write the graph yourself —",
  "template.builtin": "{name} (built in)",
  "template.noDescription": "No description.",
  "template.delete": "Delete this template",
  "template.ack.delete": "I understand this deletes the template “{name}” for good; plans made from it stay as they are.",
  "first.title": "First steps",
  "first.count": "{done} of {of} in place",
  "first.intro": "What the orchestrator needs before it can plan and build — read from this bot, nothing to fill in twice. The arrow marks what is next.",
  "first.allDone": "Everything is in place. Pick a plan above, or create a project and let it be planned.",
  "first.kind.recommended": "recommended",
  "first.kind.optional": "optional",
  "first.backend.title": "The orchestrator backend answers",
  "first.backend.done": "This bot runs the backend; reads and writes go there.",
  "first.backend.open": "Not reachable from here. Install the plugin into this bot (README) and restart its gateway once.",
  "first.backend.unknown": "—",
  "first.bot.title": "One bot is the orchestrator",
  "first.bot.done": "Chosen: the tab talks to that bot from every chat.",
  "first.bot.open": "Not chosen: the tab follows whichever bot’s chat is in focus. Choose one under Settings.",
  "first.bot.unknown": "Can be judged once the backend answers.",
  "first.bot.go": "Choose the bot",
  "first.board.title": "A Kanban board exists",
  "first.board.done": "Hermes reports a board the work can go to.",
  "first.board.open": "No board yet: run hermes kanban init (or hermes kanban boards create <name>) once.",
  "first.board.unknown": "Can be judged once the backend answers.",
  "first.agents.title": "Bots that can do the work",
  "first.agents.done": "Hermes reports bots that tasks can be assigned to.",
  "first.agents.open": "No bot reported: create one with hermes profile create <name>.",
  "first.agents.unknown": "Can be judged once the backend answers.",
  "first.autonomy.title": "How much it may do on its own",
  "first.autonomy.done": "Set by you under Settings.",
  "first.autonomy.open": "Still the built-in Manual: every start needs your click. Change it under Settings if you want more.",
  "first.autonomy.unknown": "Can be judged once the backend answers.",
  "first.autonomy.go": "Open Settings",
  "first.project.title": "Your first project",
  "first.project.done": "A project exists.",
  "first.project.open": "Name it and describe what should be built, in a sentence or two.",
  "first.project.unknown": "Can be judged once the backend answers.",
  "first.project.go": "Create a project",
  "first.plan.title": "A plan for it",
  "first.plan.done": "A plan exists — pick it above to see and start it.",
  "first.plan.open": "Press Plan & build on the project, or switch on “Plan automatically” in Settings before creating it.",
  "first.plan.unknown": "Can be judged once the backend answers.",
  "first.plan.go": "To the projects",
  "replay.start": "Replay",
  "replay.stop": "Live view",
  "replay.hint": "Step through the node states as the event log recorded them — nothing is run again",
  "replay.loading": "Reading this plan’s event log …",
  "replay.failed": "The event log could not be read: {error}",
  "replay.empty": "Nothing recorded a step of this plan changing yet — neither this plugin’s log nor the board.",
  "replay.back": "One step back",
  "replay.forward": "One step forward",
  "replay.play": "Play",
  "replay.pause": "Pause",
  "replay.scrubber": "Position in the plan’s history",
  "replay.step": "step {n} of {of} · {time} · {type} → {node}: {state}",
  "replay.note": "A look back at what was recorded — this plugin’s log and every attempt the board kept (board.attempt.*); nothing is executed again, and nothing unrecorded is filled in.",
  "revisions.button": "rev {n} ▾",
  "revisions.hint": "The plan’s revisions: why each was stored, what changed, which existing cards it touches",
  "revisions.title": "Revisions of this plan ({total})",
  "revisions.rev": "revision {n}",
  "revisions.nodes": "nodes",
  "revisions.first": "The first revision: the plan as it was first stored.",
  "revisions.same": "Same nodes and edges as the revision before.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "changed: {name} ({fields})",
  "revisions.edges": "edges +{added} / −{removed}",
  "revisions.impact": "Touches nodes that already have a card: {list}. A revision never changes a card — it stays as it was made.",
  "zoom.fullscreen": "Fullscreen",
  "zoom.fullscreenExit": "Exit fullscreen",
  "zoom.fullscreenHint": "Show only the plan, on the whole screen (Esc leaves)",
  "zoom.fullscreenExitHint": "Back to the studio (Esc does the same)",
  "zoom.fullscreenUnavailable": "This window does not allow fullscreen",
  "zoom.fullscreenFailed": "Fullscreen was refused: {error}",
  "minimap.label": "Overview of the whole plan; the frame is what you see",
  "minimap.hint": "Click to bring that part of the plan into view",
  "settings.key.allowed_agents.label": "Allowed agents",
  "settings.key.allowed_agents.summary": "Which of Hermes’ bots the orchestrator may give work to. None ticked: every bot Hermes has. Checked on the server wherever work gets an assignee — a stored plan, an agent choice, each new card — and named in the planner’s brief.",
  "settings.agents.all": "every bot",
  "settings.agents.hint": "Tick the bots that may get work. None ticked means every bot Hermes has.",
  "settings.agents.one": "Allow {name}",
  "settings.agents.unknown": "not among the bots Hermes reports now",
  "settings.agents.noneRead": "No bot list could be read right now; the current choice is kept.",
  "diag.title": "Diagnostics",
  "diag.save": "Save diagnostics",
  "diag.saveHint": "Save a support file: versions, sizes, probes and the last problems — no plans, prompts or keys",
  "diag.loading": "Reading the diagnostics …",
  "diag.what": "What a support case needs, read from this bot: versions, how big the data is, every capability probe and the last problems the event log recorded.",
  "diag.versions": "{plugin} · schema {schema} · Hermes {hermes}",
  "diag.size": "{mb} MB in {dir}",
  "diag.probes": "probes: {ok} ok, {other} not ok",
  "diag.noProblems": "No problem in the last 2000 events.",
  "diag.noBackups": "No backup yet — one is made when an update changes the database, or now with “Back up now”.",
  "diag.backups": "{count} backup(s) kept (before migrations and on request), the newest: {newest} (in backups/ next to the database).",
  "diag.problems": "{count} problem(s) in the last 2000 events — the newest:",
  "diag.saved": "Offered as {file}.",
  "diag.note": "Not in the file: plans, prompts, task bodies, comments, payloads, tickets and keys; your home folder is written as ~. A problem’s reason can name a plan or a card by its title — read it before you share the file.",
  "emergency.button": "Emergency stop",
  "emergency.resumeButton": "Resume after the stop",
  "emergency.hint": "Pause every open plan at once — our next steps only; Hermes keeps dispatching what is ready",
  "emergency.title": "Emergency stop",
  "emergency.scope": "This stops the orchestrator from creating or changing Kanban work for every open plan at once. It does not stop Hermes’ dispatcher from starting cards that are already ready, and workers that are running finish their current turn — to stop one now, open its session from the node inspector and stop it there.",
  "emergency.ack.stop": "I understand this pauses all {count} open plan(s) now, and that ready cards and running workers are not stopped by it.",
  "emergency.ack.resume": "I understand this resumes the {count} plan(s) the emergency stop paused, each to the status it had; plans I paused myself stay paused.",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "Workflow",
  "tab.board": "Board & import",
  "tab.agents": "Agents",
  "tab.sessions": "Sessions",
  "tab.attention": "Needs Attention ({count})",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "backend reachable",
  "badge.backend.unreachable": "backend unreachable",
  "badge.backend.mismatch": "pane/backend version mismatch",
  "badge.live": "live",
  "badge.stale": "stale",
  "badge.pending": "no read yet",
  "badge.plain": "read",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "Workflows",
  "graph.graph": "Graph",
  "graph.events": "Live event log",
  "graph.noWorkflow": "No workflow yet — a plan has to be created before a graph can be drawn.",
  "graph.selectWorkflow": "Select a workflow",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "Node inspector",
  "inspector.noNode": "No node selected. Click a node in the graph to see what it is doing.",
  "inspector.assignee": "Assignee",
  "inspector.status": "Status",
  "inspector.lease": "Lease",
  "inspector.dependencies": "Dependencies",
  "inspector.nextStep": "Next step",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Kanban board (read-only)",
  "board.importPreview": "Import preview",
  "board.empty": "No Kanban board is readable on this host.",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "Agent registry",
  "agents.count": "{count} agents",
  "agents.empty": "No agent is configured for this orchestrator yet.",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "Live sessions — host session.active_list",
  "sessions.stored": "Stored sessions — host session.list",
  "sessions.seen": "Sessions seen in our own log",
  "sessions.rows": "{count} rows",
  "sessions.empty": "No session has been observed yet.",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "Needs Attention",
  "attention.empty": "Nothing needs a person right now.",
  "attention.open": "Open",
  "attention.resolved": "Resolved",
  "attention.reply": "Reply",
  "attention.sendReply": "Send reply",
  "attention.limits": "What this list cannot say",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "Pause",
  "control.resume": "Resume",
  "control.paused": "paused",
  "control.running": "running",
  "control.ack": "I have read what this does",
  "control.cancel": "Cancel",
  "control.noWorkflow": "No workflow selected — pause is per workflow.",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "Loading…",
  "state.empty": "Nothing to show.",
  "state.error": "Read failed — {error}",
  "state.noSelection": "Nothing selected.",
  "state.retry": "Try again",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "Environment",
  "host.viewport": "Window",
  "host.statusbar": "Status bar",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "Autonomy",
  "policy.current": "autonomy in force (re-read): {mode}",
  "policy.noWorkflow": "no workflow selected — autonomy is per workflow",
  "policy.noChange": "pick a mode other than the one in force; sending the same mode would only write an audit row",
  "policy.send": "Send policy_set ({mode})",
  "policy.ack": "I understand this changes what {plugin} may do without asking me again: from “{from}” to “{to}”. It cannot grant permissions Hermes itself withholds, and it never lets an agent raise its own autonomy.",
  "policy.mode.manual": "Manual — ask before every step",
  "policy.mode.assisted": "Assisted — act, then report so I can veto",
  "policy.mode.autonomous": "Autonomous — act within the limits above",
  "policy.mode.unattended": "Unattended — only the scheduled advisor, no edits",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "New workflow",
  "create.cancel": "Cancel",
  "create.key": "Key (unique, used to find the workflow again)",
  "create.title": "Title (optional)",
  "create.graph": "Plan as JSON — nodes and edges",
  "create.noKey": "a key is required: it is how this workflow is found again",
  "create.send": "Send define_workflow",
  "create.ack": "I understand this stores a plan in this plugin’s own database. It creates no Kanban task, starts no agent and touches no repository — creating the tasks is a separate, separately confirmed step.",
  "create.invalid": "The plan was not sent: {error}",
  "create.none": "No workflow exists in this plugin’s own database yet. Nothing here is faked: the graph, the inspector and the validation report stay empty until a revision is stored.",
  "create.close": "Close",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "Send import_board",
  "import.ack": "I understand this adopts the board I am looking at as a workflow of this plugin. It reads that board read-only and writes only our own rows — it creates, edits and reassigns no Kanban task, and it starts nothing.",
  "import.blocked": "the preview has validator errors, so importing would store a plan that cannot start: fix the board or pick another one",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "Write · assign_agent",
  "assign.send": "Send assign_agent",
  "assign.ack": "I understand this records “{agent}” as the agent for node “{node}”. It writes our own row only — no Kanban task is created, nothing is started, and no permission is granted.",
  "assign.pick": "pick a profile from the list above: the backend counts that pick as the user choice, and without it there is no evidence of a choice",
  "assign.bound": "this node is already bound to a Kanban task; Hermes has no re-assign tool, so the assignee was fixed at creation",
  "assign.same": "that is already this node’s assignee",
  "assign.noOptions": "no assignee option has been read: /agents has not answered yet, or this host has no profiles",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "Projects",
  "project.none": "No project yet. A project is your filing system: it holds plans, and deleting it deletes none of them.",
  "project.new": "New project",
  "project.more": "More …",
  "project.moreFor": "More actions for “{name}”",
  "project.export": "Export",
  "project.exportHint": "Save this project as a file: its plans with every revision and its settings — no Kanban cards, no autonomy",
  "project.exported": "Offered as {file} — the plans with every revision; no Kanban bindings, no autonomy.",
  "project.exportFailed": "Export failed: {error}",
  "project.duplicate": "Duplicate",
  "project.copyName": "{name} (copy)",
  "project.ack.duplicate": "I understand this creates a new project “{to}” with copies of the {count} plan(s) of “{name}”; the copies start as drafts in Manual, without Kanban cards.",
  "project.import": "Import",
  "project.importPick": "Import a project from an export file",
  "project.importPreview": "{plans} plan(s) with {revisions} revision(s) from {file}",
  "project.importLeavesOut": "Never carried by a file: Kanban cards (an imported plan starts unbound), autonomy (every plan starts in Manual), events, Needs Attention items and planning runs.",
  "project.importInvalid": "This file cannot be imported: {reason}",
  "project.ack.import": "I understand this creates project “{to}” with {plans} plan(s) from this file; they start as drafts in Manual, without Kanban cards.",
  "project.importClose": "Close",
  "project.search": "Search projects",
  "project.searchPlaceholder": "Search by name, goal or id",
  "project.searchCount": "{shown} of {total}",
  "project.searchNone": "No project matches “{query}”.",
  "project.name": "Name",
  "project.goal": "What should be built? (a sentence or two is enough; the planner reads it)",
  "project.ack.createAndPlan": "I understand this opens a project in this plugin’s own database and — because “Plan automatically” is on in Settings — immediately starts a Hermes agent session that plans it on my configured model, which may cost tokens.",
  "skew.backendBehind": "Updated, but not active yet: this pane is v{pane}, while the gateway still runs backend v{backend}. Restart the gateway (`hermes gateway restart`) and reload this tab; until then, anything newer than v{backend} — settings, planning, project progress — is unavailable or shown as unknown.",
  "skew.paneBehind": "This pane (v{pane}) is older than the backend the gateway runs (v{backend}). Reload this tab so the app picks up the installed pane.",
  "scope.profile": "profile: {profile}",
  "scope.profileHint": "The orchestrator follows the chat in focus: everything it reads, writes and starts — projects, plans, planning agents — belongs to this profile. Focus a chat of another profile to work there.",
  "badge.backend.notHere": "not set up in this profile",
  "notHere.title": "Not set up in profile “{profile}”",
  "notHere.body": "This pane belongs to Hermes Desktop and shows up in every profile, but the orchestrator itself — its data, its tools, its backend — is set up per profile. The chat in focus belongs to profile “{profile}”, and no orchestrator backend answers there: it is not installed in that profile, or not enabled. So nothing is read here, and nothing can be written into another profile by mistake.",
  "notHere.switch": "Either focus a chat of a profile where it is set up — the pane follows it at once —",
  "notHere.install": "To set it up in “{profile}”, run these two lines in the plugin’s folder and restart the gateway once:",
  "progress.unknown": "Progress unknown: the backend running in the gateway does not report it yet (see the notice above).",
  "control.pauseNoWorkflow": "pause: no workflow selected",
  "control.statusReread": "workflow status (re-read): {status}",
  "control.alreadyPaused": "this workflow is already paused",
  "control.alreadyRunning": "this workflow is not paused",
  "confirm.sending": "sending…",
  "confirm.tickFirst": "tick the line above first",
  "log.pause": "Hold",
  "log.pauseHint": "Stop reading new events until you go live again",
  "log.resume": "Go live",
  "log.resumeHint": "Read new events again",
  "status.readFailed": "Status read failed — {error}",
  "pane.intro": "Plan and follow work that several agents do together. A project holds plans; a plan is a workflow graph whose task nodes become Kanban tasks. Every write here — creating a project or a task, handing work over, answering a Needs Attention item, pausing, resuming, finishing, changing a setting, starting a planning agent — needs a ticked line that says what it does. Nothing is dispatched behind your back: Hermes’ own dispatcher decides when a task runs. The badges above say where each view reads from.",
  "send.verb": "Send {verb}",
  "write.title": "Write · {verb}",
  "row.transport": "transport",
  "row.policy": "policy",
  "row.tasks": "task(s)",
  "row.kanban": "kanban",
  "row.contentHash": "content hash",
  "row.board": "board",
  "row.bindings": "bindings",
  "row.projectionRows": "projection rows",
  "row.id": "id",
  "row.type": "type",
  "row.assignee": "assignee",
  "row.retries": "retries",
  "row.prompt": "prompt",
  "row.boundTask": "bound task",
  "row.derivedState": "derived state",
  "row.kanbanStatus": "kanban status",
  "row.lease": "lease",
  "row.basis": "basis",
  "row.seenAt": "seen at",
  "row.targetTask": "target task",
  "row.focusedSession": "focused session",
  "row.focusedProfile": "focused profile",
  "row.activeSession": "active session",
  "row.gatewaySocket": "gateway socket",
  "row.busy": "busy",
  "row.profile": "profile",
  "row.model": "model",
  "row.cwd": "cwd",
  "row.viewport": "viewport",
  "row.workflow": "workflow",
  "row.nodeTask": "node / task",
  "row.problem": "problem",
  "row.observedCause": "observed cause",
  "row.tried": "tried",
  "row.options": "options",
  "row.recommendation": "recommendation",
  "row.modeContext": "mode context",
  "row.created": "created",
  "row.taskNow": "task now",
  "row.pauseMeans": "pause means",
  "row.replyDoor": "reply door",
  "col.node": "node",
  "col.rule": "rule",
  "col.finding": "finding",
  "col.taskCreated": "task created",
  "col.assignee": "assignee",
  "col.status": "status",
  "col.type": "type",
  "col.nodeTask": "node / task",
  "col.source": "source",
  "col.at": "at",
  "col.agent": "agent",
  "col.profile": "profile",
  "col.onBoard": "on board",
  "col.gateway": "gateway",
  "col.model": "model",
  "col.skills": "skills",
  "col.task": "task",
  "col.lease": "lease",
  "col.fails": "fails",
  "col.session": "session",
  "col.messages": "msgs",
  "col.lastActive": "last active",
  "col.title": "title",
  "col.started": "started",
  "col.host": "host",
  "col.events": "events",
  "col.last": "last",
  "value.yes": "yes",
  "value.no": "no",
  "value.unknown": "unknown",
  "value.untitled": "(untitled)",
  "value.notBound": "— (not bound)",
  "value.policyDefault": "policy default",
  "value.noBinding": "— (no binding)",
  "value.neverObserved": "— (never observed)",
  "value.noneFocused": "— (none focused)",
  "value.freshDraft": "— (fresh draft)",
  "value.detached": "— (detached)",
  "value.narrow": "narrow",
  "value.nothingObserved": "— (nothing observed was recorded)",
  "value.nothingRecorded": "— (nothing recorded)",
  "value.noneOffered": "— (none offered)",
  "call.noReply": "No reply arrived, so this page cannot say whether anything was written. Nothing is claimed below; reload and read the state itself. Pressing again is safe — {handoff} and {create} answer a repeat with “already performed” — but that is the backend’s guarantee, not evidence from this pane.",
  "call.limitBreached": "limit breached: {limit}",
  "call.dismiss": "Dismiss answer",
  "call.details": "Details",
  "call.lessDetails": "Fewer details",
  "call.dismissNote": "hides this reply only — it does not send anything again or change what happened",
  "graph.validationHead": "Validation of the stored revision",
  "graph.gapNoProjection": "no projection rows: the state of these nodes has never been observed for this workflow",
  "log.empty": "No events since cursor {cursor}. This log is our own append-only table — an empty tail means nothing happened, not that the feed is broken.",
  "log.window": "Showing the last {shown} rows of a window of {window}. The cursor is a position in the log, not a timestamp.",
  "agents.sources": "Profiles come from {source}; board presence from the assignees seen on tasks. Distributed mode: {distributed}.",
  "agents.default": "default",
  "agents.seenOnTasks": "seen on tasks",
  "agents.neverAssigned": "never assigned",
  "agents.gatewayRunning": "running",
  "agents.gatewayStopped": "stopped",
  "board.importPreviewTitle": "Import preview — what these tasks would become",
  "board.previewNodes": "{count} nodes",
  "board.previewFindings": "{errors} errors · {warnings} warnings",
  "inspector.relatedEvents": "Recent events naming this node",
  "inspector.nothingSelected": "Nothing selected. The inspector shows only what the stored revision and the projection actually contain — a node with no binding and no projection row says so instead of guessing.",
  "task.notTaskNode": "{type} is not a task node (task, review and recovery are), so this node never becomes a Kanban task.",
  "task.alreadyBound": "This node is already bound to task {task}, so there is nothing to create.",
  "task.agentsLoading": "The agent list has not loaded yet, so there is no assignee to pick. Nothing is sent until it loads — an invented name would be refused.",
  "task.noAgents": "The agent list holds no profiles and no assignees seen on the board, so there is nobody real to pick. A task nobody owns is never created.",
  "task.pickAssignee": "Pick a profile from the list above. That pick is the person’s choice the policy asks for; without it the task is not created.",
  "task.createBlurb": "Creates one Kanban task on the board this workflow is pinned to ({workflow}). Hermes has no re-assign tool, so the assignee you pick here is fixed at creation.",
  "task.assigneeFromList": "Assignee (from the agent list)",
  "task.assigneeLoading": "Assignee (agent list not loaded yet)",
  "task.createAck": "I understand this creates a real Kanban task on the board for node “{node}”, assigned to {assignee} — fixed at creation, because Hermes cannot re-assign — and that Hermes’ dispatcher, not this plugin, decides when it runs.",
  "handoff.kind.comment": "comment",
  "handoff.kind.link": "link",
  "handoff.kind.review": "review",
  "handoff.kind.unblock": "unblock",
  "handoff.blurb.comment": "Writes a comment on the bound task. The host decides which worker sees it; this plugin does not wake a session.",
  "handoff.blurb.link": "Adds a parent→child dependency after the fact. It makes work available in an order; it does not start anything.",
  "handoff.blurb.review": "Moves the task to review. If you name a reviewer, the host reassigns the task to them — the host’s own reassignment, not ours.",
  "handoff.blurb.unblock": "The only sanctioned way out of blocked. It changes the task’s state on the board; the dispatcher still decides when it runs.",
  "handoff.controlNode": "{type} is a control-flow node; handoffs write to a Kanban task, and only task, review and recovery nodes have one.",
  "handoff.noTask": "This node has no Kanban task bound to it, so there is nothing to hand off to. Create the task first, or import the board that already has it.",
  "handoff.emptyComment": "A comment needs text — an empty comment is refused rather than posted blank.",
  "handoff.noSummary": "A review request needs a summary of what was done; without one nothing is sent.",
  "handoff.noParent": "A link needs a parent task this workflow owns. This revision records no incoming edge from a node that is bound to a Kanban task, so any parent would be a guess — nothing is offered.",
  "handoff.pickParent": "Pick which recorded parent this node should be linked under; the list holds the revision’s own edges, so the choice is between real dependencies.",
  "handoff.bodyLabel": "Text — posted verbatim as a comment on the task",
  "handoff.summaryLabel": "Summary — what was done (required for a review request)",
  "handoff.reviewerLabel": "Reviewer (optional, from the agent list)",
  "handoff.parentLabel": "Parent task (incoming edges of this node in revision {revision})",
  "handoff.unboundParents": "This node has incoming edges from {nodes}, but none of those nodes is bound to a Kanban task of this workflow, so there is nothing to link against. Create or import that parent first.",
  "handoff.targetFallback": "the task bound to {node}",
  "handoff.ack.comment": "I understand this posts the text above as a comment on Kanban task {target} — visible to whoever reads that task, and it cannot be taken back from here.",
  "handoff.ack.link": "I understand this links Kanban task {parent} as the PARENT of {target}, so the board holds {target} back until it is done — a dependency other work now waits on.",
  "handoff.ack.review": "I understand this moves Kanban task {target} to review, which is a write another profile can see.",
  "handoff.ack.reviewTo": "I understand this moves Kanban task {target} to review and reassigns it to {reviewer}, which is a write another profile can see.",
  "handoff.ack.unblock": "I understand this unblocks Kanban task {target} on the board, making it eligible for Hermes’ dispatcher.",
  "sessions.focusedMark": "(focused)",
  "sessions.thisMark": "(this)",
  "sessions.ids": "{count} session ids",
  "sessions.noIds": "No event in our log carries a session id yet. An event without one is not evidence of a session, and this pane does not infer one.",
  "attention.replyLabel": "Reply to item #{id} — posted as a comment on task {task}",
  "attention.replyEmpty": "The reply is empty — it would be refused and the item stays open, so nothing is offered.",
  "attention.replyAck": "I understand this posts the text above as a comment on Kanban task {task} and marks attention item #{id} resolved. The host — not this plugin — decides which worker reads that comment, and it appears under the host’s identity.",
  "attention.filter.open": "open",
  "attention.filter.resolved": "resolved",
  "attention.filter.dismissed": "dismissed",
  "attention.filter.all": "all",
  "attention.workflowValue": "{title} · board {board} · status {status}",
  "attention.taskNowValue": "status {status} · session {session}",
  "attention.taskGone": "The Kanban task this item pointed at is gone — {note}",
  "attention.noReplyBox": "No reply box: {note}",
  "attention.notOpen": "This item is {state}, so it is not offered a reply — the filter shows it for history.",
  "project.namePlaceholder": "Release notes",
  "project.goalPlaceholder": "Write release notes for 0.5 from the changelog",
  "define.titlePlaceholder": "Release notes bot",
  "graphCanvas.empty": "No graph exists yet — nothing has been projected for this workflow.",
  "graphCanvas.aria": "Workflow graph, {count} nodes",
  "graphCanvas.lease": "lease {lease}",
  "graphCanvas.type": "type {type}",
  "graphCanvas.state": "state {state}",
  "graphCanvas.selected": "selected",
  "studio.readyToComplete": "Every task is done, as the board reports it. Complete closes the workflow — nothing closes it on its own.",
  "studio.resizeLeft": "Resize the inspector column — drag or ← →; double-click or Enter resets",
  "studio.resizeRight": "Resize the plan column — drag or ← →; double-click or Enter resets",
  "notify.one": "The orchestrator needs you",
  "notify.many": "The orchestrator needs you ({count} new items)",
  "zoom.group": "Canvas size",
  "zoom.out": "Zoom out",
  "zoom.in": "Zoom in",
  "zoom.fit": "Fit",
  "zoom.fitHint": "Fit the plan to the column — never smaller than readable; a wider plan scrolls",
  "graphCanvas.agent": "agent {agent}",
  "worker.node.running": "running {for} · beat {beat} ago",
  "worker.node.runningStep": "running {for} · {step}",
  "worker.node.claimed": "claimed · worker starting",
  "worker.node.quiet": "no heartbeat for {quiet}",
  "worker.node.ended": "{outcome} · {ago} ago",
  "dry.title": "What would happen? — dry run",
  "dry.intro": "Shows what starting this plan would do — which tasks appear, in what order, for whom, what your click settles, where work will queue and what can go wrong — without creating anything and without calling a model.",
  "dry.run": "Show dry run",
  "dry.rerun": "Compute again",
  "dry.loading": "Computing…",
  "dry.failed": "The dry run could not be computed: {error}",
  "dry.noWrites": "A dry run writes nothing, creates no task and calls no model.",
  "dry.possible": "a start would work",
  "dry.blocked": "a start would not work yet",
  "dry.blocker.paused": "the workflow is paused",
  "dry.blocker.no_board": "no Kanban board could be resolved",
  "dry.blocker.policy": "the autonomy policy refuses even a confirmed click",
  "dry.blocker.nothing_to_create": "every task already exists or has nobody to do it",
  "dry.blocker.validator": "the plan fails check {code}",
  "dry.summary": "{create} Kanban tasks would be created ({skipped} skipped for lack of an assignee) · {steps} steps one after another · up to {parallel} at once · at most {attempts} attempts including automatic retries",
  "dry.wavesHead": "Order",
  "dry.waveCapped": " — {width} could run together, the policy allows {atOnce} at once",
  "dry.criticalPath": "Longest chain: {path}",
  "dry.agentsHead": "Who would do the work",
  "dry.col.tasks": "tasks",
  "dry.col.provider": "provider",
  "dry.col.known": "known to Hermes",
  "dry.noAgents": "No task has an assignee yet.",
  "dry.permissionsHead": "Permissions",
  "dry.you.click": "Your confirmed click is enough to start it (mode {mode}).",
  "dry.you.owed": "Even after your click this is still missing: {owed}",
  "dry.agent.may": "An agent may start these tasks on its own (mode {mode}).",
  "dry.agent.mayNot": "An agent may not start these tasks on its own (mode {mode}); a person starts them.",
  "dry.bottlenecksHead": "Where work will queue",
  "dry.bottleneck.join": "{nodes} waits for all {count} predecessors — the slowest decides",
  "dry.bottleneck.gate": "{count} of {of} tasks wait on {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: {count} could run together, the policy allows {of} at once",
  "dry.bottleneck.one_assignee": "{count} of {of} tasks go to {name}",
  "dry.noBottlenecks": "No bottleneck found.",
  "dry.risksHead": "What can go wrong",
  "dry.severity.error": "blocks",
  "dry.severity.warning": "warning",
  "dry.severity.info": "note",
  "dry.risk.unassigned": "Nobody is chosen or planned for {nodes}; these tasks would be skipped.",
  "dry.risk.unknown_assignee": "The assignee of {nodes} is not in the agent list Hermes reports.",
  "dry.risk.paused": "The workflow is paused; nothing is created until it is resumed.",
  "dry.risk.no_board": "No Kanban board could be resolved, so a start would create nothing.",
  "dry.risk.agent_may_start": "In mode {mode} an agent may start these tasks without asking you.",
  "dry.risk.no_spend_cap": "No cost or token budget is set for this workflow.",
  "dry.noRisks": "Nothing found that would go wrong.",
  "dry.spend": "Cost: Hermes gives a plugin no token or cost forecast, so this preview estimates none. Each task runs on the model configured for its assignee.",
  "dry.budget": "Declared budget: {usd} USD.",
  "progress.none": "No plan yet — use “Plan & build”, or create one in the Graph tab and link it here.",
  "progress.aria": "Project progress {percent} %",
  "progress.line": "{done} of {planned} tasks done · {active} running · {waiting} queued · {stuck} need attention · {notStarted} not started",
  "agent.failed": "Planning agent: the hand-over failed — {detail}",
  "agent.working": "Planning agent is working (session {session})",
  "agent.waiting": "Planning agent is waiting for you (session {session})",
  "agent.idle": "Planning agent finished its turn — read what it said (session {session})",
  "agent.closed": "Planning session {session} is not live (closed, or the gateway restarted); its conversation is still stored",
  "agent.open": "Open session",
  "agent.openFailed": "Could not open the session: {error}",
  "project.showPlan": "Show plan: {title} ({done}/{planned})",
  "plan.button": "Plan & build",
  "plan.send": "Send project_plan_start",
  "plan.running": "Handing the brief to a new agent session…",
  "plan.ack": "I understand this opens a new Hermes agent session in this profile and sends it the brief for “{name}”. It runs on my configured model and may cost tokens. The agent plans with the orchestrator tools; whether it may also start tasks or repair problems on its own is decided by the project’s autonomy (Settings tab), and the policy enforces it.",
  "plan.ok": "The brief went to session {session}. The agent is planning now: its plan appears under this project and in the Graph tab, and its questions appear in that session.",
  "plan.failed": "Planning did not start (step: {stage}): {error}",
  "plan.needsGoal": "add a description first: the planner needs to know what to build",
  "project.plans": "{count} plans",
  "project.archive": "Archive",
  "project.rename": "Rename",
  "project.restore": "Restore",
  "project.delete": "Delete",
  "project.close": "Close",
  "project.nameRequired": "a project needs a name",
  "project.ack.create": "I understand this opens a project in this plugin’s own database. It holds plans; it creates no Kanban task and touches no repository.",
  "project.ack.archive": "I understand this only hides “{name}” from the list. Nothing is deleted — its {count} plans stay exactly where they are.",
  "project.ack.restore": "I understand this puts “{name}” back into the list.",
  "project.ack.delete": "I understand this removes the project “{name}” from this plugin’s database, together with its project-only settings and its planning records. Its plans are NOT deleted — they are kept and merely unlinked. No Kanban task, no file, no Hermes session and no agent profile is touched.",
  "project.ack.rename": "I understand this renames the project “{name}” to “{to}”. Only its name changes; its plans, their revisions and every Kanban task stay exactly as they are.",
  "project.renameSame": "that is already the project’s name",
  "project.link": "Link plan",
  "project.unlink": "Unlink",
  "project.pickWorkflow": "plan to link",
  "project.noWorkflows": "no plan exists yet — create one in the Graph tab first, then file it here",
  "project.ack.link": "I understand this files “{plan}” under “{project}”. It changes one link row; the plan and every Kanban task stay exactly as they are.",
  "project.ack.unlink": "I understand this takes “{plan}” out of “{project}”. The plan itself is untouched — only the link goes.",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "no workflow selected — completing is per workflow",
  "complete.status": "status (re-read): {status}",
  "complete.alreadyDone": "this workflow already reads completed",
  "complete.send": "Send workflow_complete",
  "complete.ack": "I understand this marks “{name}” completed in this plugin’s own status column. Kanban stays the truth about the work: every bound card the last board read still shows unfinished is reported back as a gap, not hidden.",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}: reading…",
  "read.failed": "{label}: read failed — {error}",
  "readState.workflowDetail": "Workflow detail",
  "readState.agentRegistry": "Agent registry",
  "readState.board": "Board",
  "readState.inspector": "Inspector",
  "readState.attention": "Attention list",
  "gaps.title": "What this read cannot say",
  "gaps.more": "… {count} more",
  "gaps.none": "No gaps reported by this read.",
  "call.theRequest": "The request",
  "call.sent": "{label}: sent, waiting for the answer…",
  "call.notSatisfied": "This call did not satisfy:",
  "call.notCreated": "Not created:",
  "call.written": "written",
  "call.refused": "refused",
  "call.modePolicy": "{action} · mode says {verdict} — {reason}",
  "call.allowed": "allowed",
  "call.notAllowed": "not allowed",
  "agents.runElsewherePresent": "interface present (behaviour unmeasured)",
  "badge.readAt": "read {at}",
  "graph.selectHead": "Select a workflow above to read its head revision.",
  "agents.noneRead": "No agent could be read. The gaps below are the whole answer.",
  "board.returned": "{returned} of {total}",
  "board.noTasks": "no tasks",
  "board.noRows": "No task rows in this board. Task bodies and results are never read by this plugin, so they cannot appear here.",
  "board.readAt": "read {at}",
  "board.reread": "Re-read board",
  "graph.noBoundTasks": "no bound tasks",
  "graph.boardUnknown": "board unknown (see gaps)",
  "graph.boardMissing": "{missing} of {bound} card(s) not on the board",
  "graph.boardCards": "board: {done} of {total} done · {running} running · {blocked} blocked",
  "graph.notReadable": "Graph not readable: {error}",
  "graph.noNodes": "This revision has no nodes.",
  "inspector.selectWorkflow": "Select a workflow to inspect its nodes.",
  "option.current": "current",
  "option.select": "select…",
  "option.noAssignee": "no assignee option available",
  "option.selectAssignee": "select an assignee…",
  "option.noReviewer": "no reviewer option available",
  "option.leaveOwner": "— leave the current owner —",
  "option.noBoundParent": "no bound parent task in this revision",
  "option.selectParent": "select a parent…",
  "host.callFailed": "Host call did not complete (gateway socket: {gateway}).",
  "host.noStoredSessions": "Host returned no stored sessions.",
  "sessions.logFailed": "Session log read failed — {error}",
  "sessions.noneLive": "No live sessions in this gateway process (gateway socket: {gateway}).",
  "sessions.notIdle": "{count} not idle",
  "sessions.push": "push: sessions.changed ×{count}",
  "sessions.rereadHost": "Re-read host sessions",
  "sessions.rereadLog": "Re-read log",
  "inspector.reread": "Re-read inspector",
  "graph.rereadRevision": "Re-read revision",
  "agents.rereadRegistry": "Re-read registry",
  "attention.reread": "Re-read",
  "attention.totals": "open {open} · resolved {resolved} · dismissed {dismissed}",
  "attention.readUnknown": "board read time unknown",
  "attention.none": "No attention items for {workflow} in this read. That is the backend’s answer, not an empty default: the table was queried and nothing matched.",
  "attention.noneFiltered": "No {filter} attention items for {workflow} in this read. That is the backend’s answer, not an empty default: the table was queried and nothing matched.",
  "attention.anyWorkflow": "any workflow",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "Settings",
  "tab.projects": "Projects",
  "studio.root": "Orchestrator",
  "studio.none": "No workflow selected — pick one in the Workflow panel, or create a project and let it be planned.",
  "studio.rev": "revision {rev}",
  "studio.board": "board {board}",
  "studio.noBoard": "no board pinned",
  "metric.progress.label": "Verified progress",
  "metric.progress.basis": "finished tasks only, as the board reports them",
  "metric.progress.none": "no work planned yet",
  "metric.tasks.label": "Tasks",
  "metric.tasks.detail": "{active} running · {waiting} waiting · {stuck} stuck",
  "metric.workers.label": "Agents at work",
  "metric.workers.detail": "cards running right now, read from the board",
  "metric.eta.label": "Remaining time",
  "metric.eta.value": "unknown",
  "metric.eta.detail": "Hermes reports no run times, so nothing is estimated",
  "panel.plan.title": "Project plan",
  "panel.plan.empty": "The selected plan has no task nodes yet.",
  "panel.plan.count": "{done} of {planned} done",
  "panel.order.title": "Order",
  "panel.order.note": "The order the plan's dependencies allow — not a time axis: Hermes reports no run times.",
  "panel.order.wave": "Wave {n}",
  "panel.activity": "Activity",
  "activity.all": "All",
  "activity.selected": "Selected node",
  "row.worker": "worker",
  "worker.trail.now": "now: {name}",
  "worker.trail.recent": "recent: {list}",
  "worker.trail.none": "no tool call yet",
  "worker.trail.unreadable": "live trail not readable: {error}",
  "worker.trail.basis": "Tool names only — read every 3 s, read-only, from the worker profile’s own session store while this node is selected and its attempt runs; never arguments, results or text",
  "worker.badge.running": "running",
  "worker.badge.claimed": "waiting",
  "worker.badge.quiet": "quiet",
  "worker.badge.ended": "ended",
  "worker.running": "attempt {attempt} on {profile} for {for} · heartbeat {beat} ago",
  "worker.claimed": "attempt {attempt} claimed {for} ago · its worker session has not started yet",
  "worker.quiet": "attempt {attempt} on {profile} · no heartbeat for {quiet}",
  "worker.ended": "attempt {attempt}: {outcome} · {ago} ago",
  "worker.open": "Open session",
  "worker.openHint": "Open the worker's session in profile “{profile}” (read-only until you write in it)",
  "inspector.nodes": "{count} nodes",
  "scope.orchestrator": "orchestrator: {profile}",
  "scope.orchestratorHint": "Every read, write and planning session of this tab goes to this bot, whichever bot's chat is in focus. Change it under Settings ▸ Plugins ▸ Orchestrator.",
  "scope.follows": "follows the focused chat: {profile}",
  "choice.title": "Orchestrator bot",
  "choice.intro": "One bot is the orchestrator: it keeps the projects and plans, runs the planning and holds the controls. The Orchestrator tab works from every bot's chat and always talks to this one. All other bots stay workers on Hermes' shared Kanban board.",
  "choice.currentIs": "The orchestrator is “{profile}”.",
  "choice.none": "No orchestrator chosen yet: the tab follows whichever bot's chat is in focus.",
  "choice.checking": "checking…",
  "choice.current": "orchestrator",
  "choice.ready": "ready · v{version}",
  "choice.missing": "not set up",
  "choice.error": "not reachable",
  "choice.use": "Use as orchestrator",
  "choice.needsBackend": "Set the orchestrator up in this bot first (see below), then check again",
  "choice.installIn": "To set it up in “{profile}”, run these in the plugin's folder, then restart the gateway once:",
  "choice.recheck": "Check again",
  "choice.clear": "Follow the focused chat instead",
  "choice.open": "Choose the orchestrator bot",
  "choice.noRoutes": "This Hermes Desktop cannot list its bots for a plugin, so the tab follows the chat in focus.",
  "notHere.chosenTitle": "The orchestrator bot “{profile}” is not set up",
  "notHere.chosenBody": "You chose “{profile}” as the orchestrator, but no orchestrator backend answers there (not installed, not enabled, or older than this tab). Nothing is read from or written to any other bot instead.",
  "notHere.chooseOther": "Or choose another bot as the orchestrator:",
  "notHere.choose": "Or choose one bot as the orchestrator for all of them — then this tab works from every chat:",
  "studio.pickWorkflow": "Workflow",
  "studio.noWorkflows": "no workflow yet",
  "action.dryRun": "Dry run",
  "action.newWorkflow": "New workflow",
  "action.needsWorkflow": "Create or pick a workflow first",
  "action.policy": "Autonomy",
  "action.autonomy": "autonomy {mode}",
  "action.complete": "Complete",
  "action.pause": "Pause",
  "action.resume": "Resume",
  "canvas.meta": "board {board} · {bindings} card(s) bound · revision hash {hash}…",
  "bucket.done": "done",
  "bucket.active": "running",
  "bucket.waiting": "waiting",
  "bucket.stuck": "stuck",
  "bucket.not_started": "not started",
  "settings.title": "Orchestrator settings",
  "settings.intro": "These decide what the orchestrator may do on its own. They apply to orchestrator projects only — normal Hermes chats, your Hermes configuration and other plugins are not touched. The interface language follows Hermes Desktop.",
  "settings.scope.label": "Applies to",
  "settings.scope.global": "All projects (global default)",
  "settings.scope.project": "Project: {name}",
  "settings.source.default": "built-in default",
  "settings.source.global": "global value",
  "settings.source.project": "this project only",
  "settings.current": "now: {value} · {source}",
  "settings.on": "on",
  "settings.off": "off",
  "settings.empty": "(empty)",
  "settings.change": "Change",
  "settings.reset": "Reset to {fallback}",
  "settings.send": "Send settings_set",
  "settings.unchanged": "that is already the value in force",
  "settings.tooLong": "limited to {max} characters",
  "settings.ack.set": "I understand this changes “{label}” for {scope} from “{from}” to “{to}”. It changes what the orchestrator may do without asking me again in orchestrator projects only.",
  "settings.ack.reset": "I understand this removes the stored “{label}” for {scope}; it then falls back to {fallback}.",
  "settings.key.default_autonomy.label": "Autonomy for new plans",
  "settings.key.default_autonomy.summary": "Manual: the agent draws the plan, starting tasks needs your click. Assisted: it may start tasks and reports so you can veto. Autonomous: it acts within the policy limits.",
  "settings.key.auto_plan_on_create.label": "Plan automatically when a project is created",
  "settings.key.auto_plan_on_create.summary": "Starts the planning agent as soon as a project with a description exists. Off by default, because it starts a Hermes agent session on your configured model, which may cost tokens.",
  "settings.key.agent_roles.label": "What each bot is for",
  "settings.key.agent_roles.summary": "One line per bot, “bot: role”. The planner reads it and assigns work by it, and puts a review on a different bot than the work it checks. A bot without a line can still be used.",
  "settings.rolesPlaceholder": "runa: rules and game-state regressions\nvela: review lane",
  "settings.key.quiet_hours.label": "Quiet hours for desktop notifications",
  "settings.key.quiet_hours.summary": "A daily window like 22:00-07:00 (your computer’s time) without desktop notifications from the orchestrator. What comes up meanwhile is announced once, when it ends. Empty: none. Needs Attention is unaffected.",
  "settings.key.planner_instructions.label": "Extra instructions for the planner",
  "settings.key.planner_instructions.summary": "Appended to every planning brief: conventions, tools to prefer, what to avoid. It is guidance for the planner, never an override of the safety rules.",
  "settings.choice.manual": "Manual",
  "settings.choice.assisted": "Assisted",
  "settings.choice.autonomous": "Autonomous",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "The host has not opened a session yet, so this read cannot run.",
  "error.rpcMissing": "This host version does not expose the call this action needs."
};
var de = {
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": 'Workflows, Live-Zustand und „Needs Attention" über dem Hermes-Board.',
  "pane.reload": "Neu laden",
  "action.pauseFinished": "Dieser Plan ist {status}: darin gibt es nichts mehr anzuhalten",
  "direction.label": "Richtung {arrow}",
  "direction.toRight": "Der Plan läuft von oben nach unten — von links nach rechts zeigen",
  "direction.toDown": "Der Plan läuft von links nach rechts — von oben nach unten zeigen",
  "retry.what": "Hermes hat Karte {task} nach wiederholten Fehlschlägen angehalten. Erneut versuchen setzt ihren Fehlerzähler zurück, der Dispatcher versucht es dann wieder.",
  "retry.ack": "Ich verstehe, dass dies Karte {task} entsperrt, damit Schritt {node} erneut versucht wird; das zählt gegen das Recovery-Budget dieses Plans.",
  "replay.boardGap": "Die Versuche auf dem Board ließen sich nicht lesen ({gap}); gezeigt wird nur das Protokoll dieses Plugins.",
  "view.col.started": "Begonnen",
  "view.col.duration": "Dauer",
  "view.stillRunning": "läuft noch",
  "view.timesBasis": "Begonnen und Dauer stammen vom Board: erste Übernahme der Karte bis erledigt, Wiederholungen eingeschlossen. Ein Schritt ohne Karte hat keine.",
  "backup.button": "Jetzt sichern",
  "backup.hint": "Die Datenbank des Plugins jetzt in ihren Sicherungsordner kopieren",
  "backup.ack": "Ich verstehe, dass dies die Datenbank des Plugins nach backups/ unter {dir} kopiert; die neuesten fünf Kopien bleiben. Wiederherstellen ist ein Dateikopieren bei gestopptem Gateway (README).",
  "view.group": "Den Plan zeigen als",
  "view.graph": "Graph",
  "view.list": "Liste",
  "view.count": "{n} {state}",
  "view.noWork": "Dieser Plan hat keine Arbeitsschritte.",
  "view.notStarted": "nicht gestartet",
  "view.unassigned": "nicht zugewiesen",
  "view.col.step": "Schritt",
  "view.col.kind": "Art",
  "view.col.bot": "Bot",
  "view.col.state": "Zustand",
  "view.col.card": "Karte",
  "action.template": "Als Vorlage",
  "template.saveHint": "Den Graphen dieses Plans als Vorlage für neue Workflows behalten",
  "template.saveWhat": "Behält den Graphen der aktuellen Revision — keine Karten, keine Autonomie, kein Projekt — als Datei im Datenordner des Plugins.",
  "template.name": "Name der Vorlage",
  "template.description": "Wofür sie gedacht ist (optional)",
  "template.nameRequired": "Gib der Vorlage zuerst einen Namen",
  "template.ack.save": "Ich verstehe, dass dies den Graphen des Plans als Vorlage „{name}“ speichert (eine Datei im Datenordner des Plugins).",
  "template.pick": "Mit einer Vorlage beginnen",
  "template.none": "— keine: den Graphen selbst schreiben —",
  "template.builtin": "{name} (eingebaut)",
  "template.noDescription": "Keine Beschreibung.",
  "template.delete": "Diese Vorlage löschen",
  "template.ack.delete": "Ich verstehe, dass dies die Vorlage „{name}“ endgültig löscht; daraus entstandene Pläne bleiben, wie sie sind.",
  "first.title": "Erste Schritte",
  "first.count": "{done} von {of} erledigt",
  "first.intro": "Was der Orchestrator braucht, bevor er planen und bauen kann — von diesem Bot gelesen, nichts doppelt einzutragen. Der Pfeil zeigt, was als Nächstes kommt.",
  "first.allDone": "Alles ist bereit. Wähle oben einen Plan, oder lege ein Projekt an und lass es planen.",
  "first.kind.recommended": "empfohlen",
  "first.kind.optional": "optional",
  "first.backend.title": "Das Orchestrator-Backend antwortet",
  "first.backend.done": "Dieser Bot betreibt das Backend; Lesen und Schreiben gehen dorthin.",
  "first.backend.open": "Von hier nicht erreichbar. Installiere das Plugin in diesen Bot (README) und starte sein Gateway einmal neu.",
  "first.backend.unknown": "—",
  "first.bot.title": "Ein Bot ist der Orchestrator",
  "first.bot.done": "Gewählt: Der Tab spricht aus jedem Chat mit diesem Bot.",
  "first.bot.open": "Nicht gewählt: Der Tab folgt dem Bot, dessen Chat im Fokus ist. Wähle einen unter Einstellungen.",
  "first.bot.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.bot.go": "Bot wählen",
  "first.board.title": "Ein Kanban-Board ist vorhanden",
  "first.board.done": "Hermes meldet ein Board, auf das die Arbeit gehen kann.",
  "first.board.open": "Noch kein Board: einmal hermes kanban init (oder hermes kanban boards create <Name>) ausführen.",
  "first.board.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.agents.title": "Bots, die die Arbeit tun",
  "first.agents.done": "Hermes meldet Bots, denen Aufgaben zugewiesen werden können.",
  "first.agents.open": "Kein Bot gemeldet: einen mit hermes profile create <Name> anlegen.",
  "first.agents.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.autonomy.title": "Wie viel er selbst tun darf",
  "first.autonomy.done": "Von dir unter Einstellungen festgelegt.",
  "first.autonomy.open": "Noch das eingebaute Manuell: Jeder Start braucht deinen Klick. Unter Einstellungen änderbar, wenn du mehr willst.",
  "first.autonomy.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.autonomy.go": "Einstellungen öffnen",
  "first.project.title": "Dein erstes Projekt",
  "first.project.done": "Ein Projekt existiert.",
  "first.project.open": "Gib ihm einen Namen und beschreibe in ein, zwei Sätzen, was gebaut werden soll.",
  "first.project.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.project.go": "Projekt anlegen",
  "first.plan.title": "Ein Plan dafür",
  "first.plan.done": "Ein Plan existiert — wähle ihn oben, um ihn zu sehen und zu starten.",
  "first.plan.open": "Drücke beim Projekt „Planen & bauen“, oder schalte vor dem Anlegen „Automatisch planen“ in den Einstellungen ein.",
  "first.plan.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.plan.go": "Zu den Projekten",
  "replay.start": "Verlauf",
  "replay.stop": "Live-Ansicht",
  "replay.hint": "Die Knotenzustände durchgehen, wie das Ereignisprotokoll sie aufgezeichnet hat — nichts wird erneut ausgeführt",
  "replay.loading": "Das Ereignisprotokoll dieses Plans wird gelesen …",
  "replay.failed": "Das Ereignisprotokoll ließ sich nicht lesen: {error}",
  "replay.empty": "Für diesen Plan ist noch kein Wechsel eines Schritts aufgezeichnet — weder im Protokoll dieses Plugins noch auf dem Board.",
  "replay.back": "Einen Schritt zurück",
  "replay.forward": "Einen Schritt vor",
  "replay.play": "Abspielen",
  "replay.pause": "Anhalten",
  "replay.scrubber": "Position im Verlauf des Plans",
  "replay.step": "Schritt {n} von {of} · {time} · {type} → {node}: {state}",
  "replay.note": "Ein Rückblick auf das Aufgezeichnete — das Protokoll dieses Plugins und jeden Versuch, den das Board festgehalten hat (board.attempt.*); nichts wird erneut ausgeführt, und nichts Unaufgezeichnetes ergänzt.",
  "revisions.button": "Rev. {n} ▾",
  "revisions.hint": "Die Revisionen des Plans: warum jede gespeichert wurde, was sich geändert hat, welche bestehenden Karten sie betrifft",
  "revisions.title": "Revisionen dieses Plans ({total})",
  "revisions.rev": "Revision {n}",
  "revisions.nodes": "Knoten",
  "revisions.first": "Die erste Revision: der Plan, wie er zuerst gespeichert wurde.",
  "revisions.same": "Dieselben Knoten und Kanten wie die Revision davor.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "geändert: {name} ({fields})",
  "revisions.edges": "Kanten +{added} / −{removed}",
  "revisions.impact": "Betrifft Knoten, die schon eine Karte haben: {list}. Eine Revision ändert nie eine Karte — sie bleibt, wie sie angelegt wurde.",
  "zoom.fullscreen": "Vollbild",
  "zoom.fullscreenExit": "Vollbild beenden",
  "zoom.fullscreenHint": "Nur den Plan zeigen, auf dem ganzen Bildschirm (Esc beendet)",
  "zoom.fullscreenExitHint": "Zurück ins Studio (Esc tut dasselbe)",
  "zoom.fullscreenUnavailable": "Dieses Fenster erlaubt kein Vollbild",
  "zoom.fullscreenFailed": "Vollbild wurde abgelehnt: {error}",
  "minimap.label": "Übersicht über den ganzen Plan; der Rahmen ist, was du siehst",
  "minimap.hint": "Klicken holt diesen Teil des Plans in den Blick",
  "settings.key.allowed_agents.label": "Erlaubte Agenten",
  "settings.key.allowed_agents.summary": "Welchen Bots von Hermes der Orchestrator Arbeit geben darf. Keiner angehakt: jedem Bot, den Hermes hat. Der Server prüft das überall, wo Arbeit einen Zuständigen bekommt — beim Speichern eines Plans, bei einer Agentenwahl, bei jeder neuen Karte — und das Briefing des Planers nennt die Liste.",
  "settings.agents.all": "jeder Bot",
  "settings.agents.hint": "Hake die Bots an, die Arbeit bekommen dürfen. Keiner angehakt heißt: jeder Bot, den Hermes hat.",
  "settings.agents.one": "{name} erlauben",
  "settings.agents.unknown": "nicht unter den Bots, die Hermes gerade meldet",
  "settings.agents.noneRead": "Die Liste der Bots ließ sich gerade nicht lesen; die aktuelle Wahl bleibt.",
  "diag.title": "Diagnose",
  "diag.save": "Diagnose speichern",
  "diag.saveHint": "Eine Support-Datei speichern: Versionen, Größen, Prüfungen und die letzten Probleme — keine Pläne, Prompts oder Schlüssel",
  "diag.loading": "Diagnose wird gelesen …",
  "diag.what": "Was ein Supportfall braucht, gelesen von diesem Bot: Versionen, wie groß die Daten sind, jede Fähigkeitsprüfung und die letzten Probleme aus dem Ereignisprotokoll.",
  "diag.versions": "{plugin} · Schema {schema} · Hermes {hermes}",
  "diag.size": "{mb} MB in {dir}",
  "diag.probes": "Prüfungen: {ok} in Ordnung, {other} nicht",
  "diag.noProblems": "Kein Problem in den letzten 2000 Ereignissen.",
  "diag.noBackups": "Noch keine Sicherung — sie entsteht, wenn ein Update die Datenbank ändert, oder jetzt mit „Jetzt sichern“.",
  "diag.backups": "{count} Sicherung(en) aufbewahrt (vor Migrationen und auf Wunsch), die neueste: {newest} (in backups/ neben der Datenbank).",
  "diag.problems": "{count} Problem(e) in den letzten 2000 Ereignissen — die neuesten:",
  "diag.saved": "Als {file} angeboten.",
  "diag.note": "Nicht in der Datei: Pläne, Prompts, Aufgabentexte, Kommentare, Nutzdaten, Tickets und Schlüssel; dein Home-Ordner steht als ~. Der Grund eines Problems kann einen Plan oder eine Karte beim Titel nennen — lies ihn, bevor du die Datei teilst.",
  "emergency.button": "Notstopp",
  "emergency.resumeButton": "Nach dem Notstopp fortsetzen",
  "emergency.hint": "Alle offenen Pläne auf einmal anhalten — nur unsere nächsten Schritte; Hermes verteilt weiter, was bereit ist",
  "emergency.title": "Notstopp",
  "emergency.scope": "Das hält den Orchestrator davon ab, für alle offenen Pläne auf einmal Kanban-Arbeit anzulegen oder zu ändern. Es hält den Dispatcher von Hermes nicht davon ab, bereits bereite Karten zu starten, und laufende Worker beenden ihren aktuellen Schritt — um einen sofort zu stoppen, öffne seine Sitzung im Knoten-Inspektor und stoppe sie dort.",
  "emergency.ack.stop": "Ich verstehe, dass dies jetzt alle {count} offenen Pläne anhält, und dass bereite Karten und laufende Worker dadurch nicht gestoppt werden.",
  "emergency.ack.resume": "Ich verstehe, dass dies die {count} Pläne fortsetzt, die der Notstopp angehalten hat, jeweils mit ihrem vorherigen Status; Pläne, die ich selbst angehalten habe, bleiben angehalten.",
  "tab.graph": "Workflow",
  "tab.board": "Board & Import",
  "tab.agents": "Agenten",
  "tab.sessions": "Sitzungen",
  "tab.attention": "Needs Attention ({count})",
  "badge.backend.ok": "Backend erreichbar",
  "badge.backend.unreachable": "Backend nicht erreichbar",
  "badge.backend.mismatch": "Pane und Backend haben verschiedene Versionen",
  "badge.live": "live",
  "badge.stale": "veraltet",
  "badge.pending": "noch nicht gelesen",
  "badge.plain": "gelesen",
  "graph.workflows": "Workflows",
  "graph.graph": "Graph",
  "graph.events": "Live-Ereignisprotokoll",
  "graph.noWorkflow": "Noch kein Workflow — ohne Plan lässt sich kein Graph zeichnen.",
  "graph.selectWorkflow": "Workflow auswählen",
  "inspector.title": "Knoten-Inspektor",
  "inspector.noNode": "Kein Knoten ausgewählt. Im Graphen auf einen Knoten klicken.",
  "inspector.assignee": "Zugewiesen an",
  "inspector.status": "Status",
  "inspector.lease": "Lease",
  "inspector.dependencies": "Abhängigkeiten",
  "inspector.nextStep": "Nächster Schritt",
  "board.title": "Kanban-Board (nur lesend)",
  "board.importPreview": "Import-Vorschau",
  "board.empty": "Auf diesem Host ist kein Kanban-Board lesbar.",
  "agents.title": "Agenten-Registry",
  "agents.count": "{count} Agenten",
  "agents.empty": "Für diesen Orchestrator ist noch kein Agent eingerichtet.",
  "sessions.live": "Aktive Sitzungen — Host session.active_list",
  "sessions.stored": "Gespeicherte Sitzungen — Host session.list",
  "sessions.seen": "Sitzungen aus unserem eigenen Protokoll",
  "sessions.rows": "{count} Zeilen",
  "sessions.empty": "Es wurde noch keine Sitzung beobachtet.",
  "attention.title": "Needs Attention",
  "attention.empty": "Derzeit braucht nichts eine Person.",
  "attention.open": "Offen",
  "attention.resolved": "Erledigt",
  "attention.reply": "Antworten",
  "attention.sendReply": "Antwort senden",
  "attention.limits": "Was diese Liste nicht aussagen kann",
  "control.pause": "Pausieren",
  "control.resume": "Fortsetzen",
  "control.paused": "pausiert",
  "control.running": "läuft",
  "control.ack": "Ich habe gelesen, was das bewirkt",
  "control.cancel": "Abbrechen",
  "control.noWorkflow": "Kein Workflow gewählt — Pause gilt pro Workflow.",
  "state.loading": "Wird geladen…",
  "state.empty": "Nichts anzuzeigen.",
  "state.error": "Lesen fehlgeschlagen — {error}",
  "state.noSelection": "Nichts ausgewählt.",
  "state.retry": "Erneut versuchen",
  "host.title": "Umgebung",
  "host.viewport": "Fenster",
  "host.statusbar": "Statusleiste",
  "policy.title": "Autonomie",
  "policy.current": "geltende Autonomie (neu gelesen): {mode}",
  "policy.noWorkflow": "kein Workflow gewählt — Autonomie gilt pro Workflow",
  "policy.noChange": "wähle einen anderen Modus als den geltenden; denselben Modus zu senden schriebe nur eine Audit-Zeile",
  "policy.send": "policy_set senden ({mode})",
  "policy.ack": 'Ich verstehe, dass sich damit ändert, was {plugin} ohne erneute Nachfrage tun darf: von „{from}" zu „{to}". Es erweitert keine Rechte, die Hermes selbst verweigert, und niemals darf ein Agent seine eigene Autonomie erhöhen.',
  "policy.mode.manual": "Manual — vor jedem Schritt fragen",
  "policy.mode.assisted": "Assisted — handeln und melden, damit ich vetoen kann",
  "policy.mode.autonomous": "Autonomous — innerhalb der obigen Grenzen handeln",
  "policy.mode.unattended": "Unattended — nur der geplante Advisor, keine Änderungen",
  "create.new": "Neuer Workflow",
  "create.cancel": "Abbrechen",
  "create.key": "Schlüssel (eindeutig, um den Workflow wiederzufinden)",
  "create.title": "Titel (optional)",
  "create.graph": "Plan als JSON — Knoten und Kanten",
  "create.noKey": "ein Schlüssel ist nötig: über ihn wird der Workflow wiedergefunden",
  "create.send": "define_workflow senden",
  "create.ack": "Ich verstehe, dass dies einen Plan in der Datenbank dieses Plugins ablegt. Es entsteht keine Kanban-Aufgabe, kein Agent startet und kein Repository wird berührt — Aufgaben anzulegen ist ein eigener, separat bestätigter Schritt.",
  "create.invalid": "Der Plan wurde nicht gesendet: {error}",
  "create.none": "In der Datenbank dieses Plugins existiert noch kein Workflow. Nichts hier ist vorgetäuscht: Graph, Inspektor und Validierungsbericht bleiben leer, bis eine Revision gespeichert ist.",
  "create.close": "Schließen",
  "import.send": "import_board senden",
  "import.ack": "Ich verstehe, dass dies das Board, das ich gerade sehe, als Workflow dieses Plugins übernimmt. Es liest dieses Board nur lesend und schreibt ausschließlich eigene Zeilen — es legt keine Kanban-Aufgabe an, ändert keine und weist keine zu, und es startet nichts.",
  "import.blocked": "die Vorschau hat Validierungsfehler; ein Import würde einen Plan speichern, der nicht starten kann: Board korrigieren oder ein anderes wählen",
  "assign.title": "Schreiben · assign_agent",
  "assign.send": "assign_agent senden",
  "assign.ack": 'Ich verstehe, dass dies „{agent}" als Agenten für Knoten „{node}" festhält. Es schreibt nur eine eigene Zeile — keine Kanban-Aufgabe entsteht, nichts startet und keine Berechtigung wird erteilt.',
  "assign.pick": "wähle oben ein Profil: der Backend zählt diese Auswahl als Nutzerentscheidung, ohne sie gibt es keinen Beleg für eine Wahl",
  "assign.bound": "dieser Knoten ist bereits an eine Kanban-Aufgabe gebunden; Hermes hat kein Re-Assign, die Zuweisung wurde beim Anlegen festgelegt",
  "assign.same": "das ist bereits der Assignee dieses Knotens",
  "assign.noOptions": "es wurde keine Assignee-Option gelesen: /agents hat noch nicht geantwortet oder dieser Host hat keine Profile",
  "project.title": "Projekte",
  "project.none": "Noch kein Projekt. Ein Projekt ist deine Ablage: es hält Pläne, und es zu löschen löscht keinen davon.",
  "project.new": "Neues Projekt",
  "project.more": "Mehr …",
  "project.moreFor": "Weitere Aktionen für „{name}“",
  "project.export": "Exportieren",
  "project.exportHint": "Dieses Projekt als Datei sichern: seine Pläne mit allen Revisionen und seine Einstellungen — keine Kanban-Karten, keine Autonomie",
  "project.exported": "Als {file} angeboten — die Pläne mit allen Revisionen; keine Kanban-Bindungen, keine Autonomie.",
  "project.exportFailed": "Export fehlgeschlagen: {error}",
  "project.duplicate": "Duplizieren",
  "project.copyName": "{name} (Kopie)",
  "project.ack.duplicate": "Ich verstehe, dass dies ein neues Projekt „{to}“ mit Kopien der {count} Plan/Pläne von „{name}“ anlegt; die Kopien beginnen als Entwürfe im Modus Manuell, ohne Kanban-Karten.",
  "project.import": "Importieren",
  "project.importPick": "Ein Projekt aus einer Exportdatei importieren",
  "project.importPreview": "{plans} Plan/Pläne mit {revisions} Revision(en) aus {file}",
  "project.importLeavesOut": "Was eine Datei nie mitbringt: Kanban-Karten (ein importierter Plan beginnt ungebunden), Autonomie (jeder Plan beginnt im Modus Manuell), Ereignisse, Needs-Attention-Einträge und Planungsläufe.",
  "project.importInvalid": "Diese Datei kann nicht importiert werden: {reason}",
  "project.ack.import": "Ich verstehe, dass dies das Projekt „{to}“ mit {plans} Plan/Plänen aus dieser Datei anlegt; sie beginnen als Entwürfe im Modus Manuell, ohne Kanban-Karten.",
  "project.importClose": "Schließen",
  "project.search": "Projekte durchsuchen",
  "project.searchPlaceholder": "Nach Name, Ziel oder ID suchen",
  "project.searchCount": "{shown} von {total}",
  "project.searchNone": "Kein Projekt passt zu „{query}“.",
  "project.name": "Name",
  "project.goal": "Was soll gebaut werden? (ein, zwei Sätze genügen; der Planer liest das)",
  "project.ack.createAndPlan": 'Ich verstehe, dass dies ein Projekt in der Datenbank dieses Plugins anlegt und — weil „Automatisch planen" in den Einstellungen an ist — sofort eine Hermes-Agentensitzung startet, die es mit meinem Modell plant, was Tokens kosten kann.',
  "skew.backendBehind": "Aktualisiert, aber noch nicht aktiv: dieses Pane ist v{pane}, das Gateway führt noch Backend v{backend} aus. Gateway neu starten (`hermes gateway restart`) und diesen Tab neu laden; bis dahin ist alles, was neuer als v{backend} ist — Einstellungen, Planung, Projektfortschritt — nicht verfügbar oder wird als unbekannt angezeigt.",
  "skew.paneBehind": "Dieses Pane (v{pane}) ist älter als das Backend im Gateway (v{backend}). Diesen Tab neu laden, damit die App das installierte Pane übernimmt.",
  "scope.profile": "Profil: {profile}",
  "scope.profileHint": "Der Orchestrator folgt dem Chat im Fokus: Alles, was er liest, schreibt und startet — Projekte, Pläne, Planungsagenten — gehört zu diesem Profil. Für ein anderes Profil einen Chat dieses Profils fokussieren.",
  "badge.backend.notHere": "in diesem Profil nicht eingerichtet",
  "notHere.title": "Im Profil „{profile}“ nicht eingerichtet",
  "notHere.body": "Diese Ansicht gehört zu Hermes Desktop und erscheint in jedem Profil. Der Orchestrator selbst — seine Daten, seine Werkzeuge, sein Backend — wird aber pro Profil eingerichtet. Der Chat im Fokus gehört zum Profil „{profile}“, und dort antwortet kein Orchestrator-Backend: Es ist in diesem Profil nicht installiert oder nicht aktiviert. Deshalb wird hier nichts gelesen, und nichts kann versehentlich in ein anderes Profil geschrieben werden.",
  "notHere.switch": "Entweder einen Chat eines Profils fokussieren, in dem er eingerichtet ist — die Ansicht folgt sofort —",
  "notHere.install": "Zum Einrichten in „{profile}“ diese zwei Zeilen im Ordner des Plugins ausführen und das Gateway einmal neu starten:",
  "progress.unknown": "Fortschritt unbekannt: das Backend im Gateway meldet ihn noch nicht (siehe Hinweis oben).",
  "control.pauseNoWorkflow": "Pause: kein Workflow ausgewählt",
  "control.statusReread": "Workflow-Status (neu gelesen): {status}",
  "control.alreadyPaused": "dieser Workflow ist bereits pausiert",
  "control.alreadyRunning": "dieser Workflow ist nicht pausiert",
  "confirm.sending": "wird gesendet…",
  "confirm.tickFirst": "erst die Zeile oben abhaken",
  "log.pause": "Anhalten",
  "log.pauseHint": "Keine neuen Ereignisse mehr lesen, bis wieder live geschaltet wird",
  "log.resume": "Live schalten",
  "log.resumeHint": "Neue Ereignisse wieder lesen",
  "status.readFailed": "Status konnte nicht gelesen werden — {error}",
  "pane.intro": "Arbeit planen und verfolgen, die mehrere Agenten gemeinsam erledigen. Ein Projekt enthält Pläne; ein Plan ist ein Workflow-Graph, dessen Aufgabenknoten zu Kanban-Aufgaben werden. Jeder Schreibvorgang hier — ein Projekt oder eine Aufgabe anlegen, Arbeit übergeben, einen Needs-Attention-Eintrag beantworten, anhalten, fortsetzen, abschließen, eine Einstellung ändern, einen Planungs-Agenten starten — braucht eine abgehakte Zeile, die sagt, was er tut. Nichts wird hinter deinem Rücken gestartet: wann eine Aufgabe läuft, entscheidet der Dispatcher von Hermes. Die Abzeichen oben sagen, woher jede Ansicht liest.",
  "send.verb": "{verb} senden",
  "write.title": "Schreiben · {verb}",
  "row.transport": "Übertragung",
  "row.policy": "Richtlinie",
  "row.tasks": "Aufgabe(n)",
  "row.kanban": "Kanban",
  "row.contentHash": "Inhalts-Hash",
  "row.board": "Board",
  "row.bindings": "Bindungen",
  "row.projectionRows": "Projektionszeilen",
  "row.id": "ID",
  "row.type": "Typ",
  "row.assignee": "zuständig",
  "row.retries": "Wiederholungen",
  "row.prompt": "Prompt",
  "row.boundTask": "gebundene Aufgabe",
  "row.derivedState": "abgeleiteter Zustand",
  "row.kanbanStatus": "Kanban-Status",
  "row.lease": "Lease",
  "row.basis": "Grundlage",
  "row.seenAt": "gesehen um",
  "row.targetTask": "Zielaufgabe",
  "row.focusedSession": "fokussierte Sitzung",
  "row.focusedProfile": "fokussiertes Profil",
  "row.activeSession": "aktive Sitzung",
  "row.gatewaySocket": "Gateway-Socket",
  "row.busy": "beschäftigt",
  "row.profile": "Profil",
  "row.model": "Modell",
  "row.cwd": "Arbeitsverzeichnis",
  "row.viewport": "Ansichtsgröße",
  "row.workflow": "Workflow",
  "row.nodeTask": "Knoten / Aufgabe",
  "row.problem": "Problem",
  "row.observedCause": "beobachtete Ursache",
  "row.tried": "versucht",
  "row.options": "Optionen",
  "row.recommendation": "Empfehlung",
  "row.modeContext": "Modus-Kontext",
  "row.created": "erstellt",
  "row.taskNow": "Aufgabe jetzt",
  "row.pauseMeans": "Pause bedeutet",
  "row.replyDoor": "Antwortweg",
  "col.node": "Knoten",
  "col.rule": "Regel",
  "col.finding": "Befund",
  "col.taskCreated": "erstellte Aufgabe",
  "col.assignee": "zuständig",
  "col.status": "Status",
  "col.type": "Typ",
  "col.nodeTask": "Knoten / Aufgabe",
  "col.source": "Quelle",
  "col.at": "Zeit",
  "col.agent": "Agent",
  "col.profile": "Profil",
  "col.onBoard": "auf dem Board",
  "col.gateway": "Gateway",
  "col.model": "Modell",
  "col.skills": "Skills",
  "col.task": "Aufgabe",
  "col.lease": "Lease",
  "col.fails": "Fehlschläge",
  "col.session": "Sitzung",
  "col.messages": "Nachr.",
  "col.lastActive": "zuletzt aktiv",
  "col.title": "Titel",
  "col.started": "gestartet",
  "col.host": "Host",
  "col.events": "Ereignisse",
  "col.last": "zuletzt",
  "value.yes": "ja",
  "value.no": "nein",
  "value.unknown": "unbekannt",
  "value.untitled": "(ohne Titel)",
  "value.notBound": "— (nicht gebunden)",
  "value.policyDefault": "Standard der Richtlinie",
  "value.noBinding": "— (keine Bindung)",
  "value.neverObserved": "— (nie beobachtet)",
  "value.noneFocused": "— (keine fokussiert)",
  "value.freshDraft": "— (neuer Entwurf)",
  "value.detached": "— (keins)",
  "value.narrow": "schmal",
  "value.nothingObserved": "— (keine Beobachtung erfasst)",
  "value.nothingRecorded": "— (nichts erfasst)",
  "value.noneOffered": "— (keine angeboten)",
  "call.noReply": "Es kam keine Antwort, daher kann diese Seite nicht sagen, ob etwas geschrieben wurde. Unten wird nichts behauptet; neu laden und den Zustand selbst lesen. Erneutes Drücken ist sicher — {handoff} und {create} beantworten eine Wiederholung mit „bereits ausgeführt“ —, aber das ist eine Zusage des Backends, kein Beleg aus diesem Pane.",
  "call.limitBreached": "Grenze überschritten: {limit}",
  "call.dismiss": "Antwort ausblenden",
  "call.details": "Details",
  "call.lessDetails": "Weniger Details",
  "call.dismissNote": "blendet nur diese Antwort aus — es wird nichts erneut gesendet und nichts am Geschehenen geändert",
  "graph.validationHead": "Prüfung der gespeicherten Revision",
  "graph.gapNoProjection": "keine Projektionszeilen: der Zustand dieser Knoten wurde für diesen Workflow noch nie beobachtet",
  "log.empty": "Keine Ereignisse seit Cursor {cursor}. Dieses Protokoll ist unsere eigene, nur anwachsende Tabelle — ein leeres Ende heißt, dass nichts passiert ist, nicht, dass die Anzeige defekt ist.",
  "log.window": "Angezeigt werden die letzten {shown} Zeilen eines Fensters von {window}. Der Cursor ist eine Position im Protokoll, kein Zeitstempel.",
  "agents.sources": "Profile stammen aus {source}; die Anwesenheit auf dem Board aus den Zuständigen, die auf Aufgaben vorkommen. Verteilter Modus: {distributed}.",
  "agents.default": "Standard",
  "agents.seenOnTasks": "auf Aufgaben gesehen",
  "agents.neverAssigned": "nie zugewiesen",
  "agents.gatewayRunning": "läuft",
  "agents.gatewayStopped": "gestoppt",
  "board.importPreviewTitle": "Importvorschau — was aus diesen Aufgaben würde",
  "board.previewNodes": "{count} Knoten",
  "board.previewFindings": "{errors} Fehler · {warnings} Warnungen",
  "inspector.relatedEvents": "Letzte Ereignisse zu diesem Knoten",
  "inspector.nothingSelected": "Nichts ausgewählt. Der Inspektor zeigt nur, was die gespeicherte Revision und die Projektion tatsächlich enthalten — ein Knoten ohne Bindung und ohne Projektionszeile sagt das, statt zu raten.",
  "task.notTaskNode": "{type} ist kein Aufgabenknoten (das sind task, review und recovery), daher wird dieser Knoten nie zu einer Kanban-Aufgabe.",
  "task.alreadyBound": "Dieser Knoten ist bereits an Aufgabe {task} gebunden, daher gibt es nichts anzulegen.",
  "task.agentsLoading": "Die Agentenliste ist noch nicht geladen, daher gibt es niemanden zur Auswahl. Bis sie da ist, wird nichts gesendet — ein erfundener Name würde abgelehnt.",
  "task.noAgents": "Die Agentenliste enthält keine Profile und keine auf dem Board gesehenen Zuständigen, daher gibt es niemanden zur Auswahl. Eine Aufgabe ohne Zuständigen wird nie angelegt.",
  "task.pickAssignee": "Wähle oben ein Profil. Diese Wahl ist die Entscheidung einer Person, die die Richtlinie verlangt; ohne sie wird die Aufgabe nicht angelegt.",
  "task.createBlurb": "Legt eine Kanban-Aufgabe auf dem Board an, an das dieser Workflow gebunden ist ({workflow}). Hermes kann Aufgaben nicht neu zuweisen, daher steht die hier gewählte Person ab dem Anlegen fest.",
  "task.assigneeFromList": "Zuständig (aus der Agentenliste)",
  "task.assigneeLoading": "Zuständig (Agentenliste noch nicht geladen)",
  "task.createAck": "Ich verstehe, dass dies eine echte Kanban-Aufgabe auf dem Board für den Knoten „{node}“ anlegt, zugewiesen an {assignee} — fest ab dem Anlegen, weil Hermes nicht neu zuweisen kann — und dass der Dispatcher von Hermes, nicht dieses Plugin, entscheidet, wann sie läuft.",
  "handoff.kind.comment": "Kommentar",
  "handoff.kind.link": "verknüpfen",
  "handoff.kind.review": "Review",
  "handoff.kind.unblock": "entsperren",
  "handoff.blurb.comment": "Schreibt einen Kommentar an die gebundene Aufgabe. Der Host entscheidet, welcher Worker ihn sieht; dieses Plugin weckt keine Sitzung.",
  "handoff.blurb.link": "Fügt nachträglich eine Abhängigkeit Eltern→Kind hinzu. Sie gibt Arbeit in einer Reihenfolge frei; sie startet nichts.",
  "handoff.blurb.review": "Verschiebt die Aufgabe ins Review. Wenn du einen Reviewer nennst, weist der Host die Aufgabe ihm zu — die Zuweisung des Hosts, nicht unsere.",
  "handoff.blurb.unblock": "Der einzige vorgesehene Weg aus „blockiert“. Er ändert den Zustand der Aufgabe auf dem Board; wann sie läuft, entscheidet weiterhin der Dispatcher.",
  "handoff.controlNode": "{type} ist ein Steuerknoten; Übergaben schreiben an eine Kanban-Aufgabe, und nur task-, review- und recovery-Knoten haben eine.",
  "handoff.noTask": "An diesen Knoten ist keine Kanban-Aufgabe gebunden, daher gibt es nichts zu übergeben. Lege die Aufgabe zuerst an oder importiere das Board, das sie schon hat.",
  "handoff.emptyComment": "Ein Kommentar braucht Text — ein leerer Kommentar wird abgelehnt statt leer gepostet.",
  "handoff.noSummary": "Eine Review-Anfrage braucht eine Zusammenfassung des Erledigten; ohne sie wird nichts gesendet.",
  "handoff.noParent": "Eine Verknüpfung braucht eine Elternaufgabe dieses Workflows. Diese Revision verzeichnet keine eingehende Kante von einem Knoten mit Kanban-Aufgabe, daher wäre jede Elternaufgabe geraten — es wird nichts angeboten.",
  "handoff.pickParent": "Wähle, unter welche verzeichnete Elternaufgabe dieser Knoten gehängt wird; die Liste enthält die Kanten der Revision, die Wahl besteht also zwischen echten Abhängigkeiten.",
  "handoff.bodyLabel": "Text — wird wörtlich als Kommentar an die Aufgabe gepostet",
  "handoff.summaryLabel": "Zusammenfassung — was erledigt wurde (für eine Review-Anfrage nötig)",
  "handoff.reviewerLabel": "Reviewer (optional, aus der Agentenliste)",
  "handoff.parentLabel": "Elternaufgabe (eingehende Kanten dieses Knotens in Revision {revision})",
  "handoff.unboundParents": "Dieser Knoten hat eingehende Kanten von {nodes}, aber keiner dieser Knoten ist an eine Kanban-Aufgabe dieses Workflows gebunden, daher gibt es nichts zu verknüpfen. Lege die Elternaufgabe zuerst an oder importiere sie.",
  "handoff.targetFallback": "die an {node} gebundene Aufgabe",
  "handoff.ack.comment": "Ich verstehe, dass dies den Text oben als Kommentar an Kanban-Aufgabe {target} postet — sichtbar für alle, die diese Aufgabe lesen, und von hier aus nicht zurückzunehmen.",
  "handoff.ack.link": "Ich verstehe, dass dies Kanban-Aufgabe {parent} als ELTERNAUFGABE von {target} verknüpft, sodass das Board {target} zurückhält, bis sie erledigt ist — eine Abhängigkeit, auf die andere Arbeit nun wartet.",
  "handoff.ack.review": "Ich verstehe, dass dies Kanban-Aufgabe {target} ins Review verschiebt — ein Schreibvorgang, den ein anderes Profil sehen kann.",
  "handoff.ack.reviewTo": "Ich verstehe, dass dies Kanban-Aufgabe {target} ins Review verschiebt und {reviewer} zuweist — ein Schreibvorgang, den ein anderes Profil sehen kann.",
  "handoff.ack.unblock": "Ich verstehe, dass dies Kanban-Aufgabe {target} auf dem Board entsperrt und sie damit für den Dispatcher von Hermes freigibt.",
  "sessions.focusedMark": "(fokussiert)",
  "sessions.thisMark": "(diese)",
  "sessions.ids": "{count} Sitzungs-IDs",
  "sessions.noIds": "Noch kein Ereignis in unserem Protokoll trägt eine Sitzungs-ID. Ein Ereignis ohne sie belegt keine Sitzung, und dieses Pane leitet keine ab.",
  "attention.replyLabel": "Antwort auf Eintrag #{id} — wird als Kommentar an Aufgabe {task} gepostet",
  "attention.replyEmpty": "Die Antwort ist leer — sie würde abgelehnt und der Eintrag bliebe offen, daher wird nichts angeboten.",
  "attention.replyAck": "Ich verstehe, dass dies den Text oben als Kommentar an Kanban-Aufgabe {task} postet und Eintrag #{id} als erledigt markiert. Der Host — nicht dieses Plugin — entscheidet, welcher Worker den Kommentar liest, und er erscheint unter der Identität des Hosts.",
  "attention.filter.open": "offen",
  "attention.filter.resolved": "erledigt",
  "attention.filter.dismissed": "verworfen",
  "attention.filter.all": "alle",
  "attention.workflowValue": "{title} · Board {board} · Status {status}",
  "attention.taskNowValue": "Status {status} · Sitzung {session}",
  "attention.taskGone": "Die Kanban-Aufgabe dieses Eintrags gibt es nicht mehr — {note}",
  "attention.noReplyBox": "Kein Antwortfeld: {note}",
  "attention.notOpen": "Dieser Eintrag ist {state}, daher wird keine Antwort angeboten — der Filter zeigt ihn als Verlauf.",
  "project.namePlaceholder": "Versionshinweise",
  "project.goalPlaceholder": "Versionshinweise für 0.5 aus dem Changelog schreiben",
  "define.titlePlaceholder": "Versionshinweis-Bot",
  "graphCanvas.empty": "Noch kein Graph vorhanden — für diesen Workflow wurde noch nichts projiziert.",
  "graphCanvas.aria": "Workflow-Graph, {count} Knoten",
  "graphCanvas.lease": "Lease {lease}",
  "graphCanvas.type": "Typ {type}",
  "graphCanvas.state": "Zustand {state}",
  "graphCanvas.selected": "ausgewählt",
  "studio.readyToComplete": "Alle Aufgaben sind laut Board erledigt. „Abschließen“ schließt den Workflow — das passiert nicht von selbst.",
  "studio.resizeLeft": "Breite der Inspektor-Spalte — ziehen oder ← →; Doppelklick oder Enter setzt zurück",
  "studio.resizeRight": "Breite der Plan-Spalte — ziehen oder ← →; Doppelklick oder Enter setzt zurück",
  "notify.one": "Der Orchestrator braucht dich",
  "notify.many": "Der Orchestrator braucht dich ({count} neue Punkte)",
  "zoom.group": "Größe der Zeichenfläche",
  "zoom.out": "Verkleinern",
  "zoom.in": "Vergrößern",
  "zoom.fit": "Einpassen",
  "zoom.fitHint": "Den Plan an die Spalte anpassen — nie kleiner als lesbar; ein breiterer Plan scrollt",
  "graphCanvas.agent": "Agent {agent}",
  "worker.node.running": "läuft {for} · Puls vor {beat}",
  "worker.node.runningStep": "läuft {for} · {step}",
  "worker.node.claimed": "übernommen · Worker startet",
  "worker.node.quiet": "seit {quiet} kein Puls",
  "worker.node.ended": "{outcome} · vor {ago}",
  "dry.title": "Was würde passieren? — Probelauf",
  "dry.intro": "Zeigt, was ein Start dieses Plans bewirken würde — welche Aufgaben entstehen, in welcher Reihenfolge, für wen, was dein Klick klärt, wo sich Arbeit staut und was schiefgehen kann — ohne etwas anzulegen und ohne ein Modell aufzurufen.",
  "dry.run": "Probelauf anzeigen",
  "dry.rerun": "Erneut berechnen",
  "dry.loading": "Wird berechnet…",
  "dry.failed": "Der Probelauf konnte nicht berechnet werden: {error}",
  "dry.noWrites": "Ein Probelauf schreibt nichts, legt keine Aufgabe an und ruft kein Modell auf.",
  "dry.possible": "ein Start würde funktionieren",
  "dry.blocked": "ein Start würde noch nicht funktionieren",
  "dry.blocker.paused": "der Workflow ist angehalten",
  "dry.blocker.no_board": "es ließ sich kein Kanban-Board bestimmen",
  "dry.blocker.policy": "die Autonomie-Richtlinie lehnt selbst einen bestätigten Klick ab",
  "dry.blocker.nothing_to_create": "jede Aufgabe existiert schon oder hat niemanden, der sie erledigt",
  "dry.blocker.validator": "der Plan besteht die Prüfung {code} nicht",
  "dry.summary": "{create} Kanban-Aufgaben würden angelegt ({skipped} übersprungen, weil niemand zuständig ist) · {steps} Schritte nacheinander · bis zu {parallel} gleichzeitig · höchstens {attempts} Versuche inklusive automatischer Wiederholungen",
  "dry.wavesHead": "Reihenfolge",
  "dry.waveCapped": " — {width} könnten gleichzeitig laufen, die Richtlinie erlaubt {atOnce}",
  "dry.criticalPath": "Längste Kette: {path}",
  "dry.agentsHead": "Wer die Arbeit erledigen würde",
  "dry.col.tasks": "Aufgaben",
  "dry.col.provider": "Anbieter",
  "dry.col.known": "in Hermes bekannt",
  "dry.noAgents": "Noch keine Aufgabe hat eine zuständige Person.",
  "dry.permissionsHead": "Berechtigungen",
  "dry.you.click": "Dein bestätigter Klick genügt für den Start (Modus {mode}).",
  "dry.you.owed": "Auch nach deinem Klick fehlt noch: {owed}",
  "dry.agent.may": "Ein Agent darf diese Aufgaben selbst starten (Modus {mode}).",
  "dry.agent.mayNot": "Ein Agent darf diese Aufgaben nicht selbst starten (Modus {mode}); das macht eine Person.",
  "dry.bottlenecksHead": "Wo sich Arbeit staut",
  "dry.bottleneck.join": "{nodes} wartet auf alle {count} Vorgänger — der langsamste bestimmt",
  "dry.bottleneck.gate": "{count} von {of} Aufgaben warten auf {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: {count} könnten gleichzeitig laufen, die Richtlinie erlaubt {of}",
  "dry.bottleneck.one_assignee": "{count} von {of} Aufgaben gehen an {name}",
  "dry.noBottlenecks": "Kein Engpass gefunden.",
  "dry.risksHead": "Was schiefgehen kann",
  "dry.severity.error": "blockiert",
  "dry.severity.warning": "Warnung",
  "dry.severity.info": "Hinweis",
  "dry.risk.unassigned": "Für {nodes} ist niemand gewählt oder geplant; diese Aufgaben würden übersprungen.",
  "dry.risk.unknown_assignee": "Die zuständige Person von {nodes} steht nicht in der Agentenliste von Hermes.",
  "dry.risk.paused": "Der Workflow ist angehalten; bis zum Fortsetzen wird nichts angelegt.",
  "dry.risk.no_board": "Es ließ sich kein Kanban-Board bestimmen, ein Start würde also nichts anlegen.",
  "dry.risk.agent_may_start": "Im Modus {mode} darf ein Agent diese Aufgaben starten, ohne dich zu fragen.",
  "dry.risk.no_spend_cap": "Für diesen Workflow ist kein Kosten- oder Token-Budget gesetzt.",
  "dry.noRisks": "Nichts gefunden, was schiefgehen würde.",
  "dry.spend": "Kosten: Hermes gibt einem Plugin keine Token- oder Kostenprognose, daher schätzt dieser Probelauf keine. Jede Aufgabe läuft mit dem Modell, das für ihre zuständige Person eingestellt ist.",
  "dry.budget": "Festgelegtes Budget: {usd} USD.",
  "progress.none": "Noch kein Plan — „Planen & bauen“ nutzen oder im Graph-Tab einen anlegen und hier zuordnen.",
  "progress.aria": "Projektfortschritt {percent} %",
  "progress.line": "{done} von {planned} Aufgaben erledigt · {active} laufen · {waiting} in der Warteschlange · {stuck} brauchen Aufmerksamkeit · {notStarted} nicht begonnen",
  "agent.failed": "Planungs-Agent: Übergabe fehlgeschlagen — {detail}",
  "agent.working": "Planungs-Agent arbeitet (Sitzung {session})",
  "agent.waiting": "Planungs-Agent wartet auf dich (Sitzung {session})",
  "agent.idle": "Planungs-Agent ist mit seinem Schritt fertig — lies seine Antwort (Sitzung {session})",
  "agent.closed": "Planungssitzung {session} ist nicht live (geschlossen oder Gateway neu gestartet); das Gespräch ist weiterhin gespeichert",
  "agent.open": "Sitzung öffnen",
  "agent.openFailed": "Sitzung konnte nicht geöffnet werden: {error}",
  "project.showPlan": "Plan zeigen: {title} ({done}/{planned})",
  "plan.button": "Planen & bauen",
  "plan.send": "project_plan_start senden",
  "plan.running": "Briefing geht an eine neue Agentensitzung…",
  "plan.ack": 'Ich verstehe, dass dies eine neue Hermes-Agentensitzung in diesem Profil öffnet und ihr das Briefing für „{name}" schickt. Sie läuft mit meinem Modell und kann Tokens kosten. Der Agent plant mit den Orchestrator-Werkzeugen; ob er auch Aufgaben starten oder Probleme selbst lösen darf, entscheidet die Autonomie des Projekts (Einstellungen), und die Policy setzt das durch.',
  "plan.ok": "Das Briefing ging an Sitzung {session}. Der Agent plant jetzt: sein Plan erscheint unter diesem Projekt und im Graph-Tab, seine Rückfragen erscheinen in dieser Sitzung.",
  "plan.failed": "Die Planung ist nicht gestartet (Schritt: {stage}): {error}",
  "plan.needsGoal": "erst eine Beschreibung ergänzen: der Planer muss wissen, was gebaut werden soll",
  "project.plans": "{count} Pläne",
  "project.archive": "Archivieren",
  "project.rename": "Umbenennen",
  "project.restore": "Wiederherstellen",
  "project.delete": "Löschen",
  "project.close": "Schließen",
  "project.nameRequired": "ein Projekt braucht einen Namen",
  "project.ack.create": "Ich verstehe, dass dies ein Projekt in der Datenbank dieses Plugins anlegt. Es hält Pläne; es entsteht keine Kanban-Aufgabe und kein Repository wird berührt.",
  "project.ack.archive": 'Ich verstehe, dass dies „{name}" nur aus der Liste nimmt. Nichts wird gelöscht — die {count} Pläne bleiben, wo sie sind.',
  "project.ack.restore": 'Ich verstehe, dass dies „{name}" zurück in die Liste holt.',
  "project.ack.delete": 'Ich verstehe, dass dies das Projekt „{name}" aus der Datenbank dieses Plugins entfernt, zusammen mit seinen projektbezogenen Einstellungen und Planungsprotokollen. Seine Pläne werden NICHT gelöscht — sie bleiben und werden nur entkoppelt. Keine Kanban-Aufgabe, keine Datei, keine Hermes-Sitzung und kein Agentenprofil wird berührt.',
  "project.ack.rename": 'Ich verstehe, dass dies das Projekt „{name}" in „{to}" umbenennt. Es ändert sich nur der Name; seine Pläne, deren Revisionen und jede Kanban-Aufgabe bleiben, wie sie sind.',
  "project.renameSame": "das ist bereits der Name des Projekts",
  "project.link": "Plan zuordnen",
  "project.unlink": "Zuordnung lösen",
  "project.pickWorkflow": "zuzuordnender Plan",
  "project.noWorkflows": "es existiert noch kein Plan — lege zuerst einen im Graph-Tab an und ordne ihn dann hier zu",
  "project.ack.link": 'Ich verstehe, dass dies „{plan}" unter „{project}" ablegt. Es ändert eine Verknüpfungszeile; der Plan und jede Kanban-Aufgabe bleiben, wie sie sind.',
  "project.ack.unlink": 'Ich verstehe, dass dies „{plan}" aus „{project}" herausnimmt. Der Plan selbst bleibt unberührt — nur die Verknüpfung geht.',
  "complete.noWorkflow": "kein Workflow gewählt — Abschließen gilt pro Workflow",
  "complete.status": "Status (neu gelesen): {status}",
  "complete.alreadyDone": 'dieser Workflow liest bereits „completed"',
  "complete.send": "workflow_complete senden",
  "complete.ack": 'Ich verstehe, dass dies „{name}" in der Statusspalte dieses Plugins als abgeschlossen markiert. Kanban bleibt die Wahrheit über die Arbeit: jede gebundene Karte, die der letzte Board-Lesestand als unfertig zeigt, wird als Lücke gemeldet und nicht versteckt.',
  "read.reading": "{label}: wird gelesen…",
  "read.failed": "{label}: Lesen fehlgeschlagen — {error}",
  "readState.workflowDetail": "Workflow-Details",
  "readState.agentRegistry": "Agenten-Registry",
  "readState.board": "Board",
  "readState.inspector": "Inspektor",
  "readState.attention": "Aufmerksamkeitsliste",
  "gaps.title": "Was dieser Lesevorgang nicht sagen kann",
  "gaps.more": "… {count} weitere",
  "gaps.none": "Keine Lücken von diesem Lesevorgang gemeldet.",
  "call.theRequest": "Die Anfrage",
  "call.sent": "{label}: gesendet, warte auf Antwort…",
  "call.notSatisfied": "Dieser Aufruf erfüllt nicht:",
  "call.notCreated": "Nicht angelegt:",
  "call.written": "geschrieben",
  "call.refused": "abgelehnt",
  "call.modePolicy": "{action} · Modus sagt {verdict} — {reason}",
  "call.allowed": "erlaubt",
  "call.notAllowed": "nicht erlaubt",
  "agents.runElsewherePresent": "Schnittstelle vorhanden (Verhalten nicht gemessen)",
  "badge.readAt": "gelesen {at}",
  "graph.selectHead": "Wähle oben einen Workflow, um dessen Kopf-Revision zu lesen.",
  "agents.noneRead": "Kein Agent konnte gelesen werden. Die Lücken unten sind die ganze Antwort.",
  "board.returned": "{returned} von {total}",
  "board.noTasks": "keine Aufgaben",
  "board.noRows": "Keine Aufgabenzeilen in diesem Board. Aufgabentexte und Ergebnisse werden von diesem Plugin nie gelesen und können daher hier nicht erscheinen.",
  "board.readAt": "gelesen {at}",
  "board.reread": "Board neu lesen",
  "graph.noBoundTasks": "keine gebundenen Aufgaben",
  "graph.boardUnknown": "Board unbekannt (siehe Lücken)",
  "graph.boardMissing": "{missing} von {bound} Karte(n) nicht auf dem Board",
  "graph.boardCards": "Board: {done} von {total} erledigt · {running} aktiv · {blocked} blockiert",
  "graph.notReadable": "Graph nicht lesbar: {error}",
  "graph.noNodes": "Diese Revision hat keine Knoten.",
  "inspector.selectWorkflow": "Wähle einen Workflow, um seine Knoten zu untersuchen.",
  "option.current": "aktuell",
  "option.select": "auswählen…",
  "option.noAssignee": "keine Assignee-Option verfügbar",
  "option.selectAssignee": "Assignee auswählen…",
  "option.noReviewer": "keine Reviewer-Option verfügbar",
  "option.leaveOwner": "— aktuellen Eigentümer behalten —",
  "option.noBoundParent": "keine gebundene Elternaufgabe in dieser Revision",
  "option.selectParent": "Elternaufgabe auswählen…",
  "host.callFailed": "Host-Aufruf nicht abgeschlossen (Gateway-Socket: {gateway}).",
  "host.noStoredSessions": "Der Host hat keine gespeicherten Sitzungen geliefert.",
  "sessions.logFailed": "Sitzungsprotokoll-Lesen fehlgeschlagen — {error}",
  "sessions.noneLive": "Keine laufenden Sitzungen in diesem Gateway-Prozess (Gateway-Socket: {gateway}).",
  "sessions.notIdle": "{count} nicht im Leerlauf",
  "sessions.push": "Push: sessions.changed ×{count}",
  "sessions.rereadHost": "Host-Sitzungen neu lesen",
  "sessions.rereadLog": "Protokoll neu lesen",
  "inspector.reread": "Inspektor neu lesen",
  "graph.rereadRevision": "Revision neu lesen",
  "agents.rereadRegistry": "Registry neu lesen",
  "attention.reread": "Neu lesen",
  "attention.totals": "offen {open} · erledigt {resolved} · verworfen {dismissed}",
  "attention.readUnknown": "Lesezeitpunkt des Boards unbekannt",
  "attention.none": "Keine Aufmerksamkeits-Einträge für {workflow} in diesem Lesevorgang. Das ist die Antwort des Backends, kein leerer Standardwert: die Tabelle wurde abgefragt und nichts passte.",
  "attention.noneFiltered": "Keine {filter} Aufmerksamkeits-Einträge für {workflow} in diesem Lesevorgang. Das ist die Antwort des Backends, kein leerer Standardwert: die Tabelle wurde abgefragt und nichts passte.",
  "attention.anyWorkflow": "jeden Workflow",
  "tab.settings": "Einstellungen",
  "tab.projects": "Projekte",
  "studio.root": "Orchestrator",
  "studio.none": "Kein Workflow ausgewählt — im Workflow-Bereich einen wählen oder ein Projekt anlegen und planen lassen.",
  "studio.rev": "Revision {rev}",
  "studio.board": "Board {board}",
  "studio.noBoard": "kein Board festgelegt",
  "metric.progress.label": "Verifizierter Fortschritt",
  "metric.progress.basis": "nur abgeschlossene Aufgaben, wie das Board sie meldet",
  "metric.progress.none": "noch keine Arbeit geplant",
  "metric.tasks.label": "Aufgaben",
  "metric.tasks.detail": "{active} laufen · {waiting} warten · {stuck} hängen",
  "metric.workers.label": "Agenten bei der Arbeit",
  "metric.workers.detail": "gerade laufende Karten, vom Board gelesen",
  "metric.eta.label": "Restlaufzeit",
  "metric.eta.value": "unbekannt",
  "metric.eta.detail": "Hermes meldet keine Laufzeiten, daher wird nichts geschätzt",
  "panel.plan.title": "Projektplan",
  "panel.plan.empty": "Der gewählte Plan hat noch keine Aufgabenknoten.",
  "panel.plan.count": "{done} von {planned} erledigt",
  "panel.order.title": "Reihenfolge",
  "panel.order.note": "Die Reihenfolge, die die Abhängigkeiten des Plans erlauben — keine Zeitachse: Hermes meldet keine Laufzeiten.",
  "panel.order.wave": "Welle {n}",
  "panel.activity": "Aktivität",
  "activity.all": "Alle",
  "activity.selected": "Gewählter Knoten",
  "row.worker": "Worker",
  "worker.trail.now": "jetzt: {name}",
  "worker.trail.recent": "zuletzt: {list}",
  "worker.trail.none": "noch kein Werkzeugaufruf",
  "worker.trail.unreadable": "Live-Verlauf nicht lesbar: {error}",
  "worker.trail.basis": "Nur Werkzeugnamen — alle 3 s nur lesend aus dem Sitzungsspeicher des Worker-Profils, solange dieser Knoten gewählt ist und sein Versuch läuft; nie Argumente, Ergebnisse oder Text",
  "worker.badge.running": "läuft",
  "worker.badge.claimed": "wartet",
  "worker.badge.quiet": "still",
  "worker.badge.ended": "beendet",
  "worker.running": "Versuch {attempt} auf {profile} seit {for} · Lebenszeichen vor {beat}",
  "worker.claimed": "Versuch {attempt} vor {for} übernommen · die Sitzung des Workers hat noch nicht begonnen",
  "worker.quiet": "Versuch {attempt} auf {profile} · seit {quiet} kein Lebenszeichen",
  "worker.ended": "Versuch {attempt}: {outcome} · vor {ago}",
  "worker.open": "Sitzung öffnen",
  "worker.openHint": "Die Sitzung des Workers im Profil „{profile}“ öffnen (nur lesen, bis du darin schreibst)",
  "inspector.nodes": "{count} Knoten",
  "scope.orchestrator": "Orchestrator: {profile}",
  "scope.orchestratorHint": "Alles, was dieser Tab liest, schreibt und an Planung startet, geht an diesen Bot — egal, wessen Chat im Fokus ist. Ändern unter Einstellungen ▸ Plugins ▸ Orchestrator.",
  "scope.follows": "folgt dem Chat im Fokus: {profile}",
  "choice.title": "Orchestrator-Bot",
  "choice.intro": "Ein Bot ist der Orchestrator: Er hält die Projekte und Pläne, übernimmt die Planung und die Steuerung. Der Orchestrator-Tab funktioniert aus dem Chat jedes Bots und spricht immer mit diesem einen. Alle anderen Bots bleiben Arbeiter auf dem gemeinsamen Kanban-Board von Hermes.",
  "choice.currentIs": "Der Orchestrator ist „{profile}“.",
  "choice.none": "Noch kein Orchestrator gewählt: Der Tab folgt dem Bot, dessen Chat im Fokus ist.",
  "choice.checking": "wird geprüft…",
  "choice.current": "Orchestrator",
  "choice.ready": "bereit · v{version}",
  "choice.missing": "nicht eingerichtet",
  "choice.error": "nicht erreichbar",
  "choice.use": "Als Orchestrator verwenden",
  "choice.needsBackend": "Erst den Orchestrator in diesem Bot einrichten (siehe unten), dann erneut prüfen",
  "choice.installIn": "Zum Einrichten in „{profile}“ im Ordner des Plugins ausführen, dann das Gateway einmal neu starten:",
  "choice.recheck": "Erneut prüfen",
  "choice.clear": "Stattdessen dem Chat im Fokus folgen",
  "choice.open": "Orchestrator-Bot wählen",
  "choice.noRoutes": "Diese Hermes-Desktop-Version kann ihre Bots einem Plugin nicht auflisten, daher folgt der Tab dem Chat im Fokus.",
  "notHere.chosenTitle": "Der Orchestrator-Bot „{profile}“ ist nicht eingerichtet",
  "notHere.chosenBody": "Du hast „{profile}“ als Orchestrator gewählt, aber dort antwortet kein Orchestrator-Backend (nicht installiert, nicht aktiviert oder älter als dieser Tab). Stattdessen wird nichts aus einem anderen Bot gelesen oder in einen anderen geschrieben.",
  "notHere.chooseOther": "Oder einen anderen Bot als Orchestrator wählen:",
  "notHere.choose": "Oder einen Bot als Orchestrator für alle wählen — dann funktioniert dieser Tab aus jedem Chat:",
  "studio.pickWorkflow": "Workflow",
  "studio.noWorkflows": "noch kein Workflow",
  "action.dryRun": "Probelauf",
  "action.newWorkflow": "Neuer Workflow",
  "action.needsWorkflow": "Erst einen Workflow anlegen oder wählen",
  "action.policy": "Autonomie",
  "action.autonomy": "Autonomie {mode}",
  "action.complete": "Abschließen",
  "action.pause": "Pausieren",
  "action.resume": "Fortsetzen",
  "canvas.meta": "Board {board} · {bindings} Karte(n) gebunden · Revisions-Hash {hash}…",
  "bucket.done": "erledigt",
  "bucket.active": "läuft",
  "bucket.waiting": "wartet",
  "bucket.stuck": "hängt",
  "bucket.not_started": "nicht gestartet",
  "settings.title": "Orchestrator-Einstellungen",
  "settings.intro": "Hier legst du fest, was der Orchestrator selbstständig tun darf. Die Einstellungen gelten nur für Orchestrator-Projekte — normale Hermes-Chats, deine Hermes-Konfiguration und andere Plugins bleiben unberührt. Die Sprache folgt Hermes Desktop.",
  "settings.scope.label": "Gilt für",
  "settings.scope.global": "Alle Projekte (globaler Standard)",
  "settings.scope.project": "Projekt: {name}",
  "settings.source.default": "eingebauter Standard",
  "settings.source.global": "globaler Wert",
  "settings.source.project": "nur dieses Projekt",
  "settings.current": "jetzt: {value} · {source}",
  "settings.on": "an",
  "settings.off": "aus",
  "settings.empty": "(leer)",
  "settings.change": "Ändern",
  "settings.reset": "Zurücksetzen auf {fallback}",
  "settings.send": "settings_set senden",
  "settings.unchanged": "das ist bereits der geltende Wert",
  "settings.tooLong": "höchstens {max} Zeichen",
  "settings.ack.set": 'Ich verstehe, dass dies „{label}" für {scope} von „{from}" auf „{to}" ändert. Es ändert, was der Orchestrator ohne erneute Nachfrage tun darf — nur in Orchestrator-Projekten.',
  "settings.ack.reset": 'Ich verstehe, dass dies den gespeicherten Wert „{label}" für {scope} entfernt; danach gilt {fallback}.',
  "settings.key.default_autonomy.label": "Autonomie für neue Pläne",
  "settings.key.default_autonomy.summary": "Manual: der Agent zeichnet den Plan, Aufgaben starten braucht deinen Klick. Assisted: er darf Aufgaben starten und meldet es, damit du widersprechen kannst. Autonomous: er handelt innerhalb der Policy-Grenzen.",
  "settings.key.auto_plan_on_create.label": "Automatisch planen, wenn ein Projekt angelegt wird",
  "settings.key.auto_plan_on_create.summary": "Startet den Planungs-Agenten, sobald ein Projekt mit Beschreibung existiert. Standardmäßig aus, weil dabei eine Hermes-Agentensitzung mit deinem Modell startet, was Tokens kosten kann.",
  "settings.key.agent_roles.label": "Wofür jeder Bot da ist",
  "settings.key.agent_roles.summary": "Eine Zeile pro Bot, „Bot: Rolle“. Der Planer liest das, verteilt die Arbeit danach und gibt eine Prüfung einem anderen Bot als der Arbeit, die sie prüft. Ein Bot ohne Zeile bleibt nutzbar.",
  "settings.rolesPlaceholder": "runa: Regeln und Spielzustands-Regressionen\nvela: Review",
  "settings.key.quiet_hours.label": "Ruhezeit für Desktop-Benachrichtigungen",
  "settings.key.quiet_hours.summary": "Ein tägliches Zeitfenster wie 22:00-07:00 (Uhrzeit deines Rechners) ohne Desktop-Benachrichtigungen des Orchestrators. Was in der Zeit anfällt, wird einmal gemeldet, wenn sie endet. Leer: keine. Needs Attention bleibt unberührt.",
  "settings.key.planner_instructions.label": "Zusätzliche Anweisungen für den Planer",
  "settings.key.planner_instructions.summary": "Wird an jedes Planungs-Briefing angehängt: Konventionen, bevorzugte Werkzeuge, was zu vermeiden ist. Es ist eine Anleitung für den Planer, nie eine Übersteuerung der Sicherheitsregeln.",
  "settings.choice.manual": "Manual",
  "settings.choice.assisted": "Assisted",
  "settings.choice.autonomous": "Autonomous",
  "error.noSession": "Der Host hat noch keine Sitzung geöffnet, daher kann dieses Lesen nicht laufen.",
  "error.rpcMissing": "Diese Host-Version bietet den Aufruf für diese Aktion nicht an."
};
var MESSAGES = { en, de };
function nestMessages(messages) {
  const root = {};
  for (const [key2, value] of Object.entries(messages)) {
    const parts2 = key2.split(".");
    let node = root;
    for (const part of parts2.slice(0, -1)) {
      const next = node[part];
      if (next !== void 0 && typeof next === "object") {
        node = next;
      } else {
        const child = {};
        node[part] = child;
        node = child;
      }
    }
    const leaf = parts2[parts2.length - 1];
    if (leaf !== void 0) node[leaf] = value;
  }
  return root;
}
function pluginLocaleBundles() {
  return { en: nestMessages(en), de: nestMessages(de) };
}
function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(
    /\{(\w+)\}/g,
    (match, name) => name in vars ? String(vars[name]) : match
  );
}
function translate(locale, key2, vars) {
  const table = MESSAGES[locale] ?? en;
  return interpolate(table[key2] ?? en[key2] ?? key2, vars);
}

// src/version.ts
var VERSION = "0.5.20";

// src/payloads.ts
function setPolicyParams(input) {
  const params = {
    workflow_id: input.workflowId,
    mode: input.mode,
    confirmed: true
  };
  if (input.limits) params.limits = input.limits;
  return params;
}
function defineWorkflowParams(input) {
  const params = {
    key: input.key,
    graph: input.graph,
    confirmed: true
  };
  if (input.title) params.title = input.title;
  if (input.board) params.board = input.board;
  if (input.baseRevision !== void 0) params.base_revision = input.baseRevision;
  return params;
}
function importBoardParams(input) {
  const params = { confirmed: true };
  if (input.board) params.board = input.board;
  if (input.title) params.title = input.title;
  return params;
}
function assignAgentParams(input) {
  const params = {
    workflow_id: input.workflowId,
    node_id: input.nodeId,
    assignee: input.assignee,
    confirmed: true
  };
  if (input.reason) params.reason = input.reason;
  return params;
}
function createProjectParams(input) {
  const params = { name: input.name.trim(), confirmed: true };
  if (input.goal) params.goal = input.goal;
  if (input.description) params.description = input.description;
  if (input.repoPath) params.repo_path = input.repoPath;
  return params;
}
function renameProjectParams(input) {
  return { project_id: input.projectId, name: input.name.trim(), confirmed: true };
}
function retryStepParams(input) {
  return { workflow_id: input.workflowId, node_id: input.nodeId, confirmed: true };
}
function backupNowParams() {
  return { confirmed: true };
}
function templateSaveParams(input) {
  const params = { workflow_id: input.workflowId, name: input.name.trim(), confirmed: true };
  if (input.description && input.description.trim()) params.description = input.description.trim();
  return params;
}
function templateDeleteParams(input) {
  return { template_id: input.templateId, confirmed: true };
}
function pauseAllParams(input) {
  return { paused: input.paused, confirmed: true };
}
function importProjectParams(input) {
  const params = { document: input.document, confirmed: true };
  if (input.name && input.name.trim()) params.name = input.name.trim();
  return params;
}
function duplicateProjectParams(input) {
  const params = { project_id: input.projectId, confirmed: true };
  if (input.name && input.name.trim()) params.name = input.name.trim();
  return params;
}
function archiveProjectParams(input) {
  const params = { project_id: input.projectId, confirmed: true };
  if (input.reason) params.reason = input.reason;
  return params;
}
function restoreProjectParams(input) {
  return { project_id: input.projectId, confirmed: true };
}
function deleteProjectParams(input) {
  return { project_id: input.projectId, intent: "delete", confirmed: true };
}
function projectLinkParams(input) {
  return { project_id: input.projectId, workflow_id: input.workflowId, confirmed: true };
}
function projectUnlinkParams(input) {
  return { project_id: input.projectId, workflow_id: input.workflowId, confirmed: true };
}
function completeWorkflowParams(input) {
  const params = { workflow_id: input.workflowId, confirmed: true };
  if (input.reason) params.reason = input.reason;
  return params;
}
function parseGraphText(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: `not valid JSON: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (!parsed || typeof parsed !== "object") return { ok: false, error: "the plan must be a JSON object" };
  const candidate = parsed;
  if (!Array.isArray(candidate.nodes)) return { ok: false, error: 'the plan needs a "nodes" array' };
  if (candidate.edges !== void 0 && !Array.isArray(candidate.edges)) {
    return { ok: false, error: 'if given, "edges" must be an array' };
  }
  return {
    ok: true,
    graph: {
      nodes: candidate.nodes,
      edges: candidate.edges ?? []
    }
  };
}
function settingsSetParams(input) {
  const params = { key: input.key, confirmed: true };
  if (input.projectId) params.project_id = input.projectId;
  if (input.reset) params.reset = true;
  else params.value = input.value;
  return params;
}
function planStartParams(input) {
  return { project_id: input.projectId, confirmed: true };
}
function planRecordParams(input) {
  const params = { run_id: input.runId, state: input.state, confirmed: true };
  if (input.sessionId) params.session_id = input.sessionId;
  if (input.detail) params.detail = input.detail;
  return params;
}

// src/planRun.ts
function message(error) {
  return error instanceof Error ? error.message : String(error);
}
async function runPlanning(projectId, deps) {
  const started = await deps.startPlan(projectId);
  const runId = typeof started.effect?.run_id === "string" ? started.effect.run_id : "";
  const brief = typeof started.effect?.brief === "string" ? started.effect.brief : "";
  if (!started.ok || !runId || !brief) {
    return { ok: false, stage: "start", error: started.reason ?? started.error ?? "the backend returned no brief" };
  }
  let sessionId = "";
  try {
    const created = await deps.hostRequest("session.create", { request_id: runId });
    sessionId = typeof created?.session_id === "string" ? created.session_id : "";
    if (!sessionId) throw new Error("session.create answered without a session_id");
  } catch (error) {
    const detail = `session.create failed: ${message(error)}`;
    await deps.recordPlan({ runId, state: "failed", detail }).catch(() => void 0);
    return { ok: false, stage: "session", runId, error: detail };
  }
  try {
    await deps.hostRequest("prompt.submit", { session_id: sessionId, text: brief, submission_id: runId });
  } catch (error) {
    const detail = `prompt.submit failed: ${message(error)}`;
    await deps.recordPlan({ runId, state: "failed", sessionId, detail }).catch(() => void 0);
    return { ok: false, stage: "submit", runId, sessionId, error: detail };
  }
  const recorded = await deps.recordPlan({ runId, state: "submitted", sessionId }).catch((error) => ({ ok: false, reason: message(error) }));
  if (!recorded.ok) {
    return {
      ok: false,
      stage: "record",
      runId,
      sessionId,
      error: `the brief reached session ${sessionId}, but recording it failed: ${recorded.reason ?? recorded.error ?? ""}`
    };
  }
  return { ok: true, runId, sessionId };
}
function agentState(run, live) {
  if (run === null) return "none";
  if (run.state === "failed" || run.state !== "submitted" && !run.session_id) return "failed";
  const row = live?.find((s) => s.id === run.session_id);
  if (!row) return "closed";
  if (row.status === "waiting") return "waiting";
  if (row.status === "idle") return "idle";
  return "working";
}

// src/versionSkew.ts
function parts(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
function versionSkew(pane, backend) {
  if (!backend || backend === pane) return null;
  const a = parts(pane);
  const b = parts(backend);
  if (a === null || b === null) return { pane, backend, behind: "backend" };
  for (let i = 0; i < 3; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return { pane, backend, behind: x > y ? "backend" : "pane" };
  }
  return null;
}

// src/worker.ts
var HEARTBEAT_OVERDUE_S = 300;
function span(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  return `${Math.floor(s / 3600)} h`;
}
function workerLine(run) {
  if (!run) return null;
  const now = run.read_at_epoch;
  const attempt = run.attempt;
  if (run.status === "running") {
    if (!run.session_id) {
      return { tone: "stale", key: "worker.claimed", vars: { attempt, for: span(now - (run.started_at ?? now)) } };
    }
    const beat = run.last_heartbeat_at ?? run.started_at ?? now;
    const quiet = now - beat;
    if (quiet > HEARTBEAT_OVERDUE_S) {
      return { tone: "stale", key: "worker.quiet", vars: { attempt, quiet: span(quiet), profile: run.profile ?? "—" } };
    }
    return {
      tone: "live",
      key: "worker.running",
      vars: { attempt, for: span(now - (run.started_at ?? now)), beat: span(quiet), profile: run.profile ?? "—" }
    };
  }
  const ago = run.ended_at !== null ? span(now - run.ended_at) : "—";
  const outcome = run.outcome ?? run.status;
  const failed = ["crashed", "timed_out", "failed", "spawn_failed", "gave_up"].includes(outcome);
  return {
    tone: failed ? "error" : outcome === "blocked" ? "stale" : "plain",
    key: "worker.ended",
    vars: { attempt, outcome, ago }
  };
}
function cardStep(steps) {
  const running = [...steps].reverse().find((s) => s.running);
  return running ?? steps[steps.length - 1] ?? null;
}
function stepLabel(step) {
  return `${step.name}${step.running ? "" : " ✓"}`;
}

// src/notify.ts
function decide(items, mark) {
  const ids = items.map((i) => i.id).filter((id) => Number.isFinite(id));
  const highest = ids.length > 0 ? Math.max(...ids) : 0;
  if (mark === null) return { fresh: [], mark: highest, baseline: true };
  const fresh = items.filter((i) => i.state === "open" && i.id > mark).sort((a, b) => a.id - b.id);
  return { fresh, mark: Math.max(mark, highest), baseline: false };
}
function nextDelaySeconds(consecutiveFailures) {
  if (consecutiveFailures <= 0) return 60;
  return Math.min(900, 120 * 2 ** (consecutiveFailures - 1));
}
function markKey(profile) {
  return `attentionMark:${(profile.trim() || "default").toLowerCase()}`;
}
function inQuietHours(window2, now) {
  const m = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(window2.trim());
  if (!m) return false;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (start === end || start >= 1440 || end >= 1440) return false;
  const at = now.getHours() * 60 + now.getMinutes();
  return start < end ? at >= start && at < end : at >= start || at < end;
}
function deliver(decision, mark, quiet) {
  if (decision.baseline || mark === null) return { announce: [], mark: decision.mark };
  if (quiet && decision.fresh.length > 0) return { announce: [], mark };
  return { announce: decision.fresh, mark: decision.mark };
}

// src/orchestrator.ts
var CHOICE_KEY = "orchestratorProfile";
function clean(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
function makeChoiceStore(storage) {
  let memory = null;
  let current = clean(storage ? storage.get(CHOICE_KEY, null) : null);
  const listeners = /* @__PURE__ */ new Set();
  return {
    get: () => storage ? current : memory,
    set(profile) {
      const next = clean(profile);
      if (storage) {
        if (next === null) storage.remove(CHOICE_KEY);
        else storage.set(CHOICE_KEY, next);
        current = next;
      } else {
        memory = next;
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
function isUnknownMethod(message2) {
  return /unknown method/i.test(message2) || /-32601/.test(message2) || /method not found/i.test(message2);
}
function isNotInstalledHere(error) {
  if (error === null) return false;
  return /\b404\b/.test(error) && /not found/i.test(error) || isUnknownMethod(error);
}
function probeFromAnswer(answer) {
  const body = answer ?? null;
  if (body && body.ok && typeof body.body?.plugin_version === "string") {
    return { state: "ready", version: body.body.plugin_version };
  }
  return { state: "error", detail: `unexpected answer (status ${body?.status ?? "—"})` };
}
function probeFromError(error) {
  const message2 = error instanceof Error ? error.message : String(error);
  return isUnknownMethod(message2) ? { state: "missing", detail: message2 } : { state: "error", detail: message2 };
}
function choosableProfiles(routes) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const route of [...routes].sort((a, b) => Number(b.mode === "local") - Number(a.mode === "local"))) {
    const name = route.profile.trim() || "default";
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(name);
  }
  return out;
}
var START_FLOW_KEY = "startFlow";
var START_FLOW_TTL_MS = 10 * 6e4;
function requestStartFlow(storage, profile, now = Date.now()) {
  storage?.set(START_FLOW_KEY, { flow: "new-project", profile: profile.trim().toLowerCase(), at: now });
}
function takeStartFlow(storage, profile, now = Date.now()) {
  if (!storage) return false;
  const raw = storage.get(START_FLOW_KEY, null);
  if (raw === null) return false;
  const flag = raw;
  const valid = typeof flag === "object" && flag.flow === "new-project" && typeof flag.profile === "string" && typeof flag.at === "number";
  if (!valid || now - flag.at > START_FLOW_TTL_MS) {
    storage.remove(START_FLOW_KEY);
    return false;
  }
  if (flag.profile !== profile.trim().toLowerCase()) return false;
  storage.remove(START_FLOW_KEY);
  return true;
}

// src/studio.ts
var WORK_TYPES = /* @__PURE__ */ new Set(["task", "review", "recovery"]);
var ACTIVE = /* @__PURE__ */ new Set(["claimed", "running"]);
var WAITING = /* @__PURE__ */ new Set(["pending", "ready"]);
var STUCK = /* @__PURE__ */ new Set(["blocked", "failed", "stale"]);
function bucket(state) {
  const s = (state ?? "").trim();
  if (s === "done") return "done";
  if (ACTIVE.has(s)) return "active";
  if (WAITING.has(s)) return "waiting";
  if (STUCK.has(s)) return "stuck";
  return "not_started";
}
function stateMap(projection) {
  return new Map(projection.map((p) => [p.node_id, String(p.derived_state ?? "")]));
}
function metrics(graph, projection) {
  const states = stateMap(projection);
  const out = { planned: 0, done: 0, active: 0, waiting: 0, stuck: 0, notStarted: 0, percent: null };
  for (const node of graph?.nodes ?? []) {
    if (!WORK_TYPES.has(node.type)) continue;
    out.planned += 1;
    const b = bucket(states.get(node.id));
    if (b === "done") out.done += 1;
    else if (b === "active") out.active += 1;
    else if (b === "waiting") out.waiting += 1;
    else if (b === "stuck") out.stuck += 1;
    else out.notStarted += 1;
  }
  out.percent = out.planned ? Math.floor(out.done * 100 / out.planned) : null;
  return out;
}
function waves(graph) {
  const nodes = graph?.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const incoming = /* @__PURE__ */ new Map();
  for (const e of graph?.edges ?? []) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue;
    incoming.set(e.target, [...incoming.get(e.target) ?? [], e.source]);
  }
  const depth = /* @__PURE__ */ new Map();
  const visiting = /* @__PURE__ */ new Set();
  const level = (id) => {
    const known = depth.get(id);
    if (known !== void 0) return known;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let best = 0;
    for (const parent of incoming.get(id) ?? []) {
      const p = byId.get(parent);
      const add = p && WORK_TYPES.has(p.type) ? 1 : 0;
      best = Math.max(best, level(parent) + add);
    }
    visiting.delete(id);
    depth.set(id, best);
    return best;
  };
  const grouped = /* @__PURE__ */ new Map();
  for (const node of nodes) {
    if (!WORK_TYPES.has(node.type)) continue;
    const d = level(node.id);
    grouped.set(d, [...grouped.get(d) ?? [], node]);
  }
  return [...grouped.keys()].sort((a, b) => a - b).map((k) => grouped.get(k) ?? []);
}
function planRows(graph, projection) {
  const states = stateMap(projection);
  return waves(graph).flatMap((wave, i) => wave.map((node) => {
    const raw = states.get(node.id);
    const b = bucket(raw);
    return {
      id: node.id,
      title: (node.title ?? "").trim() || node.id,
      type: node.type,
      assignee: (node.assignee ?? "").trim() || null,
      wave: i + 1,
      state: b === "not_started" ? "not_started" : String(raw),
      bucket: b
    };
  }));
}
function boardCounts(boundTaskIds, cards, readFailed) {
  const ids = [...new Set(boundTaskIds.filter((id) => typeof id === "string" && id.length > 0))];
  const counts = {};
  let found = 0;
  for (const id of ids) {
    const card = cards?.[id];
    if (!card) continue;
    found += 1;
    const status = card.status ?? "unknown";
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return { bound: ids.length, found, missing: ids.length - found, unread: readFailed && found === 0 && ids.length > 0, counts };
}
function studioColumns(width) {
  if (width >= 1180) return "three";
  if (width >= 760) return "canvas-first";
  return "stacked";
}
var SIDE_BOUNDS = { left: [240, 560], right: [220, 520], canvasMin: 420, gaps: 30 };
var within = (value, [low, high]) => Math.min(high, Math.max(low, value));
function clampSides(total, wanted) {
  let left = within(wanted.left, SIDE_BOUNDS.left);
  let right = within(wanted.right, SIDE_BOUNDS.right);
  const room = total - SIDE_BOUNDS.canvasMin - SIDE_BOUNDS.gaps;
  if (total > 0 && left + right > room) {
    const over = left + right - room;
    const shrinkLeft = Math.min(left - SIDE_BOUNDS.left[0], over * (left / (left + right)));
    left -= shrinkLeft;
    right = Math.max(SIDE_BOUNDS.right[0], right - (over - shrinkLeft));
  }
  return { left: Math.round(left), right: Math.round(right) };
}
function readSides(value) {
  if (!value || typeof value !== "object") return null;
  const { left, right } = value;
  return typeof left === "number" && Number.isFinite(left) && typeof right === "number" && Number.isFinite(right) ? { left, right } : null;
}
function matchesProject(project, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = [project.name, project.goal ?? "", project.description ?? "", project.project_id].join("\n").toLowerCase();
  return words.every((w) => text.includes(w));
}
function sameSetting(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  }
  return a === b;
}
function toggleAgent(list, name, on, order) {
  const chosen = new Set(list);
  if (on) chosen.add(name);
  else chosen.delete(name);
  const shown = order.filter((n) => chosen.has(n));
  const rest = list.filter((n) => chosen.has(n) && !order.includes(n));
  if (on && !order.includes(name) && !rest.includes(name)) rest.push(name);
  return [...shown, ...rest];
}

// src/transfer.ts
var EXPORT_FORMAT = "hermes-orchestrator.project";
var EXPORT_FORMAT_VERSION = 1;
function exportFileName(name, isoDate) {
  const slug = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "project";
  return `${slug}.${isoDate.slice(0, 10)}.orchestrator.json`;
}
function readExport(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not JSON" };
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return { ok: false, reason: "not a JSON object" };
  const d = doc;
  if (d.format !== EXPORT_FORMAT) return { ok: false, reason: `not an orchestrator project export (${String(d.format ?? "no format")})` };
  if (d.format_version !== EXPORT_FORMAT_VERSION) {
    return { ok: false, reason: `format version ${String(d.format_version)}; this pane reads ${EXPORT_FORMAT_VERSION}` };
  }
  const project = d.project;
  const name = typeof project?.name === "string" ? project.name.trim() : "";
  if (!name) return { ok: false, reason: "the export names no project" };
  const plans = Array.isArray(d.workflows) ? d.workflows : null;
  if (plans === null) return { ok: false, reason: "the export has no list of plans" };
  const revisions = plans.reduce((n, p) => n + (Array.isArray(p?.revisions) ? p.revisions.length : 0), 0);
  const notIncluded = Array.isArray(d.not_included) ? d.not_included.map(String) : [];
  const { ok: _ok, ...document2 } = d;
  return { ok: true, document: document2, name, plans: plans.length, revisions, notIncluded };
}

// src/replay.ts
function stateFor(event, current) {
  switch (event.type) {
    case "orchestrator.task.created": {
      const status = event.payload?.status;
      return typeof status === "string" && status ? status : "ready";
    }
    case "orchestrator.task.create_failed":
      return "failed";
    case "kanban.task.claimed":
    case "kanban.worker.spawned":
    case "board.attempt.began":
      return "running";
    case "board.attempt.ended": {
      const outcome = event.payload?.outcome;
      if (outcome === "completed") return "done";
      if (outcome === "blocked") return "blocked";
      return current === "done" ? null : "waiting";
    }
    case "kanban.task.blocked":
      return "blocked";
    case "kanban.task.completed":
      return "done";
    case "kanban.task.updated": {
      const status = event.payload?.status;
      return typeof status === "string" && status ? status : null;
    }
    case "kanban.worker.exited":
    case "kanban.worker.stale_claim":
      return current === "done" ? null : "waiting";
    default:
      return null;
  }
}
function nodeOf(event, cardToNode) {
  if (event.node_id) return event.node_id;
  return event.kanban_task_id ? cardToNode[event.kanban_task_id] ?? null : null;
}
function replayStates(events, cardToNode, upTo) {
  const states = {};
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    if (event.id > upTo) break;
    const node = nodeOf(event, cardToNode);
    if (!node) continue;
    const next = stateFor(event, states[node]);
    if (next) states[node] = next;
  }
  return states;
}
function replayFrames(events, cardToNode) {
  const frames = [];
  const states = {};
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    const node = nodeOf(event, cardToNode);
    if (!node) continue;
    const next = stateFor(event, states[node]);
    if (!next || next === states[node]) continue;
    states[node] = next;
    frames.push({ ...event, node, state: next });
  }
  return frames;
}
function withBoardRuns(events, runs) {
  const board = [];
  for (const run of runs) {
    if (run.started_at) {
      board.push({
        id: 0,
        ts: run.started_at,
        type: "board.attempt.began",
        node_id: run.node_id,
        kanban_task_id: run.kanban_task_id,
        payload: { attempt: run.attempt }
      });
    }
    if (run.ended_at) {
      board.push({
        id: 0,
        ts: run.ended_at,
        type: "board.attempt.ended",
        node_id: run.node_id,
        kanban_task_id: run.kanban_task_id,
        payload: { attempt: run.attempt, outcome: run.outcome }
      });
    }
  }
  const time = (e) => {
    const t = Date.parse(e.ts);
    return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
  };
  const kind = (e) => {
    switch (e.type) {
      case "kanban.task.claimed":
      case "kanban.worker.spawned":
      case "board.attempt.began":
        return "began";
      case "kanban.task.completed":
        return "completed";
      case "kanban.task.blocked":
        return "blocked";
      case "kanban.worker.exited":
      case "kanban.worker.stale_claim":
        return "ended";
      case "board.attempt.ended": {
        const outcome = e.payload?.outcome;
        return outcome === "completed" || outcome === "blocked" ? String(outcome) : "ended";
      }
      default:
        return null;
    }
  };
  const seen = events.filter((e) => e.kanban_task_id && kind(e));
  const known = (b) => seen.some((e) => e.kanban_task_id === b.kanban_task_id && kind(e) === kind(b) && Math.abs(time(e) - time(b)) <= 2e3);
  const all = [
    ...[...events].sort((a, b) => a.id - b.id).map((e, i) => ({ e, rank: 0, i })),
    ...board.filter((b) => !known(b)).map((e, i) => ({ e, rank: 1, i }))
  ];
  all.sort((a, b) => time(a.e) - time(b.e) || a.rank - b.rank || a.i - b.i);
  return all.map(({ e }, i) => ({ ...e, id: i + 1 }));
}

// src/onboarding.ts
function firstSteps(f) {
  const reachable = f.backend === "ok";
  const raw = [
    { key: "backend", kind: "required", ok: reachable },
    { key: "bot", kind: "recommended", ok: f.orchestratorChosen },
    { key: "board", kind: "required", ok: f.boards > 0 },
    { key: "agents", kind: "required", ok: f.agents > 0 },
    { key: "autonomy", kind: "optional", ok: f.autonomySet },
    { key: "project", kind: "required", ok: f.projects > 0 },
    { key: "plan", kind: "required", ok: f.workflows > 0 }
  ];
  let nextGiven = false;
  return raw.map(({ key: key2, kind, ok }) => {
    const state = key2 !== "backend" && !reachable ? "unknown" : ok ? "done" : "open";
    const next = !nextGiven && kind === "required" && state !== "done";
    if (next) nextGiven = true;
    return { key: key2, kind, state, done: state === "done", next };
  });
}

// src/listview.ts
var WORK = /* @__PURE__ */ new Set(["task", "review", "recovery"]);
function flowOrder(nodes, edges) {
  const position = new Map(nodes.map((n, i) => [n.id, i]));
  const indegree = new Map(nodes.map((n) => [n.id, 0]));
  const next = /* @__PURE__ */ new Map();
  for (const e of edges) {
    if (!position.has(e.source) || !position.has(e.target)) continue;
    indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1);
    next.set(e.source, [...next.get(e.source) ?? [], e.target]);
  }
  const ready = nodes.filter((n) => indegree.get(n.id) === 0).map((n) => n.id);
  const out = [];
  while (ready.length > 0) {
    ready.sort((a, b) => position.get(a) - position.get(b));
    const id = ready.shift();
    out.push(id);
    for (const target of next.get(id) ?? []) {
      const left = indegree.get(target) - 1;
      indegree.set(target, left);
      if (left === 0) ready.push(target);
    }
  }
  const placed = new Set(out);
  return [...out, ...nodes.filter((n) => !placed.has(n.id)).map((n) => n.id)];
}
function planRows2(graph, projection, bindings) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const state = new Map(projection.map((p) => [p.node_id, p.derived_state]));
  const card = new Map(bindings.map((b) => [b.node_id, b.kanban_task_id]));
  return flowOrder(graph.nodes, graph.edges).map((id) => {
    const node = byId.get(id);
    const control = !WORK.has(node.type);
    const assignee = !control && node.assignee && node.assignee !== "unassigned" ? node.assignee : null;
    return {
      id,
      title: node.title || id,
      type: node.type,
      control,
      assignee,
      state: state.get(id) ?? null,
      card: card.get(id) ?? null
    };
  });
}
function stateCounts(rows) {
  const out = {};
  for (const row of rows) {
    if (row.control) continue;
    const key2 = row.state ?? "not started";
    out[key2] = (out[key2] ?? 0) + 1;
  }
  return out;
}
function boardTimes(items) {
  const out = {};
  for (const item of items) {
    if (!item.started_at) continue;
    const span2 = item.completed_at ? (Date.parse(item.completed_at) - Date.parse(item.started_at)) / 1e3 : NaN;
    out[item.node_id] = {
      started: item.started_at,
      finished: item.completed_at,
      seconds: Number.isFinite(span2) && span2 >= 0 ? Math.round(span2) : null
    };
  }
  return out;
}
function formatDuration(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

// src/host-sessions.ts
var SESSIONS_CHANGED = "sessions.changed";
async function fetchStoredSessions(host3, limit = 25) {
  try {
    const result = await host3.request("session.list", { limit });
    const rows = Array.isArray(result?.sessions) ? result.sessions : [];
    return {
      ok: true,
      rows,
      gaps: [
        "session.list denies sub-agent and kanban sources (gateway-contract.generated.ts:7158), so worker sessions never appear here."
      ]
    };
  } catch (error) {
    return { ok: false, rows: [], gaps: [hostGap("session.list", error)] };
  }
}
async function fetchActiveSessions(host3) {
  try {
    const result = await host3.request("session.active_list", {});
    const rows = Array.isArray(result?.sessions) ? result.sessions : [];
    return { ok: true, rows, gaps: [] };
  } catch (error) {
    return { ok: false, rows: [], gaps: [hostGap("session.active_list", error)] };
  }
}
function hostGap(method, error) {
  const detail = error instanceof Error ? error.message : String(error);
  return `${method} failed: ${detail} — the gateway socket may not be open yet.`;
}
function createPulse() {
  let count = 0;
  let lastAt = null;
  const listeners = /* @__PURE__ */ new Set();
  return {
    notify: () => {
      count += 1;
      lastAt = Date.now();
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => count,
    lastAt: () => lastAt
  };
}
var sessionPulse = createPulse();

// src/api.ts
import { host } from "@hermes/plugin-sdk";

// src/scope.ts
function key(profile) {
  const trimmed = (profile ?? "").trim().toLowerCase();
  return trimmed === "" ? "default" : trimmed;
}
function actingProfile(h) {
  const chosen = (h.chosen?.() ?? "").trim();
  if (chosen) {
    const connectionId2 = h.connectionId();
    return { profile: chosen, connectionId: connectionId2, viaGateway: key(chosen) === key(h.gatewayProfile()), chosen: true };
  }
  const owner = h.owner();
  const profile = (owner?.profile ?? "").trim() || h.focusedProfile().trim() || "default";
  const connectionId = owner?.connectionId ?? h.connectionId();
  const gatewayConnection = h.connectionId();
  const sameConnection = !connectionId || !gatewayConnection || connectionId === gatewayConnection;
  return { profile, connectionId, viaGateway: key(profile) === key(h.gatewayProfile()) && sameConnection, chosen: false };
}
async function routeFor(h, acting2) {
  if (h.profileRoutes) {
    const routes = await h.profileRoutes(acting2.connectionId ?? void 0).catch(() => []);
    const hit = routes.find((r) => key(r.profile) === key(acting2.profile) && (!acting2.connectionId || r.connectionId === acting2.connectionId));
    if (hit) return hit;
  }
  return acting2.profile;
}
function refuse(acting2, gateway) {
  throw new Error(`This Hermes Desktop cannot address profile "${acting2.profile}" from a plugin (no host.requestProfile), and its default door reaches profile "${gateway}" instead — nothing was sent, so nothing landed in the wrong profile. Focus a chat of profile "${gateway}" to use the orchestrator there.`);
}
async function scopedRequest(h, method, params, timeoutMs) {
  const acting2 = actingProfile(h);
  if (acting2.viaGateway) return h.request(method, params, timeoutMs);
  if (!h.requestProfile) refuse(acting2, h.gatewayProfile());
  const route = await routeFor(h, acting2);
  return h.requestProfile(route, method, params, timeoutMs);
}
async function scopedSequence(h, run) {
  const acting2 = actingProfile(h);
  if (acting2.viaGateway) return run(h.request);
  if (!h.requestProfile) refuse(acting2, h.gatewayProfile());
  const route = await routeFor(h, acting2);
  const requestProfile = h.requestProfile;
  const release = h.retainProfile ? await h.retainProfile(route) : null;
  try {
    return await run((method, params, timeoutMs) => requestProfile(route, method, params, timeoutMs));
  } finally {
    release?.();
  }
}

// src/api.ts
var choiceStore = makeChoiceStore(null);
var boundStorage = null;
var choiceListeners = /* @__PURE__ */ new Set();
function pluginStorage() {
  return boundStorage;
}
function bindChoiceStorage(storage) {
  boundStorage = storage ?? null;
  choiceStore = makeChoiceStore(storage ?? null);
  choiceListeners.forEach((listener) => listener());
}
var orchestratorChoice = {
  get: () => choiceStore.get(),
  set: (profile) => {
    choiceStore.set(profile);
    choiceListeners.forEach((listener) => listener());
  },
  subscribe: (listener) => {
    choiceListeners.add(listener);
    return () => {
      choiceListeners.delete(listener);
    };
  }
};
var hostScope = {
  owner: () => host.state.focusedSessionOwner?.get() ?? null,
  focusedProfile: () => host.state.profile.get() ?? "",
  // An older desktop without the atom also had `profile` = the gateway profile, so the two agree there.
  gatewayProfile: () => host.state.gatewayProfile?.get() ?? host.state.profile.get() ?? "",
  connectionId: () => host.state.connectionId.get(),
  chosen: () => orchestratorChoice.get(),
  request: (method, params, timeoutMs) => host.request(method, params, timeoutMs),
  ...typeof host.requestProfile === "function" ? { requestProfile: (route, method, params, timeoutMs) => host.requestProfile(route, method, params, timeoutMs) } : {},
  ...typeof host.profileRoutes === "function" ? { profileRoutes: (connectionId) => host.profileRoutes(connectionId) } : {},
  ...typeof host.retainProfile === "function" ? { retainProfile: (route) => host.retainProfile(route) } : {}
};
function acting() {
  return actingProfile(hostScope);
}
var scopedHost = {
  request: (method, params = {}, timeoutMs) => scopedRequest(hostScope, method, params, timeoutMs)
};
function inScopedSequence(run) {
  return scopedSequence(hostScope, run);
}
function restReachesActing() {
  const where = acting();
  if (!where.chosen) return true;
  const focused = host.state.focusedSessionOwner?.get()?.profile ?? host.state.profile.get() ?? "";
  const norm = (value) => value.trim().toLowerCase() || "default";
  return norm(focused) === norm(where.profile);
}
var PLUGIN_ID = "hermes-orchestrator";
var MutationTransportFailure = class extends Error {
  method;
  gaps;
  constructor(method, message2) {
    super(`${method}: ${message2}`);
    this.name = "MutationTransportFailure";
    this.method = method;
    this.gaps = ["the mutation never reached the gateway, so nothing was written"];
  }
};
var ReadFailure = class extends Error {
  status;
  gaps;
  constructor(message2, status, gaps) {
    super(message2);
    this.name = "ReadFailure";
    this.status = status;
    this.gaps = gaps;
  }
};
function qs(params) {
  const parts2 = [];
  for (const [key2, value] of Object.entries(params)) {
    if (value === void 0 || value === null || value === "") continue;
    parts2.push(`${encodeURIComponent(key2)}=${encodeURIComponent(String(value))}`);
  }
  return parts2.length ? `?${parts2.join("&")}` : "";
}
function gapsOf(body) {
  if (body && typeof body === "object") {
    const gaps = body.gaps;
    if (Array.isArray(gaps)) return gaps.filter((g) => typeof g === "string");
  }
  return [];
}
async function call(ctx, path, params = {}) {
  const target = `${path}${qs(params)}`;
  let answer;
  try {
    answer = await scopedRequest(hostScope, RPC.read, { path: target }, 8e3);
  } catch (error) {
    const message2 = error instanceof Error ? error.message : String(error);
    if (isUnknownMethod(message2) && restReachesActing()) {
      try {
        return await ctx.rest(target, { method: "GET", timeoutMs: 8e3 });
      } catch (restError) {
        const restMessage = restError instanceof Error ? restError.message : String(restError);
        throw new ReadFailure(`${path}: ${restMessage}`, 0, gapsOf(restError));
      }
    }
    if (isUnknownMethod(message2)) {
      throw new ReadFailure(`${path}: 404: {"detail":"Plugin not found"} — profile "${acting().profile}" has no orchestrator backend that answers the shared read (not installed, not enabled, or older than 0.5.5)`, 404, []);
    }
    throw new ReadFailure(`${path}: ${message2}`, 0, []);
  }
  if (answer && answer.ok && answer.status >= 200 && answer.status < 300) return answer.body;
  const status = Number(answer?.status ?? 0);
  const detail = answer?.body !== void 0 ? JSON.stringify(answer.body) : String(answer?.error ?? "no answer");
  throw new ReadFailure(`${path}: ${status}: ${detail}`, status, gapsOf(answer?.body));
}
function makeApi(ctx) {
  return {
    health: () => call(ctx, "/health"),
    status: () => call(ctx, "/status"),
    events: (input) => call(ctx, "/events", { after: input.after, workflow_id: input.workflowId, limit: input.limit }),
    detail: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}`),
    validate: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/validate`),
    dryRun: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/dry-run`),
    agents: () => call(ctx, "/agents"),
    board: (input) => call(ctx, "/board", {
      board: input.board,
      status: input.status,
      assignee: input.assignee,
      limit: input.limit,
      preview: input.preview === false ? "0" : "1"
    }),
    preflight: () => call(ctx, "/preflight"),
    settings: (input = {}) => call(ctx, "/settings", input.projectId ? { project_id: input.projectId } : {}),
    projects: (input = {}) => call(ctx, "/projects", {
      include_archived: input.includeArchived ? "1" : "0"
    }),
    policy: () => call(ctx, "/policy"),
    attention: (input = {}) => call(ctx, "/attention", {
      workflow_id: input.workflowId,
      state: input.state,
      limit: input.limit
    }),
    workerTrail: (input) => call(ctx, "/worker-trail", { task_id: input.taskId, board: input.board ?? void 0 }),
    diagnostics: () => call(ctx, "/diagnostics"),
    revisions: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/revisions`),
    templates: () => call(ctx, "/templates"),
    runs: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/runs`),
    projectExport: (projectId) => call(ctx, `/projects/${encodeURIComponent(projectId)}/export`),
    workerTrails: (input) => call(ctx, "/worker-trail", { task_ids: input.taskIds.join(","), board: input.board ?? void 0 }),
    mutate: mutations
  };
}
var RPC = {
  read: `plugin.${PLUGIN_ID}.read`,
  createTasks: `plugin.${PLUGIN_ID}.create_tasks`,
  handoff: `plugin.${PLUGIN_ID}.handoff`,
  attentionReply: `plugin.${PLUGIN_ID}.attention_reply`,
  pause: `plugin.${PLUGIN_ID}.pause`,
  setPolicy: `plugin.${PLUGIN_ID}.policy_set`,
  defineWorkflow: `plugin.${PLUGIN_ID}.define_workflow`,
  importBoard: `plugin.${PLUGIN_ID}.import_board`,
  assignAgent: `plugin.${PLUGIN_ID}.assign_agent`,
  projectCreate: `plugin.${PLUGIN_ID}.project_create`,
  projectRename: `plugin.${PLUGIN_ID}.project_rename`,
  projectImport: `plugin.${PLUGIN_ID}.project_import`,
  pauseAll: `plugin.${PLUGIN_ID}.pause_all`,
  templateSave: `plugin.${PLUGIN_ID}.template_save`,
  backupNow: `plugin.${PLUGIN_ID}.backup_now`,
  retryStep: `plugin.${PLUGIN_ID}.retry_step`,
  templateDelete: `plugin.${PLUGIN_ID}.template_delete`,
  projectDuplicate: `plugin.${PLUGIN_ID}.project_duplicate`,
  projectArchive: `plugin.${PLUGIN_ID}.project_archive`,
  projectRestore: `plugin.${PLUGIN_ID}.project_restore`,
  projectDelete: `plugin.${PLUGIN_ID}.project_delete`,
  projectLink: `plugin.${PLUGIN_ID}.project_link`,
  projectUnlink: `plugin.${PLUGIN_ID}.project_unlink`,
  workflowComplete: `plugin.${PLUGIN_ID}.workflow_complete`,
  settingsSet: `plugin.${PLUGIN_ID}.settings_set`,
  projectPlanStart: `plugin.${PLUGIN_ID}.project_plan_start`,
  projectPlanRecord: `plugin.${PLUGIN_ID}.project_plan_record`
};
async function send(method, params) {
  let answer;
  try {
    answer = await scopedRequest(hostScope, method, params, 2e4);
  } catch (error) {
    throw new MutationTransportFailure(method, error instanceof Error ? error.message : String(error));
  }
  if (!answer || typeof answer !== "object" || typeof answer.action !== "string") {
    throw new MutationTransportFailure(method, `replied with ${JSON.stringify(answer)?.slice(0, 160) ?? "nothing"} instead of a mutation answer`);
  }
  return answer;
}
var mutations = {
  createTasks: (input) => send(RPC.createTasks, {
    workflow_id: input.workflowId,
    node_ids: input.nodeIds,
    assignees: input.assignees,
    confirmed: input.confirmed
  }),
  handoff: (input) => send(RPC.handoff, {
    workflow_id: input.workflowId,
    kind: input.kind,
    node_id: input.nodeId,
    task_id: input.taskId,
    parent_node_id: input.parentNodeId,
    parent_task_id: input.parentTaskId,
    child_node_id: input.childNodeId,
    child_task_id: input.childTaskId,
    body: input.body,
    summary: input.summary,
    reviewer: input.reviewer,
    confirmed: input.confirmed
  }),
  attentionReply: (input) => send(RPC.attentionReply, {
    attention_id: input.attentionId,
    confirmed: true,
    text: input.text,
    resolve: input.resolve ?? true
  }),
  setPause: (input) => send(RPC.pause, {
    workflow_id: input.workflowId,
    paused: input.paused,
    reason: input.reason,
    confirmed: input.confirmed
  }),
  /** Autonomy is the person's own decision; the payload builder guarantees the literal `true` the
   *  handler requires, and `limits` is omitted when the form did not change it (the backend then keeps
   *  what is stored rather than resetting it). */
  setPolicy: (input) => send(RPC.setPolicy, setPolicyParams(input)),
  /** Store a plan as a new revision. Writes our rows only — no Kanban task is created here. */
  defineWorkflow: (input) => send(RPC.defineWorkflow, defineWorkflowParams(input)),
  /** Adopt the board the preview is showing, as a workflow of our own. Confirmed click required. */
  importBoard: (input) => send(RPC.importBoard, importBoardParams(input)),
  /** Name the agent for one node. Refused for a node already bound to a task (Hermes has no re-assign). */
  assignAgent: (input) => send(RPC.assignAgent, assignAgentParams(input)),
  projectCreate: (input) => send(RPC.projectCreate, createProjectParams(input)),
  projectRename: (input) => send(RPC.projectRename, renameProjectParams(input)),
  pauseAll: (input) => send(RPC.pauseAll, pauseAllParams(input)),
  templateSave: (input) => send(RPC.templateSave, templateSaveParams(input)),
  backupNow: () => send(RPC.backupNow, backupNowParams()),
  retryStep: (input) => send(RPC.retryStep, retryStepParams(input)),
  templateDelete: (input) => send(RPC.templateDelete, templateDeleteParams(input)),
  projectImport: (input) => send(RPC.projectImport, importProjectParams(input)),
  projectDuplicate: (input) => send(RPC.projectDuplicate, duplicateProjectParams(input)),
  projectArchive: (input) => send(RPC.projectArchive, archiveProjectParams(input)),
  projectRestore: (input) => send(RPC.projectRestore, restoreProjectParams(input)),
  /** The one project verb that removes rows: its payload carries `intent: 'delete'` as a second lock. */
  projectDelete: (input) => send(RPC.projectDelete, deleteProjectParams(input)),
  /** Put a plan into a project. Both sides must exist; linking twice is not an error. */
  projectLink: (input) => send(RPC.projectLink, projectLinkParams(input)),
  projectUnlink: (input) => send(RPC.projectUnlink, projectUnlinkParams(input)),
  /** Finish a workflow. The answer names the bound cards that still look unfinished, as gaps. */
  completeWorkflow: (input) => send(RPC.workflowComplete, completeWorkflowParams(input)),
  /** Change or reset one setting. The backend validates the value against its declared spec. */
  setSetting: (input) => send(RPC.settingsSet, settingsSetParams(input)),
  /** Record a planning run and receive the brief (step 1 of `runPlanning`). */
  projectPlanStart: (input) => send(RPC.projectPlanStart, planStartParams(input)),
  /** Record which session received the brief, or why sending failed (step 4 of `runPlanning`). */
  projectPlanRecord: (input) => send(RPC.projectPlanRecord, planRecordParams(input))
};
function nextCursor(payload, current) {
  return payload.events.length ? payload.next_cursor : current;
}

// src/index.tsx
import { Fragment, jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var bare = (method) => method.replace(`plugin.${PLUGIN_ID}.`, "");
var VERB = {
  createTasks: bare(RPC.createTasks),
  handoff: bare(RPC.handoff),
  attentionReply: bare(RPC.attentionReply),
  pause: bare(RPC.pause),
  setPolicy: bare(RPC.setPolicy),
  defineWorkflow: bare(RPC.defineWorkflow),
  importBoard: bare(RPC.importBoard),
  assignAgent: bare(RPC.assignAgent),
  projectCreate: bare(RPC.projectCreate),
  projectRename: bare(RPC.projectRename),
  projectImport: bare(RPC.projectImport),
  pauseAll: bare(RPC.pauseAll),
  templateSave: bare(RPC.templateSave),
  backupNow: bare(RPC.backupNow),
  retryStep: bare(RPC.retryStep),
  templateDelete: bare(RPC.templateDelete),
  projectDuplicate: bare(RPC.projectDuplicate),
  projectArchive: bare(RPC.projectArchive),
  projectRestore: bare(RPC.projectRestore),
  projectDelete: bare(RPC.projectDelete),
  projectLink: bare(RPC.projectLink),
  projectUnlink: bare(RPC.projectUnlink),
  workflowComplete: bare(RPC.workflowComplete),
  settingsSet: bare(RPC.settingsSet)
};
var POLICY_MODES = ["manual", "assisted", "autonomous", "unattended"];
var HANDOFF_KINDS = ["comment", "link", "review", "unblock"];
var TASK_NODE_TYPES = ["task", "review", "recovery"];
var PAUSE_SCOPE_FALLBACK = "Paused means this plugin will not create or change Kanban work for this workflow. It does not stop Hermes' dispatcher from dispatching tasks that are already ready — that engine is the host's, and taking it over would be a second scheduler (ARCHITECTURE.md § 9).";
var LOCAL_PLUGIN_ID = PLUGIN_ID;
var LOCAL_PLUGIN_VERSION = VERSION;
var PAGE_PATH = "/hermes-orchestrator";
var SIDES_KEY = "studioSides";
var DIRECTION_KEY = "graphDirection";
var POLL_MS = 5e3;
var LOG_WINDOW = 200;
var LINE = `1px solid ${C.strokeFaint}`;
var S = {
  page: { padding: "1rem 1.25rem 2rem", fontSize: 13, lineHeight: 1.5, color: C.text },
  head: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" },
  title: { fontSize: 17, fontWeight: 600, color: C.text },
  version: { fontFamily: FONT.mono, fontSize: 12, color: C.textMuted },
  // Background and border colour come from the host's own `desktop-input-chrome` class (the class its Input and
  // Select use), which follows the theme; `--ui-bg-input` alone stays light in dark mode.
  select: {
    font: "inherit",
    fontSize: 12,
    padding: "0.25rem 0.5rem",
    borderRadius: RADIUS.sm,
    maxWidth: "100%",
    borderWidth: 1,
    borderStyle: "solid",
    color: C.text
  },
  note: { margin: "0.6rem 0 1rem", color: C.textSecondary, maxWidth: "78ch" },
  cols: { display: "grid", gridTemplateColumns: "minmax(280px, 1fr) minmax(260px, 340px)", gap: "1rem", alignItems: "start" },
  colsNarrow: { gridTemplateColumns: "1fr" },
  card: {
    border: `1px solid ${C.stroke}`,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    marginBottom: "0.9rem",
    background: C.card
  },
  cardHead: {
    display: "flex",
    justifyContent: "space-between",
    gap: "0.5rem",
    alignItems: "center",
    padding: "0.4rem 0.65rem",
    borderBottom: LINE,
    color: C.textMuted,
    fontSize: 11,
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em"
  },
  cardBody: { padding: "0.5rem 0.65rem" },
  rows: { display: "grid" },
  row: { display: "grid", gridTemplateColumns: "minmax(110px, 34%) 1fr", gap: "0.6rem", padding: "0.28rem 0.65rem" },
  rowAlt: { borderTop: LINE },
  label: { color: C.textMuted },
  mono: { fontFamily: FONT.mono, wordBreak: "break-word" },
  pick: {
    display: "block",
    width: "100%",
    textAlign: "left",
    font: "inherit",
    cursor: "pointer",
    color: C.text,
    padding: "0.35rem 0.65rem",
    border: "none",
    background: "transparent"
  },
  pickOn: { fontWeight: 600, background: C.subtle, boxShadow: `inset 2px 0 0 ${C.primary}` },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: { textAlign: "left", fontWeight: 600, color: C.textMuted, padding: "0.25rem 0.4rem", fontSize: 11 },
  td: { padding: "0.25rem 0.4rem", borderTop: LINE, verticalAlign: "top" },
  gaps: { margin: 0, paddingLeft: "1.1rem", color: C.textSecondary },
  empty: { padding: "0.6rem", color: C.textMuted },
  subhead: {
    fontSize: 11,
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: C.textMuted
  },
  chip: {
    display: "inline-block",
    fontFamily: FONT.mono,
    fontSize: 11,
    padding: "0 0.3rem",
    background: C.subtle,
    border: `1px solid ${C.stroke}`,
    borderRadius: RADIUS.sm,
    marginRight: "0.25rem"
  }
};
var BADGE_VARIANT = { live: "success", stale: "warn", error: "destructive", plain: "muted", accent: "default" };
function Badge({ tone, title, children }) {
  return /* @__PURE__ */ jsx2(HostBadge, { variant: BADGE_VARIANT[tone], title, children });
}
var TRAIL_POLL_MS = 3e3;
function useWorkerTrail(api, run, taskId, board) {
  const live = !!run && run.status === "running" && !!taskId;
  const key2 = live ? `${board ?? ""}\0${taskId}\0${run?.run_id ?? ""}` : null;
  const [steps, setSteps] = useState2([]);
  const [error, setError] = useState2(null);
  useEffect2(() => {
    setSteps([]);
    setError(null);
    if (!key2 || !taskId) return void 0;
    let stopped = false;
    let timer = null;
    const tick = async () => {
      try {
        const answer = await api.workerTrail({ taskId, board });
        if (stopped) return;
        setSteps(answer.steps);
        setError(answer.steps.length === 0 && answer.gaps.length > 0 ? answer.gaps[0] : null);
        if (!answer.running) return;
      } catch (failure) {
        if (!stopped) setError(failure instanceof Error ? failure.message : String(failure));
        return;
      }
      if (!stopped) timer = setTimeout(() => {
        void tick();
      }, TRAIL_POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
    };
  }, [key2]);
  return { steps, error, live };
}
function WorkerRunRow({ api, run, taskId, board }) {
  const t = useT();
  const [openError, setOpenError] = useState2(null);
  const { steps, error: trailError, live } = useWorkerTrail(api, run, taskId, board);
  const line = workerLine(run);
  if (!line || !run) return null;
  const kind = line.key.slice("worker.".length);
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.row, ...S.rowAlt, alignItems: "flex-start" }, children: [
    /* @__PURE__ */ jsx2("span", { style: S.label, children: t("row.worker") }),
    /* @__PURE__ */ jsxs2("div", { style: { display: "flex", flexDirection: "column", gap: "0.3rem", minWidth: 0, flex: 1 }, children: [
      /* @__PURE__ */ jsxs2("div", { style: { display: "flex", alignItems: "baseline", gap: "0.4rem", flexWrap: "wrap", minWidth: 0 }, children: [
        /* @__PURE__ */ jsx2(Badge, { tone: line.tone, children: t(`worker.badge.${kind}`) }),
        /* @__PURE__ */ jsx2("span", { style: { ...S.mono, whiteSpace: "normal", overflowWrap: "anywhere" }, children: t(line.key, line.vars) })
      ] }),
      run.session_id && /* @__PURE__ */ jsx2("div", { children: /* @__PURE__ */ jsx2(
        Button,
        {
          variant: "outline",
          size: "xs",
          type: "button",
          title: t("worker.openHint", { profile: run.profile ?? "—" }),
          onClick: () => {
            setOpenError(null);
            host2.openSession(run.session_id, run.profile ? { profile: run.profile } : {}).catch((error) => setOpenError(error instanceof Error ? error.message : String(error)));
          },
          children: t("worker.open")
        }
      ) }),
      live && /* @__PURE__ */ jsx2(
        "div",
        {
          "data-worker-trail": true,
          style: { display: "flex", flexDirection: "column", gap: "0.15rem", fontSize: 12 },
          title: t("worker.trail.basis"),
          children: steps.length > 0 ? /* @__PURE__ */ jsxs2(Fragment, { children: [
            steps.filter((s) => s.running).slice(-1).map((s, i) => /* @__PURE__ */ jsx2("span", { style: S.mono, children: t("worker.trail.now", { name: s.name }) }, `now-${i}`)),
            steps.some((s) => !s.running) && /* @__PURE__ */ jsx2("span", { style: { ...S.mono, color: C.textMuted, whiteSpace: "normal", overflowWrap: "anywhere" }, children: t("worker.trail.recent", { list: steps.filter((s) => !s.running).slice(-3).reverse().map((s) => `${s.name} ✓`).join(" · ") }) })
          ] }) : trailError !== null ? /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, whiteSpace: "normal" }, children: t("worker.trail.unreadable", { error: trailError }) }) : /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted }, children: t("worker.trail.none") })
        }
      ),
      openError && /* @__PURE__ */ jsx2("span", { style: { ...S.mono, color: C.textMuted, whiteSpace: "normal" }, children: t("agent.openFailed", { error: openError }) })
    ] })
  ] });
}
function Row({ label, value, alt }) {
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.row, ...alt ? S.rowAlt : void 0 }, children: [
    /* @__PURE__ */ jsx2("span", { style: S.label, children: label }),
    /* @__PURE__ */ jsx2("span", { style: S.mono, children: value })
  ] });
}
function useT() {
  const hostT = usePluginI18n(PLUGIN_ID);
  return useMemo2(
    () => typeof hostT === "function" ? (key2, vars) => interpolate(hostT(key2), vars) : (key2, vars) => translate("en", key2, vars),
    [hostT]
  );
}
var FillSlot = createContext(false);
function Card({ title, right, children, flexBody = false }) {
  const fill = useContext(FillSlot);
  if (!fill) {
    return /* @__PURE__ */ jsxs2("div", { style: S.card, children: [
      /* @__PURE__ */ jsxs2("div", { style: S.cardHead, children: [
        /* @__PURE__ */ jsx2("span", { children: title }),
        right
      ] }),
      children
    ] });
  }
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.card, marginBottom: 0, display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }, children: [
    /* @__PURE__ */ jsxs2("div", { style: S.cardHead, children: [
      /* @__PURE__ */ jsx2("span", { children: title }),
      right
    ] }),
    /* @__PURE__ */ jsx2("div", { style: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", ...flexBody ? { display: "flex", flexDirection: "column" } : {} }, children: /* @__PURE__ */ jsx2(FillSlot.Provider, { value: false, children }) })
  ] });
}
function Slot({ grow, children }) {
  return /* @__PURE__ */ jsx2("div", { style: { flex: `${grow} 1 0`, minHeight: 0, display: "flex", flexDirection: "column" }, children: /* @__PURE__ */ jsx2(FillSlot.Provider, { value: true, children }) });
}
function useResource(load, deps) {
  const [state, setState] = useState2({ data: null, loading: false, error: null, gaps: [], at: null });
  const alive = useRef2(true);
  useEffect2(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const run = useCallback2(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    load().then(
      (data) => {
        if (!alive.current) return;
        const gaps = data.gaps;
        const honest = data.honesty?.gaps;
        setState({
          data,
          loading: false,
          error: null,
          gaps: [...Array.isArray(gaps) ? gaps : [], ...Array.isArray(honest) ? honest : []].map(String),
          at: (/* @__PURE__ */ new Date()).toLocaleTimeString()
        });
      },
      (error) => {
        if (!alive.current) return;
        const message2 = error instanceof Error ? error.message : String(error);
        setState({ data: null, loading: false, error: message2, gaps: error instanceof ReadFailure ? error.gaps : [], at: null });
      }
    );
  }, deps);
  useEffect2(() => {
    run();
  }, [run]);
  return [state, run];
}
var IDLE_MUTATION = { phase: "idle", label: null, result: null, transportError: null };
function useMutation() {
  const [outcome, setOutcome] = useState2(IDLE_MUTATION);
  const inFlight = useRef2(false);
  const run = useCallback2(async (fn, label) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setOutcome({ phase: "running", label, result: null, transportError: null });
    let settled;
    try {
      settled = { phase: "settled", label, result: await fn(), transportError: null };
    } catch (error) {
      settled = {
        phase: "settled",
        label,
        result: null,
        transportError: error instanceof Error ? error.message : String(error)
      };
    } finally {
      inFlight.current = false;
    }
    setOutcome(settled);
  }, []);
  const reset = useCallback2(() => {
    if (inFlight.current) return;
    setOutcome(IDLE_MUTATION);
  }, []);
  return { outcome, run, reset };
}
function ReadState({ read, label }) {
  const t = useT();
  if (read.loading && read.data === null) return /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("read.reading", { label }) });
  if (read.error !== null && read.data === null) {
    return /* @__PURE__ */ jsxs2("div", { style: S.empty, children: [
      /* @__PURE__ */ jsx2("div", { children: t("read.failed", { label, error: read.error }) }),
      read.gaps.length > 0 && /* @__PURE__ */ jsx2("ul", { style: S.gaps, children: read.gaps.map((g, i) => /* @__PURE__ */ jsx2("li", { children: g }, i)) })
    ] });
  }
  return null;
}
function useEventLog(api, workflowId) {
  const [events, setEvents] = useState2([]);
  const [cursor, setCursor] = useState2(0);
  const [tone, setTone] = useState2("plain");
  const [detail, setDetail] = useState2("starting");
  const [paused, setPaused] = useState2(false);
  const inflight = useRef2(false);
  const timer = useRef2(null);
  const alive = useRef2(true);
  useEffect2(() => {
    alive.current = true;
    setEvents([]);
    setCursor(0);
    return () => {
      alive.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [workflowId]);
  useEffect2(() => {
    if (paused) {
      setTone("stale");
      setDetail("paused by you");
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      return;
    }
    const tick = async () => {
      if (!alive.current || inflight.current) return;
      inflight.current = true;
      try {
        const page = await api.events({ after: cursor, workflowId: workflowId ?? void 0, limit: 50 });
        if (!alive.current) return;
        if (page.events.length > 0) {
          setEvents((prev) => {
            const merged = [...prev, ...page.events.filter((e) => !prev.some((p) => p.id === e.id))];
            return merged.slice(-LOG_WINDOW);
          });
          setCursor(nextCursor(page, cursor));
        }
        setTone("live");
        setDetail(`poll ${Math.round(POLL_MS / 1e3)}s · cursor ${page.next_cursor}`);
      } catch (error) {
        if (!alive.current) return;
        setTone("error");
        setDetail(error instanceof Error ? error.message : String(error));
      } finally {
        inflight.current = false;
        if (alive.current) timer.current = setTimeout(() => void tick(), POLL_MS);
      }
    };
    void tick();
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [api, workflowId, cursor, paused]);
  return { events, cursor, tone, detail, paused, setPaused };
}
function nodeActivity(items, t, steps = {}) {
  const out = {};
  for (const item of items) {
    const line = workerLine(item.run ?? null);
    if (!line) continue;
    const kind = line.key.slice("worker.".length);
    const step = kind === "running" ? steps[item.node_id] ?? null : null;
    const text = step ? t("worker.node.runningStep", { ...line.vars, step: stepLabel(step) }) : t(`worker.node.${kind}`, line.vars);
    out[item.node_id] = {
      text: item.run && item.run.attempt > 1 ? `#${item.run.attempt} ${text}` : text,
      tone: line.tone,
      live: line.tone === "live"
    };
  }
  return out;
}
function useRunningSteps(api, items, board) {
  const running = items.filter((i) => i.run?.status === "running" && i.kanban_task_id);
  const key2 = running.map((i) => `${i.node_id}=${i.kanban_task_id}`).sort().join(",");
  const [steps, setSteps] = useState2({});
  useEffect2(() => {
    setSteps({});
    if (!key2) return void 0;
    const byTask = new Map(running.map((i) => [String(i.kanban_task_id), i.node_id]));
    let stopped = false;
    let timer = null;
    const tick = async () => {
      try {
        const answer = await api.workerTrails({ taskIds: [...byTask.keys()], board });
        if (stopped) return;
        const next = {};
        for (const [taskId, trail] of Object.entries(answer.trails)) {
          const nodeId = byTask.get(taskId);
          if (nodeId) next[nodeId] = cardStep(trail.steps);
        }
        setSteps(next);
      } catch {
      }
      if (!stopped) timer = setTimeout(() => {
        void tick();
      }, TRAIL_POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
    };
  }, [key2, board]);
  return steps;
}
function toCanvasGraph(graph) {
  if (graph === null) return null;
  return {
    nodes: graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      ...n.title !== null && n.title !== void 0 ? { title: n.title } : {},
      ...n.assignee !== null && n.assignee !== void 0 ? { assignee: n.assignee } : {}
    })),
    edges: graph.edges.map((e) => ({
      source: e.source,
      target: e.target,
      ...e.condition !== null && e.condition !== void 0 ? { condition: e.condition } : {}
    }))
  };
}
function toCanvasProjection(rows) {
  return rows.map((r) => ({
    node_id: r.node_id,
    ...r.kanban_task_id !== null ? { kanban_task_id: r.kanban_task_id } : {},
    ...r.kanban_status !== null ? { kanban_status: r.kanban_status } : {},
    ...r.lease_state !== null ? { lease_state: r.lease_state } : {},
    ...r.derived_state !== null ? { derived_state: r.derived_state } : {},
    ...r.basis !== null ? { basis: r.basis } : {},
    ...r.seen_at !== null ? { seen_at: r.seen_at } : {}
  }));
}
function boardBadge(read, loaded, t) {
  if (read.bound === 0) return { tone: "plain", text: t("graph.noBoundTasks") };
  if (!loaded || read.unread) return { tone: "plain", text: t("graph.boardUnknown") };
  if (read.missing > 0) return { tone: "stale", text: t("graph.boardMissing", { missing: read.missing, bound: read.bound }) };
  const c = read.counts;
  const done = c.done ?? 0;
  const risky = (c.blocked ?? 0) + (c.failed ?? 0);
  return {
    tone: risky > 0 ? "stale" : done === read.found ? "live" : "plain",
    text: t("graph.boardCards", { done, total: read.found, running: c.running ?? 0, blocked: risky })
  };
}
function Gaps({ gaps, cap = 6 }) {
  const t = useT();
  if (gaps.length === 0) return null;
  const shown = gaps.slice(0, cap);
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
    /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("gaps.title") }),
    /* @__PURE__ */ jsxs2("ul", { style: S.gaps, children: [
      shown.map((g, i) => /* @__PURE__ */ jsx2("li", { children: g }, i)),
      gaps.length > shown.length && /* @__PURE__ */ jsx2("li", { children: t("gaps.more", { count: gaps.length - shown.length }) })
    ] })
  ] });
}
function Findings({ findings }) {
  const t = useT();
  if (findings.length === 0) return null;
  return /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
    /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
      /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.rule") }),
      /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.node") }),
      /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.finding") })
    ] }) }),
    /* @__PURE__ */ jsx2("tbody", { children: findings.map((f, i) => /* @__PURE__ */ jsxs2("tr", { children: [
      /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: f.rule }),
      /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: f.node_id ?? "—" }),
      /* @__PURE__ */ jsx2("td", { style: S.td, children: f.message })
    ] }, i)) })
  ] });
}
function cellText(value) {
  if (value === null || value === void 0 || value === "") return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
function effectTaskIds(effect) {
  if (!effect) return [];
  const out = /* @__PURE__ */ new Set();
  const single = ["target_task", "task_id"];
  for (const key2 of single) {
    const v2 = effect[key2];
    if (typeof v2 === "string" && v2 !== "") out.add(v2);
  }
  const created = effect.created;
  if (Array.isArray(created)) {
    for (const row of created) {
      if (row && typeof row === "object") {
        const t = row.task_id;
        if (typeof t === "string" && t !== "") out.add(t);
      }
    }
  }
  return [...out];
}
function MutationOutcomeView({
  outcome,
  onDismiss
}) {
  const t = useT();
  const [open, setOpen] = useState2(false);
  if (outcome.phase === "idle") return null;
  if (outcome.phase === "running") {
    return /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("call.sent", { label: outcome.label ?? t("call.theRequest") }) });
  }
  if (outcome.transportError !== null) {
    return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
      /* @__PURE__ */ jsx2(Row, { label: t("row.transport"), value: outcome.transportError }),
      /* @__PURE__ */ jsx2("div", { style: { ...S.empty, padding: "0.3rem 0 0" }, children: t("call.noReply", { handoff: VERB.handoff, create: VERB.createTasks }) })
    ] });
  }
  const r = outcome.result;
  if (r === null) return null;
  const ids = effectTaskIds(r.effect);
  const requires = r.policy?.requires ?? [];
  const breached = r.policy?.limits_breached ?? [];
  const dismissButton = onDismiss && /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: onDismiss, children: t("call.dismiss") });
  if (r.ok && !open) {
    return /* @__PURE__ */ jsxs2("div", { style: { borderTop: LINE }, "data-outcome": "folded", children: [
      /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, display: "flex", alignItems: "flex-start", gap: "0.5rem" }, children: [
        /* @__PURE__ */ jsx2(Badge, { tone: "live", children: t("call.written") }),
        /* @__PURE__ */ jsx2("span", { title: r.reason, style: {
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          lineHeight: 1.4
        }, children: r.reason })
      ] }),
      /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, paddingTop: 0, display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }, children: [
        ids.length > 0 && /* @__PURE__ */ jsx2("span", { style: { ...S.mono, color: C.textMuted }, children: ids.join(", ") }),
        /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", "aria-expanded": false, onClick: () => setOpen(true), children: t("call.details") }),
        dismissButton
      ] })
    ] });
  }
  return /* @__PURE__ */ jsxs2("div", { style: { borderTop: LINE }, "data-outcome": "open", children: [
    /* @__PURE__ */ jsx2(Row, { label: r.ok ? t("call.written") : t("call.refused"), value: r.reason }),
    r.policy && /* @__PURE__ */ jsx2(
      Row,
      {
        label: t("row.policy"),
        alt: true,
        value: t("call.modePolicy", {
          action: r.policy.action,
          verdict: r.policy.allowed ? t("call.allowed") : t("call.notAllowed"),
          reason: r.policy.reason
        })
      }
    ),
    requires.length > 0 && /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: t("call.notSatisfied") }),
      /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody, paddingTop: 0 }, children: requires.map((req, i) => /* @__PURE__ */ jsx2("li", { style: S.mono, children: req }, i)) })
    ] }),
    breached.length > 0 && /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody }, children: breached.map((b, i) => /* @__PURE__ */ jsx2("li", { style: S.mono, children: t("call.limitBreached", { limit: b }) }, i)) }),
    ids.length > 0 && /* @__PURE__ */ jsx2(Row, { label: t("row.tasks"), alt: true, value: ids.join(", ") }),
    r.effect?.kanban_writes !== void 0 && /* @__PURE__ */ jsx2(Row, { label: t("row.kanban"), alt: true, value: String(r.effect.kanban_writes) }),
    Array.isArray(r.created) && r.created.length > 0 && /* @__PURE__ */ jsxs2("table", { style: { ...S.table, marginTop: "0.3rem" }, children: [
      /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.node") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.taskCreated") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.assignee") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.status") })
      ] }) }),
      /* @__PURE__ */ jsx2("tbody", { children: r.created.map((c, i) => /* @__PURE__ */ jsxs2("tr", { children: [
        /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: cellText(c.node_id) }),
        /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: cellText(c.task_id) }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: cellText(c.assignee) }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: cellText(c.status) })
      ] }, i)) })
    ] }),
    Array.isArray(r.skipped) && r.skipped.length > 0 && /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: t("call.notCreated") }),
      /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody, paddingTop: 0 }, children: r.skipped.map((s, i) => /* @__PURE__ */ jsxs2("li", { children: [
        /* @__PURE__ */ jsx2("span", { style: S.mono, children: cellText(s.node_id) }),
        " — ",
        cellText(s.reason)
      ] }, i)) })
    ] }),
    /* @__PURE__ */ jsx2(Gaps, { gaps: r.gaps }),
    (onDismiss || r.ok) && /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }, children: [
      r.ok && /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", "aria-expanded": true, onClick: () => setOpen(false), children: t("call.lessDetails") }),
      dismissButton,
      onDismiss && /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("call.dismissNote") })
    ] })
  ] });
}
function ConfirmControl({
  ack,
  onAck,
  disabled,
  busy,
  buttonLabel,
  onClick,
  children
}) {
  const t = useT();
  const blocked = disabled !== null;
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
    /* @__PURE__ */ jsxs2("label", { style: { display: "flex", gap: "0.5rem", alignItems: "flex-start", cursor: blocked ? "default" : "pointer" }, children: [
      /* @__PURE__ */ jsx2(
        Checkbox,
        {
          checked: ack,
          disabled: blocked || busy,
          onCheckedChange: (next) => onAck(next === true),
          style: { marginTop: "0.15rem" }
        }
      ),
      /* @__PURE__ */ jsx2("span", { children })
    ] }),
    blocked && /* @__PURE__ */ jsx2("div", { style: { ...S.empty, padding: "0.35rem 0 0" }, children: disabled }),
    /* @__PURE__ */ jsxs2("div", { style: { display: "flex", gap: "0.5rem", alignItems: "center", marginTop: "0.5rem" }, children: [
      /* @__PURE__ */ jsx2(Button, { type: "button", variant: "default", size: "sm", disabled: blocked || busy || !ack, onClick, children: busy ? t("confirm.sending") : buttonLabel }),
      !blocked && !ack && /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("confirm.tickFirst") })
    ] })
  ] });
}
function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline
}) {
  return /* @__PURE__ */ jsxs2("label", { style: { display: "grid", gap: "0.2rem", marginTop: "0.45rem" }, children: [
    /* @__PURE__ */ jsx2("span", { style: S.label, children: label }),
    multiline ? /* @__PURE__ */ jsx2(Textarea, { size: "sm", rows: 3, value, placeholder, onChange: (e) => onChange(e.target.value) }) : /* @__PURE__ */ jsx2(Input, { size: "sm", type: "text", value, placeholder, onChange: (e) => onChange(e.target.value) })
  ] });
}
function ProjectBar({ api, workflows, refreshKey, onOpenWorkflow, createAsk = 0 }) {
  const t = useT();
  const [read, reload] = useResource(() => api.projects({ includeArchived: true }), [refreshKey]);
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot);
  const [live] = useResource(() => fetchActiveSessions(scopedHost), [pulse]);
  const [globals] = useResource(() => api.settings(), []);
  const [autoResult, setAutoResult] = useState2(null);
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  const [creating, setCreating] = useState2(createAsk > 0);
  useEffect2(() => {
    if (createAsk > 0) setCreating(true);
  }, [createAsk]);
  const [name, setName] = useState2("");
  const [goal, setGoal] = useState2("");
  const [pending, setPending] = useState2(null);
  const [renameTo, setRenameTo] = useState2("");
  const [linkWorkflow, setLinkWorkflow] = useState2("");
  const [query, setQuery] = useState2("");
  const [importing, setImporting] = useState2(null);
  const [importName, setImportName] = useState2("");
  const fileInput = useRef2(null);
  const [exported, setExported] = useState2(null);
  const open = (kind, p, nameDraft) => {
    setAck(false);
    mutation.reset();
    setImporting(null);
    if (nameDraft !== void 0) setRenameTo(nameDraft);
    setPending({ kind, id: p.project_id, name: p.name, count: p.workflow_count });
  };
  const exportProject = async (p) => {
    try {
      const doc = await api.projectExport(p.project_id);
      if (!doc.ok) throw new Error(String(doc.error ?? "the backend refused the export"));
      const { ok: _ok, ...content } = doc;
      const file = exportFileName(p.name, (/* @__PURE__ */ new Date()).toISOString());
      const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 6e4);
      setExported({ id: p.project_id, text: t("project.exported", { file }) });
    } catch (error) {
      setExported({ id: p.project_id, text: t("project.exportFailed", { error: error instanceof Error ? error.message : String(error) }) });
    }
  };
  const allRows = read.data?.projects ?? [];
  const rows = allRows.filter((p) => matchesProject(p, query));
  const busy = mutation.outcome.phase === "running";
  const settled = mutation.outcome.phase === "settled";
  const trimmed = name.trim();
  const autoPlan = goal.trim() !== "" && globals.data?.settings.find((s) => s.key === "auto_plan_on_create")?.value === true;
  const afterWrite = () => {
    setAck(false);
    setPending(null);
    reload();
  };
  return /* @__PURE__ */ jsxs2(
    Card,
    {
      title: t("project.title"),
      right: /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", gap: "0.4rem" }, children: [
        /* @__PURE__ */ jsx2(
          "input",
          {
            ref: fileInput,
            type: "file",
            accept: ".json,application/json",
            style: { display: "none" },
            "aria-label": t("project.importPick"),
            onChange: (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              void file.text().then((text) => {
                const preview = readExport(text);
                setImporting({ file: file.name, preview });
                setImportName(preview.ok ? preview.name : "");
                setAck(false);
                mutation.reset();
              });
            }
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            variant: "outline",
            size: "sm",
            type: "button",
            title: t("project.importPick"),
            onClick: () => fileInput.current?.click(),
            children: t("project.import")
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            variant: "outline",
            size: "sm",
            type: "button",
            onClick: () => {
              setCreating(!creating);
              setPending(null);
              mutation.reset();
            },
            children: creating ? t("project.close") : t("project.new")
          }
        )
      ] }),
      children: [
        importing !== null && /* @__PURE__ */ jsxs2("div", { "data-import-panel": true, style: S.cardBody, children: [
          !importing.preview.ok ? /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted }, children: t("project.importInvalid", { reason: importing.preview.reason }) }) : settled ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
            mutation.reset();
            setImporting(null);
            afterWrite();
          } }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
            /* @__PURE__ */ jsx2("div", { children: t("project.importPreview", { plans: importing.preview.plans, revisions: importing.preview.revisions, file: importing.file }) }),
            /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.2rem" }, children: t("project.importLeavesOut") }),
            /* @__PURE__ */ jsx2(Field, { label: t("project.name"), value: importName, onChange: setImportName }),
            /* @__PURE__ */ jsx2(
              ConfirmControl,
              {
                ack,
                onAck: setAck,
                disabled: importName.trim() === "" ? t("project.nameRequired") : null,
                busy,
                buttonLabel: t("send.verb", { verb: VERB.projectImport }),
                onClick: () => {
                  const preview = importing.preview;
                  if (!preview.ok) return;
                  void mutation.run(
                    () => api.mutate.projectImport({ document: preview.document, name: importName.trim() }),
                    `${VERB.projectImport} ${importing.file}`
                  ).then(() => reload());
                },
                children: importing.preview.ok ? t("project.ack.import", { to: importName.trim(), plans: importing.preview.plans }) : ""
              }
            )
          ] }),
          /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", onClick: () => {
            setImporting(null);
            mutation.reset();
          }, children: t("project.importClose") }) })
        ] }),
        creating && /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
          /* @__PURE__ */ jsx2(Field, { label: t("project.name"), value: name, onChange: setName, placeholder: t("project.namePlaceholder") }),
          /* @__PURE__ */ jsx2(
            Field,
            {
              label: t("project.goal"),
              value: goal,
              onChange: setGoal,
              placeholder: t("project.goalPlaceholder"),
              multiline: true
            }
          ),
          settled ? /* @__PURE__ */ jsxs2(Fragment, { children: [
            /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
              mutation.reset();
              setAutoResult(null);
              afterWrite();
            } }),
            autoResult === "running" && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("plan.running") }),
            autoResult !== null && autoResult !== "running" && /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: autoResult.ok ? t("plan.ok", { session: autoResult.sessionId }) : t("plan.failed", { stage: autoResult.stage, error: autoResult.error }) })
          ] }) : /* @__PURE__ */ jsx2(
            ConfirmControl,
            {
              ack,
              onAck: setAck,
              disabled: trimmed === "" ? t("project.nameRequired") : null,
              busy,
              buttonLabel: t("send.verb", { verb: VERB.projectCreate }),
              onClick: () => {
                let created = null;
                const planAfter = autoPlan;
                void mutation.run(
                  async () => {
                    created = await api.mutate.projectCreate({ name: trimmed, goal: goal.trim() || void 0 });
                    return created;
                  },
                  `${VERB.projectCreate} ${trimmed}`
                ).then(async () => {
                  afterWrite();
                  const made = created;
                  const projectId = made?.ok ? made.effect?.project_id : void 0;
                  if (!planAfter || typeof projectId !== "string") return;
                  setAutoResult("running");
                  const out = await inScopedSequence((request) => runPlanning(projectId, {
                    startPlan: (id) => api.mutate.projectPlanStart({ projectId: id }),
                    recordPlan: (input) => api.mutate.projectPlanRecord(input),
                    hostRequest: request
                  })).catch((error) => ({
                    ok: false,
                    stage: "start",
                    error: error instanceof Error ? error.message : String(error)
                  }));
                  setAutoResult(out);
                  reload();
                });
              },
              children: autoPlan ? t("project.ack.createAndPlan") : t("project.ack.create")
            }
          )
        ] }),
        allRows.length > 1 && /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx2("div", { style: { flex: "1 1 16rem", maxWidth: 420 }, children: /* @__PURE__ */ jsx2(
            Input,
            {
              size: "sm",
              type: "search",
              value: query,
              "aria-label": t("project.search"),
              placeholder: t("project.searchPlaceholder"),
              onChange: (e) => setQuery(e.target.value)
            }
          ) }),
          query.trim() !== "" && /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, fontSize: 13 }, children: t("project.searchCount", { shown: rows.length, total: allRows.length }) })
        ] }),
        allRows.length === 0 && !creating && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("project.none") }),
        allRows.length > 0 && rows.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("project.searchNone", { query: query.trim() }) }),
        rows.map((p) => /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
          /* @__PURE__ */ jsxs2("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap" }, children: [
            /* @__PURE__ */ jsx2("strong", { children: p.name }),
            /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("project.plans", { count: p.workflow_count }) }),
            /* @__PURE__ */ jsx2(Badge, { tone: p.status === "archived" ? "stale" : "plain", children: p.status }),
            /* @__PURE__ */ jsx2("span", { style: { ...S.mono, opacity: 0.6 }, children: p.project_id }),
            /* @__PURE__ */ jsxs2(DropdownMenu, { children: [
              /* @__PURE__ */ jsx2(DropdownMenuTrigger, { asChild: true, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", "aria-label": t("project.moreFor", { name: p.name }), children: t("project.more") }) }),
              /* @__PURE__ */ jsxs2(DropdownMenuContent, { align: "end", children: [
                /* @__PURE__ */ jsx2(DropdownMenuItem, { title: t("project.exportHint"), onSelect: () => {
                  void exportProject(p);
                }, children: t("project.export") }),
                /* @__PURE__ */ jsx2(DropdownMenuItem, { onSelect: () => open("duplicate", p, t("project.copyName", { name: p.name })), children: t("project.duplicate") }),
                /* @__PURE__ */ jsx2(DropdownMenuItem, { onSelect: () => open("rename", p, p.name), children: t("project.rename") }),
                /* @__PURE__ */ jsx2(DropdownMenuItem, { onSelect: () => {
                  setLinkWorkflow(workflows[0]?.workflow_id ?? "");
                  open("link", p);
                }, children: t("project.link") }),
                p.status === "archived" ? /* @__PURE__ */ jsx2(DropdownMenuItem, { onSelect: () => open("restore", p), children: t("project.restore") }) : /* @__PURE__ */ jsx2(DropdownMenuItem, { onSelect: () => open("archive", p), children: t("project.archive") }),
                /* @__PURE__ */ jsx2(DropdownMenuSeparator, {}),
                /* @__PURE__ */ jsx2(DropdownMenuItem, { variant: "destructive", onSelect: () => open("delete", p), children: t("project.delete") })
              ] })
            ] })
          ] }),
          exported !== null && exported.id === p.project_id && /* @__PURE__ */ jsx2("div", { "data-exported": true, style: { color: C.textMuted, fontSize: 12, marginTop: "0.2rem" }, children: exported.text }),
          p.goal && /* @__PURE__ */ jsx2("div", { style: { opacity: 0.85, marginTop: "0.25rem", whiteSpace: "pre-wrap" }, children: p.goal }),
          /* @__PURE__ */ jsx2(ProjectStatus, { project: p, live: live.data?.ok ? live.data.rows : null, onOpenWorkflow }),
          /* @__PURE__ */ jsx2(PlanControl, { api, project: p, onChanged: reload }),
          pending !== null && pending.id === p.project_id && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.4rem" }, children: settled ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
            mutation.reset();
            afterWrite();
          } }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
            pending.kind === "link" && (workflows.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("project.noWorkflows") }) : /* @__PURE__ */ jsxs2("label", { style: { ...S.version, display: "block", marginBottom: "0.3rem" }, children: [
              t("project.pickWorkflow"),
              " ",
              /* @__PURE__ */ jsx2(
                "select",
                {
                  className: "desktop-input-chrome",
                  "aria-label": t("project.pickWorkflow"),
                  style: S.select,
                  value: linkWorkflow,
                  disabled: busy,
                  onChange: (e) => {
                    setLinkWorkflow(e.target.value);
                    setAck(false);
                  },
                  children: workflows.map((w) => /* @__PURE__ */ jsx2("option", { value: w.workflow_id, children: w.title ?? w.key ?? w.workflow_id }, w.workflow_id))
                }
              )
            ] })),
            (pending.kind === "rename" || pending.kind === "duplicate") && /* @__PURE__ */ jsx2(Field, { label: t("project.name"), value: renameTo, onChange: setRenameTo }),
            /* @__PURE__ */ jsx2(
              ConfirmControl,
              {
                ack,
                onAck: setAck,
                disabled: pending.kind === "link" && workflows.length === 0 ? t("project.noWorkflows") : pending.kind === "link" && linkWorkflow === "" ? t("project.pickWorkflow") : (pending.kind === "rename" || pending.kind === "duplicate") && renameTo.trim() === "" ? t("project.nameRequired") : pending.kind === "rename" && renameTo.trim() === pending.name ? t("project.renameSame") : null,
                busy,
                buttonLabel: pending.kind === "archive" ? t("send.verb", { verb: VERB.projectArchive }) : pending.kind === "restore" ? t("send.verb", { verb: VERB.projectRestore }) : pending.kind === "rename" ? t("send.verb", { verb: VERB.projectRename }) : pending.kind === "link" ? t("send.verb", { verb: VERB.projectLink }) : pending.kind === "duplicate" ? t("send.verb", { verb: VERB.projectDuplicate }) : t("send.verb", { verb: VERB.projectDelete }),
                onClick: () => {
                  const target = pending;
                  void mutation.run(
                    () => target.kind === "archive" ? api.mutate.projectArchive({ projectId: target.id }) : target.kind === "restore" ? api.mutate.projectRestore({ projectId: target.id }) : target.kind === "rename" ? api.mutate.projectRename({ projectId: target.id, name: renameTo.trim() }) : target.kind === "link" ? api.mutate.projectLink({ projectId: target.id, workflowId: linkWorkflow }) : target.kind === "duplicate" ? api.mutate.projectDuplicate({ projectId: target.id, name: renameTo.trim() }) : api.mutate.projectDelete({ projectId: target.id }),
                    `${target.kind} ${target.id}`
                  ).then(afterWrite);
                },
                children: t(`project.ack.${pending.kind}`, {
                  name: pending.name,
                  project: pending.name,
                  count: pending.count,
                  to: renameTo.trim(),
                  plan: workflows.find((w) => w.workflow_id === linkWorkflow)?.title ?? linkWorkflow
                })
              }
            )
          ] }) })
        ] }, p.project_id))
      ]
    }
  );
}
function ProjectStatus({ project, live, onOpenWorkflow }) {
  const t = useT();
  const [openError, setOpenError] = useState2(null);
  const p = project.progress ?? null;
  const run = project.latest_run ?? null;
  const state = agentState(run, live);
  const session = run?.session_id ?? "—";
  const pct = p?.percent ?? 0;
  return /* @__PURE__ */ jsxs2("div", { style: { marginTop: "0.35rem" }, children: [
    p === null ? /* @__PURE__ */ jsx2("div", { style: { opacity: 0.75 }, children: t("progress.unknown") }) : p.planned === 0 ? /* @__PURE__ */ jsx2("div", { style: { opacity: 0.75 }, children: t("progress.none") }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2(
        "div",
        {
          role: "progressbar",
          "aria-label": t("progress.aria", { percent: pct }),
          "aria-valuemin": 0,
          "aria-valuemax": 100,
          "aria-valuenow": pct,
          style: { height: 6, borderRadius: 3, background: C.subtle, overflow: "hidden", maxWidth: 420 },
          children: /* @__PURE__ */ jsx2("div", { style: { width: `${pct}%`, height: "100%", background: p.stuck > 0 ? C.yellow : C.primary } })
        }
      ),
      /* @__PURE__ */ jsx2("div", { style: { opacity: 0.85, marginTop: "0.2rem" }, children: t("progress.line", {
        done: p.done,
        planned: p.planned,
        active: p.active,
        waiting: p.waiting,
        stuck: p.stuck,
        notStarted: p.not_started
      }) })
    ] }),
    state !== "none" && /* @__PURE__ */ jsxs2("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap", marginTop: "0.25rem" }, children: [
      /* @__PURE__ */ jsx2(Badge, { tone: state === "failed" ? "error" : state === "waiting" ? "stale" : state === "working" ? "live" : "plain", children: state === "failed" ? t("agent.failed", { detail: run?.detail || "—" }) : t(`agent.${state}`, { session }) }),
      run?.session_id && /* @__PURE__ */ jsx2(
        Button,
        {
          variant: "outline",
          size: "sm",
          type: "button",
          onClick: () => {
            setOpenError(null);
            const where = acting();
            host2.openSession(run.session_id, where.viaGateway ? {} : { profile: where.profile }).catch((error) => setOpenError(error instanceof Error ? error.message : String(error)));
          },
          children: t("agent.open")
        }
      )
    ] }),
    openError && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("agent.openFailed", { error: openError }) }),
    p !== null && p.workflows.length > 0 && /* @__PURE__ */ jsx2("div", { style: { display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.25rem" }, children: p.workflows.map((w) => /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: () => onOpenWorkflow(w.workflow_id), children: t("project.showPlan", { title: w.title ?? w.workflow_id, done: w.done, planned: w.planned }) }, w.workflow_id)) })
  ] });
}
function PlanControl({ api, project, onChanged }) {
  const t = useT();
  const [armed, setArmed] = useState2(false);
  const [ack, setAck] = useState2(false);
  const [phase, setPhase] = useState2("idle");
  const [result, setResult] = useState2(null);
  const description = (project.goal || project.description || "").trim();
  return /* @__PURE__ */ jsxs2("div", { style: { marginTop: "0.35rem" }, children: [
    !armed && project.status === "active" && /* @__PURE__ */ jsx2(
      Button,
      {
        variant: "outline",
        size: "sm",
        type: "button",
        disabled: description === "",
        title: description === "" ? t("plan.needsGoal") : void 0,
        onClick: () => {
          setArmed(true);
          setAck(false);
          setResult(null);
        },
        children: t("plan.button")
      }
    ),
    armed && (result !== null ? /* @__PURE__ */ jsxs2("div", { style: { ...S.card, marginBottom: 0 }, children: [
      /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: result.ok ? t("plan.ok", { session: result.sessionId }) : t("plan.failed", { stage: result.stage, error: result.error }) }),
      /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: () => {
        setArmed(false);
        setResult(null);
      }, children: t("project.close") }) })
    ] }) : /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack,
        onAck: setAck,
        busy: phase === "running",
        disabled: description === "" ? t("plan.needsGoal") : null,
        buttonLabel: phase === "running" ? t("plan.running") : t("plan.send"),
        onClick: () => {
          setPhase("running");
          void inScopedSequence((request) => runPlanning(project.project_id, {
            startPlan: (projectId) => api.mutate.projectPlanStart({ projectId }),
            recordPlan: (input) => api.mutate.projectPlanRecord(input),
            hostRequest: request
          })).then((out) => setResult(out)).catch((error) => setResult({
            ok: false,
            stage: "start",
            error: error instanceof Error ? error.message : String(error)
          })).finally(() => {
            setPhase("idle");
            setAck(false);
            onChanged();
          });
        },
        children: t("plan.ack", { name: project.name })
      }
    ))
  ] });
}
function DiagnosticsCard({ api }) {
  const t = useT();
  const [read, reload] = useResource(() => api.diagnostics(), []);
  const [saved, setSaved] = useState2(null);
  const [backingUp, setBackingUp] = useState2(false);
  const [backupAck, setBackupAck] = useState2(false);
  const backup = useMutation();
  const data = read.data;
  const save = () => {
    if (!data) return;
    const file = `orchestrator-diagnostics.${data.generated_at.slice(0, 19).replace(/[:T]/g, "-")}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
    setSaved(file);
  };
  const problems = data?.recent_problems ?? [];
  const summary = data?.probe_summary ?? null;
  return /* @__PURE__ */ jsx2(Card, { title: t("diag.title"), right: /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", gap: "0.4rem" }, children: [
    /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", onClick: () => {
      setSaved(null);
      reload();
    }, children: t("pane.reload") }),
    /* @__PURE__ */ jsx2(
      Button,
      {
        variant: "outline",
        size: "sm",
        type: "button",
        disabled: !data,
        title: data ? t("diag.saveHint") : t("diag.loading"),
        onClick: save,
        children: t("diag.save")
      }
    ),
    /* @__PURE__ */ jsx2(
      Button,
      {
        variant: backingUp ? "secondary" : "outline",
        size: "sm",
        type: "button",
        title: t("backup.hint"),
        onClick: () => {
          setBackingUp(!backingUp);
          setBackupAck(false);
          backup.reset();
        },
        children: t("backup.button")
      }
    )
  ] }), children: data === null ? /* @__PURE__ */ jsx2(ReadState, { read, label: t("diag.title") }) : /* @__PURE__ */ jsxs2("div", { "data-diagnostics": true, style: S.cardBody, children: [
    /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted }, children: t("diag.what") }),
    /* @__PURE__ */ jsxs2("div", { style: { marginTop: "0.35rem" }, children: [
      t("diag.versions", {
        plugin: String(data.versions.plugin ?? "?"),
        schema: String(data.versions.schema ?? "?"),
        hermes: String(data.versions.hermes ?? "?")
      }),
      " · ",
      t("diag.size", {
        mb: data.data.database_bytes === null ? "?" : (data.data.database_bytes / 1048576).toFixed(1),
        dir: data.data.directory
      }),
      summary && /* @__PURE__ */ jsxs2(Fragment, { children: [
        " · ",
        t("diag.probes", { ok: summary.ok ?? 0, other: (summary.degraded ?? 0) + (summary.missing ?? 0) + (summary.unknown ?? 0) })
      ] })
    ] }),
    /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.35rem" }, children: (data.data.migration_backups ?? []).length === 0 ? t("diag.noBackups") : t("diag.backups", {
      count: (data.data.migration_backups ?? []).length,
      newest: (data.data.migration_backups ?? [])[(data.data.migration_backups ?? []).length - 1].file
    }) }),
    /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.35rem" }, children: problems.length === 0 ? t("diag.noProblems") : t("diag.problems", { count: problems.length }) }),
    problems.slice(0, 5).map((p) => /* @__PURE__ */ jsxs2("div", { style: { ...S.mono, fontSize: 11, color: C.textMuted, marginTop: "0.15rem" }, children: [
      p.at.slice(0, 19).replace("T", " "),
      " · ",
      p.type,
      " · ",
      p.reason
    ] }, p.event)),
    saved && /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.35rem" }, children: t("diag.saved", { file: saved }) }),
    backingUp && /* @__PURE__ */ jsx2("div", { "data-backup": true, style: { marginTop: "0.5rem", paddingTop: "0.5rem", borderTop: LINE }, children: backup.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: backup.outcome, onDismiss: () => {
      backup.reset();
      setBackingUp(false);
      setBackupAck(false);
    } }) : /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack: backupAck,
        onAck: setBackupAck,
        disabled: null,
        busy: backup.outcome.phase === "running",
        buttonLabel: t("send.verb", { verb: VERB.backupNow }),
        onClick: () => {
          void backup.run(() => api.mutate.backupNow(), VERB.backupNow).then(() => reload());
        },
        children: t("backup.ack", { dir: data.data.directory })
      }
    ) }),
    /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.35rem" }, children: t("diag.note") })
  ] }) });
}
function SettingsPane({ api }) {
  const t = useT();
  const [scope, setScope] = useState2(null);
  const [projects] = useResource(() => api.projects(), []);
  const [read, reload] = useResource(() => api.settings({ projectId: scope }), [scope]);
  const mutation = useMutation();
  const [editing, setEditing] = useState2(null);
  const [draft, setDraft] = useState2("");
  const [ack, setAck] = useState2(false);
  const [agentsRead] = useResource(() => api.agents(), []);
  const agentNames = (agentsRead.data?.agents ?? []).map((a) => a.name);
  useEffect2(() => {
    setEditing(null);
    setAck(false);
    mutation.reset();
  }, [scope]);
  const projectRows = projects.data?.projects ?? [];
  const scopeName = scope === null ? t("settings.scope.global") : t("settings.scope.project", { name: projectRows.find((p) => p.project_id === scope)?.name ?? scope });
  const show = (row, v2) => Array.isArray(v2) ? v2.length === 0 ? t("settings.agents.all") : v2.join(", ") : row.kind === "bool" ? v2 ? t("settings.on") : t("settings.off") : row.kind === "choice" ? t(`settings.choice.${String(v2)}`) : String(v2) === "" ? t("settings.empty") : String(v2);
  const sourceLabel = (s) => t(`settings.source.${s}`);
  const ownSource = scope === null ? "global" : "project";
  const busy = mutation.outcome.phase === "running";
  return /* @__PURE__ */ jsxs2(Card, { title: t("settings.title"), right: /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: scopeName }), children: [
    /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: t("settings.intro") }),
    /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: /* @__PURE__ */ jsxs2("label", { style: S.version, children: [
      t("settings.scope.label"),
      " ",
      /* @__PURE__ */ jsxs2(
        "select",
        {
          className: "desktop-input-chrome",
          "aria-label": t("settings.scope.label"),
          style: S.select,
          value: scope ?? "",
          disabled: busy,
          onChange: (e) => setScope(e.target.value === "" ? null : e.target.value),
          children: [
            /* @__PURE__ */ jsx2("option", { value: "", children: t("settings.scope.global") }),
            projectRows.map((p) => /* @__PURE__ */ jsx2("option", { value: p.project_id, children: t("settings.scope.project", { name: p.name }) }, p.project_id))
          ]
        }
      )
    ] }) }),
    read.data === null && /* @__PURE__ */ jsx2(ReadState, { read, label: t("settings.title") }),
    read.data?.settings.map((row) => {
      const label = t(`settings.key.${row.key}.label`);
      const armed = editing?.key === row.key;
      const fallback = scope === null ? row.default : void 0;
      const tooLong = (row.kind === "text" || row.kind === "roles") && typeof draft === "string" && draft.length > row.max_len;
      return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
        /* @__PURE__ */ jsxs2("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx2("strong", { children: label }),
          /* @__PURE__ */ jsx2(Badge, { tone: row.source === "default" ? "plain" : "accent", children: t("settings.current", { value: show(row, row.value), source: sourceLabel(row.source) }) }),
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: "outline",
              size: "sm",
              type: "button",
              disabled: busy,
              onClick: () => {
                mutation.reset();
                setAck(false);
                setDraft(Array.isArray(row.value) ? [...row.value] : row.value);
                setEditing({ key: row.key, reset: false });
              },
              children: t("settings.change")
            }
          ),
          row.source === ownSource && /* @__PURE__ */ jsx2(
            Button,
            {
              variant: "outline",
              size: "sm",
              type: "button",
              disabled: busy,
              onClick: () => {
                mutation.reset();
                setAck(false);
                setEditing({ key: row.key, reset: true });
              },
              children: t("settings.reset", { fallback: fallback === void 0 ? t("settings.source.global") : show(row, fallback) })
            }
          )
        ] }),
        /* @__PURE__ */ jsx2("div", { style: { opacity: 0.8, marginTop: "0.25rem" }, children: t(`settings.key.${row.key}.summary`) }),
        armed && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.4rem" }, children: mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
          mutation.reset();
          setEditing(null);
        } }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
          !editing.reset && row.kind === "choice" && /* @__PURE__ */ jsx2(
            "select",
            {
              className: "desktop-input-chrome",
              "aria-label": label,
              style: S.select,
              value: String(draft),
              disabled: busy,
              onChange: (e) => {
                setDraft(e.target.value);
                setAck(false);
              },
              children: row.choices.map((c) => /* @__PURE__ */ jsx2("option", { value: c, children: t(`settings.choice.${c}`) }, c))
            }
          ),
          !editing.reset && row.kind === "bool" && /* @__PURE__ */ jsxs2(
            "select",
            {
              className: "desktop-input-chrome",
              "aria-label": label,
              style: S.select,
              value: draft ? "on" : "off",
              disabled: busy,
              onChange: (e) => {
                setDraft(e.target.value === "on");
                setAck(false);
              },
              children: [
                /* @__PURE__ */ jsx2("option", { value: "on", children: t("settings.on") }),
                /* @__PURE__ */ jsx2("option", { value: "off", children: t("settings.off") })
              ]
            }
          ),
          !editing.reset && row.kind === "agents" && Array.isArray(draft) && /* @__PURE__ */ jsxs2("div", { role: "group", "aria-label": label, style: { display: "flex", flexDirection: "column", gap: "0.3rem", margin: "0.3rem 0" }, children: [
            /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12 }, children: t("settings.agents.hint") }),
            [...agentNames, ...draft.filter((n) => !agentNames.includes(n))].map((name) => /* @__PURE__ */ jsxs2("label", { style: { display: "inline-flex", alignItems: "center", gap: "0.4rem" }, children: [
              /* @__PURE__ */ jsx2(
                Checkbox,
                {
                  checked: draft.includes(name),
                  disabled: busy,
                  "aria-label": t("settings.agents.one", { name }),
                  onCheckedChange: (next) => {
                    setDraft(toggleAgent(draft, name, next === true, agentNames));
                    setAck(false);
                  }
                }
              ),
              /* @__PURE__ */ jsx2("span", { style: S.mono, children: name }),
              !agentNames.includes(name) && /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("settings.agents.unknown") })
            ] }, name)),
            agentNames.length === 0 && draft.length === 0 && /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted }, children: t("settings.agents.noneRead") })
          ] }),
          !editing.reset && row.kind === "hours" && /* @__PURE__ */ jsx2(
            Field,
            {
              label,
              value: String(draft),
              onChange: (v2) => {
                setDraft(v2.trim());
                setAck(false);
              },
              placeholder: "22:00-07:00"
            }
          ),
          !editing.reset && (row.kind === "text" || row.kind === "roles") && /* @__PURE__ */ jsx2(
            Field,
            {
              label,
              value: String(draft),
              onChange: (v2) => {
                setDraft(v2);
                setAck(false);
              },
              multiline: true,
              placeholder: row.kind === "roles" ? t("settings.rolesPlaceholder") : void 0
            }
          ),
          /* @__PURE__ */ jsx2(
            ConfirmControl,
            {
              ack,
              onAck: setAck,
              busy,
              disabled: editing.reset ? null : tooLong ? t("settings.tooLong", { max: row.max_len }) : sameSetting(draft, row.value) ? t("settings.unchanged") : null,
              buttonLabel: t("settings.send"),
              onClick: () => {
                const target = editing;
                void mutation.run(
                  () => api.mutate.setSetting(target.reset ? { key: row.key, projectId: scope, reset: true } : { key: row.key, projectId: scope, value: draft }),
                  `${VERB.settingsSet} ${row.key}`
                ).then(() => {
                  setAck(false);
                  reload();
                });
              },
              children: editing.reset ? t("settings.ack.reset", {
                label,
                scope: scopeName,
                fallback: fallback === void 0 ? t("settings.source.global") : show(row, fallback)
              }) : t("settings.ack.set", { label, scope: scopeName, from: show(row, row.value), to: show(row, draft) })
            }
          )
        ] }) })
      ] }, row.key);
    }),
    read.data && /* @__PURE__ */ jsx2(Gaps, { gaps: read.data.honesty.gaps })
  ] });
}
var GRAPH_TEMPLATE = `{
  "nodes": [
    {"id": "n1", "type": "task", "title": "Do the thing"},
    {"id": "end", "type": "terminal", "title": "Done"}
  ],
  "edges": [{"source": "n1", "target": "end"}]
}`;
function DeleteTemplate({ name, busy, onDelete }) {
  const t = useT();
  const [ack, setAck] = useState2(false);
  return /* @__PURE__ */ jsx2(
    ConfirmControl,
    {
      ack,
      onAck: setAck,
      disabled: null,
      busy,
      buttonLabel: t("send.verb", { verb: VERB.templateDelete }),
      onClick: onDelete,
      children: t("template.ack.delete", { name })
    }
  );
}
function SaveTemplateControl({ api, workflow }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  const [name, setName] = useState2(workflow?.title || workflow?.key || "");
  const [description, setDescription] = useState2("");
  if (!workflow) return /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("action.needsWorkflow") });
  if (mutation.outcome.phase === "settled") return /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
    mutation.reset();
    setAck(false);
  } });
  return /* @__PURE__ */ jsxs2(Fragment, { children: [
    /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, marginBottom: "0.3rem" }, children: t("template.saveWhat") }),
    /* @__PURE__ */ jsx2(Field, { label: t("template.name"), value: name, onChange: (v2) => {
      setName(v2);
      setAck(false);
    } }),
    /* @__PURE__ */ jsx2(Field, { label: t("template.description"), value: description, onChange: setDescription }),
    /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack,
        onAck: setAck,
        busy: mutation.outcome.phase === "running",
        disabled: name.trim() === "" ? t("template.nameRequired") : null,
        buttonLabel: t("send.verb", { verb: VERB.templateSave }),
        onClick: () => {
          void mutation.run(() => api.mutate.templateSave({ workflowId: workflow.workflow_id, name, description }), `${VERB.templateSave} ${name.trim()}`);
        },
        children: t("template.ack.save", { name: name.trim() })
      }
    )
  ] });
}
function CreateWorkflowForm({ api, onReload, onClose }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  const [key2, setKey] = useState2("");
  const [title, setTitle] = useState2("");
  const [text, setText] = useState2(GRAPH_TEMPLATE);
  const [error, setError] = useState2(null);
  const [templates, reloadTemplates] = useResource(() => api.templates(), []);
  const [picked, setPicked] = useState2("");
  const [ownKey, setOwnKey] = useState2(false);
  const [ownTitle, setOwnTitle] = useState2(false);
  const [deleting, setDeleting] = useState2(false);
  const removal = useMutation();
  const chosen = (templates.data?.templates ?? []).find((tpl) => tpl.id === picked) ?? null;
  const busy = mutation.outcome.phase === "running";
  const settled = mutation.outcome.phase === "settled";
  const trimmedKey = key2.trim();
  return /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
    /* @__PURE__ */ jsxs2("label", { style: { display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.4rem" }, children: [
      /* @__PURE__ */ jsx2("span", { children: t("template.pick") }),
      /* @__PURE__ */ jsxs2(
        "select",
        {
          className: "desktop-input-chrome",
          "aria-label": t("template.pick"),
          style: S.select,
          value: picked,
          onChange: (e) => {
            const tpl = (templates.data?.templates ?? []).find((x) => x.id === e.target.value) ?? null;
            setPicked(e.target.value);
            setDeleting(false);
            removal.reset();
            if (tpl) {
              setText(JSON.stringify(tpl.graph, null, 2));
              if (!ownTitle) setTitle(tpl.name);
              if (!ownKey) setKey(tpl.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""));
              setAck(false);
            }
          },
          children: [
            /* @__PURE__ */ jsx2("option", { value: "", children: t("template.none") }),
            (templates.data?.templates ?? []).map((tpl) => /* @__PURE__ */ jsx2("option", { value: tpl.id, children: tpl.builtin ? t("template.builtin", { name: tpl.name }) : tpl.name }, tpl.id))
          ]
        }
      ),
      chosen && !chosen.builtin && /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "xs", type: "button", onClick: () => {
        setDeleting(!deleting);
        removal.reset();
      }, children: t("template.delete") })
    ] }),
    chosen && /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginBottom: "0.3rem" }, children: chosen.description || t("template.noDescription") }),
    deleting && chosen && !chosen.builtin && (removal.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: removal.outcome, onDismiss: () => {
      removal.reset();
      setDeleting(false);
      setPicked("");
      reloadTemplates();
    } }) : /* @__PURE__ */ jsx2(
      DeleteTemplate,
      {
        name: chosen.name,
        busy: removal.outcome.phase === "running",
        onDelete: () => {
          void removal.run(() => api.mutate.templateDelete({ templateId: chosen.id }), `${VERB.templateDelete} ${chosen.id}`);
        }
      }
    )),
    /* @__PURE__ */ jsx2(Field, { label: t("create.key"), value: key2, onChange: (v2) => {
      setKey(v2);
      setOwnKey(true);
    }, placeholder: "release-notes-bot" }),
    /* @__PURE__ */ jsx2(Field, { label: t("create.title"), value: title, onChange: (v2) => {
      setTitle(v2);
      setOwnTitle(true);
    }, placeholder: t("define.titlePlaceholder") }),
    /* @__PURE__ */ jsx2(Field, { label: t("create.graph"), value: text, onChange: setText, multiline: true }),
    error !== null && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("create.invalid", { error }) }),
    settled ? /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }),
      /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: onClose, children: t("create.close") })
    ] }) : /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack,
        onAck: setAck,
        disabled: trimmedKey === "" ? t("create.noKey") : null,
        busy,
        buttonLabel: t("create.send"),
        onClick: () => {
          const parsed = parseGraphText(text);
          if (!parsed.ok) {
            setError(parsed.error);
            setAck(false);
            return;
          }
          setError(null);
          void mutation.run(
            () => api.mutate.defineWorkflow({
              key: trimmedKey,
              title: title.trim() || void 0,
              graph: parsed.graph
            }),
            `${VERB.defineWorkflow} ${trimmedKey}`
          ).then(() => {
            setAck(false);
            onReload();
          });
        },
        children: t("create.ack")
      }
    )
  ] });
}
var DRY_BLOCKERS = ["paused", "no_board", "policy", "nothing_to_create"];
var DRY_RISKS = ["unassigned", "unknown_assignee", "paused", "no_board", "agent_may_start", "no_spend_cap"];
var DRY_BOTTLENECKS = ["join", "gate", "parallel_cap", "one_assignee"];
var DRY_SEVERITY_TONE = { error: "error", warning: "stale", info: "plain" };
function DryRunCard({ api, workflowId }) {
  const t = useT();
  const [state, setState] = useState2({ phase: "idle" });
  const asked = useRef2(workflowId);
  useEffect2(() => {
    asked.current = workflowId;
    setState({ phase: "idle" });
  }, [workflowId]);
  if (workflowId === null) return null;
  const go = () => {
    const id = workflowId;
    setState({ phase: "loading" });
    api.dryRun(id).then(
      (data2) => {
        if (asked.current !== id) return;
        setState(data2.ok ? { phase: "done", data: data2 } : { phase: "failed", error: data2.error ?? "—" });
      },
      (error) => {
        if (asked.current !== id) return;
        setState({ phase: "failed", error: error instanceof Error ? error.message : String(error) });
      }
    );
  };
  const data = state.phase === "done" ? state.data : null;
  const title = (id) => data?.tasks.find((r) => r.node_id === id)?.title || id;
  const names = (ids) => ids.map(title).join(", ");
  const blocker = (code) => DRY_BLOCKERS.includes(code) ? t(`dry.blocker.${code}`) : t("dry.blocker.validator", { code });
  return /* @__PURE__ */ jsxs2(
    Card,
    {
      title: t("dry.title"),
      right: data ? /* @__PURE__ */ jsx2(Badge, { tone: data.start.possible ? "live" : "stale", children: data.start.possible ? t("dry.possible") : t("dry.blocked") }) : void 0,
      children: [
        data === null && /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: t("dry.intro") }),
        state.phase === "failed" && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("dry.failed", { error: state.error }) }),
        data && /* @__PURE__ */ jsxs2(Fragment, { children: [
          !data.start.possible && /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody, paddingLeft: "1.8rem" }, children: data.start.blocked_by.map((code) => /* @__PURE__ */ jsx2("li", { children: blocker(code) }, code)) }),
          /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: t("dry.summary", {
            create: data.resources.would_create,
            skipped: data.resources.skipped_unassigned,
            steps: data.resources.sequential_steps,
            parallel: data.resources.max_parallel,
            attempts: data.resources.worst_case_attempts
          }) }),
          /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("dry.wavesHead") }),
            /* @__PURE__ */ jsx2("ol", { style: { margin: "0.25rem 0 0", paddingLeft: "1.2rem" }, children: data.waves.map((w) => /* @__PURE__ */ jsxs2("li", { children: [
              names(w.node_ids),
              w.width > w.runs_at_once && /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted }, children: t("dry.waveCapped", { width: w.width, atOnce: w.runs_at_once }) })
            ] }, w.wave)) }),
            data.critical_path.length > 1 && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.3rem", color: C.textSecondary }, children: t("dry.criticalPath", { path: data.critical_path.map(title).join(" → ") }) })
          ] }),
          /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("dry.agentsHead") }),
            data.agents.length === 0 ? /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted }, children: t("dry.noAgents") }) : /* @__PURE__ */ jsxs2("table", { style: { ...S.table, marginTop: "0.25rem" }, children: [
              /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
                /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.agent") }),
                /* @__PURE__ */ jsx2("th", { style: S.th, children: t("dry.col.tasks") }),
                /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.model") }),
                /* @__PURE__ */ jsx2("th", { style: S.th, children: t("dry.col.provider") }),
                /* @__PURE__ */ jsx2("th", { style: S.th, children: t("dry.col.known") })
              ] }) }),
              /* @__PURE__ */ jsx2("tbody", { children: data.agents.map((a) => /* @__PURE__ */ jsxs2("tr", { children: [
                /* @__PURE__ */ jsx2("td", { style: S.td, children: a.name }),
                /* @__PURE__ */ jsx2("td", { style: S.td, children: names(a.node_ids) }),
                /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: a.model ?? "—" }),
                /* @__PURE__ */ jsx2("td", { style: S.td, children: a.provider ?? "—" }),
                /* @__PURE__ */ jsx2("td", { style: S.td, children: a.known === null ? t("value.unknown") : a.known ? t("value.yes") : t("value.no") })
              ] }, a.name)) })
            ] })
          ] }),
          /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("dry.permissionsHead") }),
            /* @__PURE__ */ jsx2("div", { children: data.permissions.you.click_suffices ? t("dry.you.click", { mode: data.permissions.mode }) : t("dry.you.owed", { owed: data.permissions.you.still_owed_after_click.join(", ") || data.permissions.you.reason }) }),
            /* @__PURE__ */ jsx2("div", { children: data.permissions.agent.may_start_on_its_own ? t("dry.agent.may", { mode: data.permissions.mode }) : t("dry.agent.mayNot", { mode: data.permissions.mode }) })
          ] }),
          /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("dry.bottlenecksHead") }),
            data.bottlenecks.length === 0 ? /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted }, children: t("dry.noBottlenecks") }) : /* @__PURE__ */ jsx2("ul", { style: { margin: "0.25rem 0 0", paddingLeft: "1.2rem" }, children: data.bottlenecks.map((b, i) => /* @__PURE__ */ jsx2("li", { children: DRY_BOTTLENECKS.includes(b.kind) ? t(`dry.bottleneck.${b.kind}`, { nodes: names(b.node_ids), count: b.count ?? 0, of: b.of ?? 0, name: b.name ?? "—" }) : b.detail }, i)) })
          ] }),
          /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("dry.risksHead") }),
            data.risks.length === 0 ? /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted }, children: t("dry.noRisks") }) : /* @__PURE__ */ jsx2("ul", { style: { listStyle: "none", margin: "0.25rem 0 0", padding: 0, display: "grid", gap: "0.3rem" }, children: data.risks.map((r, i) => /* @__PURE__ */ jsxs2("li", { style: { display: "flex", gap: "0.45rem", alignItems: "baseline" }, children: [
              /* @__PURE__ */ jsx2(Badge, { tone: DRY_SEVERITY_TONE[r.severity], children: t(`dry.severity.${r.severity}`) }),
              /* @__PURE__ */ jsx2("span", { children: DRY_RISKS.includes(r.code) ? t(`dry.risk.${r.code}`, { nodes: names(r.node_ids), mode: data.permissions.mode }) : `${r.code}: ${r.message}` })
            ] }, i)) })
          ] }),
          /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE, color: C.textMuted }, children: [
            t("dry.spend"),
            data.resources.declared_budget_usd !== null && /* @__PURE__ */ jsxs2(Fragment, { children: [
              " ",
              t("dry.budget", { usd: data.resources.declared_budget_usd })
            ] })
          ] }),
          /* @__PURE__ */ jsx2(Gaps, { gaps: data.honesty.gaps })
        ] }),
        /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE, display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", disabled: state.phase === "loading", onClick: go, children: state.phase === "loading" ? t("dry.loading") : data ? t("dry.rerun") : t("dry.run") }),
          /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("dry.noWrites") })
        ] })
      ]
    }
  );
}
function FirstStepsCard({ api, status, onGo }) {
  const t = useT();
  const chosen = useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get);
  const [agents] = useResource(() => api.agents(), []);
  const [settings] = useResource(() => api.settings({ projectId: null }), []);
  const [projects] = useResource(() => api.projects(), []);
  const steps = firstSteps({
    backend: status.data?.ok ? "ok" : "missing",
    orchestratorChosen: chosen !== null,
    boards: agents.data?.boards.length ?? 0,
    agents: agents.data?.agents.length ?? 0,
    autonomySet: (settings.data?.settings.find((s) => s.key === "default_autonomy")?.source ?? "default") !== "default",
    projects: projects.data?.projects.length ?? 0,
    workflows: status.data?.workflows.length ?? 0
  });
  const done = steps.filter((s) => s.done).length;
  const action = (step) => {
    if (step.done) return null;
    if (step.key === "bot" || step.key === "autonomy") {
      return /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "xs", type: "button", onClick: () => onGo("settings"), children: t(`first.${step.key}.go`) });
    }
    if (step.key === "project" || step.key === "plan") {
      return /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "xs", type: "button", onClick: () => onGo(step.key === "project" ? "new-project" : "projects"), children: t(`first.${step.key}.go`) });
    }
    return null;
  };
  return /* @__PURE__ */ jsx2(Card, { title: t("first.title"), right: /* @__PURE__ */ jsx2(Badge, { tone: done === steps.length ? "live" : "plain", children: t("first.count", { done, of: steps.length }) }), children: /* @__PURE__ */ jsxs2("div", { "data-first-steps": true, style: S.cardBody, children: [
    /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, marginBottom: "0.5rem" }, children: t(done === steps.length ? "first.allDone" : "first.intro") }),
    steps.map((step) => /* @__PURE__ */ jsxs2(
      "div",
      {
        "data-step": step.key,
        "data-state": step.state,
        style: {
          display: "grid",
          gridTemplateColumns: "1.4rem 1fr auto",
          gap: "0.5rem",
          alignItems: "start",
          padding: "0.4rem 0",
          borderTop: LINE
        },
        children: [
          /* @__PURE__ */ jsx2("span", { "aria-hidden": true, style: { color: step.done ? C.green : step.next ? C.primary : C.textMuted, fontWeight: 600 }, children: step.done ? "✓" : step.state === "unknown" ? "?" : step.next ? "→" : "○" }),
          /* @__PURE__ */ jsxs2("div", { children: [
            /* @__PURE__ */ jsxs2("div", { style: { fontWeight: step.next ? 600 : 400 }, children: [
              t(`first.${step.key}.title`),
              step.kind !== "required" && /* @__PURE__ */ jsxs2("span", { style: { color: C.textMuted, fontWeight: 400 }, children: [
                " · ",
                t(`first.kind.${step.kind}`)
              ] })
            ] }),
            /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12 }, children: t(`first.${step.key}.${step.done ? "done" : step.state === "unknown" ? "unknown" : "open"}`) })
          ] }),
          action(step)
        ]
      },
      step.key
    ))
  ] }) });
}
function PlanList({ rows, times, selectedId, onSelectNode, fill }) {
  const t = useT();
  const counts = stateCounts(rows);
  const cell = { padding: "0.35rem 0.5rem", borderTop: LINE, textAlign: "left", verticalAlign: "top" };
  return /* @__PURE__ */ jsxs2("div", { "data-plan-list": true, style: fill ? { flex: "1 1 auto", minHeight: 0, overflow: "auto" } : { overflowX: "auto" }, children: [
    /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginBottom: "0.4rem" }, title: t("view.timesBasis"), children: Object.entries(counts).map(([state, n]) => t("view.count", { n, state: state === "not started" ? t("view.notStarted") : state })).join(" · ") || t("view.noWork") }),
    /* @__PURE__ */ jsxs2("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 13 }, children: [
      /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { style: { color: C.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.04em" }, children: [
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.step") }),
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.kind") }),
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.bot") }),
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.state") }),
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.card") }),
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.started") }),
        /* @__PURE__ */ jsx2("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.duration") })
      ] }) }),
      /* @__PURE__ */ jsx2("tbody", { children: rows.map((row) => /* @__PURE__ */ jsxs2(
        "tr",
        {
          "data-row": row.id,
          "aria-selected": row.id === selectedId,
          tabIndex: 0,
          onClick: () => onSelectNode(row.id),
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectNode(row.id);
            }
          },
          style: { cursor: "pointer", background: row.id === selectedId ? C.subtle : void 0, color: row.control ? C.textMuted : void 0 },
          children: [
            /* @__PURE__ */ jsxs2("td", { style: cell, children: [
              /* @__PURE__ */ jsx2("span", { style: { fontWeight: row.control ? 400 : 600 }, children: row.title }),
              /* @__PURE__ */ jsxs2("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted }, children: [
                " · ",
                row.id
              ] })
            ] }),
            /* @__PURE__ */ jsx2("td", { style: { ...cell, ...S.mono, fontSize: 12 }, children: row.type }),
            /* @__PURE__ */ jsx2("td", { style: cell, children: row.control ? "—" : row.assignee ?? t("view.unassigned") }),
            /* @__PURE__ */ jsx2("td", { style: cell, children: row.control ? "—" : /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.35rem" }, children: [
              /* @__PURE__ */ jsx2("span", { "aria-hidden": true, style: { width: 8, height: 8, borderRadius: 4, background: stateColor(row.state), display: "inline-block" } }),
              row.state ?? t("view.notStarted")
            ] }) }),
            /* @__PURE__ */ jsx2("td", { style: { ...cell, ...S.mono, fontSize: 12 }, children: row.card ?? "—" }),
            /* @__PURE__ */ jsx2("td", { style: { ...cell, fontSize: 12 }, title: times?.[row.id]?.started ?? void 0, children: times?.[row.id]?.started ? new Date(times[row.id].started).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—" }),
            /* @__PURE__ */ jsx2("td", { style: { ...cell, fontSize: 12 }, children: times?.[row.id]?.finished ? formatDuration(times[row.id].seconds) : times?.[row.id] && row.state === "running" ? t("view.stillRunning") : "—" })
          ]
        },
        row.id
      )) })
    ] })
  ] });
}
function localTime(ts) {
  const at = new Date(ts);
  return Number.isNaN(at.getTime()) ? ts : at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
var REPLAY_MAX = 5e3;
async function readPlanLog(api, workflowId) {
  const out = [];
  let after = 0;
  for (; ; ) {
    const page = await api.events({ workflowId, after, limit: 500 });
    out.push(...page.events.map((e) => ({
      id: e.id,
      ts: e.ts,
      type: e.type,
      node_id: e.node_id,
      kanban_task_id: e.kanban_task_id,
      payload: e.payload
    })));
    if (!page.has_more || page.events.length === 0 || out.length >= REPLAY_MAX) return out;
    after = page.next_cursor;
  }
}
function RevisionsPanel({ api, workflowId, head, onClose }) {
  const t = useT();
  const [read] = useResource(() => api.revisions(workflowId), [workflowId, head]);
  const rows = read.data?.revisions ?? [];
  const names = (list) => list.map((n) => n.title || n.id).join(", ");
  return /* @__PURE__ */ jsxs2("div", { "data-revisions": true, style: { ...S.cardBody, borderBottom: LINE, maxHeight: 280, overflowY: "auto", flex: "0 0 auto" }, children: [
    /* @__PURE__ */ jsxs2("div", { style: { display: "flex", alignItems: "baseline", gap: "0.5rem", marginBottom: "0.3rem" }, children: [
      /* @__PURE__ */ jsx2("strong", { style: { flex: 1 }, children: t("revisions.title", { total: read.data?.total ?? "…" }) }),
      /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "xs", type: "button", onClick: onClose, children: t("project.importClose") })
    ] }),
    read.data === null && /* @__PURE__ */ jsx2(ReadState, { read, label: t("revisions.title", { total: "…" }) }),
    rows.map((r) => {
      const c = r.change;
      const parts2 = [
        c.added.length > 0 ? t("revisions.added", { count: c.added.length, names: names(c.added) }) : "",
        c.removed.length > 0 ? t("revisions.removed", { count: c.removed.length, names: names(c.removed) }) : "",
        ...c.changed.map((n) => t("revisions.changed", { name: n.title || n.id, fields: n.fields.join(", ") })),
        c.edges_added + c.edges_removed > 0 ? t("revisions.edges", { added: c.edges_added, removed: c.edges_removed }) : ""
      ].filter(Boolean);
      return /* @__PURE__ */ jsxs2("div", { "data-revision": r.revision, style: { padding: "0.35rem 0", borderTop: LINE }, children: [
        /* @__PURE__ */ jsxs2("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx2(Badge, { tone: r.revision === head ? "accent" : "plain", children: t("revisions.rev", { n: r.revision }) }),
          /* @__PURE__ */ jsxs2("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted }, children: [
            r.created_at.slice(0, 16).replace("T", " "),
            " · ",
            r.created_by,
            " · ",
            r.nodes,
            " ",
            t("revisions.nodes")
          ] })
        ] }),
        r.reason && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.15rem", whiteSpace: "pre-wrap" }, children: r.reason }),
        /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.1rem" }, children: r.revision === rows[rows.length - 1]?.revision && rows.length === (read.data?.total ?? 0) ? t("revisions.first") : parts2.length > 0 ? parts2.join(" · ") : t("revisions.same") }),
        r.impact.length > 0 && /* @__PURE__ */ jsx2("div", { style: { color: C.yellow, fontSize: 12, marginTop: "0.1rem" }, children: t("revisions.impact", { list: r.impact.map((i) => `${i.node_id} → ${i.task_id}`).join(", ") }) })
      ] }, r.revision);
    })
  ] });
}
function CanvasCard({
  api,
  status,
  workflowId,
  detail,
  reloadDetail,
  report,
  reloadReport,
  nodeId,
  onSelectNode,
  direction = "down",
  onDirection
}) {
  const t = useT();
  const workflows = status.data?.workflows ?? [];
  const current = workflows.find((w) => w.workflow_id === workflowId) ?? null;
  const runningSteps = useRunningSteps(api, detail.data?.verification?.items ?? [], detail.data?.board ?? null);
  const now = status.data?.kanban_now;
  const read = boardCounts(
    (current?.bindings ?? []).map((b) => b.kanban_task_id),
    now?.tasks,
    (now?.gaps.length ?? 0) > 0
  );
  const board = boardBadge(read, now !== void 0, t);
  const [zoom, setZoom] = useState2("fit");
  const [drawnScale, setDrawnScale] = useState2(1);
  const hasGraph = (detail.data?.head_graph?.nodes.length ?? 0) > 0;
  const inSlot = useContext(FillSlot);
  const fsRef = useRef2(null);
  const [full, setFull] = useState2(false);
  const [fsError, setFsError] = useState2(null);
  useEffect2(() => {
    const changed = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === fsRef.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled === true;
  const fillMode = inSlot || full;
  const [showRevisions, setShowRevisions] = useState2(false);
  const headRevision = current?.head?.revision ?? 0;
  const [view, setView] = useState2("graph");
  const [replaying, setReplaying] = useState2(false);
  const [replayLog, setReplayLog] = useState2(null);
  const [step, setStep] = useState2(0);
  const [playing, setPlaying] = useState2(false);
  const cardToNode = useMemo2(
    () => Object.fromEntries((detail.data?.bindings ?? []).map((b) => [b.kanban_task_id, b.node_id])),
    [detail.data?.bindings]
  );
  const frames = useMemo2(() => replayLog ? replayFrames(replayLog.events, cardToNode) : [], [replayLog, cardToNode]);
  const times = useMemo2(() => boardTimes(detail.data?.verification?.items ?? []), [detail.data?.verification?.items]);
  useEffect2(() => {
    if (!replaying || workflowId === null) return void 0;
    let alive = true;
    setReplayLog(null);
    Promise.all([
      readPlanLog(api, workflowId),
      api.runs(workflowId).then(
        (r) => ({ runs: r.runs, gap: r.gaps[0] ?? null }),
        (error) => ({ runs: [], gap: error instanceof Error ? error.message : String(error) })
      )
    ]).then(([events, board2]) => {
      if (!alive) return;
      setReplayLog({ events: withBoardRuns(events, board2.runs), error: null, boardGap: board2.gap });
      setStep(Number.MAX_SAFE_INTEGER);
    }).catch((error) => {
      if (alive) setReplayLog({ events: [], error: error instanceof Error ? error.message : String(error), boardGap: null });
    });
    return () => {
      alive = false;
    };
  }, [replaying, workflowId, api]);
  const at = frames.length === 0 ? -1 : Math.min(step, frames.length - 1);
  const atFirst = at <= 0;
  const atLast = at >= frames.length - 1;
  useEffect2(() => {
    if (!playing) return void 0;
    if (atLast) {
      setPlaying(false);
      return void 0;
    }
    const timer = setTimeout(() => setStep(at + 1), 800);
    return () => clearTimeout(timer);
  }, [playing, at, atLast]);
  const replayProjection = replaying && replayLog && at >= 0 ? Object.entries(replayStates(replayLog.events, cardToNode, frames[at].id)).map(([node_id, derived_state]) => ({ node_id, derived_state })) : null;
  return /* @__PURE__ */ jsx2("div", { ref: fsRef, style: full ? { height: "100%", background: C.window, padding: "0.75rem", boxSizing: "border-box", display: "flex", flexDirection: "column" } : inSlot ? { height: "100%", minHeight: 0, display: "flex", flexDirection: "column" } : void 0, children: /* @__PURE__ */ jsx2(FillSlot.Provider, { value: fillMode, children: /* @__PURE__ */ jsxs2(
    Card,
    {
      flexBody: fillMode,
      title: t("graph.graph"),
      right: /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.3rem", flexWrap: "wrap" }, children: [
        hasGraph && /* @__PURE__ */ jsxs2("span", { role: "group", "aria-label": t("view.group"), style: { display: "inline-flex", alignItems: "center", gap: "0.15rem" }, children: [
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: view === "graph" ? "outline" : "ghost",
              size: "xs",
              type: "button",
              "aria-pressed": view === "graph",
              onClick: () => setView("graph"),
              children: t("view.graph")
            }
          ),
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: view === "list" ? "outline" : "ghost",
              size: "xs",
              type: "button",
              "aria-pressed": view === "list",
              onClick: () => setView("list"),
              children: t("view.list")
            }
          )
        ] }),
        hasGraph && view === "graph" && onDirection && /* @__PURE__ */ jsx2(
          Button,
          {
            variant: "ghost",
            size: "xs",
            type: "button",
            "aria-label": t(direction === "down" ? "direction.toRight" : "direction.toDown"),
            title: t(direction === "down" ? "direction.toRight" : "direction.toDown"),
            onClick: () => onDirection(direction === "down" ? "right" : "down"),
            children: t("direction.label", { arrow: direction === "down" ? "↓" : "→" })
          }
        ),
        hasGraph && view === "graph" && /* @__PURE__ */ jsxs2("span", { role: "group", "aria-label": t("zoom.group"), style: { display: "inline-flex", alignItems: "center", gap: "0.15rem" }, children: [
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: "ghost",
              size: "xs",
              type: "button",
              "aria-label": t("zoom.out"),
              title: t("zoom.out"),
              onClick: () => setZoom(zoomStep(drawnScale, -1)),
              children: "−"
            }
          ),
          /* @__PURE__ */ jsxs2(
            Button,
            {
              variant: zoom === "fit" ? "outline" : "ghost",
              size: "xs",
              type: "button",
              title: t("zoom.fitHint"),
              "aria-pressed": zoom === "fit",
              onClick: () => setZoom("fit"),
              children: [
                t("zoom.fit"),
                " · ",
                Math.round(drawnScale * 100),
                " %"
              ]
            }
          ),
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: "ghost",
              size: "xs",
              type: "button",
              "aria-label": t("zoom.in"),
              title: t("zoom.in"),
              onClick: () => setZoom(zoomStep(drawnScale, 1)),
              children: "+"
            }
          ),
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: full ? "outline" : "ghost",
              size: "xs",
              type: "button",
              disabled: !canFullscreen,
              "aria-pressed": full,
              title: canFullscreen ? t(full ? "zoom.fullscreenExitHint" : "zoom.fullscreenHint") : t("zoom.fullscreenUnavailable"),
              onClick: () => {
                setFsError(null);
                const done = full ? document.exitFullscreen() : fsRef.current?.requestFullscreen();
                void done?.catch((error) => setFsError(error instanceof Error ? error.message : String(error)));
              },
              children: t(full ? "zoom.fullscreenExit" : "zoom.fullscreen")
            }
          ),
          /* @__PURE__ */ jsx2(
            Button,
            {
              variant: replaying ? "outline" : "ghost",
              size: "xs",
              type: "button",
              "aria-pressed": replaying,
              title: t("replay.hint"),
              onClick: () => {
                setPlaying(false);
                setReplaying(!replaying);
              },
              children: t(replaying ? "replay.stop" : "replay.start")
            }
          )
        ] }),
        /* @__PURE__ */ jsx2(Badge, { tone: board.tone, children: board.text }),
        " ",
        workflowId !== null && headRevision > 0 ? /* @__PURE__ */ jsx2(
          Button,
          {
            variant: showRevisions ? "outline" : "ghost",
            size: "xs",
            type: "button",
            "aria-expanded": showRevisions,
            title: t("revisions.hint"),
            onClick: () => setShowRevisions(!showRevisions),
            children: t("revisions.button", { n: headRevision })
          }
        ) : /* @__PURE__ */ jsxs2(Badge, { tone: "plain", children: [
          "rev ",
          headRevision
        ] })
      ] }),
      children: [
        fsError && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("zoom.fullscreenFailed", { error: fsError }) }),
        replaying && /* @__PURE__ */ jsx2("div", { "data-replay": true, style: { ...S.cardBody, borderBottom: LINE, flex: "0 0 auto" }, children: replayLog === null ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("replay.loading") }) : replayLog.error ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("replay.failed", { error: replayLog.error }) }) : frames.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("replay.empty") }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
          /* @__PURE__ */ jsxs2("div", { style: { display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }, children: [
            /* @__PURE__ */ jsx2(
              Button,
              {
                variant: "ghost",
                size: "xs",
                type: "button",
                "aria-label": t("replay.back"),
                disabled: atFirst,
                onClick: () => {
                  setPlaying(false);
                  setStep(Math.max(0, at - 1));
                },
                children: "◀"
              }
            ),
            /* @__PURE__ */ jsx2(
              Button,
              {
                variant: "outline",
                size: "xs",
                type: "button",
                onClick: () => {
                  if (!playing && atLast) setStep(0);
                  setPlaying(!playing);
                },
                children: t(playing ? "replay.pause" : "replay.play")
              }
            ),
            /* @__PURE__ */ jsx2(
              Button,
              {
                variant: "ghost",
                size: "xs",
                type: "button",
                "aria-label": t("replay.forward"),
                disabled: atLast,
                onClick: () => {
                  setPlaying(false);
                  setStep(Math.min(frames.length - 1, at + 1));
                },
                children: "▶"
              }
            ),
            /* @__PURE__ */ jsx2(
              "input",
              {
                type: "range",
                className: "desktop-input-chrome",
                "aria-label": t("replay.scrubber"),
                min: 0,
                max: frames.length - 1,
                value: at,
                style: { flex: "1 1 12rem", minWidth: 120 },
                onChange: (e) => {
                  setPlaying(false);
                  setStep(Number(e.target.value));
                }
              }
            )
          ] }),
          /* @__PURE__ */ jsx2("div", { "data-replay-step": true, style: { ...S.mono, fontSize: 12, marginTop: "0.3rem" }, children: t("replay.step", {
            n: at + 1,
            of: frames.length,
            time: localTime(frames[at].ts),
            type: frames[at].type,
            node: frames[at].node,
            state: frames[at].state
          }) }),
          /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.15rem" }, children: t("replay.note") }),
          replayLog.boardGap && /* @__PURE__ */ jsx2("div", { style: { color: C.yellow, fontSize: 12, marginTop: "0.15rem" }, children: t("replay.boardGap", { gap: replayLog.boardGap }) })
        ] }) }),
        showRevisions && workflowId !== null && /* @__PURE__ */ jsx2(RevisionsPanel, { api, workflowId, head: headRevision, onClose: () => setShowRevisions(false) }),
        /* @__PURE__ */ jsx2("div", { style: fillMode ? { ...S.cardBody, padding: "1rem", flex: "1 1 auto", minHeight: 240, display: "flex", flexDirection: "column" } : { ...S.cardBody, overflowX: "auto", padding: "1rem" }, children: view === "list" && hasGraph ? /* @__PURE__ */ jsx2(PlanList, { rows: planRows2(
          detail.data.head_graph,
          replayProjection ?? (detail.data?.projection ?? []),
          detail.data?.bindings ?? []
        ), times: replaying ? null : times, selectedId: nodeId, onSelectNode, fill: fillMode }) : /* @__PURE__ */ jsx2(
          GraphCanvas,
          {
            fill: fillMode,
            direction,
            graph: toCanvasGraph(detail.data?.head_graph ?? null),
            projection: replayProjection ?? toCanvasProjection(detail.data?.projection ?? []),
            activity: replayProjection ? {} : nodeActivity(detail.data?.verification?.items ?? [], t, runningSteps),
            zoom,
            onScale: setDrawnScale,
            selectedId: nodeId,
            onSelectNode,
            t,
            emptyReason: workflowId === null ? t("graph.noWorkflow") : detail.error ? t("graph.notReadable", { error: detail.error }) : t("graph.noNodes")
          }
        ) }),
        detail.data && /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }, children: t("canvas.meta", {
          board: detail.data.board ?? t("value.notBound"),
          bindings: detail.data.bindings.length,
          hash: (detail.data.head_content_hash ?? "—").slice(0, 12)
        }) }),
        report.data && (report.data.errors?.length ?? 0) + (report.data.warnings?.length ?? 0) > 0 && /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
          /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("graph.validationHead") }),
          /* @__PURE__ */ jsx2(Findings, { findings: [...report.data.errors ?? [], ...report.data.warnings ?? []] })
        ] }),
        workflowId !== null && /* @__PURE__ */ jsx2(ReadState, { read: detail, label: t("readState.workflowDetail") }),
        /* @__PURE__ */ jsx2(Gaps, { gaps: detail.data?.projection.length === 0 ? [t("graph.gapNoProjection")] : [] }),
        /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx2(
          Button,
          {
            variant: "outline",
            size: "sm",
            type: "button",
            disabled: workflowId === null,
            title: workflowId === null ? t("action.needsWorkflow") : void 0,
            onClick: () => {
              reloadDetail();
              reloadReport();
            },
            children: t("graph.rereadRevision")
          }
        ) })
      ]
    }
  ) }) });
}
function ActivityCard({ log, nodeId }) {
  const t = useT();
  const [onlySelected, setOnlySelected] = useState2(false);
  const shown = [...log.events].filter((e) => !onlySelected || nodeId === null || e.node_id === nodeId).reverse();
  return /* @__PURE__ */ jsxs2(
    Card,
    {
      title: t("panel.activity"),
      right: /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", gap: "0.35rem", alignItems: "center" }, children: [
        /* @__PURE__ */ jsx2(Badge, { tone: log.tone, children: log.detail }),
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            variant: "ghost",
            size: "xs",
            onClick: () => log.setPaused(!log.paused),
            title: log.paused ? t("log.resumeHint") : t("log.pauseHint"),
            children: log.paused ? t("log.resume") : t("log.pause")
          }
        )
      ] }),
      children: [
        /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: /* @__PURE__ */ jsx2(
          SegmentedControl,
          {
            options: [{ id: "all", label: t("activity.all") }, { id: "node", label: t("activity.selected") }],
            value: onlySelected ? "node" : "all",
            onChange: (id) => setOnlySelected(id === "node"),
            sizing: "content"
          }
        ) }),
        shown.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("log.empty", { cursor: log.cursor }) }) : /* @__PURE__ */ jsx2("div", { style: { maxHeight: 360, overflowY: "auto" }, children: shown.map((e) => /* @__PURE__ */ jsxs2("div", { style: { padding: "0.35rem 0.65rem", borderTop: LINE }, children: [
          /* @__PURE__ */ jsxs2("div", { style: { display: "flex", justifyContent: "space-between", gap: "0.5rem" }, children: [
            /* @__PURE__ */ jsx2("span", { style: { ...S.mono, fontSize: 12 }, children: e.type }),
            /* @__PURE__ */ jsxs2("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted }, children: [
              "#",
              e.id
            ] })
          ] }),
          /* @__PURE__ */ jsxs2("div", { style: { fontSize: 12, color: C.textMuted }, children: [
            [e.node_id, e.kanban_task_id].filter(Boolean).join(" · ") || "—",
            " · ",
            e.source,
            " ·",
            " ",
            /* @__PURE__ */ jsx2("span", { style: S.mono, children: e.ts.replace("T", " ").replace("+00:00", "Z") })
          ] })
        ] }, e.id)) }),
        /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }, children: t("log.window", { shown: log.events.length, window: LOG_WINDOW }) })
      ]
    }
  );
}
var BUCKET_TONE = {
  done: "live",
  active: "accent",
  waiting: "plain",
  stuck: "stale",
  not_started: "plain"
};
function Metric({ label, value, detail, bar }) {
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.card, marginBottom: 0, padding: "0.55rem 0.75rem", minWidth: 0 }, children: [
    /* @__PURE__ */ jsxs2("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" }, children: [
      /* @__PURE__ */ jsx2("span", { style: { fontSize: 12, color: C.textMuted }, children: label }),
      /* @__PURE__ */ jsx2("span", { style: { fontSize: 20, fontWeight: 600, color: C.text, fontVariantNumeric: "tabular-nums" }, children: value })
    ] }),
    bar !== void 0 && /* @__PURE__ */ jsx2("div", { style: { height: 4, borderRadius: 2, background: C.subtle, margin: "0.35rem 0 0.25rem" }, children: /* @__PURE__ */ jsx2("div", { style: {
      width: `${Math.max(0, Math.min(100, bar ?? 0))}%`,
      height: "100%",
      borderRadius: 2,
      background: C.green
    } }) }),
    /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, color: C.textMuted }, children: detail })
  ] });
}
function MetricCards({ graph, projection, narrow }) {
  const t = useT();
  const m = metrics(graph, projection);
  return /* @__PURE__ */ jsxs2("div", { style: {
    display: "grid",
    gap: "0.6rem",
    margin: "0.75rem 0",
    gridTemplateColumns: narrow ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))"
  }, children: [
    /* @__PURE__ */ jsx2(
      Metric,
      {
        label: t("metric.progress.label"),
        value: m.percent === null ? "—" : `${m.percent} %`,
        bar: m.percent,
        detail: m.percent === null ? t("metric.progress.none") : t("metric.progress.basis")
      }
    ),
    /* @__PURE__ */ jsx2(
      Metric,
      {
        label: t("metric.tasks.label"),
        value: `${m.done} / ${m.planned}`,
        detail: t("metric.tasks.detail", { active: m.active, waiting: m.waiting, stuck: m.stuck })
      }
    ),
    /* @__PURE__ */ jsx2(Metric, { label: t("metric.workers.label"), value: String(m.active), detail: t("metric.workers.detail") }),
    /* @__PURE__ */ jsx2(Metric, { label: t("metric.eta.label"), value: t("metric.eta.value"), detail: t("metric.eta.detail") })
  ] });
}
function PlanPanel({ graph, projection, nodeId, onSelectNode }) {
  const t = useT();
  const rows = planRows(graph, projection);
  const m = metrics(graph, projection);
  return /* @__PURE__ */ jsx2(Card, { title: t("panel.plan.title"), right: /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("panel.plan.count", { done: m.done, planned: m.planned }) }), children: rows.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("panel.plan.empty") }) : /* @__PURE__ */ jsx2("div", { style: { maxHeight: 340, overflowY: "auto" }, children: rows.map((row) => /* @__PURE__ */ jsxs2(
    "button",
    {
      type: "button",
      onClick: () => onSelectNode(row.id),
      style: {
        ...S.pick,
        ...row.id === nodeId ? S.pickOn : void 0,
        display: "flex",
        justifyContent: "space-between",
        gap: "0.5rem",
        alignItems: "center"
      },
      children: [
        /* @__PURE__ */ jsxs2("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
          /* @__PURE__ */ jsx2("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted, marginRight: "0.4rem" }, children: row.wave }),
          row.title,
          row.assignee && /* @__PURE__ */ jsxs2("span", { style: { color: C.textMuted }, children: [
            " · ",
            row.assignee
          ] })
        ] }),
        /* @__PURE__ */ jsx2(Badge, { tone: BUCKET_TONE[row.bucket], children: t(`bucket.${row.bucket}`) })
      ]
    },
    row.id
  )) }) });
}
function OrderPanel({ graph, projection, nodeId, onSelectNode }) {
  const t = useT();
  const rows = planRows(graph, projection);
  const byWave = /* @__PURE__ */ new Map();
  for (const row of rows) byWave.set(row.wave, [...byWave.get(row.wave) ?? [], row]);
  return /* @__PURE__ */ jsxs2(Card, { title: t("panel.order.title"), children: [
    /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, color: C.textMuted, fontSize: 12 }, children: t("panel.order.note") }),
    [...byWave.entries()].map(([wave, items]) => /* @__PURE__ */ jsxs2("div", { style: { padding: "0.35rem 0.65rem", borderTop: LINE }, children: [
      /* @__PURE__ */ jsx2("div", { style: S.subhead, children: t("panel.order.wave", { n: wave }) }),
      /* @__PURE__ */ jsx2("div", { style: { display: "flex", flexWrap: "wrap", gap: "0.3rem", marginTop: "0.25rem" }, children: items.map((row) => /* @__PURE__ */ jsxs2(
        Button,
        {
          type: "button",
          size: "xs",
          variant: row.id === nodeId ? "secondary" : "outline",
          onClick: () => onSelectNode(row.id),
          title: t(`bucket.${row.bucket}`),
          children: [
            /* @__PURE__ */ jsx2("span", { "aria-hidden": true, style: {
              display: "inline-block",
              width: 7,
              height: 7,
              borderRadius: 4,
              marginRight: 5,
              background: row.bucket === "done" ? C.green : row.bucket === "active" ? C.blue : row.bucket === "stuck" ? C.orange : C.textFaint
            } }),
            row.title
          ]
        },
        row.id
      )) })
    ] }, wave))
  ] });
}
function useElementWidth() {
  const [width, setWidth] = useState2(0);
  const observer = useRef2(null);
  const ref = useCallback2((el) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (typeof w === "number") setWidth(w);
    });
    watch.observe(el);
    observer.current = watch;
  }, []);
  useEffect2(() => () => observer.current?.disconnect(), []);
  return [ref, width];
}
function AgentsPane({ api }) {
  const t = useT();
  const [read, reload] = useResource(() => api.agents(), []);
  const data = read.data;
  return /* @__PURE__ */ jsxs2(Card, { title: t("agents.title"), right: /* @__PURE__ */ jsx2(Badge, { tone: data ? data.ok ? "live" : "stale" : "plain", children: data ? t("agents.count", { count: data.agents.length }) : t("badge.pending") }), children: [
    data === null && /* @__PURE__ */ jsx2(ReadState, { read, label: t("readState.agentRegistry") }),
    data !== null && /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
        data.channel_note,
        " ",
        t("agents.sources", {
          source: data.profiles.source,
          distributed: data.run_elsewhere.run_elsewhere === "present" ? t("agents.runElsewherePresent") : data.run_elsewhere.fallback
        })
      ] }),
      data.agents.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("agents.noneRead") }) : /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
        /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.agent") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.profile") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.onBoard") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.gateway") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.model") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.skills") })
        ] }) }),
        /* @__PURE__ */ jsx2("tbody", { children: data.agents.map((a) => /* @__PURE__ */ jsxs2("tr", { children: [
          /* @__PURE__ */ jsxs2("td", { style: S.td, children: [
            a.display_name ?? a.name,
            a.is_default === true && /* @__PURE__ */ jsx2("span", { style: { ...S.chip, marginLeft: "0.3rem" }, children: t("agents.default") })
          ] }),
          /* @__PURE__ */ jsx2("td", { style: S.td, children: a.known_profile ? t("value.yes") : t("value.no") }),
          /* @__PURE__ */ jsx2("td", { style: S.td, children: a.observed_on_board ? t("agents.seenOnTasks") : t("agents.neverAssigned") }),
          /* @__PURE__ */ jsx2("td", { style: S.td, children: a.gateway_running === null ? t("value.unknown") : a.gateway_running ? t("agents.gatewayRunning") : t("agents.gatewayStopped") }),
          /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: a.model ?? "—" }),
          /* @__PURE__ */ jsx2("td", { style: S.td, children: a.skill_count ?? "—" })
        ] }, a.name)) })
      ] }),
      /* @__PURE__ */ jsx2(Gaps, { gaps: data.gaps }),
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("agents.rereadRegistry") }) })
    ] })
  ] });
}
function BoardPane({ api, reloadStatus }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  const [read, reload] = useResource(() => api.board({ limit: 50, preview: true }), []);
  const [board, setBoard] = useState2(null);
  const [scoped, setScoped] = useResource(() => api.board({ board: board ?? void 0, limit: 50, preview: true }), [board]);
  const data = scoped.data ?? read.data;
  return /* @__PURE__ */ jsxs2(
    Card,
    {
      title: t("board.title"),
      right: /* @__PURE__ */ jsx2(Badge, { tone: data ? data.ok ? "live" : "stale" : "plain", children: data ? t("board.returned", { returned: data.returned, total: data.total }) : t("badge.pending") }),
      children: [
        data === null && /* @__PURE__ */ jsx2(ReadState, { read, label: t("readState.board") }),
        data !== null && /* @__PURE__ */ jsxs2(Fragment, { children: [
          /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
            data.boards.length > 0 && /* @__PURE__ */ jsxs2("label", { style: { marginRight: "0.75rem" }, children: [
              t("row.board"),
              " ",
              /* @__PURE__ */ jsxs2(
                "select",
                {
                  className: "desktop-input-chrome",
                  value: board ?? "",
                  onChange: (e) => setBoard(e.target.value === "" ? null : e.target.value),
                  style: S.select,
                  children: [
                    /* @__PURE__ */ jsx2("option", { value: "", children: t("option.current") }),
                    data.boards.map((b) => /* @__PURE__ */ jsx2("option", { value: b, children: b }, b))
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: () => {
              reload();
              setScoped();
            }, children: t("board.reread") }),
            " ",
            /* @__PURE__ */ jsxs2("span", { style: { opacity: 0.8 }, children: [
              Object.entries(data.status_counts).map(([k, v2]) => `${k} ${v2}`).join(" · ") || t("board.noTasks"),
              " · ",
              t("board.readAt", { at: data.read_at.replace("T", " ") })
            ] })
          ] }),
          data.tasks.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("board.noRows") }) : /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
            /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.task") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.status") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.assignee") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.lease") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.fails") })
            ] }) }),
            /* @__PURE__ */ jsx2("tbody", { children: data.tasks.map((task) => /* @__PURE__ */ jsxs2("tr", { children: [
              /* @__PURE__ */ jsxs2("td", { style: S.td, children: [
                /* @__PURE__ */ jsx2("div", { children: task.title ?? t("value.untitled") }),
                /* @__PURE__ */ jsx2("div", { style: { ...S.mono, color: C.textMuted }, children: task.id })
              ] }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: task.status ?? "—" }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: task.assignee ?? "—" }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: task.lease.state }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: task.consecutive_failures ?? 0 })
            ] }, task.id)) })
          ] }),
          data.import_preview && /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("board.importPreviewTitle") }),
            /* @__PURE__ */ jsx2("div", { style: { margin: "0.3rem 0" }, children: data.import_preview.note }),
            /* @__PURE__ */ jsxs2("div", { style: { marginBottom: "0.4rem" }, children: [
              /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("board.previewNodes", { count: data.import_preview.nodes.length }) }),
              " ",
              /* @__PURE__ */ jsx2(Badge, { tone: data.import_preview.validation.errors.length > 0 ? "stale" : "live", children: t("board.previewFindings", {
                errors: data.import_preview.validation.errors.length,
                warnings: data.import_preview.validation.warnings.length
              }) })
            ] }),
            /* @__PURE__ */ jsx2(Findings, { findings: data.import_preview.validation.errors })
          ] }),
          data.import_preview && /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) : /* @__PURE__ */ jsx2(
            ConfirmControl,
            {
              ack,
              onAck: setAck,
              disabled: data.import_preview.validation.errors.length > 0 ? t("import.blocked") : null,
              busy: mutation.outcome.phase === "running",
              buttonLabel: t("import.send"),
              onClick: () => {
                void mutation.run(
                  () => api.mutate.importBoard({ board: board ?? void 0 }),
                  `${VERB.importBoard} ${board ?? "current"}`
                ).then(() => {
                  setAck(false);
                  reload();
                  setScoped();
                  reloadStatus();
                });
              },
              children: t("import.ack")
            }
          ) }),
          /* @__PURE__ */ jsx2(Gaps, { gaps: data.gaps }),
          /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE, opacity: 0.8 }, children: data.writes })
        ] })
      ]
    }
  );
}
function Inspector({ api, workflowId, nodeId, onSelectNode, reloadStatus, events, detail, reloadDetail }) {
  const t = useT();
  const reload = reloadDetail;
  const [agents] = useResource(() => api.agents(), []);
  const d = detail.data;
  const select = (id) => {
    if (id !== null) onSelectNode(id);
  };
  if (d === null) {
    return /* @__PURE__ */ jsxs2(Card, { title: t("inspector.title"), children: [
      workflowId !== null && /* @__PURE__ */ jsx2(ReadState, { read: detail, label: t("readState.inspector") }),
      (workflowId === null || detail.error === null) && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("inspector.selectWorkflow") })
    ] });
  }
  const nodes = d.head_graph?.nodes ?? [];
  const node = nodes.find((n) => n.id === nodeId) ?? null;
  const projection = d.projection.find((p) => p.node_id === nodeId) ?? null;
  const binding = d.bindings.find((b) => b.node_id === nodeId) ?? null;
  const related = [...events].reverse().filter((e) => e.node_id === nodeId).slice(0, 8);
  return /* @__PURE__ */ jsxs2(
    Card,
    {
      title: t("inspector.title"),
      right: /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("inspector.nodes", { count: nodes.length }) }),
      children: [
        /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: /* @__PURE__ */ jsxs2("label", { children: [
          "node",
          " ",
          /* @__PURE__ */ jsxs2(
            "select",
            {
              className: "desktop-input-chrome",
              value: nodeId ?? "",
              onChange: (e) => select(e.target.value === "" ? null : e.target.value),
              style: S.select,
              children: [
                /* @__PURE__ */ jsx2("option", { value: "", children: t("option.select") }),
                nodes.map((n) => /* @__PURE__ */ jsx2("option", { value: n.id, children: n.title ?? n.id }, n.id))
              ]
            }
          )
        ] }) }),
        node && /* @__PURE__ */ jsxs2("div", { style: S.rows, children: [
          /* @__PURE__ */ jsx2(Row, { label: t("row.id"), value: node.id, alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.type"), value: node.type, alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.assignee"), value: node.assignee ?? "—", alt: true }),
          binding && /* @__PURE__ */ jsx2(
            WorkerRunRow,
            {
              api,
              run: d.verification?.items.find((v2) => v2.node_id === node.id)?.run ?? null,
              taskId: String(binding.kanban_task_id),
              board: binding.board ? String(binding.board) : null
            }
          ),
          /* @__PURE__ */ jsx2(Row, { label: t("row.retries"), value: node.max_automatic_retries === void 0 ? t("value.policyDefault") : String(node.max_automatic_retries), alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.prompt"), value: node.prompt ? `${node.prompt.slice(0, 240)}${node.prompt.length > 240 ? "…" : ""}` : "—", alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.boundTask"), value: binding ? `${String(binding.kanban_task_id)}${binding.board ? ` @ ${String(binding.board)}` : ""}` : t("value.noBinding"), alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.derivedState"), value: projection?.derived_state ?? t("value.neverObserved"), alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.kanbanStatus"), value: projection?.kanban_status ?? "—", alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.lease"), value: projection?.lease_state ?? "—", alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.basis"), value: projection?.basis ?? "—", alt: true }),
          /* @__PURE__ */ jsx2(Row, { label: t("row.seenAt"), value: projection?.seen_at ?? "—", alt: true })
        ] }),
        node && workflowId !== null && /* @__PURE__ */ jsx2(
          NodeControls,
          {
            api,
            workflowId,
            node,
            binding,
            agents: agents.data,
            revision: d.head_revision,
            edges: d.head_graph?.edges ?? [],
            bindings: d.bindings,
            reloadDetail: reload,
            reloadStatus
          }
        ),
        node && related.length > 0 && /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
          /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("inspector.relatedEvents") }),
          /* @__PURE__ */ jsx2("ul", { style: S.gaps, children: related.map((e) => /* @__PURE__ */ jsxs2("li", { style: S.mono, children: [
            "#",
            e.id,
            " ",
            e.type
          ] }, e.id)) })
        ] }),
        node === null && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("inspector.nothingSelected") }),
        /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("inspector.reread") }) })
      ]
    }
  );
}
function PolicyControl({ api, workflow, reloadStatus }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  const current = workflow?.policy.mode ?? null;
  const [mode, setMode] = useState2(current ?? "manual");
  useEffect2(() => {
    setAck(false);
    setMode(current ?? "manual");
    mutation.reset();
  }, [workflow?.workflow_id, current]);
  if (workflow === null) {
    return /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("policy.noWorkflow") });
  }
  const busy = mutation.outcome.phase === "running";
  const unchanged = current !== null && mode === current;
  return /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", flexDirection: "column", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("policy.current", { mode: current ?? "unknown" }) }),
    /* @__PURE__ */ jsx2("span", { style: { display: "inline-flex", gap: "0.3rem", alignItems: "center" }, children: /* @__PURE__ */ jsx2(
      "select",
      {
        className: "desktop-input-chrome",
        "aria-label": t("policy.title"),
        style: S.select,
        value: mode,
        disabled: busy,
        onChange: (e) => {
          setMode(e.target.value);
          setAck(false);
          mutation.reset();
        },
        children: POLICY_MODES.map((m) => /* @__PURE__ */ jsx2("option", { value: m, children: t(`policy.mode.${m}`) }, m))
      }
    ) }),
    mutation.outcome.phase === "settled" && /* @__PURE__ */ jsx2("div", { style: { ...S.card, maxWidth: 620, marginBottom: 0 }, children: /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) }),
    mutation.outcome.phase !== "settled" && /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack,
        onAck: setAck,
        disabled: unchanged ? t("policy.noChange") : null,
        busy,
        buttonLabel: t("policy.send", { mode }),
        onClick: () => {
          void mutation.run(
            () => api.mutate.setPolicy({ workflowId: workflow.workflow_id, mode }),
            `${VERB.setPolicy} for ${workflow.workflow_id}`
          ).then(() => {
            setAck(false);
            reloadStatus();
          });
        },
        children: t("policy.ack", { plugin: PLUGIN_ID, from: current ?? "unknown", to: mode })
      }
    )
  ] });
}
function CompleteControl({ api, workflow, reloadStatus }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  useEffect2(() => {
    setAck(false);
    mutation.reset();
  }, [workflow?.workflow_id]);
  if (workflow === null) {
    return /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("complete.noWorkflow") });
  }
  const busy = mutation.outcome.phase === "running";
  const alreadyDone = workflow.status === "completed";
  return /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", flexDirection: "column", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx2(Badge, { tone: workflow.status === "completed" ? "live" : "plain", children: t("complete.status", { status: workflow.status ?? "unknown" }) }),
    mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx2("div", { style: { ...S.card, maxWidth: 620, marginBottom: 0 }, children: /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) }) : /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack,
        onAck: setAck,
        disabled: alreadyDone ? t("complete.alreadyDone") : null,
        busy,
        buttonLabel: t("complete.send"),
        onClick: () => {
          void mutation.run(
            () => api.mutate.completeWorkflow({ workflowId: workflow.workflow_id }),
            `${VERB.workflowComplete} ${workflow.workflow_id}`
          ).then(() => {
            setAck(false);
            reloadStatus();
          });
        },
        children: t("complete.ack", { name: workflow.title ?? workflow.workflow_id })
      }
    )
  ] });
}
function PauseControl({ api, workflow, reloadStatus, pausedMeans, intent }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  const status = workflow?.status ?? null;
  const isPaused = status === "paused";
  const wantPaused = intent === "pause";
  useEffect2(() => {
    setAck(false);
    mutation.reset();
  }, [workflow?.workflow_id]);
  if (workflow === null) {
    return /* @__PURE__ */ jsx2(Badge, { tone: "plain", title: t("control.noWorkflow"), children: t("control.pauseNoWorkflow") });
  }
  const busy = mutation.outcome.phase === "running";
  const effect = wantPaused ? `I understand this stops ${PLUGIN_ID} from creating or changing Kanban work for “${workflow.title ?? workflow.workflow_id}”. It does NOT stop Hermes’ dispatcher: tasks that are already ready keep being dispatched by the host.` : `I understand this lets ${PLUGIN_ID} create and change Kanban work for “${workflow.title ?? workflow.workflow_id}” again. The status goes back to running (or validated if no revision exists); we do not guess what the status was before the pause — Kanban is the truth about the work.`;
  return /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", flexDirection: "column", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx2(Badge, { tone: isPaused ? "stale" : "plain", children: t("control.statusReread", { status: status ?? "unknown" }) }),
    mutation.outcome.phase === "settled" && /* @__PURE__ */ jsx2("div", { style: { ...S.card, maxWidth: 620, marginBottom: 0 }, children: /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) }),
    mutation.outcome.phase !== "settled" && /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2("p", { style: { ...S.note, margin: 0, fontSize: 12 }, children: pausedMeans }),
      /* @__PURE__ */ jsx2(
        ConfirmControl,
        {
          ack,
          onAck: setAck,
          disabled: wantPaused === isPaused ? t(wantPaused ? "control.alreadyPaused" : "control.alreadyRunning") : null,
          busy,
          buttonLabel: t("send.verb", { verb: `${VERB.pause} (paused: ${wantPaused ? "true" : "false"})` }),
          onClick: () => {
            void mutation.run(
              () => api.mutate.setPause({ workflowId: workflow.workflow_id, paused: wantPaused, confirmed: true }),
              `${VERB.pause} for ${workflow.workflow_id}`
            ).then(() => {
              setAck(false);
              reloadStatus();
            });
          },
          children: effect
        }
      )
    ] })
  ] });
}
function createBlocked(t, nodeType, taskId, optionCount, agentsUnloaded) {
  if (!TASK_NODE_TYPES.includes(nodeType)) {
    return t("task.notTaskNode", { type: nodeType });
  }
  if (taskId !== null) {
    return t("task.alreadyBound", { task: taskId });
  }
  if (optionCount === 0) {
    return agentsUnloaded ? t("task.agentsLoading") : t("task.noAgents");
  }
  return null;
}
function NodeControls({ api, workflowId, revision, node, binding, agents, edges, bindings, reloadDetail, reloadStatus }) {
  const t = useT();
  const create = useMutation();
  const handoff = useMutation();
  const assign = useMutation();
  const [assignee, setAssignee] = useState2("");
  const [createAck, setCreateAck] = useState2(false);
  const [assignAck, setAssignAck] = useState2(false);
  const [kind, setKind] = useState2("comment");
  const [body, setBody] = useState2("");
  const [summary, setSummary] = useState2("");
  const [reviewer, setReviewer] = useState2("");
  const [handoffAck, setHandoffAck] = useState2(false);
  const [parentId, setParentId] = useState2("");
  const taskId = binding ? String(binding.kanban_task_id) : null;
  const isTaskNode = TASK_NODE_TYPES.includes(node.type);
  const options = useMemo2(() => {
    if (!agents) return [];
    const names = /* @__PURE__ */ new Set();
    for (const p of agents.profiles.agents) if (p.name !== "") names.add(p.name);
    for (const a of agents.observed_assignees) if (a !== "") names.add(a);
    return [...names].sort();
  }, [agents]);
  const parentOptions = useMemo2(() => {
    const boundByNode = new Map(bindings.map((b) => [String(b.node_id), String(b.kanban_task_id)]));
    return edges.filter((e) => e.target === node.id).map((e) => ({ nodeId: e.source, taskId: boundByNode.get(e.source) ?? null }));
  }, [edges, bindings, node.id]);
  const linkableParents = parentOptions.filter((o) => o.taskId !== null);
  useEffect2(() => {
    setAssignee("");
    setCreateAck(false);
    setAssignAck(false);
    create.reset();
    assign.reset();
  }, [node.id]);
  useEffect2(() => {
    setHandoffAck(false);
    setBody("");
    setSummary("");
    setReviewer("");
    setParentId("");
    handoff.reset();
  }, [node.id, taskId, kind]);
  const handoffBlocked = !isTaskNode ? t("handoff.controlNode", { type: node.type }) : taskId === null ? t("handoff.noTask") : kind === "comment" && body.trim() === "" ? t("handoff.emptyComment") : kind === "review" && summary.trim() === "" ? t("handoff.noSummary") : kind === "link" && linkableParents.length === 0 ? t("handoff.noParent") : kind === "link" && parentId === "" ? t("handoff.pickParent") : null;
  return /* @__PURE__ */ jsxs2("div", { style: { borderTop: LINE }, children: [
    /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderBottom: LINE }, children: [
      /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("write.title", { verb: VERB.createTasks }) }),
      /* @__PURE__ */ jsx2("div", { style: { ...S.empty, padding: "0.35rem 0 0" }, children: t("task.createBlurb", { workflow: workflowId }) }),
      /* @__PURE__ */ jsxs2("label", { style: { display: "grid", gap: "0.15rem", marginTop: "0.4rem" }, children: [
        /* @__PURE__ */ jsx2("span", { style: S.label, children: agents ? t("task.assigneeFromList") : t("task.assigneeLoading") }),
        /* @__PURE__ */ jsx2(
          "select",
          {
            className: "desktop-input-chrome",
            value: assignee,
            disabled: options.length === 0,
            onChange: (e) => {
              setAssignee(e.target.value);
              setCreateAck(false);
            },
            style: S.select,
            children: options.length === 0 ? /* @__PURE__ */ jsx2("option", { value: "", children: t("option.noAssignee") }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
              /* @__PURE__ */ jsx2("option", { value: "", children: t("option.selectAssignee") }),
              options.map((name) => /* @__PURE__ */ jsx2("option", { value: name, children: name }, name))
            ] })
          }
        )
      ] })
    ] }),
    create.outcome.phase === "settled" && /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: create.outcome, onDismiss: create.reset }),
    create.outcome.phase !== "settled" && /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack: createAck,
        onAck: setCreateAck,
        busy: create.outcome.phase === "running",
        disabled: createBlocked(t, node.type, taskId, options.length, agents === null) ?? (assignee === "" ? t("task.pickAssignee") : null),
        buttonLabel: t("send.verb", { verb: VERB.createTasks }),
        onClick: () => {
          void create.run(
            () => api.mutate.createTasks({
              workflowId,
              nodeIds: [node.id],
              ...assignee === "" ? {} : { assignees: { [node.id]: assignee } },
              confirmed: true
            }),
            `${VERB.createTasks} for ${node.id}`
          ).then(() => {
            setCreateAck(false);
            reloadDetail();
            reloadStatus();
          });
        },
        children: t("task.createAck", { node: node.title ?? node.id, assignee })
      }
    ),
    /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
      /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("assign.title") }),
      assign.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: assign.outcome, onDismiss: assign.reset }) : /* @__PURE__ */ jsx2(
        ConfirmControl,
        {
          ack: assignAck,
          onAck: setAssignAck,
          busy: assign.outcome.phase === "running",
          disabled: taskId !== null ? t("assign.bound") : options.length === 0 ? t("assign.noOptions") : assignee === "" ? t("assign.pick") : assignee === (node.assignee ?? "") ? t("assign.same") : null,
          buttonLabel: t("assign.send"),
          onClick: () => {
            void assign.run(
              () => api.mutate.assignAgent({ workflowId, nodeId: node.id, assignee }),
              `${VERB.assignAgent} for ${node.id}`
            ).then(() => {
              setAssignAck(false);
              reloadDetail();
              reloadStatus();
            });
          },
          children: t("assign.ack", { agent: assignee, node: node.title ?? node.id })
        }
      )
    ] }),
    /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
      /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("write.title", { verb: VERB.handoff }) }),
      /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.35rem", maxWidth: "100%", overflowX: "auto" }, children: /* @__PURE__ */ jsx2(
        SegmentedControl,
        {
          sizing: "content",
          value: kind,
          onChange: setKind,
          options: HANDOFF_KINDS.map((k) => ({ id: k, label: t(`handoff.kind.${k}`) }))
        }
      ) }),
      /* @__PURE__ */ jsx2("div", { style: { ...S.empty, padding: "0.35rem 0 0" }, children: handoffBlurb(t, kind) }),
      taskId !== null && /* @__PURE__ */ jsx2(Row, { label: t("row.targetTask"), value: taskId }),
      kind === "comment" && /* @__PURE__ */ jsx2(Field, { label: t("handoff.bodyLabel"), value: body, onChange: setBody, multiline: true }),
      kind === "review" && /* @__PURE__ */ jsxs2(Fragment, { children: [
        /* @__PURE__ */ jsx2(Field, { label: t("handoff.summaryLabel"), value: summary, onChange: setSummary, multiline: true }),
        /* @__PURE__ */ jsxs2("label", { style: { display: "grid", gap: "0.15rem", marginTop: "0.4rem" }, children: [
          /* @__PURE__ */ jsx2("span", { style: S.label, children: t("handoff.reviewerLabel") }),
          /* @__PURE__ */ jsx2(
            "select",
            {
              className: "desktop-input-chrome",
              value: reviewer,
              disabled: options.length === 0,
              onChange: (e) => setReviewer(e.target.value),
              style: S.select,
              children: options.length === 0 ? /* @__PURE__ */ jsx2("option", { value: "", children: t("option.noReviewer") }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
                /* @__PURE__ */ jsx2("option", { value: "", children: t("option.leaveOwner") }),
                options.map((name) => /* @__PURE__ */ jsx2("option", { value: name, children: name }, name))
              ] })
            }
          )
        ] })
      ] }),
      kind === "link" && /* @__PURE__ */ jsxs2("label", { style: { display: "grid", gap: "0.15rem", marginTop: "0.4rem" }, children: [
        /* @__PURE__ */ jsx2("span", { style: S.label, children: t("handoff.parentLabel", { revision }) }),
        /* @__PURE__ */ jsx2(
          "select",
          {
            className: "desktop-input-chrome",
            value: parentId,
            disabled: linkableParents.length === 0,
            onChange: (e) => setParentId(e.target.value),
            style: S.select,
            children: linkableParents.length === 0 ? /* @__PURE__ */ jsx2("option", { value: "", children: t("option.noBoundParent") }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
              /* @__PURE__ */ jsx2("option", { value: "", children: t("option.selectParent") }),
              linkableParents.map((o) => /* @__PURE__ */ jsx2("option", { value: o.taskId ?? "", children: `${o.taskId} ← ${o.nodeId}` }, o.nodeId))
            ] })
          }
        ),
        parentOptions.length > 0 && linkableParents.length === 0 && /* @__PURE__ */ jsx2("span", { style: { ...S.empty, padding: 0 }, children: t("handoff.unboundParents", { nodes: parentOptions.map((o) => o.nodeId).join(", ") }) })
      ] })
    ] }),
    handoff.outcome.phase === "settled" && /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: handoff.outcome, onDismiss: handoff.reset }),
    handoff.outcome.phase !== "settled" && /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack: handoffAck,
        onAck: setHandoffAck,
        busy: handoff.outcome.phase === "running",
        disabled: handoffBlocked,
        buttonLabel: t("send.verb", { verb: `${VERB.handoff} (${kind})` }),
        onClick: () => {
          void handoff.run(
            () => api.mutate.handoff({
              workflowId,
              kind,
              nodeId: node.id,
              ...kind === "comment" ? { body: body.trim() } : {},
              ...kind === "review" ? { summary: summary.trim(), ...reviewer === "" ? {} : { reviewer } } : {},
              // For `link` the backend resolves BOTH ends on its own (actions.py:943-951): the child
              // is this node's bound task, the parent is the task id read from the revision's edge —
              // never a name typed here.
              ...kind === "link" ? { childTaskId: taskId ?? void 0, parentTaskId: parentId } : {},
              confirmed: true
            }),
            `${VERB.handoff} ${kind} on ${node.id}`
          ).then(() => {
            setHandoffAck(false);
            reloadDetail();
            reloadStatus();
          });
        },
        children: handoffAckSentence(t, kind, taskId, node, reviewer, parentId)
      }
    )
  ] });
}
function handoffBlurb(t, kind) {
  return t(`handoff.blurb.${kind}`);
}
function handoffAckSentence(t, kind, taskId, node, reviewer, parentTaskId) {
  const target = taskId ?? t("handoff.targetFallback", { node: node.id });
  if (kind === "link") return t("handoff.ack.link", { parent: parentTaskId, target });
  if (kind === "review") {
    return reviewer === "" ? t("handoff.ack.review", { target }) : t("handoff.ack.reviewTo", { target, reviewer });
  }
  return t(`handoff.ack.${kind}`, { target });
}
function HostSessionsCards() {
  const t = useT();
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot);
  const focusedSessionId = useValue(host2.state.focusedSessionId);
  const gateway = useValue(host2.state.gateway);
  const [live, reloadLive] = useResource(() => fetchActiveSessions(scopedHost), [pulse]);
  const [stored, reloadStored] = useResource(() => fetchStoredSessions(scopedHost), [pulse]);
  const refetch = () => {
    reloadLive();
    reloadStored();
  };
  const mark = (id) => id === focusedSessionId ? ` ${t("sessions.focusedMark")}` : "";
  const liveRows = live.data?.rows ?? [];
  const storedRows = stored.data?.rows ?? [];
  const notIdle = liveRows.filter((r) => r.status !== "idle" && r.status !== "starting");
  const gaps = live.gaps.concat(stored.gaps);
  const failed = [
    live.error === null ? null : `session.active_list: ${live.error}`,
    stored.error === null ? null : `session.list: ${stored.error}`
  ].filter(Boolean);
  return /* @__PURE__ */ jsxs2(Fragment, { children: [
    /* @__PURE__ */ jsxs2(
      Card,
      {
        title: t("sessions.live"),
        right: /* @__PURE__ */ jsxs2("span", { children: [
          /* @__PURE__ */ jsx2(Badge, { tone: notIdle.length > 0 ? "live" : "plain", children: t("sessions.notIdle", { count: notIdle.length }) }),
          " ",
          /* @__PURE__ */ jsx2(Badge, { tone: pulse > 0 ? "live" : "plain", children: t("sessions.push", { count: pulse }) })
        ] }),
        children: [
          failed.length > 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: failed.join(" ") }),
          live.data?.ok !== true && failed.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("host.callFailed", { gateway }) }),
          live.data?.ok === true && liveRows.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("sessions.noneLive", { gateway }) }),
          live.data?.ok === true && liveRows.length > 0 && /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
            /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.session") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.status") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.model") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.messages") }),
              /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.lastActive") })
            ] }) }),
            /* @__PURE__ */ jsx2("tbody", { children: liveRows.map((r) => /* @__PURE__ */ jsxs2("tr", { children: [
              /* @__PURE__ */ jsxs2("td", { style: { ...S.td, ...S.mono }, children: [
                r.id,
                r.current ? ` ${t("sessions.thisMark")}` : mark(r.id)
              ] }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: r.status }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: r.model ?? "—" }),
              /* @__PURE__ */ jsx2("td", { style: S.td, children: r.message_count ?? "—" }),
              /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: String(r.last_active ?? "—") })
            ] }, r.session_key ?? r.id)) })
          ] })
        ]
      }
    ),
    /* @__PURE__ */ jsxs2(Card, { title: t("sessions.stored"), right: /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("sessions.rows", { count: storedRows.length }) }), children: [
      stored.data?.ok !== true && failed.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("host.callFailed", { gateway }) }),
      stored.data?.ok === true && storedRows.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("host.noStoredSessions") }),
      stored.data?.ok === true && storedRows.length > 0 && /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
        /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.title") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.session") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.source") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.messages") }),
          /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.started") })
        ] }) }),
        /* @__PURE__ */ jsx2("tbody", { children: storedRows.map((r) => /* @__PURE__ */ jsxs2("tr", { children: [
          /* @__PURE__ */ jsx2("td", { style: S.td, children: r.title || t("value.untitled") }),
          /* @__PURE__ */ jsxs2("td", { style: { ...S.td, ...S.mono }, children: [
            r.id,
            mark(r.id)
          ] }),
          /* @__PURE__ */ jsx2("td", { style: S.td, children: r.source ?? "—" }),
          /* @__PURE__ */ jsx2("td", { style: S.td, children: r.message_count ?? "—" }),
          /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: String(r.started_at ?? "—") })
        ] }, r.id)) })
      ] }),
      gaps.length > 0 && /* @__PURE__ */ jsx2("div", { style: { ...S.empty, borderTop: LINE }, children: gaps.join(" ") }),
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: refetch, children: t("sessions.rereadHost") }) })
    ] })
  ] });
}
function SessionPane({ api, workflowId }) {
  const t = useT();
  const focusedSessionId = useValue(host2.state.focusedSessionId);
  const focusedSessionProfile = useValue(host2.state.focusedSessionProfile);
  const activeSessionId = useValue(host2.state.activeSessionId);
  const gateway = useValue(host2.state.gateway);
  const busy = useValue(host2.state.busy);
  const [read, reload] = useResource(
    () => workflowId ? api.events({ workflowId, limit: 50 }) : api.events({ limit: 50 }),
    [workflowId]
  );
  const rows = (read.data?.events ?? []).filter((e) => e.session_id !== null);
  const bySession = /* @__PURE__ */ new Map();
  for (const e of rows) {
    const key2 = e.session_id ?? "unknown";
    bySession.set(key2, [...bySession.get(key2) ?? [], e]);
  }
  return /* @__PURE__ */ jsxs2(Card, { title: t("sessions.seen"), right: /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("sessions.ids", { count: bySession.size }) }), children: [
    /* @__PURE__ */ jsxs2("div", { style: S.rows, children: [
      /* @__PURE__ */ jsx2(Row, { label: t("row.focusedSession"), value: focusedSessionId ?? t("value.noneFocused") }),
      /* @__PURE__ */ jsx2(Row, { label: t("row.focusedProfile"), value: focusedSessionProfile || "—", alt: true }),
      /* @__PURE__ */ jsx2(Row, { label: t("row.activeSession"), value: activeSessionId ?? t("value.freshDraft"), alt: true }),
      /* @__PURE__ */ jsx2(Row, { label: t("row.gatewaySocket"), value: gateway, alt: true }),
      /* @__PURE__ */ jsx2(Row, { label: t("row.busy"), value: busy ? t("value.yes") : t("value.no"), alt: true })
    ] }),
    rows.length === 0 ? /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("sessions.noIds") }) : /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
      /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.session") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.profile") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.host") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.events") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.last") })
      ] }) }),
      /* @__PURE__ */ jsx2("tbody", { children: [...bySession.entries()].map(([session, list]) => /* @__PURE__ */ jsxs2("tr", { children: [
        /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: session }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: list[list.length - 1]?.profile ?? "—" }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: list[list.length - 1]?.host ?? "—" }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: list.length }),
        /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: list[list.length - 1]?.ts.replace("T", " ") })
      ] }, session)) })
    ] }),
    read.error !== null && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("sessions.logFailed", { error: read.error }) }),
    /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("sessions.rereadLog") }) })
  ] });
}
function HostStateCard({ viewport }) {
  const t = useT();
  const profile = useValue(host2.state.profile);
  const model = useValue(host2.state.model);
  const cwd = useValue(host2.state.cwd);
  return /* @__PURE__ */ jsx2(Card, { title: t("host.title"), children: /* @__PURE__ */ jsxs2("div", { style: S.rows, children: [
    /* @__PURE__ */ jsx2(Row, { label: t("row.profile"), value: profile || "—" }),
    /* @__PURE__ */ jsx2(Row, { label: t("row.model"), value: model || "—", alt: true }),
    /* @__PURE__ */ jsx2(Row, { label: t("row.cwd"), value: cwd || t("value.detached"), alt: true }),
    /* @__PURE__ */ jsx2(Row, { label: t("row.viewport"), value: `${viewport.width}×${viewport.height}${viewport.narrow ? ` · ${t("value.narrow")}` : ""}`, alt: true })
  ] }) });
}
var TABS = ["graph", "projects", "board", "agents", "sessions", "attention", "settings"];
var ATTENTION_FILTERS = ["open", "resolved", "dismissed", "all"];
function RetryStep({ api, item, onSettled }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(false);
  return /* @__PURE__ */ jsxs2("div", { "data-retry-step": true, style: { borderTop: LINE }, children: [
    /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0, color: C.textMuted }, children: t("retry.what", { task: item.kanban_task_id ?? "—" }) }),
    mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
      mutation.reset();
      setAck(false);
      onSettled();
    } }) : /* @__PURE__ */ jsx2(
      ConfirmControl,
      {
        ack,
        onAck: setAck,
        disabled: null,
        busy: mutation.outcome.phase === "running",
        buttonLabel: t("send.verb", { verb: VERB.retryStep }),
        onClick: () => {
          void mutation.run(
            () => api.mutate.retryStep({ workflowId: item.workflow_id, nodeId: item.node_id }),
            `${VERB.retryStep} ${item.node_id}`
          );
        },
        children: t("retry.ack", { node: item.node_id ?? "—", task: item.kanban_task_id ?? "—" })
      }
    )
  ] });
}
function AttentionReply({ api, item, onSettled }) {
  const t = useT();
  const mutation = useMutation();
  const [text, setText] = useState2("");
  const [ack, setAck] = useState2(false);
  useEffect2(() => {
    setText("");
    setAck(false);
    mutation.reset();
  }, [item.id]);
  const busy = mutation.outcome.phase === "running";
  return /* @__PURE__ */ jsxs2("div", { style: { borderTop: LINE }, children: [
    mutation.outcome.phase === "settled" && /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }),
    mutation.outcome.phase !== "settled" && /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: /* @__PURE__ */ jsx2(
        Field,
        {
          label: t("attention.replyLabel", { id: item.id, task: item.kanban_task_id ?? "—" }),
          value: text,
          onChange: setText,
          multiline: true
        }
      ) }),
      /* @__PURE__ */ jsx2(
        ConfirmControl,
        {
          ack,
          onAck: setAck,
          busy,
          disabled: text.trim() === "" ? t("attention.replyEmpty") : null,
          buttonLabel: t("send.verb", { verb: VERB.attentionReply }),
          onClick: () => {
            void mutation.run(
              () => api.mutate.attentionReply({ attentionId: item.id, text: text.trim() }),
              `${VERB.attentionReply} #${item.id}`
            ).then(() => {
              setAck(false);
              onSettled();
            });
          },
          children: t("attention.replyAck", { task: item.kanban_task_id ?? "—", id: item.id })
        }
      )
    ] })
  ] });
}
function AttentionView({ api, workflowId }) {
  const t = useT();
  const [stateFilter, setStateFilter] = useState2("open");
  const [attention, reload] = useResource(
    () => api.attention({ state: stateFilter, limit: 60, ...workflowId === null ? {} : { workflowId } }),
    [stateFilter, workflowId]
  );
  const payload = attention.data;
  const totals = payload?.totals ?? null;
  return /* @__PURE__ */ jsxs2(Fragment, { children: [
    /* @__PURE__ */ jsxs2(
      Card,
      {
        title: t("attention.title"),
        right: /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", gap: "0.3rem" }, children: [
          totals !== null && /* @__PURE__ */ jsx2(Badge, { tone: (totals.open ?? 0) > 0 ? "stale" : "plain", children: t("attention.totals", {
            open: totals.open ?? 0,
            resolved: totals.resolved ?? 0,
            dismissed: totals.dismissed ?? 0
          }) }),
          /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: payload?.read_at ?? t("attention.readUnknown") }),
          /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("attention.reread") })
        ] }),
        children: [
          /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, maxWidth: "100%", overflowX: "auto" }, children: /* @__PURE__ */ jsx2(
            SegmentedControl,
            {
              sizing: "content",
              value: stateFilter,
              onChange: setStateFilter,
              options: ATTENTION_FILTERS.map((f) => ({
                id: f,
                label: `${t(`attention.filter.${f}`)}${f !== "all" && totals !== null ? ` (${totals[f] ?? 0})` : ""}`
              }))
            }
          ) }),
          /* @__PURE__ */ jsx2(ReadState, { read: attention, label: t("readState.attention") }),
          payload?.controls.note && /* @__PURE__ */ jsx2("div", { style: { ...S.empty, borderTop: LINE }, children: payload.controls.note })
        ]
      }
    ),
    (payload?.items ?? []).map((item) => /* @__PURE__ */ jsxs2(
      Card,
      {
        title: `#${item.id} · ${item.cause_class}`,
        right: /* @__PURE__ */ jsx2(Badge, { tone: item.state === "open" ? "stale" : "plain", children: item.state }),
        children: [
          /* @__PURE__ */ jsxs2("div", { style: S.rows, children: [
            /* @__PURE__ */ jsx2(
              Row,
              {
                label: t("row.workflow"),
                value: t("attention.workflowValue", {
                  title: item.workflow_title ?? item.workflow_id ?? "—",
                  board: item.workflow_board ?? "—",
                  status: item.workflow_status ?? "—"
                }),
                alt: true
              }
            ),
            /* @__PURE__ */ jsx2(Row, { label: t("row.nodeTask"), value: `${item.node_id ?? "—"} / ${item.kanban_task_id ?? "—"}`, alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.problem"), value: item.problem, alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.observedCause"), value: item.observed_cause || t("value.nothingObserved"), alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.tried"), value: item.tried.length === 0 ? t("value.nothingRecorded") : item.tried.join(" · "), alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.options"), value: item.options.length === 0 ? t("value.noneOffered") : item.options.join(" · "), alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.recommendation"), value: item.recommendation || "—", alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.modeContext"), value: item.mode_context || "—", alt: true }),
            /* @__PURE__ */ jsx2(Row, { label: t("row.created"), value: item.created_at, alt: true }),
            item.task_now !== null && /* @__PURE__ */ jsx2(
              Row,
              {
                label: t("row.taskNow"),
                value: t("attention.taskNowValue", {
                  status: cellText(item.task_now.status),
                  session: cellText(item.task_now.session_id)
                }),
                alt: true
              }
            )
          ] }),
          item.state === "open" && item.cause_class === "failed_attempt" && item.workflow_id && item.node_id && item.task_now?.status === "blocked" && /* @__PURE__ */ jsx2(RetryStep, { api, item, onSettled: reload }),
          item.task_missing ? /* @__PURE__ */ jsx2("div", { style: { ...S.empty, borderTop: LINE }, children: t("attention.taskGone", { note: item.routing_note }) }) : !item.replyable ? /* @__PURE__ */ jsx2("div", { style: { ...S.empty, borderTop: LINE }, children: t("attention.noReplyBox", { note: item.routing_note }) }) : item.state !== "open" ? /* @__PURE__ */ jsx2("div", { style: { ...S.empty, borderTop: LINE }, children: t("attention.notOpen", { state: item.state }) }) : /* @__PURE__ */ jsx2(AttentionReply, { api, item, onSettled: reload })
        ]
      },
      item.id
    )),
    payload !== null && payload.items.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t(stateFilter === "all" ? "attention.none" : "attention.noneFiltered", {
      filter: stateFilter,
      workflow: workflowId ?? t("attention.anyWorkflow")
    }) }),
    payload !== null && /* @__PURE__ */ jsxs2(Card, { title: t("attention.limits"), children: [
      /* @__PURE__ */ jsx2(Gaps, { gaps: payload.gaps, cap: 12 }),
      payload.gaps.length === 0 && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("gaps.none") }),
      /* @__PURE__ */ jsx2(Row, { label: t("row.pauseMeans"), value: payload.controls.paused_means ?? PAUSE_SCOPE_FALLBACK, alt: true }),
      /* @__PURE__ */ jsx2(Row, { label: t("row.replyDoor"), value: (payload.items[0]?.reply_door ?? []).join(" · ") || "—", alt: true })
    ] })
  ] });
}
function OrchestratorPage({ ctx }) {
  useValue(host2.state.focusedSessionOwner ?? host2.state.profile);
  useValue(host2.state.profile);
  useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get);
  const where = acting();
  return /* @__PURE__ */ jsx2(
    OrchestratorForProfile,
    {
      ctx,
      profile: where.profile,
      chosen: where.chosen
    },
    `${where.chosen ? "chosen" : "focus"}::${where.connectionId ?? ""}::${where.profile}`
  );
}
function setupLines(profile) {
  const name = profile.trim() || "default";
  return `./install.sh --profile ${name}
hermes --profile ${name} plugins enable ${LOCAL_PLUGIN_ID}`;
}
function NotSetUpHere({ profile, chosen, onChoose }) {
  const t = useT();
  return /* @__PURE__ */ jsxs2("div", { role: "status", style: { ...S.card, marginTop: "0.75rem" }, children: [
    /* @__PURE__ */ jsx2("div", { style: S.cardHead, children: chosen ? t("notHere.chosenTitle", { profile }) : t("notHere.title", { profile }) }),
    /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
      /* @__PURE__ */ jsx2("p", { style: { margin: "0 0 0.6rem" }, children: chosen ? t("notHere.chosenBody", { profile }) : t("notHere.body", { profile }) }),
      /* @__PURE__ */ jsx2("p", { style: { margin: "0 0 0.3rem" }, children: t("notHere.install", { profile }) }),
      /* @__PURE__ */ jsx2("pre", { style: { ...S.mono, margin: "0 0 0.6rem", whiteSpace: "pre-wrap" }, children: setupLines(profile) }),
      /* @__PURE__ */ jsx2("p", { style: { margin: "0 0 0.4rem" }, children: chosen ? t("notHere.chooseOther") : t("notHere.choose") }),
      /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: onChoose, children: t("choice.open") })
    ] })
  ] });
}
function OrchestratorChoiceCard() {
  const t = useT();
  const chosen = useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get);
  const [rows, setRows] = useState2(null);
  const [failure, setFailure] = useState2(null);
  const [round, setRound] = useState2(0);
  useEffect2(() => {
    let live = true;
    setFailure(null);
    const profileRoutes = host2.profileRoutes;
    const requestProfile = host2.requestProfile;
    if (typeof profileRoutes !== "function" || typeof requestProfile !== "function") {
      setFailure(t("choice.noRoutes"));
      return void 0;
    }
    void (async () => {
      const routes = await profileRoutes();
      const names = choosableProfiles(routes);
      if (!live) return;
      setRows(names.map((profile) => ({ profile, probe: null })));
      await Promise.all(names.map(async (profile) => {
        const norm = profile.toLowerCase();
        const route = routes.find((r) => (r.profile.trim() || "default").toLowerCase() === norm && r.mode === "local") ?? routes.find((r) => (r.profile.trim() || "default").toLowerCase() === norm);
        let probe;
        try {
          probe = probeFromAnswer(await requestProfile(route ?? profile, RPC.read, { path: "/health" }, 6e3));
        } catch (error) {
          probe = probeFromError(error);
        }
        if (live) setRows((current) => current?.map((row) => row.profile === profile ? { ...row, probe } : row) ?? null);
      }));
    })().catch((error) => {
      if (live) setFailure(error instanceof Error ? error.message : String(error));
    });
    return () => {
      live = false;
    };
  }, [round]);
  const isChosen = (profile) => (chosen ?? "").toLowerCase() === profile.toLowerCase();
  return /* @__PURE__ */ jsxs2(
    Card,
    {
      title: t("choice.title"),
      right: /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "xs", type: "button", onClick: () => setRound((r) => r + 1), children: t("choice.recheck") }),
      children: [
        /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
          /* @__PURE__ */ jsx2("p", { style: { margin: "0 0 0.5rem" }, children: t("choice.intro") }),
          /* @__PURE__ */ jsx2("p", { style: { margin: 0, color: C.textMuted }, children: chosen ? t("choice.currentIs", { profile: chosen }) : t("choice.none") })
        ] }),
        failure !== null && /* @__PURE__ */ jsx2("div", { style: S.empty, children: failure }),
        rows === null && failure === null && /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("choice.checking") }),
        rows?.map(({ profile, probe }) => {
          const ready = probe?.state === "ready";
          return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsxs2("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }, children: [
              /* @__PURE__ */ jsx2("strong", { children: profile }),
              isChosen(profile) && /* @__PURE__ */ jsx2(Badge, { tone: "accent", children: t("choice.current") }),
              /* @__PURE__ */ jsx2(Badge, { tone: probe === null ? "plain" : ready ? "live" : probe.state === "missing" ? "stale" : "error", children: probe === null ? t("choice.checking") : probe.state === "ready" ? t("choice.ready", { version: probe.version }) : probe.state === "missing" ? t("choice.missing") : t("choice.error") }),
              /* @__PURE__ */ jsx2("span", { style: { flex: 1 } }),
              !isChosen(profile) && /* @__PURE__ */ jsx2(
                Button,
                {
                  variant: ready ? "default" : "outline",
                  size: "sm",
                  type: "button",
                  disabled: !ready,
                  title: ready ? void 0 : t("choice.needsBackend"),
                  onClick: () => {
                    orchestratorChoice.set(profile);
                    requestStartFlow(pluginStorage(), profile);
                    host2.navigate?.(PAGE_PATH);
                  },
                  children: t("choice.use")
                }
              )
            ] }),
            probe?.state === "missing" && /* @__PURE__ */ jsxs2("div", { style: { marginTop: "0.4rem" }, children: [
              /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12 }, children: t("choice.installIn", { profile }) }),
              /* @__PURE__ */ jsx2("pre", { style: { ...S.mono, margin: "0.25rem 0 0", whiteSpace: "pre-wrap" }, children: setupLines(profile) })
            ] }),
            probe?.state === "error" && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.3rem", color: C.textMuted, fontSize: 12 }, children: probe.detail })
          ] }, profile);
        }),
        chosen !== null && /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: () => orchestratorChoice.set(null), children: t("choice.clear") }) })
      ]
    }
  );
}
function useRoomBelow(minimum, reserve) {
  const [room, setRoom] = useState2(0);
  const node = useRef2(null);
  const measure = useCallback2(() => {
    const el = node.current;
    if (!el) return;
    let area = el.parentElement;
    while (area && area !== document.body) {
      const overflow = getComputedStyle(area).overflowY;
      if ((overflow === "auto" || overflow === "scroll" || overflow === "overlay") && area.clientHeight > 0) break;
      area = area.parentElement;
    }
    const bottom = area && area !== document.body ? area.getBoundingClientRect().top + area.clientHeight : window.innerHeight;
    const top = el.getBoundingClientRect().top + (area && area !== document.body ? area.scrollTop : window.scrollY);
    setRoom(Math.max(minimum, Math.floor(bottom - top - reserve)));
  }, [minimum, reserve]);
  const ref = useCallback2((el) => {
    node.current = el;
    measure();
  }, [measure]);
  useEffect2(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  useEffect2(() => {
    measure();
  });
  return [ref, room];
}
function ColumnSplitter({ side, width, onWidth, onDone, onReset, label }) {
  const [active, setActive] = useState2(false);
  const [near, setNear] = useState2(false);
  const sign = side === "left" ? 1 : -1;
  return /* @__PURE__ */ jsx2(
    "div",
    {
      role: "separator",
      "aria-orientation": "vertical",
      "aria-label": label,
      "aria-valuenow": Math.round(width()),
      tabIndex: 0,
      title: label,
      "data-splitter": side,
      onPointerDown: (event) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = width();
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        setActive(true);
        const move = (e) => onWidth(startWidth + sign * (e.clientX - startX));
        const up = () => {
          target.removeEventListener("pointermove", move);
          target.removeEventListener("pointerup", up);
          target.removeEventListener("pointercancel", up);
          setActive(false);
          onDone();
        };
        target.addEventListener("pointermove", move);
        target.addEventListener("pointerup", up);
        target.addEventListener("pointercancel", up);
      },
      onDoubleClick: onReset,
      onPointerEnter: () => setNear(true),
      onPointerLeave: () => setNear(false),
      onFocus: () => setNear(true),
      onBlur: () => setNear(false),
      onKeyDown: (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          onWidth(width() + sign * (event.key === "ArrowRight" ? 16 : -16));
          onDone();
        } else if (event.key === "Enter") {
          event.preventDefault();
          onReset();
        }
      },
      style: {
        position: "absolute",
        top: 0,
        bottom: 0,
        width: 10,
        zIndex: 2,
        cursor: "col-resize",
        touchAction: "none",
        [side === "left" ? "right" : "left"]: -12,
        display: "flex",
        justifyContent: "center",
        outline: "none"
      },
      children: /* @__PURE__ */ jsx2("div", { style: {
        width: 2,
        height: "100%",
        borderRadius: 1,
        background: active ? C.primary : near ? C.strokeStrong : "transparent",
        transition: "background 120ms"
      } })
    }
  );
}
function EmergencyPanel({ api, counts, onDone, onClose }) {
  const t = useT();
  const mutation = useMutation();
  const [ack, setAck] = useState2(null);
  const busy = mutation.outcome.phase === "running";
  const run = (paused) => {
    void mutation.run(() => api.mutate.pauseAll({ paused }), `${VERB.pauseAll} ${paused}`).then(onDone);
  };
  return /* @__PURE__ */ jsxs2("div", { "data-emergency-panel": true, style: { ...S.card, marginTop: "0.75rem" }, children: [
    /* @__PURE__ */ jsx2("div", { style: S.cardHead, children: t("emergency.title") }),
    /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx2(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
      mutation.reset();
      setAck(null);
      onClose();
    } }) : /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx2("p", { style: { margin: "0 0 0.4rem" }, children: t("emergency.scope") }),
      counts.open > 0 && /* @__PURE__ */ jsx2(
        ConfirmControl,
        {
          ack: ack === "stop",
          onAck: (on) => setAck(on ? "stop" : null),
          disabled: null,
          busy,
          buttonLabel: t("send.verb", { verb: `${VERB.pauseAll} (paused: true)` }),
          onClick: () => run(true),
          children: t("emergency.ack.stop", { count: counts.open })
        }
      ),
      counts.held_by_stop > 0 && /* @__PURE__ */ jsx2("div", { style: { marginTop: counts.open > 0 ? "0.6rem" : 0 }, children: /* @__PURE__ */ jsx2(
        ConfirmControl,
        {
          ack: ack === "resume",
          onAck: (on) => setAck(on ? "resume" : null),
          disabled: null,
          busy,
          buttonLabel: t("send.verb", { verb: `${VERB.pauseAll} (paused: false)` }),
          onClick: () => run(false),
          children: t("emergency.ack.resume", { count: counts.held_by_stop })
        }
      ) }),
      /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", onClick: onClose, children: t("project.importClose") }) })
    ] }) })
  ] });
}
var STUDIO_GRID = {
  three: {
    gridTemplateColumns: "minmax(280px, 340px) minmax(420px, 1fr) minmax(260px, 330px)",
    gridTemplateAreas: '"left canvas right"'
  },
  "canvas-first": { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gridTemplateAreas: '"canvas canvas" "left right"' },
  stacked: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateAreas: '"canvas" "left" "right"' }
};
var STATUS_TONE = {
  running: "accent",
  paused: "stale",
  completed: "live",
  abandoned: "plain",
  draft: "plain"
};
var BOARD_POLL_MS = 2e4;
function OrchestratorForProfile({ ctx, profile, chosen }) {
  const api = useMemo2(() => makeApi(ctx), [ctx]);
  const t = useT();
  const viewport = useValue(host2.state.viewport);
  const [status, reloadStatus] = useResource(() => api.status(), []);
  const [health, reloadHealth] = useResource(() => api.health(), []);
  const [workflowId, setWorkflowId] = useState2(null);
  const [emergencyOpen, setEmergencyOpen] = useState2(false);
  const [emergencyKey, setEmergencyKey] = useState2(0);
  const [node, setNode] = useState2(null);
  const [tab, setTab] = useState2("graph");
  const [beat, setBeat] = useState2(0);
  const [pageRef, pageWidth] = useElementWidth();
  const [roomRef, room] = useRoomBelow(560, 36);
  const [openAction, setOpenAction] = useState2(null);
  const log = useEventLog(api, workflowId);
  const [direction, setDirection] = useState2(() => ctx.storage?.get(DIRECTION_KEY, "down") === "right" ? "right" : "down");
  const turn = (next) => {
    setDirection(next);
    ctx.storage?.set(DIRECTION_KEY, next);
  };
  const [createAsk, setCreateAsk] = useState2(0);
  const goNewProject = () => {
    setTab("projects");
    setCreateAsk((n) => n + 1);
  };
  useEffect2(() => {
    if (takeStartFlow(ctx.storage, profile)) goNewProject();
  }, [profile, chosen]);
  const workflows = status.data?.workflows ?? [];
  const effectiveId = workflowId ?? workflows[0]?.workflow_id ?? null;
  const effectiveNode = node !== null && node.workflowId === effectiveId ? node.id : null;
  const selectNode = (id) => {
    if (effectiveId !== null) setNode({ workflowId: effectiveId, id });
  };
  const serving = health.data?.plugin_version ?? null;
  const mismatch = serving !== null && serving !== LOCAL_PLUGIN_VERSION;
  const skew = versionSkew(LOCAL_PLUGIN_VERSION, serving);
  const selectedWorkflow = workflows.find((w) => w.workflow_id === effectiveId) ?? null;
  const [pauseScopeRead] = useResource(() => api.attention({ state: "open", limit: 1 }), []);
  const pausedMeans = pauseScopeRead.data?.controls.paused_means ?? PAUSE_SCOPE_FALLBACK;
  const [detail, reloadDetail] = useResource(
    () => effectiveId ? api.detail(effectiveId) : Promise.reject(new Error("no workflow selected")),
    [effectiveId, log.cursor, beat]
  );
  const [report, reloadReport] = useResource(
    () => effectiveId ? api.validate(effectiveId) : Promise.resolve({ ok: true }),
    [effectiveId, log.cursor]
  );
  const cardsOut = (selectedWorkflow?.bindings.length ?? 0) > 0 && selectedWorkflow?.progress?.all_done !== true;
  useEffect2(() => {
    if (!cardsOut || tab !== "graph") return void 0;
    const timer = setInterval(() => {
      setBeat((b) => b + 1);
      reloadStatus();
    }, BOARD_POLL_MS);
    return () => clearInterval(timer);
  }, [cardsOut, tab, reloadStatus]);
  const notHere = isNotInstalledHere(health.error);
  const openChoice = () => {
    window.location.hash = pluginSettingsHref(PLUGIN_ID);
  };
  const profileBadge = chosen ? /* @__PURE__ */ jsx2("span", { title: t("scope.orchestratorHint"), children: /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("scope.orchestrator", { profile }) }) }) : /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx2("span", { title: t("scope.profileHint"), children: /* @__PURE__ */ jsx2(Badge, { tone: "stale", children: t("scope.follows", { profile }) }) }),
    /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", onClick: openChoice, children: t("choice.open") })
  ] });
  const gridEl = useRef2(null);
  const leftEl = useRef2(null);
  const rightEl = useRef2(null);
  const [sides, setSides] = useState2(() => readSides(ctx.storage?.get(SIDES_KEY, null)));
  const sidesNow = useRef2(sides);
  sidesNow.current = sides;
  const resize = (change) => {
    const base = sidesNow.current ?? {
      left: leftEl.current?.getBoundingClientRect().width ?? 320,
      right: rightEl.current?.getBoundingClientRect().width ?? 300
    };
    const next = clampSides(gridEl.current?.getBoundingClientRect().width ?? 0, { ...base, ...change });
    sidesNow.current = next;
    setSides(next);
  };
  const keepSides = () => {
    if (sidesNow.current) ctx.storage?.set(SIDES_KEY, sidesNow.current);
  };
  const resetSides = () => {
    sidesNow.current = null;
    setSides(null);
    ctx.storage?.remove(SIDES_KEY);
  };
  if (notHere) {
    return /* @__PURE__ */ jsxs2("div", { style: S.page, children: [
      /* @__PURE__ */ jsxs2("div", { style: S.head, children: [
        /* @__PURE__ */ jsx2("span", { style: S.title, children: t("pane.title") }),
        /* @__PURE__ */ jsxs2("span", { style: S.version, children: [
          LOCAL_PLUGIN_ID,
          " · pane v",
          LOCAL_PLUGIN_VERSION
        ] }),
        profileBadge,
        /* @__PURE__ */ jsx2(Badge, { tone: "error", children: t("badge.backend.notHere") }),
        /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: () => {
          reloadStatus();
          reloadHealth();
        }, children: t("pane.reload") })
      ] }),
      /* @__PURE__ */ jsx2(NotSetUpHere, { profile, chosen, onChoose: openChoice })
    ] });
  }
  const graph = detail.data?.head_graph ?? null;
  const projection = detail.data?.projection ?? [];
  const columns = studioColumns(pageWidth > 0 ? pageWidth : 1600);
  const title = selectedWorkflow ? selectedWorkflow.title ?? selectedWorkflow.key ?? selectedWorkflow.workflow_id : t("pane.title");
  const toggle = (action) => setOpenAction((now) => now === action ? null : action);
  const paused = selectedWorkflow?.status === "paused";
  const finished = selectedWorkflow?.status === "completed" || selectedWorkflow?.status === "abandoned";
  const emergency = status.data?.emergency ?? null;
  const readyToComplete = !!selectedWorkflow && (selectedWorkflow.bindings.length ?? 0) > 0 && selectedWorkflow.progress?.all_done === true && !["completed", "abandoned", "draft"].includes(String(selectedWorkflow.status ?? ""));
  const pauseAction = paused ? "resume" : "pause";
  const noWorkflow = selectedWorkflow === null;
  return /* @__PURE__ */ jsxs2("div", { ref: pageRef, style: S.page, children: [
    /* @__PURE__ */ jsxs2("div", { style: {
      ...S.head,
      justifyContent: "space-between",
      paddingRight: "calc(var(--titlebar-tools-right, 0.75rem) + var(--titlebar-tools-width, 0px) + 0.75rem)"
    }, children: [
      /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: 12, color: C.textMuted }, children: [
        t("studio.root"),
        " ",
        /* @__PURE__ */ jsx2("span", { "aria-hidden": true, children: "›" }),
        workflows.length === 0 ? /* @__PURE__ */ jsx2("span", { children: t("studio.noWorkflows") }) : /* @__PURE__ */ jsx2(
          "select",
          {
            className: "desktop-input-chrome",
            "aria-label": t("studio.pickWorkflow"),
            value: effectiveId ?? "",
            onChange: (e) => {
              setWorkflowId(e.target.value);
              setNode(null);
              setOpenAction(null);
            },
            style: { ...S.select, maxWidth: 360 },
            children: workflows.map((w) => /* @__PURE__ */ jsxs2("option", { value: w.workflow_id, children: [
              w.title ?? w.key ?? w.workflow_id,
              " · ",
              w.status ?? "—"
            ] }, w.workflow_id))
          }
        )
      ] }),
      /* @__PURE__ */ jsxs2("span", { style: { display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }, children: [
        /* @__PURE__ */ jsxs2("span", { style: S.version, children: [
          "pane v",
          LOCAL_PLUGIN_VERSION,
          " · api v",
          serving ?? "unknown"
        ] }),
        profileBadge,
        /* @__PURE__ */ jsx2(Badge, { tone: mismatch ? "stale" : health.error ? "error" : "live", children: health.error ? t("badge.backend.unreachable") : mismatch ? t("badge.backend.mismatch") : t("badge.backend.ok") }),
        /* @__PURE__ */ jsx2(Badge, { tone: log.tone, children: log.detail }),
        emergency && (emergency.open > 0 || emergency.held_by_stop > 0) && /* @__PURE__ */ jsx2(
          Button,
          {
            variant: emergencyOpen ? "secondary" : "outline",
            size: "sm",
            type: "button",
            title: t("emergency.hint"),
            onClick: () => {
              setEmergencyOpen(true);
              setEmergencyKey((k) => k + 1);
            },
            children: emergency.open > 0 ? t("emergency.button") : t("emergency.resumeButton")
          }
        ),
        /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", onClick: () => {
          reloadStatus();
          reloadHealth();
          reloadDetail();
        }, children: t("pane.reload") })
      ] })
    ] }),
    emergencyOpen && emergency && /* @__PURE__ */ jsx2(EmergencyPanel, { api, counts: emergency, onDone: () => reloadStatus(), onClose: () => setEmergencyOpen(false) }, emergencyKey),
    /* @__PURE__ */ jsxs2("div", { style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-end",
      gap: "1rem",
      flexWrap: "wrap",
      marginTop: "0.75rem"
    }, children: [
      /* @__PURE__ */ jsxs2("div", { style: { minWidth: 0 }, children: [
        /* @__PURE__ */ jsxs2("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.35rem", marginBottom: "0.3rem" }, children: [
          /* @__PURE__ */ jsxs2(Badge, { tone: "plain", children: [
            "v",
            LOCAL_PLUGIN_VERSION
          ] }),
          selectedWorkflow && /* @__PURE__ */ jsxs2(Fragment, { children: [
            /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("studio.rev", { rev: selectedWorkflow.head?.revision ?? 0 }) }),
            /* @__PURE__ */ jsx2(Badge, { tone: STATUS_TONE[selectedWorkflow.status ?? ""] ?? "plain", children: selectedWorkflow.status ?? "—" }),
            /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: selectedWorkflow.board ? t("studio.board", { board: selectedWorkflow.board }) : t("studio.noBoard") }),
            /* @__PURE__ */ jsx2(Badge, { tone: "plain", children: t("action.autonomy", { mode: selectedWorkflow.policy.mode }) })
          ] })
        ] }),
        /* @__PURE__ */ jsx2("div", { style: { fontSize: 22, fontWeight: 600, lineHeight: 1.25, color: C.text }, children: title }),
        /* @__PURE__ */ jsx2("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.15rem" }, children: selectedWorkflow ? selectedWorkflow.key ?? selectedWorkflow.workflow_id : t("studio.none") })
      ] }),
      /* @__PURE__ */ jsxs2("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }, children: [
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            size: "sm",
            variant: openAction === "dry" ? "secondary" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : void 0,
            onClick: () => toggle("dry"),
            children: t("action.dryRun")
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            size: "sm",
            variant: openAction === "new" ? "secondary" : "outline",
            onClick: () => toggle("new"),
            children: t("action.newWorkflow")
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            size: "sm",
            variant: openAction === "policy" ? "secondary" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : void 0,
            onClick: () => toggle("policy"),
            children: t("action.policy")
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            size: "sm",
            variant: openAction === "template" ? "secondary" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : t("template.saveHint"),
            onClick: () => toggle("template"),
            children: t("action.template")
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            size: "sm",
            variant: openAction === "complete" ? "secondary" : readyToComplete ? "default" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : void 0,
            "data-ready-to-complete": readyToComplete ? "yes" : void 0,
            onClick: () => toggle("complete"),
            children: t("action.complete")
          }
        ),
        /* @__PURE__ */ jsx2(
          Button,
          {
            type: "button",
            size: "sm",
            variant: openAction === pauseAction ? "secondary" : readyToComplete || finished ? "outline" : "default",
            disabled: noWorkflow || finished,
            title: noWorkflow ? t("action.needsWorkflow") : finished ? t("action.pauseFinished", { status: selectedWorkflow?.status ?? "" }) : void 0,
            onClick: () => toggle(pauseAction),
            children: paused ? t("action.resume") : t("action.pause")
          }
        )
      ] })
    ] }),
    readyToComplete && openAction !== "complete" && /* @__PURE__ */ jsx2("div", { "data-ready-note": true, style: { marginTop: "0.6rem", fontSize: 13, color: C.textMuted }, children: t("studio.readyToComplete") }),
    openAction === "dry" && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.75rem" }, children: /* @__PURE__ */ jsx2(DryRunCard, { api, workflowId: effectiveId }) }),
    openAction === "new" && /* @__PURE__ */ jsx2("div", { style: { ...S.card, marginTop: "0.75rem" }, children: /* @__PURE__ */ jsx2(CreateWorkflowForm, { api, onReload: reloadStatus, onClose: () => setOpenAction(null) }) }),
    (openAction === "pause" || openAction === "resume" || openAction === "policy" || openAction === "complete" || openAction === "template") && /* @__PURE__ */ jsx2("div", { style: { marginTop: "0.75rem" }, children: /* @__PURE__ */ jsx2(
      Card,
      {
        title: openAction === "pause" ? t("action.pause") : openAction === "resume" ? t("action.resume") : openAction === "policy" ? t("action.policy") : openAction === "template" ? t("action.template") : t("action.complete"),
        right: /* @__PURE__ */ jsx2(Button, { type: "button", variant: "ghost", size: "xs", onClick: () => setOpenAction(null), children: t("project.close") }),
        children: /* @__PURE__ */ jsxs2("div", { style: S.cardBody, children: [
          (openAction === "pause" || openAction === "resume") && /* @__PURE__ */ jsx2(
            PauseControl,
            {
              api,
              workflow: selectedWorkflow,
              reloadStatus,
              pausedMeans,
              intent: openAction
            },
            openAction
          ),
          openAction === "policy" && /* @__PURE__ */ jsx2(PolicyControl, { api, workflow: selectedWorkflow, reloadStatus }),
          openAction === "complete" && /* @__PURE__ */ jsx2(CompleteControl, { api, workflow: selectedWorkflow, reloadStatus }),
          openAction === "template" && /* @__PURE__ */ jsx2(SaveTemplateControl, { api, workflow: selectedWorkflow }, selectedWorkflow?.workflow_id ?? "none")
        ] })
      }
    ) }),
    skew !== null && /* @__PURE__ */ jsx2("div", { role: "status", style: { ...S.card, marginTop: "0.6rem" }, children: /* @__PURE__ */ jsx2("div", { style: S.cardBody, children: skew.behind === "backend" ? t("skew.backendBehind", { pane: skew.pane, backend: skew.backend }) : t("skew.paneBehind", { pane: skew.pane, backend: skew.backend }) }) }),
    /* @__PURE__ */ jsx2(MetricCards, { graph, projection, narrow: columns !== "three" }),
    /* @__PURE__ */ jsx2(Tabs, { value: tab, onValueChange: (next) => setTab(next), style: { margin: "0 0 0.75rem" }, children: /* @__PURE__ */ jsx2(TabsList, { "aria-label": t("pane.title"), style: { flexWrap: "wrap", height: "auto", justifyContent: "flex-start" }, children: TABS.map((t2) => /* @__PURE__ */ jsx2(TabsTrigger, { value: t2, children: t2 === "graph" ? t("tab.graph") : t2 === "projects" ? t("tab.projects") : t2 === "board" ? t("tab.board") : t2 === "agents" ? t("tab.agents") : t2 === "attention" ? t("tab.attention", { count: status.data?.attention_totals.open ?? 0 }) : t2 === "settings" ? t("tab.settings") : t("tab.sessions") }, t2)) }) }),
    status.error !== null && /* @__PURE__ */ jsxs2("div", { style: S.empty, children: [
      t("status.readFailed", { error: status.error }),
      status.gaps.length > 0 && ` · ${status.gaps.join(" · ")}`
    ] }),
    tab === "graph" && columns === "three" && // The Workflow Studio on a wide page: three columns that fill the window, each panel scrolling on its own.
    // Every panel is fed by the same selection, so picking a node anywhere moves all of them to it.
    /* @__PURE__ */ jsxs2("div", { ref: (el) => {
      roomRef(el);
      gridEl.current = el;
    }, style: {
      display: "grid",
      gap: "0.9rem",
      height: room || void 0,
      ...STUDIO_GRID.three,
      ...sides ? { gridTemplateColumns: `${sides.left}px minmax(${SIDE_BOUNDS.canvasMin}px, 1fr) ${sides.right}px` } : {}
    }, children: [
      /* @__PURE__ */ jsxs2("div", { ref: leftEl, style: { gridArea: "left", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: "0.9rem", position: "relative" }, children: [
        /* @__PURE__ */ jsx2(
          ColumnSplitter,
          {
            side: "left",
            label: t("studio.resizeLeft"),
            width: () => leftEl.current?.getBoundingClientRect().width ?? 320,
            onWidth: (px) => resize({ left: px }),
            onDone: keepSides,
            onReset: resetSides
          }
        ),
        /* @__PURE__ */ jsx2(Slot, { grow: 3, children: /* @__PURE__ */ jsx2(
          Inspector,
          {
            api,
            workflowId: effectiveId,
            nodeId: effectiveNode,
            onSelectNode: selectNode,
            reloadStatus,
            events: log.events,
            detail,
            reloadDetail
          }
        ) }),
        /* @__PURE__ */ jsx2(Slot, { grow: 2, children: /* @__PURE__ */ jsx2(ActivityCard, { log, nodeId: effectiveNode }) })
      ] }),
      /* @__PURE__ */ jsx2("div", { style: { gridArea: "canvas", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }, children: /* @__PURE__ */ jsx2(Slot, { grow: 1, children: effectiveId === null ? /* @__PURE__ */ jsx2(FirstStepsCard, { api, status, onGo: (next) => next === "new-project" ? goNewProject() : setTab(next) }) : /* @__PURE__ */ jsx2(
        CanvasCard,
        {
          api,
          status,
          workflowId: effectiveId,
          detail,
          reloadDetail,
          direction,
          onDirection: turn,
          report,
          reloadReport,
          nodeId: effectiveNode,
          onSelectNode: selectNode
        }
      ) }) }),
      /* @__PURE__ */ jsxs2("div", { ref: rightEl, style: { gridArea: "right", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: "0.9rem", position: "relative" }, children: [
        /* @__PURE__ */ jsx2(
          ColumnSplitter,
          {
            side: "right",
            label: t("studio.resizeRight"),
            width: () => rightEl.current?.getBoundingClientRect().width ?? 300,
            onWidth: (px) => resize({ right: px }),
            onDone: keepSides,
            onReset: resetSides
          }
        ),
        /* @__PURE__ */ jsx2(Slot, { grow: 3, children: /* @__PURE__ */ jsx2(PlanPanel, { graph, projection, nodeId: effectiveNode, onSelectNode: selectNode }) }),
        /* @__PURE__ */ jsx2(Slot, { grow: 2, children: /* @__PURE__ */ jsx2(OrderPanel, { graph, projection, nodeId: effectiveNode, onSelectNode: selectNode }) })
      ] })
    ] }),
    tab === "graph" && columns !== "three" && // Narrower: the canvas first, the side panels under it, every panel at its natural height.
    /* @__PURE__ */ jsxs2("div", { style: { display: "grid", gap: "0.9rem", alignItems: "start", ...STUDIO_GRID[columns] }, children: [
      /* @__PURE__ */ jsx2("div", { style: { gridArea: "canvas", minWidth: 0 }, children: effectiveId === null ? /* @__PURE__ */ jsx2(FirstStepsCard, { api, status, onGo: (next) => next === "new-project" ? goNewProject() : setTab(next) }) : /* @__PURE__ */ jsx2(
        CanvasCard,
        {
          api,
          status,
          workflowId: effectiveId,
          detail,
          reloadDetail,
          direction,
          onDirection: turn,
          report,
          reloadReport,
          nodeId: effectiveNode,
          onSelectNode: selectNode
        }
      ) }),
      /* @__PURE__ */ jsxs2("div", { style: { gridArea: "left", minWidth: 0 }, children: [
        /* @__PURE__ */ jsx2(
          Inspector,
          {
            api,
            workflowId: effectiveId,
            nodeId: effectiveNode,
            onSelectNode: selectNode,
            reloadStatus,
            events: log.events,
            detail,
            reloadDetail
          }
        ),
        /* @__PURE__ */ jsx2(ActivityCard, { log, nodeId: effectiveNode })
      ] }),
      /* @__PURE__ */ jsxs2("div", { style: { gridArea: "right", minWidth: 0 }, children: [
        /* @__PURE__ */ jsx2(PlanPanel, { graph, projection, nodeId: effectiveNode, onSelectNode: selectNode }),
        /* @__PURE__ */ jsx2(OrderPanel, { graph, projection, nodeId: effectiveNode, onSelectNode: selectNode })
      ] })
    ] }),
    tab !== "graph" && // One column, capped so a line stays readable on a wide screen. The host-state panel used to fill a right
    // column on every tab (its viewport size included) — information for a diagnosis, now in Settings.
    /* @__PURE__ */ jsx2("div", { style: { maxWidth: 1400, minWidth: 0 }, children: /* @__PURE__ */ jsxs2("div", { children: [
      tab === "projects" && /* @__PURE__ */ jsxs2(Fragment, { children: [
        /* @__PURE__ */ jsx2(
          ProjectBar,
          {
            api,
            workflows,
            refreshKey: log.cursor,
            createAsk,
            onOpenWorkflow: (id) => {
              setWorkflowId(id);
              setNode(null);
              setTab("graph");
            }
          }
        ),
        /* @__PURE__ */ jsx2("p", { style: { ...S.note, maxWidth: 900, marginTop: "0.75rem", color: C.textMuted }, children: t("pane.intro") })
      ] }),
      tab === "board" && /* @__PURE__ */ jsx2(BoardPane, { api, reloadStatus }),
      tab === "agents" && /* @__PURE__ */ jsx2(AgentsPane, { api }),
      tab === "sessions" && /* @__PURE__ */ jsxs2(Fragment, { children: [
        /* @__PURE__ */ jsx2(HostSessionsCards, {}),
        /* @__PURE__ */ jsx2(SessionPane, { api, workflowId: effectiveId })
      ] }),
      tab === "attention" && /* @__PURE__ */ jsx2(AttentionView, { api, workflowId: effectiveId }),
      tab === "settings" && /* @__PURE__ */ jsxs2(Fragment, { children: [
        /* @__PURE__ */ jsx2(OrchestratorChoiceCard, {}),
        /* @__PURE__ */ jsx2(SettingsPane, { api }),
        /* @__PURE__ */ jsx2(DiagnosticsCard, { api }),
        /* @__PURE__ */ jsx2(HostStateCard, { viewport })
      ] })
    ] }) })
  ] });
}
function startAttentionWatch(ctx) {
  const notify = ctx.os?.notify;
  const storage = ctx.storage;
  if (typeof notify !== "function" || !storage) return;
  const api = makeApi(ctx);
  const tr = (key2, vars) => {
    const hostT = ctx.i18n?.t;
    return typeof hostT === "function" ? interpolate(hostT(key2), vars) : translate("en", key2, vars);
  };
  let failures = 0;
  let stopped = false;
  let timer = null;
  let quiet = null;
  const quietWindow = async () => {
    if (quiet && Date.now() - quiet.readAt < scaled(6e5)) return quiet.window;
    try {
      const read = await api.settings({ projectId: null });
      const value = read.settings.find((s) => s.key === "quiet_hours")?.value;
      quiet = { window: typeof value === "string" ? value : "", readAt: Date.now() };
    } catch {
      quiet = { window: "", readAt: Date.now() };
    }
    return quiet.window;
  };
  const scaled = (ms) => {
    const scale = globalThis.__orchestratorTimeScale;
    return typeof scale === "number" && scale > 0 ? ms * scale : ms;
  };
  const tick = async () => {
    try {
      const key2 = markKey(acting().profile);
      const page = await api.attention({ state: "open", limit: 20 });
      const stored = storage.get(key2, null);
      const mark = typeof stored === "number" ? stored : null;
      const decision = decide(page.items, mark);
      const hush = decision.fresh.length > 0 && inQuietHours(await quietWindow(), /* @__PURE__ */ new Date());
      const out = deliver(decision, mark, hush);
      storage.set(key2, out.mark);
      const first = out.announce[0];
      if (first) {
        const where = first.workflow_title ? `${first.workflow_title}: ` : "";
        const what = `${where}${first.problem}`;
        notify({
          title: out.announce.length === 1 ? tr("notify.one") : tr("notify.many", { count: out.announce.length }),
          body: what.length > 160 ? `${what.slice(0, 159)}…` : what,
          activate: PAGE_PATH
        });
      }
      failures = 0;
    } catch {
      failures += 1;
    }
    if (!stopped) timer = setTimeout(() => {
      void tick();
    }, scaled(nextDelaySeconds(failures) * 1e3));
  };
  timer = setTimeout(() => {
    void tick();
  }, scaled(2e4));
  ctx.onDispose?.(() => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
  });
}
var plugin = {
  id: LOCAL_PLUGIN_ID,
  name: "Orchestrator",
  description: "Visual multi-agent orchestration layer above the Hermes Kanban board.",
  register(ctx) {
    if (ctx.i18n && typeof ctx.i18n.register === "function") {
      ctx.i18n.register(pluginLocaleBundles());
    }
    bindChoiceStorage(ctx.storage);
    if (typeof ctx.registerSettingsPage === "function") {
      ctx.registerSettingsPage({
        id: "orchestrator",
        title: "Orchestrator",
        icon: "organization",
        order: 10,
        render: () => /* @__PURE__ */ jsx2("div", { style: { padding: "0.25rem 0" }, children: /* @__PURE__ */ jsx2(OrchestratorChoiceCard, {}) })
      });
    }
    ctx.registerMany([
      {
        id: "page",
        area: ROUTES_AREA,
        title: "Orchestrator",
        data: { path: PAGE_PATH },
        render: () => /* @__PURE__ */ jsx2(OrchestratorPage, { ctx })
      },
      {
        id: "nav",
        area: SIDEBAR_NAV_AREA,
        order: 71,
        // `organization` is a codicon name the host's own UI renders, so the glyph exists in the
        // shipped icon font; we ship no icon and refuse to guess an unverified glyph name.
        data: { codicon: "organization", label: "Orchestrator", path: PAGE_PATH }
      }
    ]);
    ctx.onEvent(SESSIONS_CHANGED, () => sessionPulse.notify());
    startAttentionWatch(ctx);
  }
};
var index_default = plugin;
export {
  index_default as default
};
