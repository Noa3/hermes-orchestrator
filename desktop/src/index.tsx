/**
 * Hermes Visual Orchestrator — the Orchestrator page: reads plus four deliberate writes.
 *
 * What this page is, and nothing else: five panes over real reads.
 *   • Graph + live event log     ← GET /status, /workflows/{id}, /workflows/{id}/validate, /events?after=
 *   • Node inspector             ← the same detail payload + the projection rows (derived state, lease)
 *   • Agents                     ← GET /agents (host profiles + assignees observed on the board)
 *   • Board & import preview     ← GET /board (uri mode=ro) + what an import WOULD validate to
 *   • Needs Attention            ← GET /attention (+ a reply on the task that raised an item)
 *
 * It is no longer read-only, and the write surface is exactly four verbs — no more, no fewer:
 *   createTasks  → plugin.hermes-orchestrator.create_tasks
 *   handoff      → plugin.hermes-orchestrator.handoff          (comment | link | review | unblock)
 *   attentionReply → plugin.hermes-orchestrator.attention_reply
 *   setPause     → plugin.hermes-orchestrator.pause
 * They go over `host.request` (api.ts `send()`), NOT over HTTP: our backend deliberately mounts no POST
 * route at all, because a POST would be a second mutation surface behind authentication we do not
 * control and reachable without the click that `confirmed` stands for
 * (backend/orchestrator/api.py:12-17, backend/orchestrator/rpc.py:8-13; ARCHITECTURE.md § 16). The wire
 * names above are what the host serves those handlers under — bare method name, namespace forced by the
 * host (backend/orchestrator/rpc.py:143-144 → hermes_cli/plugin_rpc.py:18).
 *
 * What a write on this page guarantees, in code and not in prose:
 *   • Nothing is sent until a person ticks an acknowledgement, and the sentence next to that tick states
 *     the real effect. The tick IS `confirmed: true`; the button stays disabled without it (I5, § 10).
 *   • A refusal is DATA (`ok: false`), never an exception, so `reason`, `gaps[]` and `policy.requires[]`
 *     are rendered verbatim — the same way `Gaps` renders a backend gap. The UI has no sentence of its
 *     own to substitute for the engine's (§ 10: authorisation is decided server-side).
 *   • After any settled verb the affected read is re-fetched and the next render shows what it now says.
 *     No status is painted locally as if it had happened; the page still has no optimistic state at all.
 *   • Pause/resume says out loud that Hermes' dispatcher keeps running (§ 9). There is still no dispatch,
 *     no nudge, no edit of a definition and no apply of a revision here — § 17 "not built" applies to
 *     those unchanged. A button that implied more than the verb does would be worse than no button.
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
import { host, ROUTES_AREA, SIDEBAR_NAV_AREA, usePluginI18n, useValue, type HermesPlugin, type PluginContext } from '@hermes/plugin-sdk'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { JSX } from 'react/jsx-runtime'
import { GraphCanvas, type GraphDoc as CanvasGraph, type ProjectionRow as CanvasProjection } from './graph'
import { interpolate, pluginLocaleBundles, translate, type Translate } from './i18n'
import { VERSION } from './version'
import { parseGraphText } from './payloads'
import { agentState, runPlanning, type PlanRunResult } from './planRun'
import { versionSkew } from './versionSkew'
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
  MutationTransportFailure,
  RPC,
  nextCursor,
  ReadFailure,
  PLUGIN_ID,
  type AgentsPayload,
  type Api,
  type AttentionItem,
  type AttentionPayload,
  type BindingRow,
  type BoardPayload,
  type EventRow,
  type Finding,
  type GraphDoc,
  type GraphEdge,
  type GraphNode,
  type MutationResult,
  type ProjectionRow,
  type ProjectRow,
  type SettingRow,
  type StatusPayload,
  type ValidateReport,
  type WorkflowSummary,
} from './api'

/**
 * The four verbs as the backend names them, DERIVED from the wire names in `api.ts` rather than retyped.
 *
 * A label that names a method the host does not serve is a small lie with long legs, so the strings here
 * are what `send()` actually calls with the forced namespace stripped (`plugin.<id>.` is added by the host,
 * hermes_cli/plugin_rpc.py:18 — our own handler keys are in backend/orchestrator/rpc.py:RPC_METHODS). The
 * short form is therefore greppable in rpc.py, which is the point of printing it on a button at all.
 */
const bare = (method: string) => method.replace(`plugin.${PLUGIN_ID}.`, '')
const VERB = {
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
  projectArchive: bare(RPC.projectArchive),
  projectRestore: bare(RPC.projectRestore),
  projectDelete: bare(RPC.projectDelete),
  projectLink: bare(RPC.projectLink),
  projectUnlink: bare(RPC.projectUnlink),
  workflowComplete: bare(RPC.workflowComplete),
  settingsSet: bare(RPC.settingsSet),
} as const

/** The four autonomy modes, in the order `policy.MODES` declares them. Hard-coded here (rather than read
 *  from `/policy`, which returns the whole decision table) because the *offer* must match the enum the
 *  backend validates against; a mode the backend does not know would be refused on send, and offering it
 *  would be a button that always fails. */
const POLICY_MODES = ['manual', 'assisted', 'autonomous', 'unattended'] as const

/** The four handoff kinds, in the order `actions.py` validates them (backend/orchestrator/actions.py:923
 *  refuses anything outside `HANDOFF_KINDS`). A fifth kind does not exist: no re-assign, no archive, no
 *  status edit (§ 17), so nothing here offers one. */
const HANDOFF_KINDS = ['comment', 'link', 'review', 'unblock'] as const
type HandoffKind = (typeof HANDOFF_KINDS)[number]

/** Node types that materialise as a Kanban task. Mirrors `TASK_NODE_TYPES` in
 *  backend/orchestrator/model.py:17; the other types are control-flow nodes and `create_tasks` filters
 *  them out with `n.is_task` (backend/orchestrator/actions.py:659), so offering them would be a lie. */
const TASK_NODE_TYPES = ['task', 'review', 'recovery'] as const

/** The sentence the backend attaches to every pause refusal and every accepted pause
 *  (policy.PAUSE_SCOPE, backend/orchestrator/policy.py:46-50; surfaced to us as
 *  `attention.controls.paused_means`, backend/orchestrator/views.py:358). It is duplicated here because the
 *  header offers pause from the /status read, which does not carry it — and § 9 says the UI must never be
 *  able to disagree with the engine about what pausing does NOT stop. */
const PAUSE_SCOPE_FALLBACK =
  'Paused means this plugin will not create or change Kanban work for this workflow. It does not ' +
  "stop Hermes' dispatcher from dispatching tasks that are already ready — that engine is the " +
  "host's, and taking it over would be a second scheduler (ARCHITECTURE.md § 9)."

// ----------------------------------------------------------------------------------------------
// Identity. Source of truth: backend/orchestrator/version.py (PLUGIN_ID, VERSION); the generator
// (tools/gen_manifest.py) rewrites the two constants below together with every manifest, and
// `tools/gen_manifest.py --check` fails the build if they drift (PLUGIN_MINING.md P11).
// VERSION is also read back from the backend's own payloads, so the header can prove that what is
// rendering and what is serving are the same build.
const LOCAL_PLUGIN_ID = PLUGIN_ID
// Both halves of the mismatch check come from one generated constant now: a hand-written `'0.1.0'`
// kept reporting "pane/backend version mismatch" for a correct 0.2.0 install.
const LOCAL_PLUGIN_VERSION = VERSION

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
  select: {
    font: 'inherit', fontSize: 12, padding: '0.15rem 0.35rem', borderRadius: 6,
    border: '1px solid rgba(128,128,128,0.45)', background: 'transparent', color: 'inherit',
  } as const,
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

/** The translator for the chosen language, and the choice itself, in one hook.
 *
 *  Every component that prints a sentence calls this instead of holding its own strings: the pane
 *  re-renders in the new language the moment the switcher writes, because the atom in `i18n.ts`
 *  notifies through `useSyncExternalStore`. A component that takes `t` as a prop instead stays in the
 *  old language until its parent happens to re-render, which is exactly the half-translated UI this
 *  module exists to prevent. */
/** The pane's translator, bound to the language the user chose for Hermes Desktop.
 *
 *  `usePluginI18n` resolves the bundles registered in `register(ctx)` against the app's ACTIVE locale
 *  and re-renders when the user switches language in Hermes' own settings — so there is nothing to
 *  select here and nothing to persist. The host's fallback is English, then the raw key; the local
 *  `translate('en', …)` branch exists only for a host that exposes no translator at all, and it uses the
 *  English table rather than guessing a locale.
 */
function useT(): Translate {
  const hostT = usePluginI18n(PLUGIN_ID)
  return useMemo<Translate>(
    () =>
      typeof hostT === 'function'
        ? (key, vars) => interpolate(hostT(key), vars)
        : (key, vars) => translate('en', key, vars),
    [hostT],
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

/** What one press of a mutation button did. Three states, because the three answers are different
 *  facts and collapsing them would lie about one of them:
 *    idle     — nothing pressed yet; render nothing
 *    running  — a request is in flight; its outcome is UNKNOWN until it comes back (§ 15)
 *    settled  — we hold either the backend's own `MutationResult`, or the fact that the RPC transport
 *               itself failed. A transport failure is deliberately not an `ok:false` result: with no
 *               reply there is no evidence about what happened, and calling it "refused" would be a
 *               claim this pane cannot make (api.ts:483-491 `MutationTransportFailure`). */
type MutationPhase = 'idle' | 'running' | 'settled'

type MutationOutcome = {
  phase: MutationPhase
  /** The last thing this control tried, kept while running so the label can say WHICH verb is in flight. */
  label: string | null
  result: MutationResult | null
  transportError: string | null
}

const IDLE_MUTATION: MutationOutcome = { phase: 'idle', label: null, result: null, transportError: null }

/** One hook for all four verbs — the mechanics are identical and a per-verb copy would be four places to
 *  keep honest.
 *
 *  Why a ref guards the in-flight case instead of just disabling the button: the host repaints this pane
 *  on its own schedule, so a double-click can land between the click and the re-render that would disable
 *  anything. The backend is idempotency-keyed and answers a repeat with "already performed"
 *  (backend/orchestrator/actions.py:1013-1017), but a UI that lets two sends leave is a UI that shows two
 *  outcomes for one action, so the second press is dropped here.
 *
 *  `run` leaves the settled outcome in `.outcome` for rendering and resolves only once it is settled, so a
 *  caller can await it before reloading: the re-read then happens after the write settled rather than
 *  racing it. That ordering is what keeps this page free of optimistic state. */
function useMutation() {
  const [outcome, setOutcome] = useState<MutationOutcome>(IDLE_MUTATION)
  const inFlight = useRef(false)

  const run = useCallback(async (fn: () => Promise<MutationResult>, label: string): Promise<void> => {
    if (inFlight.current) return
    inFlight.current = true
    setOutcome({ phase: 'running', label, result: null, transportError: null })
    let settled: MutationOutcome
    try {
      // A refusal arrives as a value here — `api.mutate.*` never throws on `ok:false` (api.ts:487-490).
      settled = { phase: 'settled', label, result: await fn(), transportError: null }
    } catch (error) {
      settled = {
        phase: 'settled',
        label,
        result: null,
        transportError: error instanceof Error ? error.message : String(error),
      }
    } finally {
      inFlight.current = false
    }
    setOutcome(settled)
  }, [])

  const reset = useCallback(() => {
    if (inFlight.current) return
    setOutcome(IDLE_MUTATION)
  }, [])

  return { outcome, run, reset }
}

function ReadState<T>({ read, label }: { read: Load<T>; label: string }): JSX.Element | null {
  const t = useT()
  if (read.loading && read.data === null) return <div style={S.empty}>{t('read.reading', { label })}</div>
  if (read.error !== null && read.data === null) {
    return (
      <div style={S.empty}>
        <div>{t('read.failed', { label, error: read.error })}</div>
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
  const t = useT()
  if (gaps.length === 0) return null
  const shown = gaps.slice(0, cap)
  return (
    <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
        {t('gaps.title')}
      </div>
      <ul style={S.gaps}>
        {shown.map((g, i) => (
          <li key={i}>{g}</li>
        ))}
        {gaps.length > shown.length && <li>{t('gaps.more', { count: gaps.length - shown.length })}</li>}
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

/** Pulls the task ids a verb actually wrote out of `result.effect`.
 *
 *  Every id shown on this page comes from here — nothing is composed from what we sent. The backend's
 *  effect carries its own shape per verb (`created[].task_id` for create_tasks, actions.py:841-843;
 *  `target_task` for a handoff, actions.py:1057; `task_id`/`comment_id` for a reply, actions.py:1200-1201),
 *  so a person can see WHICH real task was written rather than trusting the pane's arithmetic. */
/** A value out of a `Record<string, unknown>` backend row, rendered as text or as an honest dash. The
 *  created/skipped rows are typed loosely because their keys differ per verb (actions.py:841 vs :744), so
 *  this keeps the table from printing "[object Object]" and from pretending a key exists. */
function cellText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

function effectTaskIds(effect: Record<string, unknown> | undefined): string[] {
  if (!effect) return []
  const out = new Set<string>()
  const single = ['target_task', 'task_id'] as const
  for (const key of single) {
    const v = effect[key]
    if (typeof v === 'string' && v !== '') out.add(v)
  }
  const created = effect.created
  if (Array.isArray(created)) {
    for (const row of created) {
      if (row && typeof row === 'object') {
        const t = (row as Record<string, unknown>).task_id
        if (typeof t === 'string' && t !== '') out.add(t)
      }
    }
  }
  return [...out]
}

/** The reply a mutation left behind. Refused and accepted answers are rendered with the same honesty
 *  treatment as a read: `reason` verbatim, `gaps[]` through `Gaps`, `policy.requires[]` verbatim.
 *
 *  There is deliberately no rephrasing here. § 10 puts the decision server-side and I5 makes "no data" a
 *  value, so the engine's sentence IS the UI text; a generic "something went wrong" would hide the one
 *  string that says what to do next (a missing tick, a paused workflow, an unbound task).
 *
 *  `onDismiss` exists because an answer REPLACES the control that produced it, and a refusal that leaves no
 *  way back is a dead end: after a person resumes the workflow or picks an assignee, the same node has to be
 *  offerable again without hunting for another node to select. Dismissing forgets only the answer we already
 *  displayed — it does not retry, re-tick or undo anything, so it cannot misreport what the backend did. */
function MutationOutcomeView({
  outcome,
  onDismiss,
}: {
  outcome: MutationOutcome
  onDismiss?: () => void
}): JSX.Element | null {
  const t = useT()
  if (outcome.phase === 'idle') return null
  if (outcome.phase === 'running') {
    // Unknown-outcome state (§ 15): the request is out there and we refuse to imply anything about it.
    return <div style={S.empty}>{t('call.sent', { label: outcome.label ?? t('call.theRequest') })}</div>
  }
  if (outcome.transportError !== null) {
    return (
      <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
        <Row label="transport" value={outcome.transportError} />
        <div style={{ ...S.empty, padding: '0.3rem 0 0' }}>
          No reply arrived, so this page cannot say whether anything was written. Nothing is claimed below;
          reload and read the state itself. The verb would be safe to press again — it is idempotency-keyed
          ({VERB.handoff} / {VERB.createTasks} answer a repeat with "already performed") — but that is the
          backend's guarantee, not evidence from this pane.
        </div>
      </div>
    )
  }
  const r = outcome.result
  if (r === null) return null
  const ids = effectTaskIds(r.effect)
  const requires = r.policy?.requires ?? []
  const breached = r.policy?.limits_breached ?? []
  return (
    <div style={{ borderTop: '1px solid rgba(128,128,128,0.2)' }}>
      <Row label={r.ok ? t('call.written') : t('call.refused')} value={r.reason} />
      {r.policy && (
        <Row
          label="policy"
          alt
          value={t('call.modePolicy', {
            action: r.policy.action,
            verdict: r.policy.allowed ? t('call.allowed') : t('call.notAllowed'),
            reason: r.policy.reason,
          })}
        />
      )}
      {requires.length > 0 && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>{t('call.notSatisfied')}</div>
          {/* Verbatim requirement names, same list idiom as `Gaps` — they are greppable in policy.py. */}
          <ul style={{ ...S.gaps, ...S.cardBody, paddingTop: 0 }}>
            {requires.map((req, i) => (
              <li key={i} style={S.mono}>
                {req}
              </li>
            ))}
          </ul>
        </>
      )}
      {breached.length > 0 && (
        <ul style={{ ...S.gaps, ...S.cardBody }}>
          {breached.map((b, i) => (
            <li key={i} style={S.mono}>
              limit breached: {b}
            </li>
          ))}
        </ul>
      )}
      {ids.length > 0 && <Row label="task(s)" alt value={ids.join(', ')} />}
      {r.effect?.kanban_writes !== undefined && (
        <Row label="kanban" alt value={String(r.effect.kanban_writes)} />
      )}
      {Array.isArray(r.created) && r.created.length > 0 && (
        <table style={{ ...S.table, marginTop: '0.3rem' }}>
          <thead>
            <tr>
              <th style={S.th}>node</th>
              <th style={S.th}>task created</th>
              <th style={S.th}>assignee</th>
              <th style={S.th}>status</th>
            </tr>
          </thead>
          <tbody>
            {r.created.map((c, i) => (
              <tr key={i}>
                <td style={{ ...S.td, ...S.mono }}>{cellText(c.node_id)}</td>
                <td style={{ ...S.td, ...S.mono }}>{cellText(c.task_id)}</td>
                <td style={S.td}>{cellText(c.assignee)}</td>
                <td style={S.td}>{cellText(c.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {Array.isArray(r.skipped) && r.skipped.length > 0 && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>{t('call.notCreated')}</div>
          <ul style={{ ...S.gaps, ...S.cardBody, paddingTop: 0 }}>
            {r.skipped.map((s, i) => (
              <li key={i}>
                <span style={S.mono}>{cellText(s.node_id)}</span> — {cellText(s.reason)}
              </li>
            ))}
          </ul>
        </>
      )}
      <Gaps gaps={r.gaps} />
      {onDismiss && (
        <div style={{ ...S.cardBody, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <button type="button" style={S.button} onClick={onDismiss}>
            Dismiss answer
          </button>
          <span style={{ opacity: 0.7, fontSize: 12 }}>
            hides this reply only — it does not send anything again or change what happened
          </span>
        </div>
      )}
    </div>
  )
}

/** The acknowledgement tick, and the sentence beside it.
 *
 *  `ack` is what becomes `confirmed: true` on the wire, so this component owns the whole claim that the
 *  backend's `explicit_user_confirmation` / `user_understands_board_keeps_running` requirements rest on
 *  (backend/orchestrator/policy.py:348-350, :376). Two consequences are structural here rather than by
 *  convention: the button cannot be pressed unticked, and there is no other path that sends `confirmed`.
 *  The caller supplies the plain-English effect text; this component never writes one itself. */
function ConfirmControl({
  ack,
  onAck,
  disabled,
  busy,
  buttonLabel,
  onClick,
  children,
}: {
  ack: boolean
  onAck: (next: boolean) => void
  /** Why the action cannot be offered at all right now (no target, no assignee option…). Shown verbatim. */
  disabled: string | null
  busy: boolean
  buttonLabel: string
  onClick: () => void
  children: ReactNode
}): JSX.Element {
  const blocked = disabled !== null
  return (
    <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
      <label style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start', cursor: blocked ? 'default' : 'pointer' }}>
        <input type="checkbox" checked={ack} disabled={blocked || busy} onChange={(e) => onAck(e.target.checked)} />
        <span>{children}</span>
      </label>
      {blocked && <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>{disabled}</div>}
      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginTop: '0.45rem' }}>
        <button type="button" style={S.button} disabled={blocked || busy || !ack} onClick={onClick}>
          {busy ? 'sending…' : buttonLabel}
        </button>
        {!blocked && !ack && <span style={{ opacity: 0.7, fontSize: 12 }}>tick the line above first</span>}
      </div>
    </div>
  )
}

/** Small labelled text field in the pane's idiom. `value`/`onChange` only — the value stays in the
 *  calling control so a refusal leaves what the person typed exactly where it was typed. */
function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  multiline?: boolean
}): JSX.Element {
  const style = {
    font: 'inherit',
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '0.25rem 0.35rem',
    borderRadius: 4,
  }
  return (
    <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
      <span style={S.label}>{label}</span>
      {multiline ? (
        <textarea style={style} rows={3} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input style={style} type="text" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}

// ----------------------------------------------------------------------------------------------
// Panes
// ----------------------------------------------------------------------------------------------

/** The filing system, with its five doors: create, archive, restore, delete — and the list itself.
 *
 *  Why this sits above the panes rather than inside one: a project is what a person manages, so it must
 *  be reachable from every tab. Archive comes before delete in the markup and in the advice, because
 *  archiving hides a project and deletes nothing.
 *
 *  Two rules, both structural:
 *
 *  * one armed verb at a time (`pending`), so an acknowledgement belongs to exactly one target — the same
 *    discipline `NodeControls` applies per node;
 *  * the delete sentence says the plans are kept, because that is the fear a person actually has when
 *    pressing it, and the backend's answer names them as `kept_workflows`.
 */
type ProjectAction = 'archive' | 'restore' | 'delete' | 'rename' | 'link'

function ProjectBar({ api, workflows, refreshKey, onOpenWorkflow }: {
  api: Api
  workflows: WorkflowSummary[]
  /** The event-log cursor: a new event (an agent stored a plan, a task moved) re-reads the projects. */
  refreshKey: number
  onOpenWorkflow: (workflowId: string) => void
}): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.projects({ includeArchived: true }), [refreshKey])
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot)
  const [live] = useResource(() => fetchActiveSessions(host), [pulse])
  /** Global settings, read for one decision: does creating a described project also start planning?
   *  The create sentence changes with it, so the click always says what it will set in motion. */
  const [globals] = useResource(() => api.settings(), [])
  const [autoResult, setAutoResult] = useState<PlanRunResult | 'running' | null>(null)
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [pending, setPending] = useState<{ kind: ProjectAction; id: string; name: string; count: number } | null>(null)
  /** The name typed for a rename. Kept apart from the create form's `name` so switching between them
   *  cannot silently send one target's text to another. */
  const [renameTo, setRenameTo] = useState('')
  /** The plan chosen for a link, from the workflows the page already read — never a typed id. */
  const [linkWorkflow, setLinkWorkflow] = useState('')

  const rows = read.data?.projects ?? []
  const busy = mutation.outcome.phase === 'running'
  const settled = mutation.outcome.phase === 'settled'
  const trimmed = name.trim()
  const autoPlan = goal.trim() !== ''
    && globals.data?.settings.find((s) => s.key === 'auto_plan_on_create')?.value === true

  const afterWrite = (): void => {
    setAck(false)
    setPending(null)
    reload()
  }

  return (
    <Card
      title={t('project.title')}
      right={
        <button
          type="button"
          style={S.button}
          onClick={() => {
            setCreating(!creating)
            setPending(null)
            mutation.reset()
          }}
        >
          {creating ? t('project.close') : t('project.new')}
        </button>
      }
    >
      {creating && (
        <div style={S.cardBody}>
          <Field label={t('project.name')} value={name} onChange={setName} placeholder="Release notes" />
          <Field label={t('project.goal')} value={goal} onChange={setGoal}
            placeholder="Write release notes for 0.5 from the changelog" multiline />
          {settled ? (
            <>
              <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAutoResult(null); afterWrite() }} />
              {autoResult === 'running' && <div style={S.empty}>{t('plan.running')}</div>}
              {autoResult !== null && autoResult !== 'running' && (
                <div style={S.cardBody}>
                  {autoResult.ok
                    ? t('plan.ok', { session: autoResult.sessionId })
                    : t('plan.failed', { stage: autoResult.stage, error: autoResult.error })}
                </div>
              )}
            </>
          ) : (
            <ConfirmControl
              ack={ack}
              onAck={setAck}
              disabled={trimmed === '' ? t('project.nameRequired') : null}
              busy={busy}
              buttonLabel={`Send ${VERB.projectCreate}`}
              onClick={() => {
                let created: MutationResult | null = null
                const planAfter = autoPlan
                void mutation
                  .run(
                    async () => {
                      created = await api.mutate.projectCreate({ name: trimmed, goal: goal.trim() || undefined })
                      return created
                    },
                    `${VERB.projectCreate} ${trimmed}`,
                  )
                  .then(async () => {
                    afterWrite()
                    const made: MutationResult | null = created
                    const projectId = made?.ok ? made.effect?.project_id : undefined
                    if (!planAfter || typeof projectId !== 'string') return
                    setAutoResult('running')
                    const out = await runPlanning(projectId, {
                      startPlan: (id) => api.mutate.projectPlanStart({ projectId: id }),
                      recordPlan: (input) => api.mutate.projectPlanRecord(input),
                      hostRequest: (method, params) => host.request(method, params),
                    }).catch((error: unknown): PlanRunResult => ({
                      ok: false, stage: 'start', error: error instanceof Error ? error.message : String(error),
                    }))
                    setAutoResult(out)
                    reload()
                  })
              }}
            >
              {autoPlan ? t('project.ack.createAndPlan') : t('project.ack.create')}
            </ConfirmControl>
          )}
        </div>
      )}

      {rows.length === 0 && !creating && <div style={S.empty}>{t('project.none')}</div>}

      {rows.map((p) => (
        <div key={p.project_id} style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.15)' }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <strong>{p.name}</strong>
            <span style={S.badge}>{t('project.plans', { count: p.workflow_count })}</span>
            <span style={{ ...S.badge, ...(p.status === 'archived' ? S.badgeStale : undefined) }}>{p.status}</span>
            <span style={{ ...S.mono, opacity: 0.6 }}>{p.project_id}</span>
            <button
              type="button"
              style={S.button}
              onClick={() => {
                setAck(false)
                setRenameTo(p.name)
                setPending({ kind: 'rename', id: p.project_id, name: p.name, count: p.workflow_count })
              }}
            >
              {t('project.rename')}
            </button>
            <button
              type="button"
              style={S.button}
              onClick={() => {
                setAck(false)
                setLinkWorkflow(workflows[0]?.workflow_id ?? '')
                setPending({ kind: 'link', id: p.project_id, name: p.name, count: p.workflow_count })
              }}
            >
              {t('project.link')}
            </button>
            {p.status === 'archived' ? (
              <button
                type="button"
                style={S.button}
                onClick={() => {
                  setAck(false)
                  setPending({ kind: 'restore', id: p.project_id, name: p.name, count: p.workflow_count })
                }}
              >
                {t('project.restore')}
              </button>
            ) : (
              <button
                type="button"
                style={S.button}
                onClick={() => {
                  setAck(false)
                  setPending({ kind: 'archive', id: p.project_id, name: p.name, count: p.workflow_count })
                }}
              >
                {t('project.archive')}
              </button>
            )}
            <button
              type="button"
              style={S.button}
              onClick={() => {
                setAck(false)
                setPending({ kind: 'delete', id: p.project_id, name: p.name, count: p.workflow_count })
              }}
            >
              {t('project.delete')}
            </button>
          </div>
          {p.goal && <div style={{ opacity: 0.85, marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>{p.goal}</div>}
          <ProjectStatus project={p} live={live.data?.ok ? live.data.rows : null} onOpenWorkflow={onOpenWorkflow} />
          <PlanControl api={api} project={p} onChanged={reload} />

          {pending !== null && pending.id === p.project_id && (
            <div style={{ marginTop: '0.4rem' }}>
              {settled ? (
                <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); afterWrite() }} />
              ) : (
                <>
                  {pending.kind === 'link' && (
                    workflows.length === 0 ? (
                      <div style={S.empty}>{t('project.noWorkflows')}</div>
                    ) : (
                      <label style={{ ...S.version, display: 'block', marginBottom: '0.3rem' }}>
                        {t('project.pickWorkflow')}{' '}
                        <select
                          aria-label={t('project.pickWorkflow')}
                          style={S.select}
                          value={linkWorkflow}
                          disabled={busy}
                          onChange={(e) => {
                            setLinkWorkflow(e.target.value)
                            setAck(false)
                          }}
                        >
                          {workflows.map((w) => (
                            <option key={w.workflow_id} value={w.workflow_id}>
                              {w.title ?? w.key ?? w.workflow_id}
                            </option>
                          ))}
                        </select>
                      </label>
                    )
                  )}
                  {pending.kind === 'rename' && (
                    <Field label={t('project.name')} value={renameTo} onChange={setRenameTo} />
                  )}
                  <ConfirmControl
                    ack={ack}
                    onAck={setAck}
                    disabled={
                      pending.kind === 'link' && workflows.length === 0
                        ? t('project.noWorkflows')
                        : pending.kind === 'link' && linkWorkflow === ''
                          ? t('project.pickWorkflow')
                          : pending.kind === 'rename' && renameTo.trim() === ''
                            ? t('project.nameRequired')
                            : pending.kind === 'rename' && renameTo.trim() === pending.name
                              ? t('project.renameSame')
                              : null
                    }
                    busy={busy}
                    buttonLabel={
                      pending.kind === 'archive'
                        ? `Send ${VERB.projectArchive}`
                        : pending.kind === 'restore'
                          ? `Send ${VERB.projectRestore}`
                          : pending.kind === 'rename'
                            ? `Send ${VERB.projectRename}`
                            : pending.kind === 'link'
                              ? `Send ${VERB.projectLink}`
                              : `Send ${VERB.projectDelete}`
                    }
                    onClick={() => {
                      const target = pending
                      void mutation
                        .run(
                          () =>
                            target.kind === 'archive'
                              ? api.mutate.projectArchive({ projectId: target.id })
                              : target.kind === 'restore'
                                ? api.mutate.projectRestore({ projectId: target.id })
                                : target.kind === 'rename'
                                  ? api.mutate.projectRename({ projectId: target.id, name: renameTo.trim() })
                                  : target.kind === 'link'
                                    ? api.mutate.projectLink({ projectId: target.id, workflowId: linkWorkflow })
                                    : api.mutate.projectDelete({ projectId: target.id }),
                          `${target.kind} ${target.id}`,
                        )
                        .then(afterWrite)
                    }}
                  >
                    {t(`project.ack.${pending.kind}`, {
                      name: pending.name,
                      project: pending.name,
                      count: pending.count,
                      to: renameTo.trim(),
                      plan: workflows.find((w) => w.workflow_id === linkWorkflow)?.title ?? linkWorkflow,
                    })}
                  </ConfirmControl>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </Card>
  )
}

/** The live picture of one project: how far its plans got, what its planning agent is doing, and a way
 *  to each. Every line is read from somewhere — the projection for progress, the host's live session list
 *  for the agent — and an unknown is said as unknown (a delivered brief whose session is not live reads
 *  "not live", never "done"). Re-renders on new events and on the host's `sessions.changed` push, so it
 *  stays current without a polling timer.
 */
function ProjectStatus({ project, live, onOpenWorkflow }: {
  project: ProjectRow
  live: ReadonlyArray<{ id: string; status: string }> | null
  onOpenWorkflow: (workflowId: string) => void
}): JSX.Element {
  const t = useT()
  const [openError, setOpenError] = useState<string | null>(null)
  // An older backend (gateway not restarted after an update) sends neither field: say "unknown" rather than
  // crash or draw a 0 % bar. The header notice says why and what fixes it.
  const p = project.progress ?? null
  const run = project.latest_run ?? null
  const state = agentState(run, live)
  const session = run?.session_id ?? '—'
  const pct = p?.percent ?? 0

  return (
    <div style={{ marginTop: '0.35rem' }}>
      {p === null ? (
        <div style={{ opacity: 0.75 }}>{t('progress.unknown')}</div>
      ) : p.planned === 0 ? (
        <div style={{ opacity: 0.75 }}>{t('progress.none')}</div>
      ) : (
        <>
          <div
            role="progressbar"
            aria-label={t('progress.aria', { percent: pct })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            style={{ height: 6, borderRadius: 3, background: 'rgba(128,128,128,0.25)', overflow: 'hidden', maxWidth: 420 }}
          >
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent, #3fb950)' }} />
          </div>
          <div style={{ opacity: 0.85, marginTop: '0.2rem' }}>
            {t('progress.line', { done: p.done, planned: p.planned, active: p.active, waiting: p.waiting,
              stuck: p.stuck, notStarted: p.not_started })}
          </div>
        </>
      )}
      {state !== 'none' && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          <span style={{ ...S.badge, ...(state === 'waiting' || state === 'failed' ? S.badgeStale
            : state === 'working' ? S.badgeLive : undefined) }}>
            {state === 'failed'
              ? t('agent.failed', { detail: run?.detail || '—' })
              : t(`agent.${state}`, { session })}
          </span>
          {run?.session_id && (
            <button
              type="button"
              style={S.button}
              onClick={() => {
                setOpenError(null)
                host.openSession(run.session_id as string).catch((error: unknown) =>
                  setOpenError(error instanceof Error ? error.message : String(error)))
              }}
            >
              {t('agent.open')}
            </button>
          )}
        </div>
      )}
      {openError && <div style={S.empty}>{t('agent.openFailed', { error: openError })}</div>}
      {p !== null && p.workflows.length > 0 && (
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          {p.workflows.map((w) => (
            <button key={w.workflow_id} type="button" style={S.button} onClick={() => onOpenWorkflow(w.workflow_id)}>
              {t('project.showPlan', { title: w.title ?? w.workflow_id, done: w.done, planned: w.planned })}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** "Plan & build" for one project: hand its description to a new Hermes agent session.
 *
 *  The click is the person's authorization to spend: it opens a real agent session on their configured
 *  model. So the sentence says that, and the button only exists when there is a description to plan from.
 *  What happens after the hand-over is the agent's work, visible where it happens — the session itself
 *  (questions land there) and the plan that appears under this project. The row also shows the latest
 *  recorded run, which survives a restart, so "is something already planning this?" is answerable.
 */
function PlanControl({ api, project, onChanged }: {
  api: Api
  project: ProjectRow
  onChanged: () => void
}): JSX.Element | null {
  const t = useT()
  const [armed, setArmed] = useState(false)
  const [ack, setAck] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'running'>('idle')
  const [result, setResult] = useState<PlanRunResult | null>(null)
  const description = (project.goal || project.description || '').trim()

  return (
    <div style={{ marginTop: '0.35rem' }}>
      {!armed && project.status === 'active' && (
        <button
          type="button"
          style={S.button}
          disabled={description === ''}
          title={description === '' ? t('plan.needsGoal') : undefined}
          onClick={() => { setArmed(true); setAck(false); setResult(null) }}
        >
          {t('plan.button')}
        </button>
      )}
      {armed && (
        result !== null ? (
          <div style={{ ...S.card, marginBottom: 0 }}>
            <div style={S.cardBody}>
              {result.ok
                ? t('plan.ok', { session: result.sessionId })
                : t('plan.failed', { stage: result.stage, error: result.error })}
            </div>
            <div style={S.cardBody}>
              <button type="button" style={S.button} onClick={() => { setArmed(false); setResult(null) }}>
                {t('project.close')}
              </button>
            </div>
          </div>
        ) : (
          <ConfirmControl
            ack={ack}
            onAck={setAck}
            busy={phase === 'running'}
            disabled={description === '' ? t('plan.needsGoal') : null}
            buttonLabel={phase === 'running' ? t('plan.running') : t('plan.send')}
            onClick={() => {
              setPhase('running')
              void runPlanning(project.project_id, {
                startPlan: (projectId) => api.mutate.projectPlanStart({ projectId }),
                recordPlan: (input) => api.mutate.projectPlanRecord(input),
                hostRequest: (method, params) => host.request(method, params),
              })
                .then((out) => setResult(out))
                .catch((error: unknown) => setResult({
                  ok: false, stage: 'start', error: error instanceof Error ? error.message : String(error),
                }))
                .finally(() => {
                  setPhase('idle')
                  setAck(false)
                  onChanged()
                })
            }}
          >
            {t('plan.ack', { name: project.name })}
          </ConfirmControl>
        )
      )}
    </div>
  )
}

/** The orchestrator's settings, scoped globally or to one project.
 *
 *  Every row shows the value in force *and where it came from* (built-in default, global value, or this
 *  project only), because "why does this project start tasks on its own?" must be answerable from the
 *  screen. Editing is the same discipline as every other write: one armed row at a time, a sentence that
 *  names both ends of the change, a literal `true`, and the stored value re-read afterwards rather than
 *  painted from the selection — the server validates against its declared spec and may refuse.
 */
function SettingsPane({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [scope, setScope] = useState<string | null>(null)
  const [projects] = useResource(() => api.projects(), [])
  const [read, reload] = useResource(() => api.settings({ projectId: scope }), [scope])
  const mutation = useMutation()
  const [editing, setEditing] = useState<{ key: string; reset: boolean } | null>(null)
  const [draft, setDraft] = useState<string | boolean>('')
  const [ack, setAck] = useState(false)

  useEffect(() => {
    setEditing(null)
    setAck(false)
    mutation.reset()
  }, [scope])

  const projectRows = projects.data?.projects ?? []
  const scopeName = scope === null
    ? t('settings.scope.global')
    : t('settings.scope.project', { name: projectRows.find((p) => p.project_id === scope)?.name ?? scope })
  const show = (row: SettingRow, v: string | boolean): string =>
    row.kind === 'bool'
      ? (v ? t('settings.on') : t('settings.off'))
      : row.kind === 'choice'
        ? t(`settings.choice.${String(v)}`)
        : String(v) === '' ? t('settings.empty') : String(v)
  const sourceLabel = (s: SettingRow['source']): string => t(`settings.source.${s}`)
  const ownSource: SettingRow['source'] = scope === null ? 'global' : 'project'
  const busy = mutation.outcome.phase === 'running'

  return (
    <Card title={t('settings.title')} right={<Badge tone="plain">{scopeName}</Badge>}>
      <div style={S.cardBody}>{t('settings.intro')}</div>
      <div style={S.cardBody}>
        <label style={S.version}>
          {t('settings.scope.label')}{' '}
          <select
            aria-label={t('settings.scope.label')}
            style={S.select}
            value={scope ?? ''}
            disabled={busy}
            onChange={(e) => setScope(e.target.value === '' ? null : e.target.value)}
          >
            <option value="">{t('settings.scope.global')}</option>
            {projectRows.map((p) => (
              <option key={p.project_id} value={p.project_id}>{t('settings.scope.project', { name: p.name })}</option>
            ))}
          </select>
        </label>
      </div>
      {read.data === null && <ReadState read={read} label={t('settings.title')} />}
      {read.data?.settings.map((row) => {
        const label = t(`settings.key.${row.key}.label`)
        const armed = editing?.key === row.key
        const fallback = scope === null ? row.default : undefined
        const tooLong = row.kind === 'text' && typeof draft === 'string' && draft.length > row.max_len
        return (
          <div key={row.key} style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.15)' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <strong>{label}</strong>
              <span style={{ ...S.badge, ...(row.source === 'default' ? undefined : S.badgeLive) }}>
                {t('settings.current', { value: show(row, row.value), source: sourceLabel(row.source) })}
              </span>
              <button
                type="button"
                style={S.button}
                disabled={busy}
                onClick={() => {
                  mutation.reset()
                  setAck(false)
                  setDraft(row.value)
                  setEditing({ key: row.key, reset: false })
                }}
              >
                {t('settings.change')}
              </button>
              {row.source === ownSource && (
                <button
                  type="button"
                  style={S.button}
                  disabled={busy}
                  onClick={() => {
                    mutation.reset()
                    setAck(false)
                    setEditing({ key: row.key, reset: true })
                  }}
                >
                  {t('settings.reset', { fallback: fallback === undefined ? t('settings.source.global') : show(row, fallback) })}
                </button>
              )}
            </div>
            <div style={{ opacity: 0.8, marginTop: '0.25rem' }}>{t(`settings.key.${row.key}.summary`)}</div>

            {armed && (
              <div style={{ marginTop: '0.4rem' }}>
                {mutation.outcome.phase === 'settled' ? (
                  <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setEditing(null) }} />
                ) : (
                  <>
                    {!editing.reset && row.kind === 'choice' && (
                      <select aria-label={label} style={S.select} value={String(draft)} disabled={busy}
                        onChange={(e) => { setDraft(e.target.value); setAck(false) }}>
                        {row.choices.map((c) => <option key={c} value={c}>{t(`settings.choice.${c}`)}</option>)}
                      </select>
                    )}
                    {!editing.reset && row.kind === 'bool' && (
                      <select aria-label={label} style={S.select} value={draft ? 'on' : 'off'} disabled={busy}
                        onChange={(e) => { setDraft(e.target.value === 'on'); setAck(false) }}>
                        <option value="on">{t('settings.on')}</option>
                        <option value="off">{t('settings.off')}</option>
                      </select>
                    )}
                    {!editing.reset && row.kind === 'text' && (
                      <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v); setAck(false) }} multiline />
                    )}
                    <ConfirmControl
                      ack={ack}
                      onAck={setAck}
                      busy={busy}
                      disabled={
                        editing.reset
                          ? null
                          : tooLong
                            ? t('settings.tooLong', { max: row.max_len })
                            : draft === row.value
                              ? t('settings.unchanged')
                              : null
                      }
                      buttonLabel={t('settings.send')}
                      onClick={() => {
                        const target = editing
                        void mutation
                          .run(
                            () => api.mutate.setSetting(target.reset
                              ? { key: row.key, projectId: scope, reset: true }
                              : { key: row.key, projectId: scope, value: draft }),
                            `${VERB.settingsSet} ${row.key}`,
                          )
                          .then(() => {
                            setAck(false)
                            reload()
                          })
                      }}
                    >
                      {editing.reset
                        ? t('settings.ack.reset', {
                          label,
                          scope: scopeName,
                          fallback: fallback === undefined ? t('settings.source.global') : show(row, fallback),
                        })
                        : t('settings.ack.set', { label, scope: scopeName, from: show(row, row.value), to: show(row, draft) })}
                    </ConfirmControl>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
      {read.data && <Gaps gaps={read.data.honesty.gaps} />}
    </Card>
  )
}

/** The plan template the form starts with: the smallest graph `validate.py` accepts — one task and one
 *  terminal — so the first press cannot fail on a schema detail the person could not have known. It is a
 *  starting point, not a limit: the field is free text and any valid plan can be pasted over it. */
const GRAPH_TEMPLATE = `{
  "nodes": [
    {"id": "n1", "type": "task", "title": "Do the thing"},
    {"id": "end", "type": "terminal", "title": "Done"}
  ],
  "edges": [{"source": "n1", "target": "end"}]
}`

/** Store a plan — the first of the four doors, and the one that makes the others reachable.
 *
 *  What this control does and does not do, because a person reading the button has to know:
 *
 *  * it writes **our** rows (a workflow and a content-hashed revision). No Kanban task is created, no
 *    agent starts, no repository is touched — `create_tasks` is a separate door with its own tick;
 *  * the JSON is parsed here, before anything is sent, so a half-typed document produces a sentence in
 *    the form instead of a refusal round-trip. `parseGraphText` never throws: invalid JSON is a normal
 *    state of a form being filled in, not a crash;
 *  * afterwards the outcome is rendered from the backend's own answer — a refusal keeps its reason
 *    verbatim, and on any settled answer the caller re-reads `/status` so the list above shows what the
 *    database now says rather than what we hoped.
 */
function CreateWorkflowForm({ api, onReload, onClose }: {
  api: Api
  onReload: () => void
  onClose: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const [key, setKey] = useState('')
  const [title, setTitle] = useState('')
  const [text, setText] = useState(GRAPH_TEMPLATE)
  const [error, setError] = useState<string | null>(null)

  const busy = mutation.outcome.phase === 'running'
  const settled = mutation.outcome.phase === 'settled'
  const trimmedKey = key.trim()

  return (
    <div style={S.cardBody}>
      <Field label={t('create.key')} value={key} onChange={setKey} placeholder="release-notes-bot" />
      <Field label={t('create.title')} value={title} onChange={setTitle} placeholder="Release notes bot" />
      <Field label={t('create.graph')} value={text} onChange={setText} multiline />
      {error !== null && <div style={S.empty}>{t('create.invalid', { error })}</div>}
      {settled ? (
        <>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
          <button type="button" style={S.button} onClick={onClose}>{t('create.close')}</button>
        </>
      ) : (
        <ConfirmControl
          ack={ack}
          onAck={setAck}
          disabled={trimmedKey === '' ? t('create.noKey') : null}
          busy={busy}
          buttonLabel={t('create.send')}
          onClick={() => {
            const parsed = parseGraphText(text)
            if (!parsed.ok) {
              setError(parsed.error)
              setAck(false)
              return
            }
            setError(null)
            void mutation
              .run(
                () => api.mutate.defineWorkflow({
                  key: trimmedKey,
                  title: title.trim() || undefined,
                  graph: parsed.graph,
                }),
                `${VERB.defineWorkflow} ${trimmedKey}`,
              )
              .then(() => {
                setAck(false)
                // A re-read is harmless after a refusal and necessary after a success, so it always runs:
                // the list above must show the database, never the click.
                onReload()
              })
          }}
        >
          {t('create.ack')}
        </ConfirmControl>
      )}
    </div>
  )
}

function GraphPane({
  api,
  status,
  workflowId,
  onSelectWorkflow,
  nodeId,
  onSelectNode,
  log,
  reloadStatus,
}: {
  api: Api
  status: Load<StatusPayload>
  workflowId: string | null
  onSelectWorkflow: (id: string) => void
  nodeId: string | null
  onSelectNode: (id: string) => void
  log: ReturnType<typeof useEventLog>
  /** Re-read `/status` after a write, so the workflow list shows the database rather than the click. */
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const [creating, setCreating] = useState(false)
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
    : { tone: 'plain' as Tone, text: bound === 0 ? t('graph.noBoundTasks') : t('graph.boardUnknown') }

  return (
    <div>
      <Card
        title={t('graph.workflows')}
        right={<Badge tone={status.error ? 'error' : 'plain'}>{status.at ? t('badge.readAt', { at: status.at }) : t('badge.pending')}</Badge>}
      >
        {workflows.length === 0 && !creating && <div style={S.empty}>{t('create.none')}</div>}
        {creating ? (
          <CreateWorkflowForm api={api} onReload={reloadStatus} onClose={() => setCreating(false)} />
        ) : (
          <div style={S.cardBody}>
            <button type="button" style={S.button} onClick={() => setCreating(true)}>
              {t('create.new')}
            </button>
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
        title={t('graph.graph')}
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
                ? t('graph.notReadable', { error: detail.error })
                : workflowId
                  ? t('graph.noNodes')
                  : t('graph.selectHead')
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
        <ReadState read={detail} label={t('readState.workflowDetail')} />
        <Gaps gaps={detail.data?.projection.length === 0 ? ['no projection rows: derived node state has never been observed for this workflow'] : []} />
        <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
          <button type="button" style={S.button} onClick={() => { reloadDetail(); reloadReport() }}>
            {t('graph.rereadRevision')}
          </button>
        </div>
      </Card>

      <Card
        title={t('graph.events')}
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
  const t = useT()
  const [read, reload] = useResource(() => api.agents(), [])
  const data = read.data
  return (
    <Card title={t('agents.title')} right={<Badge tone={data ? (data.ok ? 'live' : 'stale') : 'plain'}>{data ? t('agents.count', { count: data.agents.length }) : t('badge.pending')}</Badge>}>
      {data === null && <ReadState read={read} label={t('readState.agentRegistry')} />}
      {data !== null && (
        <>
          <div style={S.cardBody}>
            {data.channel_note} Profile capability comes from{' '}
            <span style={S.mono}>{data.profiles.source}</span>; board presence from distinct{' '}
            <span style={S.mono}>tasks.assignee</span>. Distributed mode:{' '}
            {data.run_elsewhere.run_elsewhere === 'present' ? t('agents.runElsewherePresent') : data.run_elsewhere.fallback}.
          </div>
          {data.agents.length === 0 ? (
            <div style={S.empty}>{t('agents.noneRead')}</div>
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
              {t('agents.rereadRegistry')}
            </button>
          </div>
        </>
      )}
    </Card>
  )
}

function BoardPane({ api, reloadStatus }: { api: Api; reloadStatus: () => void }): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const [read, reload] = useResource(() => api.board({ limit: 50, preview: true }), [])
  const [board, setBoard] = useState<string | null>(null)
  const [scoped, setScoped] = useResource(() => api.board({ board: board ?? undefined, limit: 50, preview: true }), [board])
  const data = scoped.data ?? read.data

  return (
    <Card
      title={t('board.title')}
      right={<Badge tone={data ? (data.ok ? 'live' : 'stale') : 'plain'}>{data ? t('board.returned', { returned: data.returned, total: data.total }) : t('badge.pending')}</Badge>}
    >
      {data === null && <ReadState read={read} label={t('readState.board')} />}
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
                  <option value="">{t('option.current')}</option>
                  {data.boards.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" style={S.button} onClick={() => { reload(); setScoped() }}>
              {t('board.reread')}
            </button>{' '}
            <span style={{ opacity: 0.8 }}>
              {Object.entries(data.status_counts).map(([k, v]) => `${k} ${v}`).join(' · ') || t('board.noTasks')} · {t('board.readAt', { at: data.read_at.replace('T', ' ') })}
            </span>
          </div>
          {data.tasks.length === 0 ? (
            <div style={S.empty}>{t('board.noRows')}</div>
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
          {/* Adopting the board is a write, so it asks first and says what it will not touch. The button
              is disabled while the preview reports validator errors: storing a plan that cannot start is
              a refusal the backend would only repeat, and offering a press that always fails is the fake
              control this project refuses to ship. */}
          {data.import_preview && (
            <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
              {mutation.outcome.phase === 'settled' ? (
                <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
              ) : (
                <ConfirmControl
                  ack={ack}
                  onAck={setAck}
                  disabled={data.import_preview.validation.errors.length > 0 ? t('import.blocked') : null}
                  busy={mutation.outcome.phase === 'running'}
                  buttonLabel={t('import.send')}
                  onClick={() => {
                    void mutation
                      .run(
                        () => api.mutate.importBoard({ board: board ?? undefined }),
                        `${VERB.importBoard} ${board ?? 'current'}`,
                      )
                      .then(() => {
                        setAck(false)
                        // Re-read the board and the status: the new workflow must appear from the
                        // database, never from the click.
                        reload()
                        setScoped()
                        reloadStatus()
                      })
                  }}
                >
                  {t('import.ack')}
                </ConfirmControl>
              )}
            </div>
          )}
          <Gaps gaps={data.gaps} />
          <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)', opacity: 0.8 }}>{data.writes}</div>
        </>
      )}
    </Card>
  )
}

function Inspector({ api, workflowId, nodeId, onSelectNode, reloadStatus }: {
  api: Api
  workflowId: string | null
  nodeId: string | null
  onSelectNode: (id: string) => void
  /** The page's /status reload. A write changes bindings and possibly the workflow status, both of which
   *  the header badges read from /status, so a settled verb re-reads the detail AND that. */
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const [detail, reload] = useResource(
    () => (workflowId ? api.detail(workflowId) : Promise.reject(new Error('no workflow selected'))),
    [workflowId],
  )
  // The assignee picker's options come from this read only. It is a second resource on purpose: /agents is
  // the payload that already answers "who can be assigned here" (host profiles + board history), and
  // inventing names in the pane would let a mutation carry an assignee nothing has ever observed.
  const [agents] = useResource(() => api.agents(), [])
  const d = detail.data
  const select = (id: string | null): void => {
    if (id !== null) onSelectNode(id)
  }

  if (d === null) {
    return (
      <Card title={t('inspector.title')}>
        <ReadState read={detail} label={t('readState.inspector')} />
        {detail.error === null && <div style={S.empty}>{t('inspector.selectWorkflow')}</div>}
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
      title={t('inspector.title')}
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
            <option value="">{t('option.select')}</option>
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
      {node && workflowId !== null && (
        <NodeControls
          api={api}
          workflowId={workflowId}
          node={node}
          binding={binding}
          agents={agents.data}
          revision={d.head_revision}
          edges={d.head_graph?.edges ?? []}
          bindings={d.bindings}
          reloadDetail={reload}
          reloadStatus={reloadStatus}
        />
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
          {t('inspector.reread')}
        </button>
      </div>
    </Card>
  )
}

/** Change a workflow's autonomy mode — the door that unlocks every other one.
 *
 *  Before this control existed every workflow was Manual with the default limits, forever: a plan with
 *  more parallel cards than Manual allows could be authored and never started, and the only way out was
 *  editing SQLite by hand (REQUIREMENTS.md finding A13). `actions.set_policy` now exists; this is the
 *  button that reaches it.
 *
 *  Two rules, both visible in the code rather than promised in prose:
 *
 *  * the mode shown is `workflow.policy.mode` from the re-read `/status`, never the value that was
 *    selected. The backend can refuse — an unconfirmed request, an unknown mode, a workflow that moved —
 *    and in every one of those cases the stored mode did not move, so painting the selection would lie;
 *  * the acknowledgement sentence names both ends ("from X to Y"), because `confirmed: true` is the
 *    evidence `explicit_user_confirmation` rests on and a person has to know what they are widening.
 */
function PolicyControl({ api, workflow, reloadStatus }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const current = workflow?.policy.mode ?? null
  const [mode, setMode] = useState<string>(current ?? 'manual')

  // A different workflow, or a re-read that moved the mode, invalidates both the tick and the outcome:
  // an acknowledgement belongs to one target, and an outcome to the state it described.
  useEffect(() => {
    setAck(false)
    setMode(current ?? 'manual')
    mutation.reset()
  }, [workflow?.workflow_id, current])

  if (workflow === null) {
    return (
      <span style={{ ...S.badge, cursor: 'default' }}>
        {t('policy.noWorkflow')}
      </span>
    )
  }

  const busy = mutation.outcome.phase === 'running'
  const unchanged = current !== null && mode === current

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={S.badge}>{t('policy.current', { mode: current ?? 'unknown' })}</span>
      <span style={{ display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
        <select
          aria-label={t('policy.title')}
          style={S.select}
          value={mode}
          disabled={busy}
          onChange={(e) => {
            setMode(e.target.value)
            setAck(false)
            mutation.reset()
          }}
        >
          {POLICY_MODES.map((m) => (
            <option key={m} value={m}>{t(`policy.mode.${m}`)}</option>
          ))}
        </select>
      </span>
      {mutation.outcome.phase === 'settled' && (
        <div style={{ ...S.card, maxWidth: 620, marginBottom: 0 }}>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
        </div>
      )}
      {mutation.outcome.phase !== 'settled' && (
        <ConfirmControl
          ack={ack}
          onAck={setAck}
          disabled={unchanged ? t('policy.noChange') : null}
          busy={busy}
          buttonLabel={t('policy.send', { mode })}
          onClick={() => {
            void mutation
              .run(
                () => api.mutate.setPolicy({ workflowId: workflow.workflow_id, mode }),
                `${VERB.setPolicy} for ${workflow.workflow_id}`,
              )
              // Re-read first, render second: the badge above must show what /status says now.
              .then(() => {
                setAck(false)
                reloadStatus()
              })
          }}
        >
          {t('policy.ack', { plugin: PLUGIN_ID, from: current ?? 'unknown', to: mode })}
        </ConfirmControl>
      )}
    </span>
  )
}

/** Finish a workflow — the verb the goal names ("abschließen") and the pane did not have.
 *
 *  Two honesty rules are structural here:
 *
 *  * the status shown is the re-read `/status` value, never "completed" because it was clicked: the
 *    backend can refuse, and then nothing moved;
 *  * the acknowledgement says Kanban stays the truth. Completing writes our status column and reports
 *    every bound card the last board read still shows unfinished as a gap — it does not claim the work
 *    is done, and the pane must not look as if it does.
 */
function CompleteControl({ api, workflow, reloadStatus }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)

  useEffect(() => {
    setAck(false)
    mutation.reset()
  }, [workflow?.workflow_id])

  if (workflow === null) {
    return <span style={{ ...S.badge, cursor: 'default' }}>{t('complete.noWorkflow')}</span>
  }

  const busy = mutation.outcome.phase === 'running'
  const alreadyDone = workflow.status === 'completed'

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={S.badge}>{t('complete.status', { status: workflow.status ?? 'unknown' })}</span>
      {mutation.outcome.phase === 'settled' ? (
        <div style={{ ...S.card, maxWidth: 620, marginBottom: 0 }}>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
        </div>
      ) : (
        <ConfirmControl
          ack={ack}
          onAck={setAck}
          disabled={alreadyDone ? t('complete.alreadyDone') : null}
          busy={busy}
          buttonLabel={t('complete.send')}
          onClick={() => {
            void mutation
              .run(
                () => api.mutate.completeWorkflow({ workflowId: workflow.workflow_id }),
                `${VERB.workflowComplete} ${workflow.workflow_id}`,
              )
              .then(() => {
                setAck(false)
                reloadStatus()
              })
          }}
        >
          {t('complete.ack', { name: workflow.title ?? workflow.workflow_id })}
        </ConfirmControl>
      )}
    </span>
  )
}

/** Pause / resume THIS PLUGIN's control plane for one workflow.
 *
 *  The scope sentence sits above the tick, not below the button: `confirmed` is the evidence the policy
 *  requires a person to have understood the scope (backend/orchestrator/policy.py:321-329 →
 *  `user_understands_board_keeps_running`), so it has to be readable before the tick, and it comes from
 *  the backend's own `attention.controls.paused_means` whenever that read is available. The button says
 *  "our next step", never "the board": pausing writes our workflow row and nothing else — there is no
 *  Kanban call in this verb at all (backend/orchestrator/actions.py:1234-1240).
 *
 *  What the badge shows afterwards is `workflow.status` from the re-read, not the value that was clicked.
 *  The backend can answer `ok:false` for honest reasons — already paused, not paused, or a refusal — and
 *  in every one of those cases the status did not move, so painting the clicked value would be false
 *  (backend/orchestrator/actions.py:1225-1232). */
function PauseControl({ api, workflow, reloadStatus, pausedMeans }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
  pausedMeans: string
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  // The tick is per intent: switching from pause to resume asks the question again.
  const [intent, setIntent] = useState<'pause' | 'resume'>('pause')

  const status = workflow?.status ?? null
  const isPaused = status === 'paused'
  const wantPaused = intent === 'pause'

  // Selecting another workflow, or a re-read that moved the status, invalidates both the tick and an
  // outcome that no longer describes this row.
  useEffect(() => {
    setAck(false)
    setIntent(isPaused ? 'resume' : 'pause')
    mutation.reset()
  }, [workflow?.workflow_id, isPaused])

  if (workflow === null) {
    return (
      <span style={{ ...S.badge, cursor: 'default' }} title={t('control.noWorkflow')}>
        pause: no workflow selected
      </span>
    )
  }

  const busy = mutation.outcome.phase === 'running'
  const effect = wantPaused
    ? `I understand this stops ${PLUGIN_ID} from creating or changing Kanban work for “${workflow.title ?? workflow.workflow_id}”. It does NOT stop Hermes’ dispatcher: tasks that are already ready keep being dispatched by the host.`
    : `I understand this lets ${PLUGIN_ID} create and change Kanban work for “${workflow.title ?? workflow.workflow_id}” again. The status goes back to running (or validated if no revision exists); we do not guess what the status was before the pause — Kanban is the truth about the work.`

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={{ ...S.badge, ...(isPaused ? S.badgeStale : undefined) }}>
        workflow status (re-read): {status ?? 'unknown'}
      </span>
      <span style={{ display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
        <button
          type="button"
          style={S.button}
          disabled={busy}
          onClick={() => {
            setIntent(isPaused ? 'resume' : 'pause')
            setAck(false)
            mutation.reset()
          }}
        >
          {isPaused ? 'Resume our control plane' : 'Pause our control plane'}
        </button>
      </span>
      {mutation.outcome.phase === 'settled' && (
        <div style={{ ...S.card, maxWidth: 620, marginBottom: 0 }}>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
        </div>
      )}
      {mutation.outcome.phase !== 'settled' && (
        <>
          <p style={{ ...S.note, margin: 0, fontSize: 12 }}>{pausedMeans}</p>
          <ConfirmControl
            ack={ack}
            onAck={setAck}
            disabled={null}
            busy={busy}
            buttonLabel={wantPaused ? `Send ${VERB.pause} (paused: true)` : `Send ${VERB.pause} (paused: false)`}
            onClick={() => {
              void mutation
                .run(
                  () => api.mutate.setPause({ workflowId: workflow.workflow_id, paused: wantPaused, confirmed: true }),
                  `${VERB.pause} for ${workflow.workflow_id}`,
                )
                // Re-read first, render second: the badge above must show what /status now says.
                .then(() => {
                  setAck(false)
                  reloadStatus()
                })
            }}
          >
            {effect}
          </ConfirmControl>
        </>
      )}
    </span>
  )
}

/** Why `create_tasks` cannot be offered for this node right now, in the backend's own terms.
 *
 *  These mirror the skips the executor itself performs (backend/orchestrator/actions.py:735-747): a node
 *  that is not a task node is never materialised, an already-bound one is refused as "nothing to create"
 *  (:662-671), and a node with no assignee in the pick AND none in its definition is skipped because
 *  Kanban never dispatches an unassigned task. Offering a send that the backend would only skip would be
 *  a fake control, so each case disables the button and says which precondition is missing. */
function createBlocked(
  nodeType: string,
  taskId: string | null,
  optionCount: number,
  agentsUnloaded: boolean,
): string | null {
  if (!(TASK_NODE_TYPES as readonly string[]).includes(nodeType)) {
    return `${nodeType} is not a task node (task, review and recovery are), so this node never becomes a Kanban task.`
  }
  if (taskId !== null) {
    return `This node is already bound to task ${taskId}; the backend answers "nothing to create: every selected task node is already bound", so nothing is offered.`
  }
  if (optionCount === 0) {
    return agentsUnloaded
      ? 'The /agents read has not arrived yet, so there is no assignee list to pick from. Nothing is sent until it loads — an invented name would be refused as unconfirmed by the Registry probe.'
      : 'The /agents read returned no profiles and no observed assignees, so there is nothing honest to pick. The backend skips a create with no assignee rather than making a task nobody owns, so the choice cannot be faked here.'
  }
  return null
}

/** The two write controls for the selected node: make its Kanban task, and hand work over to it.
 *
 *  Both are offered only where the backend can resolve a target: `create_tasks` needs an UNBOUND task
 *  node (backend/orchestrator/actions.py:662-671 refuses an already-bound one), and every handoff kind
 *  needs a task that is BOUND to this workflow — an unbound task belongs to whoever created it and the
 *  refusal is structural, whatever the autonomy mode says (actions.py:958-963). So the disabled reason
 *  shown here is the real precondition, not a decoration. */
function NodeControls({ api, workflowId, revision, node, binding, agents, edges, bindings, reloadDetail, reloadStatus }: {
  api: Api
  workflowId: string
  /** Head revision the edges came from, shown so the parent list can be traced to a stored revision. */
  revision: number
  node: GraphNode
  binding: BindingRow | null
  agents: AgentsPayload | null
  /** Edges of the stored head revision — a dependency the definition actually records, not one inferred
   *  here (model.py:98-99 stores them; views.py:159 returns that doc). */
  edges: GraphEdge[]
  /** All bindings of this workflow, so a parent's task id can be shown instead of guessed. */
  bindings: BindingRow[]
  reloadDetail: () => void
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const create = useMutation()
  const handoff = useMutation()
  const assign = useMutation()
  const [assignee, setAssignee] = useState('')
  const [createAck, setCreateAck] = useState(false)
  const [assignAck, setAssignAck] = useState(false)
  const [kind, setKind] = useState<HandoffKind>('comment')
  const [body, setBody] = useState('')
  const [summary, setSummary] = useState('')
  const [reviewer, setReviewer] = useState('')
  const [handoffAck, setHandoffAck] = useState(false)
  /** The parent task chosen for a `link`, always a value read from the revision's own edges. */
  const [parentId, setParentId] = useState('')

  const taskId = binding ? String(binding.kanban_task_id) : null
  const isTaskNode = (TASK_NODE_TYPES as readonly string[]).includes(node.type)

  // Assignee options are the ones the reads actually reported — never a name typed into this pane.
  // `agents.profiles` is the host's profile list and `observed_assignees` the board's own task history
  // (api.ts:297-305); both feed the backend's assignee probe (validate.probe_assignees, actions.py:691).
  const options = useMemo(() => {
    if (!agents) return []
    const names = new Set<string>()
    // `profiles` is the host profile read wrapped with its source and gaps (api.ts:178), so the rows live
    // one level down; reading them here means an assignee name on the wire always came from a real read.
    for (const p of agents.profiles.agents) if (p.name !== '') names.add(p.name)
    for (const a of agents.observed_assignees) if (a !== '') names.add(a)
    return [...names].sort()
  }, [agents])

  // Parent candidates for a `link`: incoming edges of this node in the stored revision, narrowed to the
  // ones whose task is bound to THIS workflow — because the backend refuses to link against an unbound
  // task whatever the mode says (actions.py:944-963). An edge with no binding is listed as such rather
  // than dropped silently: "bind or create that parent first" is information, silence is not.
  const parentOptions = useMemo(() => {
    const boundByNode = new Map(bindings.map((b) => [String(b.node_id), String(b.kanban_task_id)]))
    return edges
      .filter((e) => e.target === node.id)
      .map((e) => ({ nodeId: e.source, taskId: boundByNode.get(e.source) ?? null }))
  }, [edges, bindings, node.id])

  const linkableParents = parentOptions.filter((o) => o.taskId !== null)

  // Reset the whole form when the selection moves: an acknowledgement belongs to one target, and text
  // typed for task A must not be sendable against task B.
  // Reset on node change only — deliberately NOT on `taskId`. When our own create binds the node, the
  // re-read moves `taskId` from null to a task id; that is the result we are reporting, so wiping the
  // outcome at that moment would hide the proof that the write worked.
  useEffect(() => {
    setAssignee('')
    setCreateAck(false)
    setAssignAck(false)
    create.reset()
    assign.reset()
  }, [node.id])

  useEffect(() => {
    setHandoffAck(false)
    setBody('')
    setSummary('')
    setReviewer('')
    setParentId('')
    handoff.reset()
  }, [node.id, taskId, kind])

  const handoffBlocked: string | null = !isTaskNode
    ? `${node.type} is a control-flow node; the four handoffs write to a Kanban task and only task, review and recovery nodes have one.`
    : taskId === null
      ? 'This node has no Kanban task bound to it, so there is nothing to hand off to. Create the task first, or import the board that already has it.'
      : kind === 'comment' && body.trim() === ''
        ? 'a comment handoff needs the text to write — the backend refuses an empty body rather than posting a blank comment.'
        : kind === 'review' && summary.trim() === ''
          ? 'kanban_request_review needs a summary of what was done; without one nothing is sent.'
          : kind === 'link' && linkableParents.length === 0
            ? 'A link needs a parent task this workflow owns. This revision records no incoming edge for this node whose source is bound to a Kanban task, so any parent would be a guess — nothing is offered.'
            : kind === 'link' && parentId === ''
              ? 'Pick which recorded parent this node should be linked under; the option list is the revision’s own edges, so the choice is between real dependencies.'
              : null

  return (
    <div style={{ borderTop: '1px solid rgba(128,128,128,0.2)' }}>
      {/* --- verb 1: create the Kanban task for this node ------------------------------------- */}
      <div style={{ ...S.cardBody, borderBottom: '1px solid rgba(128,128,128,0.15)' }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          Write · {VERB.createTasks}
        </div>
        <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>
          Creates one Kanban task on the board this workflow is pinned to ({workflowId}). There is no
          re-assign tool in Hermes, so the assignee you pick here is fixed at creation.
        </div>
        <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
          <span style={S.label}>assignee (from {agents ? '/agents' : 'the agents read, not loaded yet'})</span>
          <select
            value={assignee}
            disabled={options.length === 0}
            onChange={(e) => {
              setAssignee(e.target.value)
              // The sentence below names the assignee, so a new pick is a different action and has to be
              // ticked again.
              setCreateAck(false)
            }}
            style={{ font: 'inherit', maxWidth: '100%' }}
          >
            {options.length === 0 ? (
              <option value="">{t('option.noAssignee')}</option>
            ) : (
              <>
                {/* No "keep the definition's assignee" option: `user_choice` is satisfied by the pick itself
                    (policy.py:351-353), so leaving it empty would send a create the Manual policy refuses. */}
                <option value="">{t('option.selectAssignee')}</option>
                {options.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </>
            )}
          </select>
        </label>
      </div>
      {create.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={create.outcome} onDismiss={create.reset} />
      )}
      {create.outcome.phase !== 'settled' && (
        <ConfirmControl
          ack={createAck}
          onAck={setCreateAck}
          busy={create.outcome.phase === 'running'}
          disabled={
            createBlocked(node.type, taskId, options.length, agents === null) ??
            (assignee === ''
              ? 'Pick which profile from the list above. The backend counts that pick as the user choice ' +
                '(policy.py:351-353); without it there is no evidence of a choice and the create is refused.'
              : null)
          }
          buttonLabel={`Send ${VERB.createTasks}`}
          onClick={() => {
            void create
              .run(
                () =>
                  api.mutate.createTasks({
                    workflowId,
                    nodeIds: [node.id],
                    ...(assignee === '' ? {} : { assignees: { [node.id]: assignee } }),
                    confirmed: true,
                  }),
                `${VERB.createTasks} for ${node.id}`,
              )
              .then(() => {
                setCreateAck(false)
                reloadDetail()
                reloadStatus()
              })
          }}
        >
          I understand this creates a real Kanban task on the board for node “{node.title ?? node.id}”{' '}
          assigned to {assignee} — fixed at creation, because Hermes has no re-assign tool — and that
          Hermes’ dispatcher, not this plugin, decides when it runs.
        </ConfirmControl>
      )}

      {/* --- verb: assign_agent ------------------------------------------------------------------
          `assign_agent` was a door with no button: the RPC existed, `create_tasks` honoured a pick,
          and the pane offered nothing to make one (finding A11). The select above is shared with
          `create_tasks` on purpose — both must send a name this pane actually read, never a typed one.
          The control disables itself for the three cases the backend would refuse, and says which:
          a bound node (Hermes has no re-assign), no options read, or no change. */}
      <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.15)' }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          {t('assign.title')}
        </div>
        {assign.outcome.phase === 'settled' ? (
          <MutationOutcomeView outcome={assign.outcome} onDismiss={assign.reset} />
        ) : (
          <ConfirmControl
            ack={assignAck}
            onAck={setAssignAck}
            busy={assign.outcome.phase === 'running'}
            disabled={
              taskId !== null
                ? t('assign.bound')
                : options.length === 0
                  ? t('assign.noOptions')
                  : assignee === ''
                    ? t('assign.pick')
                    : assignee === (node.assignee ?? '')
                      ? t('assign.same')
                      : null
            }
            buttonLabel={t('assign.send')}
            onClick={() => {
              void assign
                .run(
                  () => api.mutate.assignAgent({ workflowId, nodeId: node.id, assignee }),
                  `${VERB.assignAgent} for ${node.id}`,
                )
                .then(() => {
                  setAssignAck(false)
                  reloadDetail()
                  reloadStatus()
                })
            }}
          >
            {t('assign.ack', { agent: assignee, node: node.title ?? node.id })}
          </ConfirmControl>
        )}
      </div>

      {/* --- verb 2: handoff -------------------------------------------------------------------- */}
      <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.15)' }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          Write · {VERB.handoff}
        </div>
        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
          {HANDOFF_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              style={{ ...S.tab, ...(k === kind ? S.tabOn : undefined) }}
              onClick={() => setKind(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>{handoffBlurb(kind)}</div>
        {taskId !== null && <Row label="target task" value={taskId} />}
        {kind === 'comment' && (
          <Field label="body — written verbatim as a kanban_comment" value={body} onChange={setBody} multiline />
        )}
        {kind === 'review' && (
          <>
            <Field label="summary — what was done (required by kanban_request_review)" value={summary} onChange={setSummary} multiline />
            <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
              <span style={S.label}>reviewer (optional, from /agents)</span>
              <select
                value={reviewer}
                disabled={options.length === 0}
                onChange={(e) => setReviewer(e.target.value)}
                style={{ font: 'inherit', maxWidth: '100%' }}
              >
                {options.length === 0 ? (
                  <option value="">{t('option.noReviewer')}</option>
                ) : (
                  <>
                    <option value="">{t('option.leaveOwner')}</option>
                    {options.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </>
                )}
              </select>
            </label>
          </>
        )}
        {kind === 'link' && (
          <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
            <span style={S.label}>parent task (incoming edges of this node in revision {revision})</span>
            <select
              value={parentId}
              disabled={linkableParents.length === 0}
              onChange={(e) => setParentId(e.target.value)}
              style={{ font: 'inherit', maxWidth: '100%' }}
            >
              {linkableParents.length === 0 ? (
                <option value="">{t('option.noBoundParent')}</option>
              ) : (
                <>
                <option value="">{t('option.selectParent')}</option>
                  {linkableParents.map((o) => (
                    <option key={o.nodeId} value={o.taskId ?? ''}>
                      {`${o.taskId} ← ${o.nodeId}`}
                    </option>
                  ))}
                </>
              )}
            </select>
            {parentOptions.length > 0 && linkableParents.length === 0 && (
              <span style={{ ...S.empty, padding: 0 }}>
                This node has incoming edges from{' '}
                {parentOptions.map((o) => o.nodeId).join(', ')} but none of those nodes is bound to a Kanban
                task of this workflow, so there is no parent to link against — the backend refuses to link
                against an unbound task (actions.py:944-963). Create or import that parent first.
              </span>
            )}
          </label>
        )}
      </div>
      {handoff.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={handoff.outcome} onDismiss={handoff.reset} />
      )}
      {handoff.outcome.phase !== 'settled' && (
        <ConfirmControl
          ack={handoffAck}
          onAck={setHandoffAck}
          busy={handoff.outcome.phase === 'running'}
          disabled={handoffBlocked}
          buttonLabel={`Send ${VERB.handoff} (${kind})`}
          onClick={() => {
            void handoff
              .run(
                () =>
                  api.mutate.handoff({
                    workflowId,
                    kind,
                    nodeId: node.id,
                    ...(kind === 'comment' ? { body: body.trim() } : {}),
                    ...(kind === 'review'
                      ? { summary: summary.trim(), ...(reviewer === '' ? {} : { reviewer }) }
                      : {}),
                    // For `link` the backend resolves BOTH ends on its own (actions.py:943-951): the child
                    // is this node's bound task, the parent is the task id read from the revision's edge —
                    // never a name typed here.
                    ...(kind === 'link' ? { childTaskId: taskId ?? undefined, parentTaskId: parentId } : {}),
                    confirmed: true,
                  }),
                `${VERB.handoff} ${kind} on ${node.id}`,
              )
              .then(() => {
                setHandoffAck(false)
                reloadDetail()
                reloadStatus()
              })
          }}
        >
          {handoffAckSentence(kind, taskId, node, reviewer, parentId)}
        </ConfirmControl>
      )}
    </div>
  )
}

/** One honest sentence per kind about what the write does. These describe the tool the backend calls —
 *  `kanban_comment` / `kanban_link` / `kanban_request_review` / `kanban_unblock`
 *  (backend/orchestrator/actions.py:987-1001) — and nothing more, because there is no fifth kind. */
function handoffBlurb(kind: HandoffKind): string {
  if (kind === 'comment') return 'Writes a kanban_comment on the bound task. The host decides which worker sees it; this plugin does not wake a session.'
  if (kind === 'link') return 'Adds a parent→child dependency with kanban_link, after the fact. It makes work available in an order; it does not dispatch anything.'
  if (kind === 'review') return 'Moves the task to review with kanban_request_review. If you name a reviewer, that tool reassigns the task — the host’s own reassignment, not ours.'
  return 'kanban_unblock: the only sanctioned wake from blocked. It changes the task’s state on the board; the dispatcher still decides when it runs.'
}

function handoffAckSentence(
  kind: HandoffKind,
  taskId: string | null,
  node: GraphNode,
  reviewer: string,
  parentTaskId: string,
): string {
  const target = taskId ?? `the task bound to ${node.id}`
  if (kind === 'comment') return `I understand this posts the text above as a comment on Kanban task ${target} — visible to whoever reads that task, and it cannot be taken back from here.`
  if (kind === 'link') return `I understand this links Kanban task ${parentTaskId} as the PARENT of ${target}, so the board gates ${target} behind it — a dependency another profile's work now waits on.`
  if (kind === 'review') return `I understand this moves Kanban task ${target} to review${reviewer === '' ? '' : ` and reassigns it to ${reviewer}`}, which is a write another profile can see.`
  return `I understand this unblocks Kanban task ${target} on the board, making it eligible for Hermes’ dispatcher.`
}

/** Live + stored sessions, read from the HOST (not from our backend), refreshed by the one gateway
 *  event we can name. `sessions.changed` carries no usable diff, so the honest reaction is a re-read —
 *  host-sessions.ts holds the payload citation. */
function HostSessionsCards(): JSX.Element {
  const t = useT()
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
        title={t('sessions.live')}
        right={
          <span>
            <Badge tone={notIdle.length > 0 ? 'live' : 'plain'}>{t('sessions.notIdle', { count: notIdle.length })}</Badge>{' '}
            <Badge tone={pulse > 0 ? 'live' : 'plain'}>{t('sessions.push', { count: pulse })}</Badge>
          </span>
        }
      >
        {failed.length > 0 && <div style={S.empty}>{failed.join(' ')}</div>}
        {live.data?.ok !== true && failed.length === 0 && (
          <div style={S.empty}>{t('host.callFailed', { gateway })}</div>
        )}
        {live.data?.ok === true && liveRows.length === 0 && (
          <div style={S.empty}>
            {t('sessions.noneLive', { gateway })}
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

      <Card title={t('sessions.stored')} right={<Badge tone="plain">{t('sessions.rows', { count: storedRows.length })}</Badge>}>
        {stored.data?.ok !== true && failed.length === 0 && <div style={S.empty}>{t('host.callFailed', { gateway })}</div>}
        {stored.data?.ok === true && storedRows.length === 0 && <div style={S.empty}>{t('host.noStoredSessions')}</div>}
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
            {t('sessions.rereadHost')}
          </button>
        </div>
      </Card>
    </>
  )
}

function SessionPane({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element {
  const t = useT()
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
    <Card title={t('sessions.seen')} right={<Badge tone="plain">{bySession.size} session ids</Badge>}>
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
      {read.error !== null && <div style={S.empty}>{t('sessions.logFailed', { error: read.error })}</div>}
      <div style={{ ...S.cardBody, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
        <button type="button" style={S.button} onClick={reload}>
          {t('sessions.rereadLog')}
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
  const t = useT()
  const profile = useValue(host.state.profile)
  const model = useValue(host.state.model)
  const cwd = useValue(host.state.cwd)
  return (
    <Card title={t('host.title')}>
      <div style={S.rows}>
        <Row label="profile" value={profile || '—'} />
        <Row label="model" value={model || '—'} alt />
        <Row label="cwd" value={cwd || '— (detached)'} alt />
        <Row label="viewport" value={`${viewport.width}×${viewport.height}${viewport.narrow ? ' · narrow' : ''}`} alt />
      </div>
    </Card>
  )
}

const TABS = ['graph', 'board', 'agents', 'sessions', 'attention', 'settings'] as const
type Tab = (typeof TABS)[number]

/** The four states this filter offers. `open`, `resolved` and `dismissed` are the backend's own
 *  `ATTENTION_STATES`; `all` is accepted by the read and means "no state clause"
 *  (backend/orchestrator/views.py:284-290). Anything else would make the backend add a gap and quietly
 *  fall back to open, so nothing here sends one. */
const ATTENTION_FILTERS = ['open', 'resolved', 'dismissed', 'all'] as const
type AttentionFilter = (typeof ATTENTION_FILTERS)[number]

/** One item's reply box. It exists only when the backend said this item can be answered — see
 *  `AttentionItem.replyable`, which is a fresh read of the task and its `session_id`
 *  (backend/orchestrator/views.py:341-347), not a property of the item row. */
function AttentionReply({ api, item, onSettled }: {
  api: Api
  item: AttentionItem
  onSettled: () => void
}): JSX.Element {
  const mutation = useMutation()
  const [text, setText] = useState('')
  const [ack, setAck] = useState(false)

  // Drop what was typed only when the reply belongs to a DIFFERENT item. A re-read that moved this same
  // item's state (resolved by another door) must not wipe a refusal this pane just rendered: the outcome is
  // evidence about the send we performed, and it stays until the person moves on or presses Re-read.
  useEffect(() => {
    setText('')
    setAck(false)
    mutation.reset()
  }, [item.id])

  const busy = mutation.outcome.phase === 'running'
  return (
    <div style={{ borderTop: '1px solid rgba(128,128,128,0.2)' }}>
      {mutation.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
      )}
      {mutation.outcome.phase !== 'settled' && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>
            <Field
              label={`reply to item #${item.id} — written as a kanban_comment on task ${item.kanban_task_id ?? '—'}`}
              value={text}
              onChange={setText}
              multiline
            />
          </div>
          <ConfirmControl
            ack={ack}
            onAck={setAck}
            busy={busy}
            disabled={text.trim() === '' ? 'The reply is empty — the backend refuses it and leaves the item open, so nothing is offered.' : null}
            buttonLabel={`Send ${VERB.attentionReply}`}
            onClick={() => {
              void mutation
                .run(
                  () => api.mutate.attentionReply({ attentionId: item.id, text: text.trim() }),
                  `${VERB.attentionReply} #${item.id}`,
                )
                // The list is the truth about whether this item is now resolved; re-read it.
                .then(() => {
                  setAck(false)
                  onSettled()
                })
            }}
          >
            I understand this posts the text above as a comment on Kanban task{' '}
            {item.kanban_task_id ?? '—'} and marks attention item #{item.id} resolved. The host — not this
            plugin — decides which worker reads that comment, and the author identity on it is the host’s.
          </ConfirmControl>
        </>
      )}
    </div>
  )
}

/** § 12 Needs Attention centre: what is stuck, what was observed, what has been tried, and — only where a
 *  task can actually receive it — an answer that goes back to the work.
 *
 *  Two facts decide whether a reply box appears, and both are reads: the item's Kanban task must still be
 *  on the board, and that task must carry a `session_id` (views.py:341-347). Where either is false the pane
 *  shows the backend's own reason instead of a box, because an answer that posts into nowhere is worse than
 *  none (§ 12). */
function AttentionView({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element {
  const t = useT()
  const [stateFilter, setStateFilter] = useState<AttentionFilter>('open')
  // Filtered by the displayed workflow so this pane cannot answer an item beside a graph of another one.
  const [attention, reload] = useResource(
    () => api.attention({ state: stateFilter, limit: 60, ...(workflowId === null ? {} : { workflowId }) }),
    [stateFilter, workflowId],
  )
  const payload = attention.data
  const totals = payload?.totals ?? null

  return (
    <>
      <Card
        title={t('attention.title')}
        right={
          <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
            {totals !== null && (
              <Badge tone={(totals.open ?? 0) > 0 ? 'stale' : 'plain'}>
                {t('attention.totals', {
                  open: totals.open ?? 0,
                  resolved: totals.resolved ?? 0,
                  dismissed: totals.dismissed ?? 0,
                })}
              </Badge>
            )}
            <Badge tone="plain">{payload?.read_at ?? t('attention.readUnknown')}</Badge>
            <button type="button" style={S.button} onClick={reload}>
              {t('attention.reread')}
            </button>
          </span>
        }
      >
        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', ...S.cardBody }}>
          {ATTENTION_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              style={{ ...S.tab, ...(f === stateFilter ? S.tabOn : undefined) }}
              onClick={() => setStateFilter(f)}
            >
              {/* Counts come from `totals`, never from the length of a page: the page is capped at 60. */}
              {f}
              {f !== 'all' && totals !== null ? ` (${totals[f] ?? 0})` : ''}
            </button>
          ))}
        </div>
        <ReadState read={attention} label={t('readState.attention')} />
        {payload?.controls.note && (
          <div style={{ ...S.empty, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
            {payload.controls.note}
          </div>
        )}
      </Card>

      {(payload?.items ?? []).map((item) => (
        <Card
          key={item.id}
          title={`#${item.id} · ${item.cause_class}`}
          right={<Badge tone={item.state === 'open' ? 'stale' : 'plain'}>{item.state}</Badge>}
        >
          <div style={S.rows}>
            <Row label="workflow" value={`${item.workflow_title ?? item.workflow_id} · board ${item.workflow_board ?? '—'} · status ${item.workflow_status ?? '—'}`} alt />
            <Row label="node / task" value={`${item.node_id ?? '—'} / ${item.kanban_task_id ?? '—'}`} alt />
            <Row label="problem" value={item.problem} alt />
            <Row label="observed cause" value={item.observed_cause || '— (nothing observed was recorded)'} alt />
            <Row label="tried" value={item.tried.length === 0 ? '— (nothing recorded)' : item.tried.join(' · ')} alt />
            <Row label="options" value={item.options.length === 0 ? '— (none offered)' : item.options.join(' · ')} alt />
            <Row label="recommendation" value={item.recommendation || '—'} alt />
            <Row label="mode context" value={item.mode_context || '—'} alt />
            <Row label="created" value={item.created_at} alt />
            {/* `task_now` is a raw Kanban task row (Record<string, unknown>), so every field goes through
                cellText: an unexpected shape renders as text instead of crashing React. */}
            {item.task_now !== null && (
              <Row label="task now" value={`status ${cellText(item.task_now.status)} · session ${cellText(item.task_now.session_id)}`} alt />
            )}
          </div>

          {/* The three reply-availability cases, each with the backend's own words. */}
          {item.task_missing ? (
            <div style={{ ...S.empty, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
              the Kanban task this item pointed at is gone — {item.routing_note}
            </div>
          ) : !item.replyable ? (
            <div style={{ ...S.empty, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
              No reply box: {item.routing_note}
            </div>
          ) : item.state !== 'open' ? (
            <div style={{ ...S.empty, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
              This item is {item.state}, so it is not offered a reply — the state filter shows it for history.
            </div>
          ) : (
            <AttentionReply api={api} item={item} onSettled={reload} />
          )}
        </Card>
      ))}

      {payload !== null && payload.items.length === 0 && (
        <div style={S.empty}>
          {t(stateFilter === 'all' ? 'attention.none' : 'attention.noneFiltered', {
            filter: stateFilter,
            workflow: workflowId ?? t('attention.anyWorkflow'),
          })}
        </div>
      )}

      {payload !== null && (
        <Card title={t('attention.limits')}>
          <Gaps gaps={payload.gaps} cap={12} />
          {payload.gaps.length === 0 && <div style={S.empty}>{t('gaps.none')}</div>}
          <Row label="pause means" value={payload.controls.paused_means ?? PAUSE_SCOPE_FALLBACK} alt />
          <Row label="reply door" value={(payload.items[0]?.reply_door ?? []).join(' · ') || '—'} alt />
        </Card>
      )}
    </>
  )
}

function OrchestratorPage({ ctx }: { ctx: PluginContext }): JSX.Element {
  const api = useMemo(() => makeApi(ctx), [ctx])
  const t = useT()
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
  const skew = versionSkew(LOCAL_PLUGIN_VERSION, serving)

  // The workflow the header's pause control acts on, taken from the same /status read that renders its
  // status. `effectiveId` alone is not enough: after a write the list re-reads and this lookup follows it,
  // which is exactly why the badge can show a RE-READ status instead of the clicked one.
  const selectedWorkflow = workflows.find((w) => w.workflow_id === effectiveId) ?? null

  // The scope sentence comes from the backend when that read is available (attention.controls.paused_means,
  // views.py:358). It is read here rather than hardcoded so the header cannot drift from policy.PAUSE_SCOPE;
  // the fallback below is the identical string and exists only for the case where this pane has not loaded
  // /attention yet — pause is offered from /status, which does not carry it.
  const [pauseScopeRead] = useResource(() => api.attention({ state: 'open', limit: 1 }), [])
  const pausedMeans = pauseScopeRead.data?.controls.paused_means ?? PAUSE_SCOPE_FALLBACK

  return (
    <div style={S.page}>
      <div style={S.head}>
        <span style={S.title}>{t('pane.title')}</span>
        <span style={S.version}>
          {LOCAL_PLUGIN_ID} · pane v{LOCAL_PLUGIN_VERSION} · api v{serving ?? 'unknown'}
        </span>
        <Badge tone={mismatch ? 'stale' : health.error ? 'error' : 'live'}>
          {health.error
            ? t('badge.backend.unreachable')
            : mismatch
              ? t('badge.backend.mismatch')
              : t('badge.backend.ok')}
        </Badge>
        <Badge tone={log.tone}>{log.detail}</Badge>
        <button type="button" style={S.button} onClick={() => { reloadStatus(); reloadHealth() }}>
          {t('pane.reload')}
        </button>
      </div>

      {/* The control-plane pause, next to the workflow badges it belongs to (§ 9). It sits in its own row
          because it carries a scope sentence, and that sentence must not be squeezed next to a badge. */}
      <div style={{ ...S.head, alignItems: 'flex-start', margin: '0.5rem 0 0' }}>
        <PauseControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} pausedMeans={pausedMeans} />
        <PolicyControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} />
        <CompleteControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} />
      </div>

      {skew !== null && (
        <div role="status" style={{ ...S.card, marginTop: '0.5rem' }}>
          <div style={S.cardBody}>
            {skew.behind === 'backend'
              ? t('skew.backendBehind', { pane: skew.pane, backend: skew.backend })
              : t('skew.paneBehind', { pane: skew.pane, backend: skew.backend })}
          </div>
        </div>
      )}

      {/* The filing system sits above the panes: a project is what the person manages, so it must be
          reachable from every tab rather than from one of them. */}
      <div style={{ margin: '0.75rem 0' }}>
        <ProjectBar
          api={api}
          workflows={workflows}
          refreshKey={log.cursor}
          onOpenWorkflow={(id) => {
            // "Show plan" goes to the graph with that plan selected: the same state the workflow list sets.
            setWorkflowId(id)
            setNode(null)
            setTab('graph')
          }}
        />
      </div>

      <p style={S.note}>
        Control centre with four deliberate writes. It reads our own workflow database and event log, the
        Kanban board through a read-only connection, and the host’s profile list — and it can create the
        Kanban task for one node, hand work over to a bound task (comment, link, review, unblock), answer a
        Needs Attention item on the task that raised it, and pause or resume this plugin’s own next step.
        Nothing else: no apply of a revision, no dispatch and no nudge exist here (§ 17), and every one of
        the four needs a ticked acknowledgement that says what it does. Sessions come from the host’s own
        gateway calls, the board from a read-only connection, the graph from our event log — polled by
        cursor, plus one host push event for the session roster, and the badges above say which is which.
      </p>

      <div style={S.tabs}>
        {TABS.map((t2) => (
          <button
            key={t2}
            type="button"
            style={{ ...S.tab, ...(t2 === tab ? S.tabOn : undefined) }}
            onClick={() => setTab(t2)}
          >
            {t2 === 'graph'
              ? t('tab.graph')
              : t2 === 'board'
                ? t('tab.board')
                : t2 === 'agents'
                  ? t('tab.agents')
                  : t2 === 'attention'
                    ? t('tab.attention', { count: status.data?.attention_totals.open ?? 0 })
                    : t2 === 'settings'
                      ? t('tab.settings')
                      : t('tab.sessions')}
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
              reloadStatus={reloadStatus}
            />
          )}
          {tab === 'board' && <BoardPane api={api} reloadStatus={reloadStatus} />}
          {tab === 'agents' && <AgentsPane api={api} />}
          {tab === 'sessions' && (
            <>
              <HostSessionsCards />
              <SessionPane api={api} workflowId={effectiveId} />
            </>
          )}
          {tab === 'attention' && <AttentionView api={api} workflowId={effectiveId} />}
          {tab === 'settings' && <SettingsPane api={api} />}
        </div>
        <div>
          {tab === 'graph' && (
            <Inspector
              api={api}
              workflowId={effectiveId}
              nodeId={effectiveNode}
              onSelectNode={selectNode}
              reloadStatus={reloadStatus}
            />
          )}
          {/* The fixed host-state panel fills the right column on every tab that has no inspector. */}
          {tab !== 'graph' && <HostStateCard viewport={viewport} />}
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
    // Locale bundles, handed over once. Registration is not selection: the host resolves these against
    // the language the user chose for Hermes Desktop, and every component reads through
    // `usePluginI18n(PLUGIN_ID)`. Guarded because an older host may not expose the door — the pane then
    // renders English, which is the host's own fallback, instead of failing to load.
    if (ctx.i18n && typeof ctx.i18n.register === 'function') {
      ctx.i18n.register(pluginLocaleBundles())
    }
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
