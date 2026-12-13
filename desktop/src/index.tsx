/**
 * Hermes Visual Orchestrator — the read-only Orchestrator page (Phase 2 vertical slice).
 *
 * What this page is, and nothing else: four panes over real reads.
 *   • Graph + live event log     ← GET /status, /workflows/{id}, /workflows/{id}/validate, /events?after=
 *   • Node inspector             ← the same detail payload + the projection rows (derived state, lease)
 *   • Agents                     ← GET /agents (host profiles + assignees observed on the board)
 *   • Board & import preview     ← GET /board (uri mode=ro) + what an import WOULD validate to
 *
 * It writes nothing. There is no apply, no edit, no dispatch and no task mutation on this page —
 * that is ARCHITECTURE.md § 17 ("not built") and it stays that way until the step that defines the
 * mutation contract, so every control here either re-reads or selects. A button that did nothing
 * would be worse than no button, so there are exactly three kinds of control: reload, select, tab.
 *
 * Where the data comes from (all verified in /opt/hermes-agent/apps/desktop, cited in sdk.d.ts):
 *   `ctx.rest` — the plugin-namespaced REST door (src/contrib/plugin.ts:154,396 → src/api/plugins.ts:73).
 *   `host.state.*` — nanostores atoms read with `useValue` (src/sdk/index.ts:559-608, :1978).
 *   `host.request` — gateway JSON-RPC for the host's own session tables (src/sdk/index.ts:1461);
 *   it throws before the first socket opens, which we surface as a gap rather than an empty table.
 *   `ctx.onEvent` — ONE subscription, `sessions.changed`, which is a roster-refetch signal and is
 *   used as exactly that (tui_gateway/contracts/events.py:948).
 *   Graph and event updates here are POLLED from our own append-only log by cursor. That is the
 *   default channel by design (§ 13: "poll is the default; push is an earned upgrade per variant"),
 *   and the header badge states which channel is actually feeding the view rather than implying a
 *   socket. There is no `kanban.*` gateway event, and `ctx.socket` needs a server websocket we do not
 *   ship — so polling is not a placeholder waiting for push, it is the channel that exists.
 *
 * Module contract: default export `{ id, register }` (src/contrib/runtime-loader.ts:436);
 * `register(ctx)` IS activation, and the teardown it returns/stores is disposer-based
 * (src/contrib/plugin.ts:119-121) — which is why every subscription and timer below is disposed.
 */
import { host, ROUTES_AREA, SIDEBAR_NAV_AREA, useValue, type HermesPlugin, type PluginContext } from '@hermes/plugin-sdk'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { JSX } from 'react/jsx-runtime'
import { GraphCanvas, type GraphDoc as CanvasGraph, type ProjectionRow as CanvasProjection } from './graph'
import {
  fetchActiveSessions,
  fetchStoredSessions,
  SESSIONS_CHANGED,
  sessionPulse,
  type LiveSession,
  type StoredSession,
} from './host-sessions'
import {
  makeApi,
  nextCursor,
  ReadFailure,
  PLUGIN_ID,
  type AgentsPayload,
  type Api,
  type BoardPayload,
  type EventRow,
  type Finding,
  type GraphDoc,
  type ProjectionRow,
  type StatusPayload,
  type ValidateReport,
} from './api'

// ----------------------------------------------------------------------------------------------
// Identity. Source of truth: backend/orchestrator/version.py (PLUGIN_ID, VERSION); the generator
// (tools/gen_manifest.py) rewrites the two constants below together with every manifest, and
// `tools/gen_manifest.py --check` fails the build if they drift (PLUGIN_MINING.md P11).
// VERSION is also read back from the backend's own payloads, so the header can prove that what is
// rendering and what is serving are the same build.
const LOCAL_PLUGIN_ID = PLUGIN_ID
const LOCAL_PLUGIN_VERSION = '0.1.0'

/** Our page's route inside the app router (one hash route segment). */
const PAGE_PATH = '/hermes-orchestrator'

/** Poll cadence for the event log. Deliberately not "as fast as possible": the log is the truth and
 *  a stale cursor is harmless, while an eager loop is gateway traffic (§ 15 concurrency notes). */
const POLL_MS = 5000

/** Rows of the log we keep in memory. The log itself is append-only and unbounded; this is a window,
 *  and the footer says so instead of implying we rendered the whole history. */
const LOG_WINDOW = 200
// ----------------------------------------------------------------------------------------------

const S = {
  page: { padding: '1.25rem 1.5rem 2rem', maxWidth: 1180, fontSize: 13, lineHeight: 1.5 } as const,
  head: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0.6rem' } as const,
  title: { fontSize: 17, fontWeight: 600 } as const,
  version: { fontFamily: 'ui-monospace, monospace', fontSize: 12, opacity: 0.7 } as const,
  badge: {
    fontFamily: 'ui-monospace, monospace', fontSize: 11, padding: '0.1rem 0.45rem',
    border: '1px solid rgba(128,128,128,0.45)', borderRadius: 999,
  } as const,
  badgeLive: { borderColor: 'rgba(60,160,90,0.7)' } as const,
  badgeStale: { borderColor: 'rgba(200,140,40,0.8)' } as const,
  badgeError: { borderColor: 'rgba(200,80,70,0.8)' } as const,
  note: { margin: '0.6rem 0 1rem', opacity: 0.85, maxWidth: '78ch' } as const,
  tabs: { display: 'flex', gap: '0.35rem', margin: '0 0 0.9rem', flexWrap: 'wrap' } as const,
  tab: {
    font: 'inherit', padding: '0.25rem 0.7rem', borderRadius: 6, cursor: 'pointer',
    border: '1px solid rgba(128,128,128,0.45)', background: 'transparent',
  } as const,
  tabOn: { fontWeight: 600, borderColor: 'rgba(128,128,128,0.9)' } as const,
  cols: { display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) minmax(260px, 340px)', gap: '1rem', alignItems: 'start' } as const,
  colsNarrow: { gridTemplateColumns: '1fr' } as const,
  card: { border: '1px solid rgba(128,128,128,0.35)', borderRadius: 6, overflow: 'hidden', marginBottom: '0.9rem' } as const,
  cardHead: {
    display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center',
    padding: '0.35rem 0.6rem', borderBottom: '1px solid rgba(128,128,128,0.25)',
    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.75,
  } as const,
  cardBody: { padding: '0.5rem 0.6rem' } as const,
  rows: { display: 'grid' } as const,
  row: { display: 'grid', gridTemplateColumns: 'minmax(110px, 34%) 1fr', gap: '0.6rem', padding: '0.28rem 0.6rem' } as const,
  rowAlt: { borderTop: '1px solid rgba(128,128,128,0.18)' } as const,
  label: { opacity: 0.7 } as const,
  mono: { fontFamily: 'ui-monospace, monospace', wordBreak: 'break-word' } as const,
  pick: {
    display: 'block', width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer',
    padding: '0.35rem 0.6rem', border: 'none', background: 'transparent',
  } as const,
  pickOn: { fontWeight: 600, boxShadow: 'inset 2px 0 0 rgba(128,128,128,0.9)' } as const,
  button: { font: 'inherit', padding: '0.28rem 0.65rem', borderRadius: 6, cursor: 'pointer', textTransform: 'none', letterSpacing: 'normal' } as const,
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } as const,
  th: { textAlign: 'left', fontWeight: 600, opacity: 0.7, padding: '0.25rem 0.4rem', fontSize: 11 } as const,
  td: { padding: '0.25rem 0.4rem', borderTop: '1px solid rgba(128,128,128,0.18)', verticalAlign: 'top' } as const,
  gaps: { margin: 0, paddingLeft: '1.1rem', opacity: 0.85 } as const,
  empty: { padding: '0.6rem', opacity: 0.8 } as const,
  chip: {
    display: 'inline-block', fontFamily: 'ui-monospace, monospace', fontSize: 11, padding: '0 0.3rem',
    border: '1px solid rgba(128,128,128,0.4)', borderRadius: 4, marginRight: '0.25rem',
  } as const,
} as const

type Tone = 'live' | 'stale' | 'error' | 'plain'

function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }): JSX.Element {
  const toneStyle = tone === 'live' ? S.badgeLive : tone === 'stale' ? S.badgeStale : tone === 'error' ? S.badgeError : undefined
  return <span style={{ ...S.badge, ...toneStyle }}>{children}</span>
}

function Row({ label, value, alt }: { label: string; value: string; alt?: boolean }): JSX.Element {
  return (
    <div style={{ ...S.row, ...(alt ? S.rowAlt : undefined) }}>
      <span style={S.label}>{label}</span>
      <span style={S.mono}>{value}</span>
    </div>
  )
}

function Card({ title, right, children }: { title: string; right?: JSX.Element; children: React.ReactNode }): JSX.Element {
  return (
    <div style={S.card}>
      <div style={S.cardHead}>
        <span>{title}</span>
        {right}
      </div>
      {children}
    </div>
  )
}

/** The three states a read can be in, kept visible. `error` renders its message rather than an
 *  empty table, because an empty table would be a lie about the system being empty. */
type Load<T> = { data: T | null; loading: boolean; error: string | null; gaps: string[]; at: string | null }

function useResource<T>(load: () => Promise<T>, deps: readonly unknown[]): [Load<T>, () => void] {
  const [state, setState] = useState<Load<T>>({ data: null, loading: false, error: null, gaps: [], at: null })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const run = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }))
    load().then(
      (data) => {
        if (!alive.current) return
        const gaps = (data as { gaps?: unknown; honesty?: { gaps?: unknown } }).gaps
        const honest = (data as { honesty?: { gaps?: unknown } }).honesty?.gaps
        setState({
          data,
          loading: false,
          error: null,
          gaps: [...(Array.isArray(gaps) ? gaps : []), ...(Array.isArray(honest) ? honest : [])].map(String),
          at: new Date().toLocaleTimeString(),
        })
      },
      (error: unknown) => {
        if (!alive.current) return
        const message = error instanceof Error ? error.message : String(error)
        setState({ data: null, loading: false, error: message, gaps: error instanceof ReadFailure ? error.gaps : [], at: null })
      },
    )
    // `load` is rebuilt by the caller alongside `deps`, which is what actually gates this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])

  return [state, run]
}

function ReadState<T>({ read, label }: { read: Load<T>; label: string }): JSX.Element | null {
  if (read.loading && read.data === null) return <div style={S.empty}>{label}: reading…</div>
  if (read.error !== null && read.data === null) {
    return (
      <div style={S.empty}>
        <div>{label}: read failed — {read.error}</div>
        {read.gaps.length > 0 && (
          <ul style={S.gaps}>
            {read.gaps.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        )}
      </div>
    )
  }
  return null
}

/** The live log. Cursor-based polling with a single in-flight read: a slow response never overlaps
 *  the next one, and the cursor only advances over rows we actually kept, so no event is applied
 *  twice and none is skipped (§ 6 "cursor, not clock"). */
function useEventLog(api: Api, workflowId: string | null): {
  events: EventRow[]
  cursor: number
  tone: Tone
  detail: string
  paused: boolean
  setPaused: (v: boolean) => void
} {
  const [events, setEvents] = useState<EventRow[]>([])
  const [cursor, setCursor] = useState(0)
  const [tone, setTone] = useState<Tone>('plain')
  const [detail, setDetail] = useState('starting')
  const [paused, setPaused] = useState(false)
  const inflight = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    setEvents([])
    setCursor(0)
    return () => {
      alive.current = false
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = null
    }
  }, [workflowId])

  useEffect(() => {
    if (paused) {
      setTone('stale')
      setDetail('paused by you')
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = null
      return
    }

    const tick = async (): Promise<void> => {
      if (!alive.current || inflight.current) return
      inflight.current = true
      try {
        const page = await api.events({ after: cursor, workflowId: workflowId ?? undefined, limit: 50 })
        if (!alive.current) return
        if (page.events.length > 0) {
          setEvents((prev) => {
            const merged = [...prev, ...page.events.filter((e) => !prev.some((p) => p.id === e.id))]
            return merged.slice(-LOG_WINDOW)
          })
          setCursor(nextCursor(page, cursor))
        }
        setTone('live')
        setDetail(`poll ${Math.round(POLL_MS / 1000)}s · cursor ${page.next_cursor}`)
      } catch (error) {
        if (!alive.current) return
        setTone('error')
        setDetail(error instanceof Error ? error.message : String(error))
      } finally {
        inflight.current = false
        if (alive.current) timer.current = setTimeout(() => void tick(), POLL_MS)
      }
    }

    void tick()
    return () => {
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, workflowId, cursor, paused])

  return { events, cursor, tone, detail, paused, setPaused }
}

/** `null` means absent in our payloads and `undefined` means absent on the canvas; the mapping is
 *  spelled out instead of a cast, so a field that appears with a value can never be swallowed. */
function toCanvasGraph(graph: GraphDoc | null): CanvasGraph | null {
  if (graph === null) return null
  return {
    nodes: graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      ...(n.title !== null && n.title !== undefined ? { title: n.title } : {}),
      ...(n.assignee !== null && n.assignee !== undefined ? { assignee: n.assignee } : {}),
    })),
    edges: graph.edges.map((e) => ({
      source: e.source,
      target: e.target,
      ...(e.condition !== null && e.condition !== undefined ? { condition: e.condition } : {}),
    })),
  }
}

function toCanvasProjection(rows: readonly ProjectionRow[]): CanvasProjection[] {
  return rows.map((r) => ({
    node_id: r.node_id,
    ...(r.kanban_task_id !== null ? { kanban_task_id: r.kanban_task_id } : {}),
    ...(r.kanban_status !== null ? { kanban_status: r.kanban_status } : {}),
    ...(r.lease_state !== null ? { lease_state: r.lease_state } : {}),
    ...(r.derived_state !== null ? { derived_state: r.derived_state } : {}),
    ...(r.basis !== null ? { basis: r.basis } : {}),
    ...(r.seen_at !== null ? { seen_at: r.seen_at } : {}),
  }))
}

function statusTone(counts: Record<string, number> | undefined): { tone: Tone; text: string } {
  const c = counts ?? {}
  const total = Object.values(c).reduce((a, b) => a + b, 0)
  if (total === 0) return { tone: 'plain', text: 'board: empty' }
  const risky = (c.running ?? 0) + (c.blocked ?? 0)
  return risky > 0
    ? { tone: 'stale', text: `board: ${c.running ?? 0} running · ${c.blocked ?? 0} blocked` }
    : { tone: 'plain', text: `board: ${total} task${total === 1 ? '' : 's'}` }
}

function Gaps({ gaps, cap = 6 }: { gaps: string[]; cap?: number }): JSX.Element | null {
  if (gaps.length === 0) return null
  const shown = gaps.slice(0, cap)
  return (
    <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
        What this read cannot say
      </div>
      <ul style={S.gaps}>
        {shown.map((g, i) => (
          <li key={i}>{g}</li>
        ))}
        {gaps.length > shown.length && <li>… {gaps.length - shown.length} more</li>}
      </ul>
    </div>
  )
}

function Findings({ findings }: { findings: Finding[] }): JSX.Element | null {
  if (findings.length === 0) return null
  return (
    <table style={S.table}>
      <thead>
        <tr>
          <th style={S.th}>rule</th>
          <th style={S.th}>node</th>
          <th style={S.th}>finding</th>
        </tr>
      </thead>
      <tbody>
        {findings.map((f, i) => (
          <tr key={i}>
            <td style={{ ...S.td, ...S.mono }}>{f.rule}</td>
            <td style={{ ...S.td, ...S.mono }}>{f.node_id ?? '—'}</td>
            <td style={S.td}>{f.message}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ----------------------------------------------------------------------------------------------
// Panes
// ----------------------------------------------------------------------------------------------

function GraphPane({
  api,
  status,
  workflowId,
  onSelectWorkflow,
  nodeId,
  onSelectNode,
  log,
}: {
  api: Api
  status: Load<StatusPayload>
  workflowId: string | null
  onSelectWorkflow: (id: string) => void
  nodeId: string | null
  onSelectNode: (id: string) => void
  log: ReturnType<typeof useEventLog>
}): JSX.Element {
  const [detail, reloadDetail] = useResource(
    () => (workflowId ? api.detail(workflowId) : Promise.reject(new Error('no workflow selected'))),
    [workflowId],
  )
  const [report, reloadReport] = useResource<ValidateReport>(
    () => (workflowId ? api.validate(workflowId) : Promise.resolve({ ok: true })),
    [workflowId, log.cursor],
  )

  const workflows = status.data?.workflows ?? []
  const current = workflows.find((w) => w.workflow_id === workflowId) ?? null
  // The board badge reads `kanban_now`, which is our read of the tasks bound to this workflow. When
  // that read came back with gaps we say "unknown" rather than showing a confident zero.
  const now = status.data?.kanban_now
  const bound = current?.bindings.length ?? 0
  const board = now && now.gaps.length === 0 && bound > 0
    ? statusTone(now.tasks)
    : { tone: 'plain' as Tone, text: bound === 0 ? 'no bound tasks' : 'board unknown (see gaps)' }

  return (
    <div>
      <Card
        title="Workflows"
        right={<Badge tone={status.error ? 'error' : 'plain'}>{status.at ? `read ${status.at}` : 'no read yet'}</Badge>}
      >
        {workflows.length === 0 && (
          <div style={S.empty}>
            No workflow exists in this plugin’s own database yet. Nothing here is faked: the graph,
            the inspector and the validation report all stay empty until a revision is stored.
          </div>
        )}
        {workflows.map((w) => (
          <button
            key={w.workflow_id}
            type="button"
            onClick={() => onSelectWorkflow(w.workflow_id)}
            style={{ ...S.pick, ...(w.workflow_id === workflowId ? S.pickOn : undefined) }}
          >
            <span style={{ marginRight: '0.5rem' }}>{w.title ?? w.key ?? w.workflow_id}</span>
            <span style={{ opacity: 0.7 }}>
              rev {w.head?.revision ?? 0} · {w.policy.mode}
              {w.policy.unattended === true ? ' · unattended' : ''} · {w.events.total} events
            </span>
          </button>
        ))}
      </Card>

      <Card
        title="Graph"
        right={
          <span>
            <Badge tone={board.tone}>{board.text}</Badge> <Badge tone="plain">rev {current?.head?.revision ?? 0}</Badge>
          </span>
        }
      >
        <div style={S.cardBody}>
          <GraphCanvas
            graph={toCanvasGraph(detail.data?.head_graph ?? null)}
            projection={toCanvasProjection(detail.data?.projection ?? [])}
            selectedId={nodeId}
            onSelectNode={onSelectNode}
            emptyReason={
              detail.error
                ? `Graph not readable: ${detail.error}`
                : workflowId
                  ? 'This revision has no nodes.'
                  : 'Select a workflow above to read its head revision.'
            }
          />
        </div>
        {detail.data && (
          <div style={S.rows}>
            <Row label="content hash" value={detail.data.head_content_hash ?? '—'} alt />
            <Row label="board" value={detail.data.board ?? '— (not bound)'} alt />
            <Row label="bindings" value={String(detail.data.bindings.length)} alt />
            <Row label="projection rows" value={String(detail.data.projection.length)} alt />
          </div>
        )}
        {report.data && (report.data.errors?.length ?? 0) + (report.data.warnings?.length ?? 0) > 0 && (
          <div style={S.cardBody}>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
              Validation of the stored head
            </div>
            <Findings findings={[...(report.data.errors ?? []), ...(report.data.warnings ?? [])]} />
          </div>
        )}
        <ReadState read={detail} label="Workflow detail" />
        <Gaps gaps={detail.data?.projection.length === 0 ? ['no projection rows: derived node state has never been observed for this workflow'] : []} />
        <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
          <button type="button" style={S.button} onClick={() => { reloadDetail(); reloadReport() }}>
            Re-read revision
          </button>
        </div>
      </Card>

      <Card
        title="Live event log"
        right={
          <span>
            <Badge tone={log.tone}>{log.detail}</Badge>{' '}
            <button type="button" style={{ ...S.button, padding: '0.1rem 0.5rem' }} onClick={() => log.setPaused(!log.paused)}>
              {log.paused ? 'Resume' : 'Pause'}
            </button>
          </span>
        }
      >
        {log.events.length === 0 ? (
          <div style={S.empty}>
            No events since cursor {log.cursor}. This log is our own append-only table — an empty tail
            means nothing happened, not that the feed is broken.
          </div>
        ) : (
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>#</th>
                <th style={S.th}>type</th>
                <th style={S.th}>node / task</th>
                <th style={S.th}>source</th>
                <th style={S.th}>at</th>
              </tr>
            </thead>
            <tbody>
              {log.events.map((e) => (
                <tr key={e.id}>
                  <td style={{ ...S.td, ...S.mono }}>{e.id}</td>
                  <td style={{ ...S.td, ...S.mono }}>{e.type}</td>
                  <td style={{ ...S.td, ...S.mono }}>{[e.node_id, e.kanban_task_id].filter(Boolean).join(' · ') || '—'}</td>
                  <td style={S.td}>{e.source}</td>
                  <td style={{ ...S.td, ...S.mono }}>{e.ts.replace('T', ' ').replace('+00:00', 'Z')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)', opacity: 0.8 }}>
          Showing the last {log.events.length} rows of a window of {LOG_WINDOW}. Cursor semantics:{' '}
          <span style={S.mono}>position in the append-only log</span>, not a timestamp.
        </div>
      </Card>
    </div>
  )
}

function AgentsPane({ api }: { api: Api }): JSX.Element {
  const [read, reload] = useResource(() => api.agents(), [])
  const data = read.data
  return (
    <Card title="Agent registry" right={<Badge tone={data ? (data.ok ? 'live' : 'stale') : 'plain'}>{data ? `${data.agents.length} agents` : 'no read yet'}</Badge>}>
      {data === null && <ReadState read={read} label="Agent registry" />}
      {data !== null && (
        <>
          <div style={S.cardBody}>
            {data.channel_note} Profile capability comes from{' '}
            <span style={S.mono}>{data.profiles.source}</span>; board presence from distinct{' '}
            <span style={S.mono}>tasks.assignee</span>. Distributed mode:{' '}
            {data.run_elsewhere.run_elsewhere === 'present' ? 'interface present (behaviour unmeasured)' : data.run_elsewhere.fallback}.
          </div>
          {data.agents.length === 0 ? (
            <div style={S.empty}>No agent could be read. The gaps below are the whole answer.</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>agent</th>
                  <th style={S.th}>profile</th>
                  <th style={S.th}>on board</th>
                  <th style={S.th}>gateway</th>
                  <th style={S.th}>model</th>
                  <th style={S.th}>skills</th>
                </tr>
              </thead>
              <tbody>
                {data.agents.map((a) => (
                  <tr key={a.name}>
                    <td style={S.td}>
                      {a.display_name ?? a.name}
                      {a.is_default === true && <span style={{ ...S.chip, marginLeft: '0.3rem' }}>default</span>}
                    </td>
                    <td style={S.td}>{a.known_profile ? 'yes' : 'no'}</td>
                    <td style={S.td}>{a.observed_on_board ? 'seen on tasks' : 'never assigned'}</td>
                    <td style={S.td}>{a.gateway_running === null ? 'unknown' : a.gateway_running ? 'running' : 'stopped'}</td>
                    <td style={{ ...S.td, ...S.mono }}>{a.model ?? '—'}</td>
                    <td style={S.td}>{a.skill_count ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Gaps gaps={data.gaps} />
          <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
            <button type="button" style={S.button} onClick={reload}>
              Re-read registry
            </button>
          </div>
        </>
      )}
    </Card>
  )
}

function BoardPane({ api }: { api: Api }): JSX.Element {
  const [read, reload] = useResource(() => api.board({ limit: 50, preview: true }), [])
  const [board, setBoard] = useState<string | null>(null)
  const [scoped, setScoped] = useResource(() => api.board({ board: board ?? undefined, limit: 50, preview: true }), [board])
  const data = scoped.data ?? read.data

  return (
    <Card
      title="Kanban board (read-only)"
      right={<Badge tone={data ? (data.ok ? 'live' : 'stale') : 'plain'}>{data ? `${data.returned} of ${data.total}` : 'no read yet'}</Badge>}
    >
      {data === null && <ReadState read={read} label="Board" />}
      {data !== null && (
        <>
          <div style={S.cardBody}>
            {data.boards.length > 0 && (
              <label style={{ marginRight: '0.75rem' }}>
                board{' '}
                <select
                  value={board ?? ''}
                  onChange={(e) => setBoard(e.target.value === '' ? null : e.target.value)}
                  style={{ font: 'inherit' }}
                >
                  <option value="">current</option>
                  {data.boards.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" style={S.button} onClick={() => { reload(); setScoped() }}>
              Re-read board
            </button>{' '}
            <span style={{ opacity: 0.8 }}>
              {Object.entries(data.status_counts).map(([k, v]) => `${k} ${v}`).join(' · ') || 'no tasks'} · read {data.read_at.replace('T', ' ')}
            </span>
          </div>
          {data.tasks.length === 0 ? (
            <div style={S.empty}>No task rows in this board. Task bodies and results are never read by this plugin, so they cannot appear here.</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>task</th>
                  <th style={S.th}>status</th>
                  <th style={S.th}>assignee</th>
                  <th style={S.th}>lease</th>
                  <th style={S.th}>fails</th>
                </tr>
              </thead>
              <tbody>
                {data.tasks.map((t) => (
                  <tr key={t.id}>
                    <td style={S.td}>
                      <div>{t.title ?? '(untitled)'}</div>
                      <div style={{ ...S.mono, opacity: 0.65 }}>{t.id}</div>
                    </td>
                    <td style={S.td}>{t.status ?? '—'}</td>
                    <td style={S.td}>{t.assignee ?? '—'}</td>
                    <td style={S.td}>{t.lease.state}</td>
                    <td style={S.td}>{t.consecutive_failures ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data.import_preview && (
            <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
                Import preview — what these tasks would become
              </div>
              <div style={{ margin: '0.3rem 0' }}>
                {data.import_preview.note}
              </div>
              <div style={{ marginBottom: '0.4rem' }}>
                <Badge tone="plain">{data.import_preview.nodes.length} nodes</Badge>{' '}
                <Badge tone={data.import_preview.validation.errors.length > 0 ? 'stale' : 'live'}>
                  {data.import_preview.validation.errors.length} errors · {data.import_preview.validation.warnings.length} warnings
                </Badge>
              </div>
              <Findings findings={data.import_preview.validation.errors} />
            </div>
          )}
          <Gaps gaps={data.gaps} />
          <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)', opacity: 0.8 }}>{data.writes}</div>
        </>
      )}
    </Card>
  )
}

function Inspector({ api, workflowId, nodeId, onSelectNode }: {
  api: Api
  workflowId: string | null
  nodeId: string | null
  onSelectNode: (id: string) => void
}): JSX.Element {
  const [detail, reload] = useResource(
    () => (workflowId ? api.detail(workflowId) : Promise.reject(new Error('no workflow selected'))),
    [workflowId],
  )
  const d = detail.data
  const select = (id: string | null): void => {
    if (id !== null) onSelectNode(id)
  }

  if (d === null) {
    return (
      <Card title="Node inspector">
        <ReadState read={detail} label="Inspector" />
        {detail.error === null && <div style={S.empty}>Select a workflow to inspect its nodes.</div>}
      </Card>
    )
  }

  const nodes = d.head_graph?.nodes ?? []
  const node = nodes.find((n) => n.id === nodeId) ?? null
  const projection = d.projection.find((p) => p.node_id === nodeId) ?? null
  const binding = d.bindings.find((b) => b.node_id === nodeId) ?? null
  const related = d.events.filter((e) => e.node_id === nodeId).slice(0, 8)

  return (
    <Card
      title="Node inspector"
      right={<Badge tone="plain">{nodes.length} nodes</Badge>}
    >
      <div style={S.cardBody}>
        <label>
          node{' '}
          <select
            value={nodeId ?? ''}
            onChange={(e) => select(e.target.value === '' ? null : e.target.value)}
            style={{ font: 'inherit', maxWidth: '100%' }}
          >
            <option value="">select…</option>
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>{n.title ?? n.id}</option>
            ))}
          </select>
        </label>
      </div>
      {node && (
        <div style={S.rows}>
          <Row label="id" value={node.id} alt />
          <Row label="type" value={node.type} alt />
          <Row label="assignee" value={node.assignee ?? '—'} alt />
          <Row label="retries" value={node.max_automatic_retries === undefined ? 'policy default' : String(node.max_automatic_retries)} alt />
          <Row label="prompt" value={node.prompt ? `${node.prompt.slice(0, 240)}${node.prompt.length > 240 ? '…' : ''}` : '—'} alt />
          <Row label="bound task" value={binding ? `${String(binding.kanban_task_id)}${binding.board ? ` @ ${String(binding.board)}` : ''}` : '— (no binding)'} alt />
          <Row label="derived state" value={projection?.derived_state ?? '— (never observed)'} alt />
          <Row label="kanban status" value={projection?.kanban_status ?? '—'} alt />
          <Row label="lease" value={projection?.lease_state ?? '—'} alt />
          <Row label="basis" value={projection?.basis ?? '—'} alt />
          <Row label="seen at" value={projection?.seen_at ?? '—'} alt />
        </div>
      )}
      {node && related.length > 0 && (
        <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
            Recent events naming this node
          </div>
          <ul style={S.gaps}>
            {related.map((e) => (
              <li key={e.id} style={S.mono}>
                #{e.id} {e.type}
              </li>
            ))}
          </ul>
        </div>
      )}
      {node === null && (
        <div style={S.empty}>
          Nothing selected. The inspector shows only what the stored revision and the projection
          actually contain — a node with no binding and no projection row says so instead of guessing.
        </div>
      )}
      <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
        <button type="button" style={S.button} onClick={reload}>
          Re-read inspector
        </button>
      </div>
    </Card>
  )
}

/** Live + stored sessions, read from the HOST (not from our backend), refreshed by the one gateway
 *  event we can name. `sessions.changed` carries no usable diff, so the honest reaction is a re-read —
 *  host-sessions.ts holds the payload citation. */
function HostSessionsCards(): JSX.Element {
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot)
  const focusedSessionId = useValue(host.state.focusedSessionId)
  const gateway = useValue(host.state.gateway)
  const [live, reloadLive] = useResource(() => fetchActiveSessions(host), [pulse])
  const [stored, reloadStored] = useResource(() => fetchStoredSessions(host), [pulse])
  const refetch = (): void => {
    reloadLive()
    reloadStored()
  }

  const mark = (id: string): string => (id === focusedSessionId ? ' (focused)' : '')
  // `useResource` folds the payload's `gaps` (and any `honesty.gaps`) into `load.gaps`, so a failed
  // host read shows the host's own reason instead of an empty table pretending there are no sessions.
  const liveRows = live.data?.rows ?? []
  const storedRows = stored.data?.rows ?? []
  const notIdle = liveRows.filter((r) => r.status !== 'idle' && r.status !== 'starting')
  const gaps = live.gaps.concat(stored.gaps)
  const failed = [live.error === null ? null : `session.active_list: ${live.error}`,
                  stored.error === null ? null : `session.list: ${stored.error}`].filter(Boolean)

  return (
    <>
      <Card
        title="Live sessions — host session.active_list"
        right={
          <span>
            <Badge tone={notIdle.length > 0 ? 'live' : 'plain'}>{notIdle.length} not idle</Badge>{' '}
            <Badge tone={pulse > 0 ? 'live' : 'plain'}>push: sessions.changed ×{pulse}</Badge>
          </span>
        }
      >
        {failed.length > 0 && <div style={S.empty}>{failed.join(' ')}</div>}
        {live.data?.ok !== true && failed.length === 0 && (
          <div style={S.empty}>Host call did not complete (gateway socket: {gateway}).</div>
        )}
        {live.data?.ok === true && liveRows.length === 0 && (
          <div style={S.empty}>
            No live sessions in this gateway process (gateway socket: {gateway}).
          </div>
        )}
        {live.data?.ok === true && liveRows.length > 0 && (
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>session</th>
                <th style={S.th}>status</th>
                <th style={S.th}>model</th>
                <th style={S.th}>msgs</th>
                <th style={S.th}>last active</th>
              </tr>
            </thead>
            <tbody>
              {liveRows.map((r: LiveSession) => (
                <tr key={r.session_key ?? r.id}>
                  <td style={{ ...S.td, ...S.mono }}>{r.id}{r.current ? ' (this)' : mark(r.id)}</td>
                  <td style={S.td}>{r.status}</td>
                  <td style={S.td}>{r.model ?? '—'}</td>
                  <td style={S.td}>{r.message_count ?? '—'}</td>
                  <td style={{ ...S.td, ...S.mono }}>{String(r.last_active ?? '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Stored sessions — host session.list" right={<Badge tone="plain">{storedRows.length} rows</Badge>}>
        {stored.data?.ok !== true && failed.length === 0 && <div style={S.empty}>Host call did not complete (gateway socket: {gateway}).</div>}
        {stored.data?.ok === true && storedRows.length === 0 && <div style={S.empty}>Host returned no stored sessions.</div>}
        {stored.data?.ok === true && storedRows.length > 0 && (
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>title</th>
                <th style={S.th}>session</th>
                <th style={S.th}>source</th>
                <th style={S.th}>msgs</th>
                <th style={S.th}>started</th>
              </tr>
            </thead>
            <tbody>
              {storedRows.map((r: StoredSession) => (
                <tr key={r.id}>
                  <td style={S.td}>{r.title || '(untitled)'}</td>
                  <td style={{ ...S.td, ...S.mono }}>{r.id}{mark(r.id)}</td>
                  <td style={S.td}>{r.source ?? '—'}</td>
                  <td style={S.td}>{r.message_count ?? '—'}</td>
                  <td style={{ ...S.td, ...S.mono }}>{String(r.started_at ?? '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {gaps.length > 0 && <div style={{ ...S.empty, borderTop: '1px solid rgba(128,128,128,0.2)' }}>{gaps.join(' ')}</div>}
        <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
          <button type="button" style={S.button} onClick={refetch}>
            Re-read host sessions
          </button>
        </div>
      </Card>
    </>
  )
}

function SessionPane({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element {
  // Read-only session view built ONLY from data we can actually name: our own event rows carry
  // session_id/profile/host when the host reported them, and the focused session comes from a host
  // atom. Nothing here opens, resumes or creates a session.
  const focusedSessionId = useValue(host.state.focusedSessionId)
  const focusedSessionProfile = useValue(host.state.focusedSessionProfile)
  const activeSessionId = useValue(host.state.activeSessionId)
  const gateway = useValue(host.state.gateway)
  const busy = useValue(host.state.busy)
  const [read, reload] = useResource(
    () => (workflowId ? api.events({ workflowId, limit: 50 }) : api.events({ limit: 50 })),
    [workflowId],
  )
  const rows = (read.data?.events ?? []).filter((e) => e.session_id !== null)
  const bySession = new Map<string, EventRow[]>()
  for (const e of rows) {
    const key = e.session_id ?? 'unknown'
    bySession.set(key, [...(bySession.get(key) ?? []), e])
  }

  return (
    <Card title="Sessions seen in our own log" right={<Badge tone="plain">{bySession.size} session ids</Badge>}>
      <div style={S.rows}>
        <Row label="focused session" value={focusedSessionId ?? '— (none focused)'} />
        <Row label="focused profile" value={focusedSessionProfile || '—'} alt />
        <Row label="active session" value={activeSessionId ?? '— (fresh draft)'} alt />
        <Row label="gateway socket" value={gateway} alt />
        <Row label="busy" value={busy ? 'yes' : 'no'} alt />
      </div>
      {rows.length === 0 ? (
        <div style={S.empty}>
          No event in our log carries a session id yet. Our event schema keeps{' '}
          <span style={S.mono}>session_id</span> nullable on purpose: an event without it is not
          evidence of a session, and this pane will not infer one.
        </div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>session</th>
              <th style={S.th}>profile</th>
              <th style={S.th}>host</th>
              <th style={S.th}>events</th>
              <th style={S.th}>last</th>
            </tr>
          </thead>
          <tbody>
            {[...bySession.entries()].map(([session, list]) => (
              <tr key={session}>
                <td style={{ ...S.td, ...S.mono }}>{session}</td>
                <td style={S.td}>{list[list.length - 1]?.profile ?? '—'}</td>
                <td style={S.td}>{list[list.length - 1]?.host ?? '—'}</td>
                <td style={S.td}>{list.length}</td>
                <td style={{ ...S.td, ...S.mono }}>{list[list.length - 1]?.ts.replace('T', ' ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {read.error !== null && <div style={S.empty}>Session log read failed — {read.error}</div>}
      <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
        <button type="button" style={S.button} onClick={reload}>
          Re-read log
        </button>
      </div>
    </Card>
  )
}

// ----------------------------------------------------------------------------------------------
// Page shell
// ----------------------------------------------------------------------------------------------

/** The fixed host-state panel. Hooks must be called unconditionally and in the same order, so the
 *  atoms are read here — one call each — rather than through a generic helper.
 *  verified: src/sdk/index.ts:1978 (`export { useStore as useValue } from '@nanostores/react'`). */
function HostStateCard({ viewport }: { viewport: { width: number; height: number; narrow: boolean } }): JSX.Element {
  const profile = useValue(host.state.profile)
  const model = useValue(host.state.model)
  const cwd = useValue(host.state.cwd)
  return (
    <Card title="Host state">
      <div style={S.rows}>
        <Row label="profile" value={profile || '—'} />
        <Row label="model" value={model || '—'} alt />
        <Row label="cwd" value={cwd || '— (detached)'} alt />
        <Row label="viewport" value={`${viewport.width}×${viewport.height}${viewport.narrow ? ' · narrow' : ''}`} alt />
      </div>
    </Card>
  )
}

const TABS = ['graph', 'board', 'agents', 'sessions'] as const
type Tab = (typeof TABS)[number]

function OrchestratorPage({ ctx }: { ctx: PluginContext }): JSX.Element {
  const api = useMemo(() => makeApi(ctx), [ctx])
  const viewport = useValue(host.state.viewport)
  const [status, reloadStatus] = useResource(() => api.status(), [])
  const [health, reloadHealth] = useResource(() => api.health(), [])
  const [workflowId, setWorkflowId] = useState<string | null>(null)
  const [node, setNode] = useState<{ workflowId: string; id: string } | null>(null)
  const [tab, setTab] = useState<Tab>('graph')
  const log = useEventLog(api, workflowId)

  const workflows = status.data?.workflows ?? []
  const effectiveId = workflowId ?? workflows[0]?.workflow_id ?? null
  // A node id is only meaningful inside the workflow it was read from, so the selection carries the
  // workflow it belongs to and is ignored the moment a different one is displayed — rather than
  // quietly showing the previous workflow's node row next to this graph.
  const effectiveNode = node !== null && node.workflowId === effectiveId ? node.id : null
  const selectNode = (id: string): void => {
    if (effectiveId !== null) setNode({ workflowId: effectiveId, id })
  }
  const serving = health.data?.plugin_version ?? null
  const mismatch = serving !== null && serving !== LOCAL_PLUGIN_VERSION

  return (
    <div style={S.page}>
      <div style={S.head}>
        <span style={S.title}>Hermes Visual Orchestrator</span>
        <span style={S.version}>
          {LOCAL_PLUGIN_ID} · pane v{LOCAL_PLUGIN_VERSION} · api v{serving ?? 'unknown'}
        </span>
        <Badge tone={mismatch ? 'stale' : health.error ? 'error' : 'live'}>
          {health.error ? 'backend unreachable' : mismatch ? 'pane/backend version mismatch' : 'backend reachable'}
        </Badge>
        <Badge tone={log.tone}>{log.detail}</Badge>
        <button type="button" style={S.button} onClick={() => { reloadStatus(); reloadHealth() }}>
          Reload
        </button>
      </div>

      <p style={S.note}>
        Read-only control centre. It reads our own workflow database and event log, the Kanban board
        through a read-only connection, and the host’s profile list — and it changes nothing: no
        apply, no dispatch, no task mutation exists in this build. Sessions come from the host’s own
        gateway calls, the board from a read-only connection, the graph from our event log — polled by
        cursor, plus one host push event for the session roster, and the badges above say which is
        which.
      </p>

      <div style={S.tabs}>
        {TABS.map((t) => (
          <button key={t} type="button" style={{ ...S.tab, ...(t === tab ? S.tabOn : undefined) }} onClick={() => setTab(t)}>
            {t === 'graph' ? 'Graph & events' : t === 'board' ? 'Board & import' : t === 'agents' ? 'Agents' : 'Sessions'}
          </button>
        ))}
      </div>

      {status.error !== null && (
        <div style={S.empty}>
          Status read failed — {status.error}
          {status.gaps.length > 0 && ` · ${status.gaps.join(' · ')}`}
        </div>
      )}

      <div style={{ ...S.cols, ...(viewport.narrow ? S.colsNarrow : undefined) }}>
        <div>
          {tab === 'graph' && (
            <GraphPane
              api={api}
              status={status}
              workflowId={effectiveId}
              onSelectWorkflow={(id) => {
                setWorkflowId(id)
                setNode(null)
              }}
              nodeId={effectiveNode}
              onSelectNode={selectNode}
              log={log}
            />
          )}
          {tab === 'board' && <BoardPane api={api} />}
          {tab === 'agents' && <AgentsPane api={api} />}
          {tab === 'sessions' && (
            <>
              <HostSessionsCards />
              <SessionPane api={api} workflowId={effectiveId} />
            </>
          )}
        </div>
        <div>
          {tab === 'graph' && (
            <Inspector api={api} workflowId={effectiveId} nodeId={effectiveNode} onSelectNode={selectNode} />
          )}
          {(tab === 'board' || tab === 'agents' || tab === 'sessions') && (
            <HostStateCard viewport={viewport} />
          )}
        </div>
      </div>
    </div>
  )
}

const plugin: HermesPlugin = {
  id: LOCAL_PLUGIN_ID,
  name: 'Orchestrator',
  description: 'Visual multi-agent orchestration layer above the Hermes Kanban board.',
  register(ctx) {
    // `routes` + `sidebar.nav`: a real page with a real navigation entry — both contributions do
    // something (the row navigates to the route; the route renders the page). Areas verified:
    // src/app/routes.ts:108 (ROUTES_AREA), :148 (SIDEBAR_NAV_AREA); data shapes :111, :151.
    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        title: 'Orchestrator',
        data: { path: PAGE_PATH },
        render: () => <OrchestratorPage ctx={ctx} />,
      },
      {
        id: 'nav',
        area: SIDEBAR_NAV_AREA,
        order: 71,
        // `organization` is a codicon name the host's own UI renders, so the glyph exists in the
        // shipped icon font; we ship no icon and refuse to guess an unverified glyph name.
        data: { codicon: 'organization', label: 'Orchestrator', path: PAGE_PATH },
      },
    ])

    // The one push subscription in this pane, and the only gateway event name we use. It wakes the
    // two HOST session reads (host-sessions.ts), nothing else. Why the graph keeps polling: no
    // `kanban.*` event exists anywhere in the gateway contract (checked in
    // tui_gateway/contracts/events.py — 69 `event(...)` registrations — and
    // apps/shared/src/gateway-contract.generated.ts:7809-7972), and `ctx.socket` is inbound-only
    // (contrib/plugin.ts:159 → api/plugins.ts:284-288) and would need a `@router.websocket` in our
    // backend, which we deliberately do not mount. The host tracks this disposer because it is
    // created inside `register()` (contrib/plugin.ts:394, runtime-loader.ts:500-516).
    ctx.onEvent(SESSIONS_CHANGED, () => sessionPulse.notify())
  },
}

export default plugin
