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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Badge as HostBadge,
  Button,
  Checkbox,
  host,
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
  useValue,
  type HermesPlugin,
  type PluginContext,
  type ReadableAtom,
} from '@hermes/plugin-sdk'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import type { JSX } from 'react/jsx-runtime'
import { GraphCanvas, type GraphDoc as CanvasGraph, type NodeActivity, type ProjectionRow as CanvasProjection, stateColor, type GraphDirection } from './graph'
import { EMPTY_RESOURCE, latestOnly, resourceStart, scopeKey, type LatestOnly, type ResourceState } from './hooks/latest'
import { interpolate, pluginLocaleBundles, translate, type Translate } from './i18n'
import { VERSION } from './version'
import { parseGraphText } from './payloads'
import { agentState, runPlanning, type PlanRunResult } from './planRun'
import { versionSkew } from './versionSkew'
import { cardStep, stepLabel, workerLine, type RunNow, type TrailStep } from './worker'
import { zoomStep, type CanvasZoom } from './zoom'
import { decide, deliver, inQuietHours, markKey, nextDelaySeconds } from './notify'
import { choosableProfiles, probeFromAnswer, probeFromError, type ProfileProbe, requestStartFlow, takeStartFlow } from './orchestrator'
import { SIDE_BOUNDS, clampSides, matchesProject, readSides, sameSetting, toggleAgent, type SettingValue, type StudioSides } from './studio'
import { exportFileName, readExport, type ExportPreview } from './transfer'
import { replayFrames, replayStates, withBoardRuns, type ReplayEvent } from './replay'
import { firstSteps, type FirstStep } from './onboarding'
import { boardTimes, formatDuration, planRows as listRows, stateCounts, type StepTimes } from './listview'
import { boardCounts, metrics, planRows, studioColumns, type BoardCounts, type Bucket, type PlanRow, type StudioColumns, type StudioGraph, type StudioProjection } from './studio'
import { C, FONT, RADIUS } from './theme'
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
  acting,
  bindChoiceStorage,
  inScopedSequence,
  isNotInstalledHere,
  orchestratorChoice,
  scopedHost,
  type AgentsPayload,
  type Api,
  type AttentionItem,
  type AttentionPayload,
  type BindingRow,
  type DetailPayload,
  type BoardPayload,
  type EventRow,
  type Finding,
  type GraphDoc,
  type GraphEdge,
  type GraphNode,
  type MutationResult,
  type ProjectionRow,
  type ProjectRow,
  type DryRunPayload,
  type SettingRow,
  type StatusPayload,
  type ValidateReport,
  type WorkflowSummary,
  type VerificationItem,
  pluginStorage,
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
/** Storage key of the studio's side-column widths (app-wide, like the orchestrator choice). */
const SIDES_KEY = 'studioSides'
/** The canvas direction (`GraphDirection`), kept for the app in plugin storage. */
const DIRECTION_KEY = 'graphDirection'

/** Poll cadence for the event log. Deliberately not "as fast as possible": the log is the truth and
 *  a stale cursor is harmless, while an eager loop is gateway traffic (§ 15 concurrency notes). */
const POLL_MS = 5000

/** Rows of the log we keep in memory. The log itself is append-only and unbounded; this is a window,
 *  and the footer says so instead of implying we rendered the whole history. */
const LOG_WINDOW = 200
// ----------------------------------------------------------------------------------------------

/** The separator every list row and card section uses: the theme's faint stroke. */
const LINE = `1px solid ${C.strokeFaint}`

/** Layout only. Every colour, type face and radius comes from theme.ts (Hermes' own theme variables), and
 *  controls are the host's components, so the pane follows the app's theme, light/dark mode and accent. */
const S = {
  page: { padding: '1rem 1.25rem 2rem', fontSize: 13, lineHeight: 1.5, color: C.text } as const,
  head: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' } as const,
  title: { fontSize: 17, fontWeight: 600, color: C.text } as const,
  version: { fontFamily: FONT.mono, fontSize: 12, color: C.textMuted } as const,
  // Background and border colour come from the host's own `desktop-input-chrome` class (the class its Input and
  // Select use), which follows the theme; `--ui-bg-input` alone stays light in dark mode.
  select: {
    font: 'inherit', fontSize: 12, padding: '0.25rem 0.5rem', borderRadius: RADIUS.sm, maxWidth: '100%',
    borderWidth: 1, borderStyle: 'solid', color: C.text,
  } as const,
  note: { margin: '0.6rem 0 1rem', color: C.textSecondary, maxWidth: '78ch' } as const,
  cols: { display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) minmax(260px, 340px)', gap: '1rem', alignItems: 'start' } as const,
  colsNarrow: { gridTemplateColumns: '1fr' } as const,
  card: {
    border: `1px solid ${C.stroke}`, borderRadius: RADIUS.lg, overflow: 'hidden', marginBottom: '0.9rem',
    background: C.card,
  } as const,
  cardHead: {
    display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center',
    padding: '0.4rem 0.65rem', borderBottom: LINE, color: C.textMuted,
    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em',
  } as const,
  cardBody: { padding: '0.5rem 0.65rem' } as const,
  rows: { display: 'grid' } as const,
  row: { display: 'grid', gridTemplateColumns: 'minmax(110px, 34%) 1fr', gap: '0.6rem', padding: '0.28rem 0.65rem' } as const,
  rowAlt: { borderTop: LINE } as const,
  label: { color: C.textMuted } as const,
  mono: { fontFamily: FONT.mono, wordBreak: 'break-word' } as const,
  pick: {
    display: 'block', width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer', color: C.text,
    padding: '0.35rem 0.65rem', border: 'none', background: 'transparent',
  } as const,
  pickOn: { fontWeight: 600, background: C.subtle, boxShadow: `inset 2px 0 0 ${C.primary}` } as const,
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } as const,
  th: { textAlign: 'left', fontWeight: 600, color: C.textMuted, padding: '0.25rem 0.4rem', fontSize: 11 } as const,
  td: { padding: '0.25rem 0.4rem', borderTop: LINE, verticalAlign: 'top' } as const,
  gaps: { margin: 0, paddingLeft: '1.1rem', color: C.textSecondary } as const,
  empty: { padding: '0.6rem', color: C.textMuted } as const,
  subhead: {
    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: C.textMuted,
  } as const,
  chip: {
    display: 'inline-block', fontFamily: FONT.mono, fontSize: 11, padding: '0 0.3rem', background: C.subtle,
    border: `1px solid ${C.stroke}`, borderRadius: RADIUS.sm, marginRight: '0.25rem',
  } as const,
} as const

type Tone = 'live' | 'stale' | 'error' | 'plain' | 'accent'

/** The host's own badge, so a status reads exactly like a status anywhere else in Hermes. */
const BADGE_VARIANT = { live: 'success', stale: 'warn', error: 'destructive', plain: 'muted', accent: 'default' } as const

function Badge({ tone, title, children }: { tone: Tone; title?: string; children: React.ReactNode }): JSX.Element {
  return <HostBadge variant={BADGE_VARIANT[tone]} title={title}>{children}</HostBadge>
}

/** What the node's worker is doing, from the board's record of the card's current run (`worker.ts`), and the
 *  way into its session. Opening is a person's click only: it reads nothing until then, and the session lives in
 *  the profile that runs the card, so that profile is named to the host. */
/** How often a selected node's running worker is asked for its recent tool calls. */
const TRAIL_POLL_MS = 3000

/** The recent tool calls of a running worker, by name: read from OUR backend (`GET /worker-trail`, which reads the
 *  worker profile's session store read-only), every few seconds while this hook is mounted — it is mounted only in
 *  the inspector, for the selected node — and only while the attempt runs. No host session is touched. */
function useWorkerTrail(api: Api, run: RunNow | null, taskId: string | null, board: string | null):
  { steps: TrailStep[]; error: string | null; live: boolean } {
  const live = !!run && run.status === 'running' && !!taskId
  const key = live ? `${board ?? ''}\u0000${taskId}\u0000${run?.run_id ?? ''}` : null
  const [steps, setSteps] = useState<TrailStep[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setSteps([])
    setError(null)
    if (!key || !taskId) return undefined
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const tick = async (): Promise<void> => {
      try {
        const answer = await api.workerTrail({ taskId, board })
        if (stopped) return
        setSteps(answer.steps)
        setError(answer.steps.length === 0 && answer.gaps.length > 0 ? answer.gaps[0]! : null)
        if (!answer.running) return
      } catch (failure) {
        if (!stopped) setError(failure instanceof Error ? failure.message : String(failure))
        return
      }
      if (!stopped) timer = setTimeout(() => { void tick() }, TRAIL_POLL_MS)
    }
    void tick()
    return () => {
      stopped = true
      if (timer !== null) clearTimeout(timer)
    }
  }, [key])
  return { steps, error, live }
}

function WorkerRunRow({ api, run, taskId, board }: {
  api: Api; run: RunNow | null; taskId: string | null; board: string | null
}): JSX.Element | null {
  const t = useT()
  const [openError, setOpenError] = useState<string | null>(null)
  const { steps, error: trailError, live } = useWorkerTrail(api, run, taskId, board)
  const line = workerLine(run)
  if (!line || !run) return null
  // The host's badge does not wrap, which is right for a state word: so the state is the badge and the
  // sentence beside it wraps inside the inspector's column instead of running past its edge.
  const kind = line.key.slice('worker.'.length)
  return (
    <div style={{ ...S.row, ...S.rowAlt, alignItems: 'flex-start' }}>
      <span style={S.label}>{t('row.worker')}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
          <Badge tone={line.tone}>{t(`worker.badge.${kind}`)}</Badge>
          <span style={{ ...S.mono, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{t(line.key, line.vars)}</span>
        </div>
        {run.session_id && (
          <div>
            <Button variant="outline" size="xs" type="button"
              title={t('worker.openHint', { profile: run.profile ?? '—' })}
              onClick={() => {
                setOpenError(null)
                host.openSession(run.session_id as string, run.profile ? { profile: run.profile } : {})
                  .catch((error: unknown) => setOpenError(error instanceof Error ? error.message : String(error)))
              }}>
              {t('worker.open')}
            </Button>
          </div>
        )}
        {live && (
          <div data-worker-trail style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', fontSize: 12 }}
            title={t('worker.trail.basis')}>
            {steps.length > 0 ? (
              <>
                {steps.filter((s) => s.running).slice(-1).map((s, i) => (
                  <span key={`now-${i}`} style={S.mono}>{t('worker.trail.now', { name: s.name })}</span>
                ))}
                {steps.some((s) => !s.running) && (
                  <span style={{ ...S.mono, color: C.textMuted, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                    {t('worker.trail.recent', { list: steps.filter((s) => !s.running).slice(-3).reverse()
                      .map((s) => `${s.name} ✓`).join(' · ') })}
                  </span>
                )}
              </>
            ) : trailError !== null ? (
              <span style={{ color: C.textMuted, whiteSpace: 'normal' }}>{t('worker.trail.unreadable', { error: trailError })}</span>
            ) : (
              <span style={{ color: C.textMuted }}>{t('worker.trail.none')}</span>
            )}
          </div>
        )}
        {openError && <span style={{ ...S.mono, color: C.textMuted, whiteSpace: 'normal' }}>{t('agent.openFailed', { error: openError })}</span>}
      </div>
    </div>
  )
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

/** Set by a studio slot: the first card inside fills the slot and scrolls its own body, so its header stays
 *  in view. Cards nested inside that card are ordinary again. */
const FillSlot = createContext(false)

function Card({ title, right, children, flexBody = false }: {
  title: string
  right?: JSX.Element
  children: React.ReactNode
  /** In a filled slot: lay the body out as a column, so one child (the canvas) can take the remaining height. */
  flexBody?: boolean
}): JSX.Element {
  const fill = useContext(FillSlot)
  if (!fill) {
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
  return (
    <div style={{ ...S.card, marginBottom: 0, display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={S.cardHead}>
        <span>{title}</span>
        {right}
      </div>
      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', ...(flexBody ? { display: 'flex', flexDirection: 'column' } : {}) }}>
        <FillSlot.Provider value={false}>{children}</FillSlot.Provider>
      </div>
    </div>
  )
}

/** One studio panel slot: takes `grow` shares of its column's height and hands it to the card inside. */
function Slot({ grow, children }: { grow: number; children: React.ReactNode }): JSX.Element {
  return (
    <div style={{ flex: `${grow} 1 0`, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <FillSlot.Provider value>{children}</FillSlot.Provider>
    </div>
  )
}

/** The three states a read can be in, kept visible. `error` renders its message rather than an
 *  empty table, because an empty table would be a lie about the system being empty. */
type Load<T> = ResourceState<T>

/** One read, kept honest against reordering. `deps` decide when it is read again; `scope` names *which thing* it
 *  reads (the selected workflow, node, board …). Every request takes a ticket (`hooks/latest.ts`): an answer is
 *  applied only while its ticket is the newest, so a slow answer for the workflow the person just left cannot
 *  overwrite the one they now look at; and a change of `scope` drops the old data at once instead of showing it
 *  as the new selection's while that loads. Without `scope`, a re-read keeps the data it has (a poll does not
 *  flicker) and only the ordering guard applies. */
function useResource<T>(load: () => Promise<T>, deps: readonly unknown[], scope: readonly unknown[] = []): [Load<T>, () => void] {
  const [state, setState] = useState<ResourceState<T>>(EMPTY_RESOURCE as ResourceState<T>)
  const gate = useRef<LatestOnly>(latestOnly())
  const scopeNow = scopeKey(scope)
  useEffect(() => () => gate.current.invalidate(), [])

  const run = useCallback(() => {
    const ticket = gate.current.begin()
    setState((s) => resourceStart(s, scopeNow))
    load().then(
      (data) => {
        if (!gate.current.isCurrent(ticket)) return
        const gaps = (data as { gaps?: unknown; honesty?: { gaps?: unknown } }).gaps
        const honest = (data as { honesty?: { gaps?: unknown } }).honesty?.gaps
        setState({
          data,
          loading: false,
          error: null,
          gaps: [...(Array.isArray(gaps) ? gaps : []), ...(Array.isArray(honest) ? honest : [])].map(String),
          at: new Date().toLocaleTimeString(),
          scope: scopeNow,
        })
      },
      (error: unknown) => {
        if (!gate.current.isCurrent(ticket)) return
        const message = error instanceof Error ? error.message : String(error)
        setState({ data: null, loading: false, error: message, gaps: error instanceof ReadFailure ? error.gaps : [], at: null,
          scope: scopeNow })
      },
    )
    // `load` is rebuilt by the caller alongside `deps`, which is what actually gates this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, scopeNow])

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
  // The ticket of the read in flight (0: none). Per request, not a flag: when the workflow changes, a read for the
  // old one may still be out — its answer is dropped (its ticket is no longer current), it may not clear the new
  // read's slot, and it may not schedule a second poll loop.
  const inflight = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const gate = useRef<LatestOnly>(latestOnly())
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    gate.current.invalidate()
    inflight.current = 0
    setEvents([])
    setCursor(0)
    return () => {
      alive.current = false
      gate.current.invalidate()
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
      if (!alive.current || inflight.current !== 0) return
      const ticket = gate.current.begin()
      inflight.current = ticket
      try {
        const page = await api.events({ after: cursor, workflowId: workflowId ?? undefined, limit: 50 })
        if (!alive.current || !gate.current.isCurrent(ticket)) return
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
        if (!alive.current || !gate.current.isCurrent(ticket)) return
        setTone('error')
        setDetail(error instanceof Error ? error.message : String(error))
      } finally {
        if (inflight.current === ticket) inflight.current = 0
        if (alive.current && gate.current.isCurrent(ticket)) timer.current = setTimeout(() => void tick(), POLL_MS)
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
/** Each bound node's worker as one short card line (`worker.ts` decides the state, the translator the words).
 *  A later attempt is numbered, so a retry does not read like the first try. */
function nodeActivity(items: readonly VerificationItem[], t: Translate,
  steps: Record<string, TrailStep | null> = {}): Record<string, NodeActivity> {
  const out: Record<string, NodeActivity> = {}
  for (const item of items) {
    const line = workerLine(item.run ?? null)
    if (!line) continue
    const kind = line.key.slice('worker.'.length)
    // A live worker's latest tool call takes the pulse's place on its card line (GET /worker-trail): a fresh call
    // is itself a sign of life, and the line has room for one detail. A stale pulse keeps its own words.
    const step = kind === 'running' ? steps[item.node_id] ?? null : null
    const text = step ? t('worker.node.runningStep', { ...line.vars, step: stepLabel(step) }) : t(`worker.node.${kind}`, line.vars)
    out[item.node_id] = { text: item.run && item.run.attempt > 1 ? `#${item.run.attempt} ${text}` : text,
      tone: line.tone, live: line.tone === 'live' }
  }
  return out
}

/** Every running card's latest tool call, by node: one batched read of `GET /worker-trail` every 3 s while any
 *  node's attempt runs, nothing while none does. */
function useRunningSteps(api: Api, items: readonly VerificationItem[], board: string | null):
  Record<string, TrailStep | null> {
  const running = items.filter((i) => i.run?.status === 'running' && i.kanban_task_id)
  const key = running.map((i) => `${i.node_id}=${i.kanban_task_id}`).sort().join(',')
  const [steps, setSteps] = useState<Record<string, TrailStep | null>>({})
  useEffect(() => {
    setSteps({})
    if (!key) return undefined
    const byTask = new Map(running.map((i) => [String(i.kanban_task_id), i.node_id]))
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const tick = async (): Promise<void> => {
      try {
        const answer = await api.workerTrails({ taskIds: [...byTask.keys()], board })
        if (stopped) return
        const next: Record<string, TrailStep | null> = {}
        for (const [taskId, trail] of Object.entries(answer.trails)) {
          const nodeId = byTask.get(taskId)
          if (nodeId) next[nodeId] = cardStep(trail.steps)
        }
        setSteps(next)
      } catch {
        // The card keeps its board line; the inspector says why a trail is unreadable.
      }
      if (!stopped) timer = setTimeout(() => { void tick() }, TRAIL_POLL_MS)
    }
    void tick()
    return () => {
      stopped = true
      if (timer !== null) clearTimeout(timer)
    }
  }, [key, board])
  return steps
}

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

/** The canvas badge: what the board says about this workflow's own cards (`studio.boardCounts`). */
function boardBadge(read: BoardCounts, loaded: boolean, t: (key: string, vars?: Record<string, string | number>) => string): { tone: Tone; text: string } {
  if (read.bound === 0) return { tone: 'plain', text: t('graph.noBoundTasks') }
  if (!loaded || read.unread) return { tone: 'plain', text: t('graph.boardUnknown') }
  if (read.missing > 0) return { tone: 'stale', text: t('graph.boardMissing', { missing: read.missing, bound: read.bound }) }
  const c = read.counts
  const done = c.done ?? 0
  const risky = (c.blocked ?? 0) + (c.failed ?? 0)
  return {
    tone: risky > 0 ? 'stale' : done === read.found ? 'live' : 'plain',
    text: t('graph.boardCards', { done, total: read.found, running: c.running ?? 0, blocked: risky }),
  }
}

function Gaps({ gaps, cap = 6 }: { gaps: string[]; cap?: number }): JSX.Element | null {
  const t = useT()
  if (gaps.length === 0) return null
  const shown = gaps.slice(0, cap)
  return (
    <div style={{ ...S.cardBody, borderTop: LINE }}>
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
  const t = useT()
  if (findings.length === 0) return null
  return (
    <table style={S.table}>
      <thead>
        <tr>
          <th style={S.th}>{t('col.rule')}</th>
          <th style={S.th}>{t('col.node')}</th>
          <th style={S.th}>{t('col.finding')}</th>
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
  // A successful answer opens folded: its sentence and the ids it wrote, the engine's full report (policy,
  // requirements, Kanban writes, gaps) one click away. A refusal opens unfolded — there the report is what to
  // do next. Folding hides nothing that is not one click away, and rewords nothing.
  const [open, setOpen] = useState(false)
  if (outcome.phase === 'idle') return null
  if (outcome.phase === 'running') {
    // Unknown-outcome state (§ 15): the request is out there and we refuse to imply anything about it.
    return <div style={S.empty}>{t('call.sent', { label: outcome.label ?? t('call.theRequest') })}</div>
  }
  if (outcome.transportError !== null) {
    return (
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Row label={t('row.transport')} value={outcome.transportError} />
        <div style={{ ...S.empty, padding: '0.3rem 0 0' }}>
          {t('call.noReply', { handoff: VERB.handoff, create: VERB.createTasks })}
        </div>
      </div>
    )
  }
  const r = outcome.result
  if (r === null) return null
  const ids = effectTaskIds(r.effect)
  const requires = r.policy?.requires ?? []
  const breached = r.policy?.limits_breached ?? []
  const dismissButton = onDismiss && (
    <Button variant="outline" size="sm" type="button" onClick={onDismiss}>
      {t('call.dismiss')}
    </Button>
  )
  if (r.ok && !open) {
    return (
      <div style={{ borderTop: LINE }} data-outcome="folded">
        <div style={{ ...S.cardBody, display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <Badge tone="live">{t('call.written')}</Badge>
          <span title={r.reason} style={{ flex: 1, minWidth: 0, overflow: 'hidden', display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.4 }}>{r.reason}</span>
        </div>
        <div style={{ ...S.cardBody, paddingTop: 0, display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {ids.length > 0 && <span style={{ ...S.mono, color: C.textMuted }}>{ids.join(', ')}</span>}
          <Button variant="ghost" size="sm" type="button" aria-expanded={false} onClick={() => setOpen(true)}>
            {t('call.details')}
          </Button>
          {dismissButton}
        </div>
      </div>
    )
  }
  return (
    <div style={{ borderTop: LINE }} data-outcome="open">
      <Row label={r.ok ? t('call.written') : t('call.refused')} value={r.reason} />
      {r.policy && (
        <Row
          label={t('row.policy')}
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
              {t('call.limitBreached', { limit: b })}
            </li>
          ))}
        </ul>
      )}
      {ids.length > 0 && <Row label={t('row.tasks')} alt value={ids.join(', ')} />}
      {r.effect?.kanban_writes !== undefined && (
        <Row label={t('row.kanban')} alt value={String(r.effect.kanban_writes)} />
      )}
      {Array.isArray(r.created) && r.created.length > 0 && (
        <table style={{ ...S.table, marginTop: '0.3rem' }}>
          <thead>
            <tr>
              <th style={S.th}>{t('col.node')}</th>
              <th style={S.th}>{t('col.taskCreated')}</th>
              <th style={S.th}>{t('col.assignee')}</th>
              <th style={S.th}>{t('col.status')}</th>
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
      {(onDismiss || r.ok) && (
        <div style={{ ...S.cardBody, display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {r.ok && (
            <Button variant="ghost" size="sm" type="button" aria-expanded onClick={() => setOpen(false)}>
              {t('call.lessDetails')}
            </Button>
          )}
          {dismissButton}
          {onDismiss && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('call.dismissNote')}</span>}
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
  const t = useT()
  const blocked = disabled !== null
  return (
    <div style={{ ...S.cardBody, borderTop: LINE }}>
      <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', cursor: blocked ? 'default' : 'pointer' }}>
        <Checkbox
          checked={ack}
          disabled={blocked || busy}
          onCheckedChange={(next) => onAck(next === true)}
          style={{ marginTop: '0.15rem' }}
        />
        <span>{children}</span>
      </label>
      {blocked && <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>{disabled}</div>}
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.5rem' }}>
        <Button type="button" variant="default" size="sm" disabled={blocked || busy || !ack} onClick={onClick}>
          {busy ? t('confirm.sending') : buttonLabel}
        </Button>
        {!blocked && !ack && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('confirm.tickFirst')}</span>}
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
  return (
    <label style={{ display: 'grid', gap: '0.2rem', marginTop: '0.45rem' }}>
      <span style={S.label}>{label}</span>
      {multiline ? (
        <Textarea size="sm" rows={3} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input size="sm" type="text" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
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
type ProjectAction = 'archive' | 'restore' | 'delete' | 'rename' | 'link' | 'duplicate'

function ProjectBar({ api, workflows, refreshKey, onOpenWorkflow, createAsk = 0 }: {
  api: Api
  workflows: WorkflowSummary[]
  /** Raised from outside to open "New project" (the orchestrator choice, the first-steps card). */
  createAsk?: number
  /** The event-log cursor: a new event (an agent stored a plan, a task moved) re-reads the projects. */
  refreshKey: number
  onOpenWorkflow: (workflowId: string) => void
}): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.projects({ includeArchived: true }), [refreshKey])
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot)
  const [live] = useResource(() => fetchActiveSessions(scopedHost), [pulse])
  /** Global settings, read for one decision: does creating a described project also start planning?
   *  The create sentence changes with it, so the click always says what it will set in motion. */
  const [globals] = useResource(() => api.settings(), [])
  const [autoResult, setAutoResult] = useState<PlanRunResult | 'running' | null>(null)
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const [creating, setCreating] = useState(createAsk > 0)
  useEffect(() => {
    if (createAsk > 0) setCreating(true)
  }, [createAsk])
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [pending, setPending] = useState<{ kind: ProjectAction; id: string; name: string; count: number } | null>(null)
  /** The name typed for a rename. Kept apart from the create form's `name` so switching between them
   *  cannot silently send one target's text to another. */
  const [renameTo, setRenameTo] = useState('')
  /** The plan chosen for a link, from the workflows the page already read — never a typed id. */
  const [linkWorkflow, setLinkWorkflow] = useState('')
  /** The list's search text: filters what is shown, never what is read or written. */
  const [query, setQuery] = useState('')
  /** A picked export file, read locally and checked before anything is sent (transfer.ts). */
  const [importing, setImporting] = useState<{ file: string; preview: ExportPreview } | null>(null)
  const [importName, setImportName] = useState('')
  const fileInput = useRef<HTMLInputElement | null>(null)
  /** What the last export of a project did: saved under a name, or why not. */
  const [exported, setExported] = useState<{ id: string; text: string } | null>(null)
  /** Open one project action's confirmation from a clean slate (the previous answer must not show in its place). */
  const open = (kind: ProjectAction, p: ProjectRow, nameDraft?: string): void => {
    setAck(false)
    mutation.reset()
    setImporting(null)
    if (nameDraft !== undefined) setRenameTo(nameDraft)
    setPending({ kind, id: p.project_id, name: p.name, count: p.workflow_count })
  }
  const exportProject = async (p: ProjectRow): Promise<void> => {
    try {
      const doc = await api.projectExport(p.project_id)
      if (!doc.ok) throw new Error(String(doc.error ?? 'the backend refused the export'))
      const { ok: _ok, ...content } = doc
      const file = exportFileName(p.name, new Date().toISOString())
      const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = file
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setExported({ id: p.project_id, text: t('project.exported', { file }) })
    } catch (error) {
      setExported({ id: p.project_id, text: t('project.exportFailed', { error: error instanceof Error ? error.message : String(error) }) })
    }
  }

  const allRows = read.data?.projects ?? []
  const rows = allRows.filter((p) => matchesProject(p, query))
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
        <span style={{ display: 'inline-flex', gap: '0.4rem' }}>
          <input ref={fileInput} type="file" accept=".json,application/json" style={{ display: 'none' }}
            aria-label={t('project.importPick')}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              void file.text().then((text) => {
                const preview = readExport(text)
                setImporting({ file: file.name, preview })
                setImportName(preview.ok ? preview.name : '')
                setAck(false)
                mutation.reset()
              })
            }} />
          <Button variant="outline" size="sm" type="button" title={t('project.importPick')}
            onClick={() => fileInput.current?.click()}>{t('project.import')}</Button>
          <Button variant="outline" size="sm"
            type="button"
            onClick={() => {
              setCreating(!creating)
              setPending(null)
              mutation.reset()
            }}
          >
            {creating ? t('project.close') : t('project.new')}
          </Button>
        </span>
      }
    >
      {importing !== null && (
        <div data-import-panel style={S.cardBody}>
          {!importing.preview.ok ? (
            <div style={{ color: C.textMuted }}>{t('project.importInvalid', { reason: importing.preview.reason })}</div>
          ) : settled ? (
            <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setImporting(null); afterWrite() }} />
          ) : (
            <>
              <div>{t('project.importPreview', { plans: importing.preview.plans, revisions: importing.preview.revisions, file: importing.file })}</div>
              {/* The rule the backend enforces whatever the file says, in the person's language. */}
              <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.2rem' }}>{t('project.importLeavesOut')}</div>
              <Field label={t('project.name')} value={importName} onChange={setImportName} />
              <ConfirmControl
                ack={ack}
                onAck={setAck}
                disabled={importName.trim() === '' ? t('project.nameRequired') : null}
                busy={busy}
                buttonLabel={t('send.verb', { verb: VERB.projectImport })}
                onClick={() => {
                  const preview = importing.preview
                  if (!preview.ok) return
                  void mutation
                    .run(() => api.mutate.projectImport({ document: preview.document, name: importName.trim() }),
                      `${VERB.projectImport} ${importing.file}`)
                    .then(() => reload())
                }}
              >
                {importing.preview.ok
                  ? t('project.ack.import', { to: importName.trim(), plans: importing.preview.plans })
                  : ''}
              </ConfirmControl>
            </>
          )}
          <div style={{ marginTop: '0.4rem' }}>
            <Button variant="ghost" size="sm" type="button" onClick={() => { setImporting(null); mutation.reset() }}>
              {t('project.importClose')}
            </Button>
          </div>
        </div>
      )}
      {creating && (
        <div style={S.cardBody}>
          <Field label={t('project.name')} value={name} onChange={setName} placeholder={t('project.namePlaceholder')} />
          <Field label={t('project.goal')} value={goal} onChange={setGoal}
            placeholder={t('project.goalPlaceholder')} multiline />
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
              buttonLabel={t('send.verb', { verb: VERB.projectCreate })}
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
                    const out = await inScopedSequence((request) => runPlanning(projectId, {
                      startPlan: (id) => api.mutate.projectPlanStart({ projectId: id }),
                      recordPlan: (input) => api.mutate.projectPlanRecord(input),
                      hostRequest: request,
                    })).catch((error: unknown): PlanRunResult => ({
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

      {allRows.length > 1 && (
        <div style={{ ...S.cardBody, display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 16rem', maxWidth: 420 }}>
            <Input size="sm" type="search" value={query} aria-label={t('project.search')}
              placeholder={t('project.searchPlaceholder')} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {query.trim() !== '' && (
            <span style={{ color: C.textMuted, fontSize: 13 }}>
              {t('project.searchCount', { shown: rows.length, total: allRows.length })}
            </span>
          )}
        </div>
      )}
      {allRows.length === 0 && !creating && <div style={S.empty}>{t('project.none')}</div>}
      {allRows.length > 0 && rows.length === 0 && (
        <div style={S.empty}>{t('project.searchNone', { query: query.trim() })}</div>
      )}

      {rows.map((p) => (
        <div key={p.project_id} style={{ ...S.cardBody, borderTop: LINE }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <strong>{p.name}</strong>
            <Badge tone="plain">{t('project.plans', { count: p.workflow_count })}</Badge>
            <Badge tone={p.status === 'archived' ? 'stale' : 'plain'}>{p.status}</Badge>
            <span style={{ ...S.mono, opacity: 0.6 }}>{p.project_id}</span>
            {/* One button for the less frequent actions: the card keeps its name, its state and Plan & build in
                view, and each action still opens its own confirmation underneath (export is a read). */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" type="button" aria-label={t('project.moreFor', { name: p.name })}>
                  {t('project.more')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem title={t('project.exportHint')} onSelect={() => { void exportProject(p) }}>
                  {t('project.export')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => open('duplicate', p, t('project.copyName', { name: p.name }))}>
                  {t('project.duplicate')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => open('rename', p, p.name)}>{t('project.rename')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { setLinkWorkflow(workflows[0]?.workflow_id ?? ''); open('link', p) }}>
                  {t('project.link')}
                </DropdownMenuItem>
                {p.status === 'archived' ? (
                  <DropdownMenuItem onSelect={() => open('restore', p)}>{t('project.restore')}</DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => open('archive', p)}>{t('project.archive')}</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => open('delete', p)}>{t('project.delete')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {exported !== null && exported.id === p.project_id && (
            <div data-exported style={{ color: C.textMuted, fontSize: 12, marginTop: '0.2rem' }}>{exported.text}</div>
          )}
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
                        <select className="desktop-input-chrome"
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
                  {(pending.kind === 'rename' || pending.kind === 'duplicate') && (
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
                          : (pending.kind === 'rename' || pending.kind === 'duplicate') && renameTo.trim() === ''
                            ? t('project.nameRequired')
                            : pending.kind === 'rename' && renameTo.trim() === pending.name
                              ? t('project.renameSame')
                              : null
                    }
                    busy={busy}
                    buttonLabel={
                      pending.kind === 'archive'
                        ? t('send.verb', { verb: VERB.projectArchive })
                        : pending.kind === 'restore'
                          ? t('send.verb', { verb: VERB.projectRestore })
                          : pending.kind === 'rename'
                            ? t('send.verb', { verb: VERB.projectRename })
                            : pending.kind === 'link'
                              ? t('send.verb', { verb: VERB.projectLink })
                              : pending.kind === 'duplicate'
                                ? t('send.verb', { verb: VERB.projectDuplicate })
                                : t('send.verb', { verb: VERB.projectDelete })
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
                                    : target.kind === 'duplicate'
                                      ? api.mutate.projectDuplicate({ projectId: target.id, name: renameTo.trim() })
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
            style={{ height: 6, borderRadius: 3, background: C.subtle, overflow: 'hidden', maxWidth: 420 }}
          >
            <div style={{ width: `${pct}%`, height: '100%', background: p.stuck > 0 ? C.yellow : C.primary }} />
          </div>
          <div style={{ opacity: 0.85, marginTop: '0.2rem' }}>
            {t('progress.line', { done: p.done, planned: p.planned, active: p.active, waiting: p.waiting,
              stuck: p.stuck, notStarted: p.not_started })}
          </div>
        </>
      )}
      {state !== 'none' && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          <Badge tone={state === 'failed' ? 'error' : state === 'waiting' ? 'stale' : state === 'working' ? 'live' : 'plain'}>
            {state === 'failed'
              ? t('agent.failed', { detail: run?.detail || '—' })
              : t(`agent.${state}`, { session })}
          </Badge>
          {run?.session_id && (
            <Button variant="outline" size="sm"
              type="button"
              onClick={() => {
                setOpenError(null)
                // The session lives in the acting profile; without the profile the host would open it
                // against the window's gateway profile, which never owned it.
                const where = acting()
                host.openSession(run.session_id as string, where.viaGateway ? {} : { profile: where.profile })
                  .catch((error: unknown) =>
                    setOpenError(error instanceof Error ? error.message : String(error)))
              }}
            >
              {t('agent.open')}
            </Button>
          )}
        </div>
      )}
      {openError && <div style={S.empty}>{t('agent.openFailed', { error: openError })}</div>}
      {p !== null && p.workflows.length > 0 && (
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          {p.workflows.map((w) => (
            <Button variant="outline" size="sm" key={w.workflow_id} type="button" onClick={() => onOpenWorkflow(w.workflow_id)}>
              {t('project.showPlan', { title: w.title ?? w.workflow_id, done: w.done, planned: w.planned })}
            </Button>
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
        <Button variant="outline" size="sm"
          type="button"
          disabled={description === ''}
          title={description === '' ? t('plan.needsGoal') : undefined}
          onClick={() => { setArmed(true); setAck(false); setResult(null) }}
        >
          {t('plan.button')}
        </Button>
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
              <Button variant="outline" size="sm" type="button" onClick={() => { setArmed(false); setResult(null) }}>
                {t('project.close')}
              </Button>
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
              void inScopedSequence((request) => runPlanning(project.project_id, {
                startPlan: (projectId) => api.mutate.projectPlanStart({ projectId }),
                recordPlan: (input) => api.mutate.projectPlanRecord(input),
                hostRequest: request,
              }))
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
/** Settings ▸ Diagnostics: a redacted support bundle as a file, and the last problems in plain sight. A read. */
function DiagnosticsCard({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.diagnostics(), [])
  const [saved, setSaved] = useState<string | null>(null)
  // A copy of the database on request: a confirmed click, then the card reads its backups again.
  const [backingUp, setBackingUp] = useState(false)
  const [backupAck, setBackupAck] = useState(false)
  const backup = useMutation()
  const data = read.data
  const save = (): void => {
    if (!data) return
    const file = `orchestrator-diagnostics.${data.generated_at.slice(0, 19).replace(/[:T]/g, '-')}.json`
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = file
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    setSaved(file)
  }
  const problems = data?.recent_problems ?? []
  const summary = data?.probe_summary ?? null
  return (
    <Card title={t('diag.title')} right={
      <span style={{ display: 'inline-flex', gap: '0.4rem' }}>
        <Button variant="ghost" size="sm" type="button" onClick={() => { setSaved(null); reload() }}>{t('pane.reload')}</Button>
        <Button variant="outline" size="sm" type="button" disabled={!data} title={data ? t('diag.saveHint') : t('diag.loading')}
          onClick={save}>{t('diag.save')}</Button>
        <Button variant={backingUp ? 'secondary' : 'outline'} size="sm" type="button" title={t('backup.hint')}
          onClick={() => { setBackingUp(!backingUp); setBackupAck(false); backup.reset() }}>{t('backup.button')}</Button>
      </span>
    }>
      {data === null ? <ReadState read={read} label={t('diag.title')} /> : (
        <div data-diagnostics style={S.cardBody}>
          <div style={{ color: C.textMuted }}>{t('diag.what')}</div>
          <div style={{ marginTop: '0.35rem' }}>
            {t('diag.versions', { plugin: String(data.versions.plugin ?? '?'), schema: String(data.versions.schema ?? '?'),
              hermes: String(data.versions.hermes ?? '?') })}
            {' · '}
            {t('diag.size', { mb: data.data.database_bytes === null ? '?' : (data.data.database_bytes / 1_048_576).toFixed(1),
              dir: data.data.directory })}
            {summary && <>{' · '}{t('diag.probes', { ok: summary.ok ?? 0, other: (summary.degraded ?? 0) + (summary.missing ?? 0) + (summary.unknown ?? 0) })}</>}
          </div>
          <div style={{ marginTop: '0.35rem' }}>
            {(data.data.migration_backups ?? []).length === 0
              ? t('diag.noBackups')
              : t('diag.backups', { count: (data.data.migration_backups ?? []).length,
                newest: (data.data.migration_backups ?? [])[(data.data.migration_backups ?? []).length - 1]!.file })}
          </div>
          <div style={{ marginTop: '0.35rem' }}>
            {problems.length === 0 ? t('diag.noProblems') : t('diag.problems', { count: problems.length })}
          </div>
          {problems.slice(0, 5).map((p) => (
            <div key={p.event} style={{ ...S.mono, fontSize: 11, color: C.textMuted, marginTop: '0.15rem' }}>
              {p.at.slice(0, 19).replace('T', ' ')} · {p.type} · {p.reason}
            </div>
          ))}
          {saved && <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.35rem' }}>{t('diag.saved', { file: saved })}</div>}
          {backingUp && (
            <div data-backup style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: LINE }}>
              {backup.outcome.phase === 'settled'
                ? <MutationOutcomeView outcome={backup.outcome} onDismiss={() => { backup.reset(); setBackingUp(false); setBackupAck(false) }} />
                : (
                  <ConfirmControl ack={backupAck} onAck={setBackupAck} disabled={null} busy={backup.outcome.phase === 'running'}
                    buttonLabel={t('send.verb', { verb: VERB.backupNow })}
                    onClick={() => { void backup.run(() => api.mutate.backupNow(), VERB.backupNow).then(() => reload()) }}>
                    {t('backup.ack', { dir: data.data.directory })}
                  </ConfirmControl>
                )}
            </div>
          )}
          <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.35rem' }}>{t('diag.note')}</div>
        </div>
      )}
    </Card>
  )
}

function SettingsPane({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [scope, setScope] = useState<string | null>(null)
  const [projects] = useResource(() => api.projects(), [])
  const [read, reload] = useResource(() => api.settings({ projectId: scope }), [scope], [scope])
  const mutation = useMutation()
  const [editing, setEditing] = useState<{ key: string; reset: boolean } | null>(null)
  const [draft, setDraft] = useState<SettingValue>('')
  const [ack, setAck] = useState(false)
  // The bots Hermes has, for the allowed-agents choice (the same read as the Agents tab).
  const [agentsRead] = useResource(() => api.agents(), [])
  const agentNames = (agentsRead.data?.agents ?? []).map((a) => a.name)

  useEffect(() => {
    setEditing(null)
    setAck(false)
    mutation.reset()
  }, [scope])

  const projectRows = projects.data?.projects ?? []
  const scopeName = scope === null
    ? t('settings.scope.global')
    : t('settings.scope.project', { name: projectRows.find((p) => p.project_id === scope)?.name ?? scope })
  const show = (row: SettingRow, v: SettingValue): string =>
    Array.isArray(v)
      ? (v.length === 0 ? t('settings.agents.all') : v.join(', '))
      : row.kind === 'bool'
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
          <select className="desktop-input-chrome"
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
        const tooLong = (row.kind === 'text' || row.kind === 'roles') && typeof draft === 'string' && draft.length > row.max_len
        return (
          <div key={row.key} style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <strong>{label}</strong>
              <Badge tone={row.source === 'default' ? 'plain' : 'accent'}>
                {t('settings.current', { value: show(row, row.value), source: sourceLabel(row.source) })}
              </Badge>
              <Button variant="outline" size="sm"
                type="button"
                disabled={busy}
                onClick={() => {
                  mutation.reset()
                  setAck(false)
                  setDraft(Array.isArray(row.value) ? [...row.value] : row.value)
                  setEditing({ key: row.key, reset: false })
                }}
              >
                {t('settings.change')}
              </Button>
              {row.source === ownSource && (
                <Button variant="outline" size="sm"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    mutation.reset()
                    setAck(false)
                    setEditing({ key: row.key, reset: true })
                  }}
                >
                  {t('settings.reset', { fallback: fallback === undefined ? t('settings.source.global') : show(row, fallback) })}
                </Button>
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
                      <select className="desktop-input-chrome" aria-label={label} style={S.select} value={String(draft)} disabled={busy}
                        onChange={(e) => { setDraft(e.target.value); setAck(false) }}>
                        {row.choices.map((c) => <option key={c} value={c}>{t(`settings.choice.${c}`)}</option>)}
                      </select>
                    )}
                    {!editing.reset && row.kind === 'bool' && (
                      <select className="desktop-input-chrome" aria-label={label} style={S.select} value={draft ? 'on' : 'off'} disabled={busy}
                        onChange={(e) => { setDraft(e.target.value === 'on'); setAck(false) }}>
                        <option value="on">{t('settings.on')}</option>
                        <option value="off">{t('settings.off')}</option>
                      </select>
                    )}
                    {!editing.reset && row.kind === 'agents' && Array.isArray(draft) && (
                      <div role="group" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', margin: '0.3rem 0' }}>
                        <div style={{ color: C.textMuted, fontSize: 12 }}>{t('settings.agents.hint')}</div>
                        {[...agentNames, ...draft.filter((n) => !agentNames.includes(n))].map((name) => (
                          <label key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Checkbox checked={draft.includes(name)} disabled={busy} aria-label={t('settings.agents.one', { name })}
                              onCheckedChange={(next) => { setDraft(toggleAgent(draft, name, next === true, agentNames)); setAck(false) }} />
                            <span style={S.mono}>{name}</span>
                            {!agentNames.includes(name) && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('settings.agents.unknown')}</span>}
                          </label>
                        ))}
                        {agentNames.length === 0 && draft.length === 0 && (
                          <div style={{ color: C.textMuted }}>{t('settings.agents.noneRead')}</div>
                        )}
                      </div>
                    )}
                    {!editing.reset && row.kind === 'hours' && (
                      <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v.trim()); setAck(false) }}
                        placeholder="22:00-07:00" />
                    )}
                    {!editing.reset && (row.kind === 'text' || row.kind === 'roles') && (
                      <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v); setAck(false) }} multiline
                        placeholder={row.kind === 'roles' ? t('settings.rolesPlaceholder') : undefined} />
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
                            : sameSetting(draft, row.value)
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
/** The confirmation for deleting one of your own templates. */
function DeleteTemplate({ name, busy, onDelete }: { name: string; busy: boolean; onDelete: () => void }): JSX.Element {
  const t = useT()
  const [ack, setAck] = useState(false)
  return (
    <ConfirmControl ack={ack} onAck={setAck} disabled={null} busy={busy}
      buttonLabel={t('send.verb', { verb: VERB.templateDelete })} onClick={onDelete}>
      {t('template.ack.delete', { name })}
    </ConfirmControl>
  )
}

/** Save the selected plan's current graph as a template file. */
function SaveTemplateControl({ api, workflow }: { api: Api; workflow: { workflow_id: string; title?: string | null; key?: string | null } | null }): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const [name, setName] = useState(workflow?.title || workflow?.key || '')
  const [description, setDescription] = useState('')
  if (!workflow) return <div style={S.empty}>{t('action.needsWorkflow')}</div>
  if (mutation.outcome.phase === 'settled') return <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAck(false) }} />
  return (
    <>
      <div style={{ color: C.textMuted, marginBottom: '0.3rem' }}>{t('template.saveWhat')}</div>
      <Field label={t('template.name')} value={name} onChange={(v) => { setName(v); setAck(false) }} />
      <Field label={t('template.description')} value={description} onChange={setDescription} />
      <ConfirmControl ack={ack} onAck={setAck} busy={mutation.outcome.phase === 'running'}
        disabled={name.trim() === '' ? t('template.nameRequired') : null}
        buttonLabel={t('send.verb', { verb: VERB.templateSave })}
        onClick={() => { void mutation.run(() => api.mutate.templateSave({ workflowId: workflow.workflow_id, name, description }), `${VERB.templateSave} ${name.trim()}`) }}>
        {t('template.ack.save', { name: name.trim() })}
      </ConfirmControl>
    </>
  )
}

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
  // Templates fill this form; nothing is stored until it is sent.
  const [templates, reloadTemplates] = useResource(() => api.templates(), [])
  const [picked, setPicked] = useState('')
  // Key and title follow the chosen template until the person types either one.
  const [ownKey, setOwnKey] = useState(false)
  const [ownTitle, setOwnTitle] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const removal = useMutation()
  const chosen = (templates.data?.templates ?? []).find((tpl) => tpl.id === picked) ?? null

  const busy = mutation.outcome.phase === 'running'
  const settled = mutation.outcome.phase === 'settled'
  const trimmedKey = key.trim()

  return (
    <div style={S.cardBody}>
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
        <span>{t('template.pick')}</span>
        <select className="desktop-input-chrome" aria-label={t('template.pick')} style={S.select} value={picked}
          onChange={(e) => {
            const tpl = (templates.data?.templates ?? []).find((x) => x.id === e.target.value) ?? null
            setPicked(e.target.value)
            setDeleting(false)
            removal.reset()
            if (tpl) {
              setText(JSON.stringify(tpl.graph, null, 2))
              if (!ownTitle) setTitle(tpl.name)
              if (!ownKey) setKey(tpl.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
              setAck(false)
            }
          }}>
          <option value="">{t('template.none')}</option>
          {(templates.data?.templates ?? []).map((tpl) => (
            <option key={tpl.id} value={tpl.id}>{tpl.builtin ? t('template.builtin', { name: tpl.name }) : tpl.name}</option>
          ))}
        </select>
        {chosen && !chosen.builtin && (
          <Button variant="ghost" size="xs" type="button" onClick={() => { setDeleting(!deleting); removal.reset() }}>
            {t('template.delete')}
          </Button>
        )}
      </label>
      {chosen && <div style={{ color: C.textMuted, fontSize: 12, marginBottom: '0.3rem' }}>{chosen.description || t('template.noDescription')}</div>}
      {deleting && chosen && !chosen.builtin && (
        removal.outcome.phase === 'settled'
          ? <MutationOutcomeView outcome={removal.outcome} onDismiss={() => { removal.reset(); setDeleting(false); setPicked(''); reloadTemplates() }} />
          : <DeleteTemplate name={chosen.name} busy={removal.outcome.phase === 'running'}
              onDelete={() => { void removal.run(() => api.mutate.templateDelete({ templateId: chosen.id }), `${VERB.templateDelete} ${chosen.id}`) }} />
      )}
      <Field label={t('create.key')} value={key} onChange={(v) => { setKey(v); setOwnKey(true) }} placeholder="release-notes-bot" />
      <Field label={t('create.title')} value={title} onChange={(v) => { setTitle(v); setOwnTitle(true) }} placeholder={t('define.titlePlaceholder')} />
      <Field label={t('create.graph')} value={text} onChange={setText} multiline />
      {error !== null && <div style={S.empty}>{t('create.invalid', { error })}</div>}
      {settled ? (
        <>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
          <Button variant="outline" size="sm" type="button" onClick={onClose}>{t('create.close')}</Button>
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

/** Codes the dry run reports that the pane can phrase itself; anything else is shown as the backend said
 *  it (a validator rule's own sentence is data, not wording this pane owns). */
const DRY_BLOCKERS = ['paused', 'no_board', 'policy', 'nothing_to_create'] as const
const DRY_RISKS = ['unassigned', 'unknown_assignee', 'paused', 'no_board', 'agent_may_start', 'no_spend_cap'] as const
const DRY_BOTTLENECKS = ['join', 'gate', 'parallel_cap', 'one_assignee'] as const
const DRY_SEVERITY_TONE = { error: 'error', warning: 'stale', info: 'plain' } as const

/** "What would happen?" for the selected plan — the backend's dry run (backend/orchestrator/dryrun.py).
 *
 *  It is a read: nothing is created, no audit row is written and no model is called, so it needs no tick.
 *  It is asked for rather than polled, because each run reads the agent list and the board. The answer
 *  belongs to the workflow it was asked about: switching workflows clears it, and a reply that arrives
 *  after the switch is dropped instead of being shown under the wrong plan.
 */
function DryRunCard({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element | null {
  const t = useT()
  type State =
    | { phase: 'idle' }
    | { phase: 'loading' }
    | { phase: 'done'; data: DryRunPayload }
    | { phase: 'failed'; error: string }
  const [state, setState] = useState<State>({ phase: 'idle' })
  const asked = useRef<string | null>(workflowId)
  useEffect(() => {
    asked.current = workflowId
    setState({ phase: 'idle' })
  }, [workflowId])
  if (workflowId === null) return null

  const go = (): void => {
    const id = workflowId
    setState({ phase: 'loading' })
    api.dryRun(id).then(
      (data) => {
        if (asked.current !== id) return
        setState(data.ok ? { phase: 'done', data } : { phase: 'failed', error: data.error ?? '—' })
      },
      (error: unknown) => {
        if (asked.current !== id) return
        setState({ phase: 'failed', error: error instanceof Error ? error.message : String(error) })
      },
    )
  }

  const data = state.phase === 'done' ? state.data : null
  const title = (id: string): string => data?.tasks.find((r) => r.node_id === id)?.title || id
  const names = (ids: string[]): string => ids.map(title).join(', ')
  const blocker = (code: string): string =>
    (DRY_BLOCKERS as readonly string[]).includes(code) ? t(`dry.blocker.${code}`) : t('dry.blocker.validator', { code })

  return (
    <Card
      title={t('dry.title')}
      right={data
        ? <Badge tone={data.start.possible ? 'live' : 'stale'}>{data.start.possible ? t('dry.possible') : t('dry.blocked')}</Badge>
        : undefined}
    >
      {data === null && <div style={S.cardBody}>{t('dry.intro')}</div>}
      {state.phase === 'failed' && <div style={S.empty}>{t('dry.failed', { error: state.error })}</div>}
      {data && (
        <>
          {!data.start.possible && (
            <ul style={{ ...S.gaps, ...S.cardBody, paddingLeft: '1.8rem' }}>
              {data.start.blocked_by.map((code) => <li key={code}>{blocker(code)}</li>)}
            </ul>
          )}
          <div style={S.cardBody}>
            {t('dry.summary', {
              create: data.resources.would_create,
              skipped: data.resources.skipped_unassigned,
              steps: data.resources.sequential_steps,
              parallel: data.resources.max_parallel,
              attempts: data.resources.worst_case_attempts,
            })}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.wavesHead')}</div>
            <ol style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
              {data.waves.map((w) => (
                <li key={w.wave}>
                  {names(w.node_ids)}
                  {w.width > w.runs_at_once && (
                    <span style={{ color: C.textMuted }}>{t('dry.waveCapped', { width: w.width, atOnce: w.runs_at_once })}</span>
                  )}
                </li>
              ))}
            </ol>
            {data.critical_path.length > 1 && (
              <div style={{ marginTop: '0.3rem', color: C.textSecondary }}>
                {t('dry.criticalPath', { path: data.critical_path.map(title).join(' → ') })}
              </div>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.agentsHead')}</div>
            {data.agents.length === 0 ? (
              <div style={{ color: C.textMuted }}>{t('dry.noAgents')}</div>
            ) : (
              <table style={{ ...S.table, marginTop: '0.25rem' }}>
                <thead>
                  <tr>
                    <th style={S.th}>{t('col.agent')}</th>
                    <th style={S.th}>{t('dry.col.tasks')}</th>
                    <th style={S.th}>{t('col.model')}</th>
                    <th style={S.th}>{t('dry.col.provider')}</th>
                    <th style={S.th}>{t('dry.col.known')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.agents.map((a) => (
                    <tr key={a.name}>
                      <td style={S.td}>{a.name}</td>
                      <td style={S.td}>{names(a.node_ids)}</td>
                      <td style={{ ...S.td, ...S.mono }}>{a.model ?? '—'}</td>
                      <td style={S.td}>{a.provider ?? '—'}</td>
                      <td style={S.td}>{a.known === null ? t('value.unknown') : a.known ? t('value.yes') : t('value.no')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.permissionsHead')}</div>
            <div>
              {data.permissions.you.click_suffices
                ? t('dry.you.click', { mode: data.permissions.mode })
                : t('dry.you.owed', { owed: data.permissions.you.still_owed_after_click.join(', ') || data.permissions.you.reason })}
            </div>
            <div>
              {data.permissions.agent.may_start_on_its_own
                ? t('dry.agent.may', { mode: data.permissions.mode })
                : t('dry.agent.mayNot', { mode: data.permissions.mode })}
            </div>
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.bottlenecksHead')}</div>
            {data.bottlenecks.length === 0 ? (
              <div style={{ color: C.textMuted }}>{t('dry.noBottlenecks')}</div>
            ) : (
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                {data.bottlenecks.map((b, i) => (
                  <li key={i}>
                    {(DRY_BOTTLENECKS as readonly string[]).includes(b.kind)
                      ? t(`dry.bottleneck.${b.kind}`, { nodes: names(b.node_ids), count: b.count ?? 0, of: b.of ?? 0, name: b.name ?? '—' })
                      : b.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.risksHead')}</div>
            {data.risks.length === 0 ? (
              <div style={{ color: C.textMuted }}>{t('dry.noRisks')}</div>
            ) : (
              <ul style={{ listStyle: 'none', margin: '0.25rem 0 0', padding: 0, display: 'grid', gap: '0.3rem' }}>
                {data.risks.map((r, i) => (
                  <li key={i} style={{ display: 'flex', gap: '0.45rem', alignItems: 'baseline' }}>
                    <Badge tone={DRY_SEVERITY_TONE[r.severity]}>{t(`dry.severity.${r.severity}`)}</Badge>
                    <span>
                      {(DRY_RISKS as readonly string[]).includes(r.code)
                        ? t(`dry.risk.${r.code}`, { nodes: names(r.node_ids), mode: data.permissions.mode })
                        : `${r.code}: ${r.message}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE, color: C.textMuted }}>
            {t('dry.spend')}
            {data.resources.declared_budget_usd !== null && <> {t('dry.budget', { usd: data.resources.declared_budget_usd })}</>}
          </div>
          <Gaps gaps={data.honesty.gaps} />
        </>
      )}
      <div style={{ ...S.cardBody, borderTop: LINE, display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Button variant="outline" size="sm" type="button" disabled={state.phase === 'loading'} onClick={go}>
          {state.phase === 'loading' ? t('dry.loading') : data ? t('dry.rerun') : t('dry.run')}
        </Button>
        <span style={{ color: C.textMuted, fontSize: 12 }}>{t('dry.noWrites')}</span>
      </div>
    </Card>
  )
}

/** The plan drawn: the head revision with each node's state as the board reports it, plus its validation. */
/** First steps, in the canvas's place while no plan is selected: what is in place, what is next, and a button
 *  where a click helps. Every state is read (status, agents, settings, projects); nothing is asked twice. */
function FirstStepsCard({ api, status, onGo }: {
  api: Api
  status: Load<StatusPayload>
  onGo: (tab: 'projects' | 'settings' | 'new-project') => void
}): JSX.Element {
  const t = useT()
  const chosen = useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get)
  const [agents] = useResource(() => api.agents(), [])
  const [settings] = useResource(() => api.settings({ projectId: null }), [])
  const [projects] = useResource(() => api.projects(), [])
  const steps = firstSteps({
    backend: status.data?.ok ? 'ok' : 'missing',
    orchestratorChosen: chosen !== null,
    boards: agents.data?.boards.length ?? 0,
    agents: agents.data?.agents.length ?? 0,
    autonomySet: (settings.data?.settings.find((s) => s.key === 'default_autonomy')?.source ?? 'default') !== 'default',
    projects: projects.data?.projects.length ?? 0,
    workflows: status.data?.workflows.length ?? 0,
  })
  const done = steps.filter((s) => s.done).length
  const action = (step: FirstStep): JSX.Element | null => {
    if (step.done) return null
    if (step.key === 'bot' || step.key === 'autonomy') {
      return <Button variant="outline" size="xs" type="button" onClick={() => onGo('settings')}>{t(`first.${step.key}.go`)}</Button>
    }
    if (step.key === 'project' || step.key === 'plan') {
      return <Button variant="outline" size="xs" type="button" onClick={() => onGo(step.key === 'project' ? 'new-project' : 'projects')}>{t(`first.${step.key}.go`)}</Button>
    }
    return null
  }
  return (
    <Card title={t('first.title')} right={<Badge tone={done === steps.length ? 'live' : 'plain'}>{t('first.count', { done, of: steps.length })}</Badge>}>
      <div data-first-steps style={S.cardBody}>
        <div style={{ color: C.textMuted, marginBottom: '0.5rem' }}>{t(done === steps.length ? 'first.allDone' : 'first.intro')}</div>
        {steps.map((step) => (
          <div key={step.key} data-step={step.key} data-state={step.state}
            style={{ display: 'grid', gridTemplateColumns: '1.4rem 1fr auto', gap: '0.5rem', alignItems: 'start',
              padding: '0.4rem 0', borderTop: LINE }}>
            <span aria-hidden style={{ color: step.done ? C.green : step.next ? C.primary : C.textMuted, fontWeight: 600 }}>
              {step.done ? '✓' : step.state === 'unknown' ? '?' : step.next ? '→' : '○'}
            </span>
            <div>
              <div style={{ fontWeight: step.next ? 600 : 400 }}>
                {t(`first.${step.key}.title`)}
                {step.kind !== 'required' && <span style={{ color: C.textMuted, fontWeight: 400 }}> · {t(`first.kind.${step.kind}`)}</span>}
              </div>
              <div style={{ color: C.textMuted, fontSize: 12 }}>
                {t(`first.${step.key}.${step.done ? 'done' : step.state === 'unknown' ? 'unknown' : 'open'}`)}
              </div>
            </div>
            {action(step)}
          </div>
        ))}
      </div>
    </Card>
  )
}

/** The plan as a table: one row per node in the order the work flows; a click selects the node like on the canvas. */
function PlanList({ rows, times, selectedId, onSelectNode, fill }: {
  rows: ReturnType<typeof listRows>
  /** When each step ran, from the board; null during a replay (the list then shows the replayed states). */
  times: Record<string, StepTimes> | null
  selectedId: string | null
  onSelectNode: (id: string) => void
  fill: boolean
}): JSX.Element {
  const t = useT()
  const counts = stateCounts(rows)
  const cell: CSSProperties = { padding: '0.35rem 0.5rem', borderTop: LINE, textAlign: 'left', verticalAlign: 'top' }
  return (
    <div data-plan-list style={fill ? { flex: '1 1 auto', minHeight: 0, overflow: 'auto' } : { overflowX: 'auto' }}>
      <div style={{ color: C.textMuted, fontSize: 12, marginBottom: '0.4rem' }} title={t('view.timesBasis')}>
        {Object.entries(counts).map(([state, n]) => t('view.count', { n, state: state === 'not started' ? t('view.notStarted') : state })).join(' · ') || t('view.noWork')}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ color: C.textMuted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.step')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.kind')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.bot')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.state')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.card')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.started')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.duration')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-row={row.id} aria-selected={row.id === selectedId} tabIndex={0}
              onClick={() => onSelectNode(row.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectNode(row.id) } }}
              style={{ cursor: 'pointer', background: row.id === selectedId ? C.subtle : undefined, color: row.control ? C.textMuted : undefined }}>
              <td style={cell}><span style={{ fontWeight: row.control ? 400 : 600 }}>{row.title}</span>
                <span style={{ ...S.mono, fontSize: 11, color: C.textMuted }}> · {row.id}</span></td>
              <td style={{ ...cell, ...S.mono, fontSize: 12 }}>{row.type}</td>
              <td style={cell}>{row.control ? '—' : row.assignee ?? t('view.unassigned')}</td>
              <td style={cell}>
                {row.control ? '—' : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: stateColor(row.state), display: 'inline-block' }} />
                    {row.state ?? t('view.notStarted')}
                  </span>
                )}
              </td>
              <td style={{ ...cell, ...S.mono, fontSize: 12 }}>{row.card ?? '—'}</td>
              <td style={{ ...cell, fontSize: 12 }} title={times?.[row.id]?.started ?? undefined}>
                {times?.[row.id]?.started ? new Date(times[row.id]!.started!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
              </td>
              <td style={{ ...cell, fontSize: 12 }}>
                {times?.[row.id]?.finished
                  ? formatDuration(times[row.id]!.seconds)
                  : times?.[row.id] && row.state === 'running' ? t('view.stillRunning') : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A recorded time in the desktop's local clock (HH:MM:SS), like every other time in the pane; the raw value
 *  when it cannot be read. */
function localTime(ts: string): string {
  const at = new Date(ts)
  return Number.isNaN(at.getTime()) ? ts : at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

/** The whole event log of one plan, paged by cursor (at most `REPLAY_MAX` events): what a replay folds. */
const REPLAY_MAX = 5000
async function readPlanLog(api: Api, workflowId: string): Promise<ReplayEvent[]> {
  const out: ReplayEvent[] = []
  let after = 0
  for (;;) {
    const page = await api.events({ workflowId, after, limit: 500 })
    out.push(...page.events.map((e) => ({ id: e.id, ts: e.ts, type: e.type, node_id: e.node_id,
      kanban_task_id: e.kanban_task_id, payload: e.payload })))
    if (!page.has_more || page.events.length === 0 || out.length >= REPLAY_MAX) return out
    after = page.next_cursor
  }
}

/** The plan's revisions, newest first: why each was stored, what it changed, and which existing cards it touches
 *  (a revision never alters a card that was already made). A read, opened from the canvas's revision button. */
function RevisionsPanel({ api, workflowId, head, onClose }: { api: Api; workflowId: string; head: number; onClose: () => void }): JSX.Element {
  const t = useT()
  const [read] = useResource(() => api.revisions(workflowId), [workflowId, head], [workflowId])
  const rows = read.data?.revisions ?? []
  const names = (list: Array<{ id: string; title: string }>): string => list.map((n) => n.title || n.id).join(', ')
  return (
    <div data-revisions style={{ ...S.cardBody, borderBottom: LINE, maxHeight: 280, overflowY: 'auto', flex: '0 0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.3rem' }}>
        <strong style={{ flex: 1 }}>{t('revisions.title', { total: read.data?.total ?? '…' })}</strong>
        <Button variant="ghost" size="xs" type="button" onClick={onClose}>{t('project.importClose')}</Button>
      </div>
      {read.data === null && <ReadState read={read} label={t('revisions.title', { total: '…' })} />}
      {rows.map((r) => {
        const c = r.change
        const parts = [
          c.added.length > 0 ? t('revisions.added', { count: c.added.length, names: names(c.added) }) : '',
          c.removed.length > 0 ? t('revisions.removed', { count: c.removed.length, names: names(c.removed) }) : '',
          ...c.changed.map((n) => t('revisions.changed', { name: n.title || n.id, fields: n.fields.join(', ') })),
          c.edges_added + c.edges_removed > 0 ? t('revisions.edges', { added: c.edges_added, removed: c.edges_removed }) : '',
        ].filter(Boolean)
        return (
          <div key={r.revision} data-revision={r.revision} style={{ padding: '0.35rem 0', borderTop: LINE }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <Badge tone={r.revision === head ? 'accent' : 'plain'}>{t('revisions.rev', { n: r.revision })}</Badge>
              <span style={{ ...S.mono, fontSize: 11, color: C.textMuted }}>
                {r.created_at.slice(0, 16).replace('T', ' ')} · {r.created_by} · {r.nodes} {t('revisions.nodes')}
              </span>
            </div>
            {r.reason && <div style={{ marginTop: '0.15rem', whiteSpace: 'pre-wrap' }}>{r.reason}</div>}
            <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.1rem' }}>
              {r.revision === rows[rows.length - 1]?.revision && rows.length === (read.data?.total ?? 0)
                ? t('revisions.first') : parts.length > 0 ? parts.join(' · ') : t('revisions.same')}
            </div>
            {r.impact.length > 0 && (
              <div style={{ color: C.yellow, fontSize: 12, marginTop: '0.1rem' }}>
                {t('revisions.impact', { list: r.impact.map((i) => `${i.node_id} → ${i.task_id}`).join(', ') })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function CanvasCard({ api, status, workflowId, detail, reloadDetail, report, reloadReport, nodeId, onSelectNode,
  direction = 'down', onDirection }: {
  direction?: GraphDirection
  onDirection?: (next: GraphDirection) => void
  api: Api
  status: Load<StatusPayload>
  workflowId: string | null
  detail: Load<DetailPayload>
  reloadDetail: () => void
  report: Load<ValidateReport>
  reloadReport: () => void
  nodeId: string | null
  onSelectNode: (id: string) => void
}): JSX.Element {
  const t = useT()
  const workflows = status.data?.workflows ?? []
  const current = workflows.find((w) => w.workflow_id === workflowId) ?? null
  const runningSteps = useRunningSteps(api, detail.data?.verification?.items ?? [], detail.data?.board ?? null)
  // The board badge reads `kanban_now`, which is our read of the tasks bound to this workflow. When
  // that read came back with gaps we say "unknown" rather than showing a confident zero.
  // The read always carries an informational note ("state is a read, not a subscription"), so a note alone
  // is not a failure: only a read that returned none of our cards while reporting gaps is "unknown".
  const now = status.data?.kanban_now
  const read = boardCounts((current?.bindings ?? []).map((b) => b.kanban_task_id), now?.tasks,
    (now?.gaps.length ?? 0) > 0)
  const board = boardBadge(read, now !== undefined, t)
  // How large the plan is drawn: "fit" by default (the column, between a readable floor and a cap), or a step
  // the person chose. − / + step from the scale actually drawn, which the canvas reports back.
  const [zoom, setZoom] = useState<CanvasZoom>('fit')
  const [drawnScale, setDrawnScale] = useState(1)
  const hasGraph = (detail.data?.head_graph?.nodes.length ?? 0) > 0
  // Fullscreen: this panel alone fills the screen (the browser's Fullscreen API; Esc leaves it too).
  const inSlot = useContext(FillSlot)
  const fsRef = useRef<HTMLDivElement | null>(null)
  const [full, setFull] = useState(false)
  const [fsError, setFsError] = useState<string | null>(null)
  useEffect(() => {
    const changed = (): void => setFull(document.fullscreenElement !== null && document.fullscreenElement === fsRef.current)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled === true
  const fillMode = inSlot || full
  const [showRevisions, setShowRevisions] = useState(false)
  const headRevision = current?.head?.revision ?? 0
  // The plan as a graph or as a list: the same nodes, states and cards; the list reads well with a screen reader.
  const [view, setView] = useState<'graph' | 'list'>('graph')
  // Replay: the node states as the event log saw them, stepped through with a scrubber. A read, never a re-run.
  const [replaying, setReplaying] = useState(false)
  const [replayLog, setReplayLog] = useState<{ events: ReplayEvent[]; error: string | null; boardGap: string | null } | null>(null)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const cardToNode = useMemo(() => Object.fromEntries((detail.data?.bindings ?? []).map((b) => [b.kanban_task_id, b.node_id])),
    [detail.data?.bindings])
  const frames = useMemo(() => (replayLog ? replayFrames(replayLog.events, cardToNode) : []), [replayLog, cardToNode])
  // Times per step for the list, from the board's own records in the detail read (no extra read).
  const times = useMemo(() => boardTimes(detail.data?.verification?.items ?? []), [detail.data?.verification?.items])
  useEffect(() => {
    if (!replaying || workflowId === null) return undefined
    let alive = true
    setReplayLog(null)
    // Our log and the board's attempts: in real use the dispatcher moves cards where our hooks never see them,
    // so the board's record is most of the history. A board that cannot be read leaves the log alone, and says so.
    Promise.all([
      readPlanLog(api, workflowId),
      api.runs(workflowId).then((r) => ({ runs: r.runs, gap: r.gaps[0] ?? null }),
        (error: unknown) => ({ runs: [], gap: error instanceof Error ? error.message : String(error) })),
    ])
      .then(([events, board]) => {
        if (!alive) return
        setReplayLog({ events: withBoardRuns(events, board.runs), error: null, boardGap: board.gap })
        setStep(Number.MAX_SAFE_INTEGER)
      })
      .catch((error: unknown) => { if (alive) setReplayLog({ events: [], error: error instanceof Error ? error.message : String(error), boardGap: null }) })
    return () => { alive = false }
  }, [replaying, workflowId, api])
  const at = frames.length === 0 ? -1 : Math.min(step, frames.length - 1)
  const atFirst = at <= 0
  const atLast = at >= frames.length - 1
  useEffect(() => {
    if (!playing) return undefined
    if (atLast) { setPlaying(false); return undefined }
    const timer = setTimeout(() => setStep(at + 1), 800)
    return () => clearTimeout(timer)
  }, [playing, at, atLast])
  const replayProjection = replaying && replayLog && at >= 0
    ? Object.entries(replayStates(replayLog.events, cardToNode, frames[at]!.id)).map(([node_id, derived_state]) => ({ node_id, derived_state }))
    : null

  return (
    <div ref={fsRef} style={full
      ? { height: '100%', background: C.window, padding: '0.75rem', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }
      : inSlot ? { height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' } : undefined}>
    <FillSlot.Provider value={fillMode}>
    <Card
      flexBody={fillMode}
      title={t('graph.graph')}
      right={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
          {hasGraph && (
            <span role="group" aria-label={t('view.group')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
              <Button variant={view === 'graph' ? 'outline' : 'ghost'} size="xs" type="button" aria-pressed={view === 'graph'}
                onClick={() => setView('graph')}>{t('view.graph')}</Button>
              <Button variant={view === 'list' ? 'outline' : 'ghost'} size="xs" type="button" aria-pressed={view === 'list'}
                onClick={() => setView('list')}>{t('view.list')}</Button>
            </span>
          )}
          {hasGraph && view === 'graph' && onDirection && (
            <Button variant="ghost" size="xs" type="button" aria-label={t(direction === 'down' ? 'direction.toRight' : 'direction.toDown')}
              title={t(direction === 'down' ? 'direction.toRight' : 'direction.toDown')}
              onClick={() => onDirection(direction === 'down' ? 'right' : 'down')}>
              {t('direction.label', { arrow: direction === 'down' ? '↓' : '→' })}
            </Button>
          )}
          {hasGraph && view === 'graph' && (
            <span role="group" aria-label={t('zoom.group')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
              <Button variant="ghost" size="xs" type="button" aria-label={t('zoom.out')} title={t('zoom.out')}
                onClick={() => setZoom(zoomStep(drawnScale, -1))}>−</Button>
              <Button variant={zoom === 'fit' ? 'outline' : 'ghost'} size="xs" type="button" title={t('zoom.fitHint')}
                aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>
                {t('zoom.fit')} · {Math.round(drawnScale * 100)} %
              </Button>
              <Button variant="ghost" size="xs" type="button" aria-label={t('zoom.in')} title={t('zoom.in')}
                onClick={() => setZoom(zoomStep(drawnScale, 1))}>+</Button>
              <Button variant={full ? 'outline' : 'ghost'} size="xs" type="button" disabled={!canFullscreen}
                aria-pressed={full}
                title={canFullscreen ? t(full ? 'zoom.fullscreenExitHint' : 'zoom.fullscreenHint') : t('zoom.fullscreenUnavailable')}
                onClick={() => {
                  setFsError(null)
                  const done = full ? document.exitFullscreen() : fsRef.current?.requestFullscreen()
                  void done?.catch((error: unknown) => setFsError(error instanceof Error ? error.message : String(error)))
                }}>
                {t(full ? 'zoom.fullscreenExit' : 'zoom.fullscreen')}
              </Button>
              <Button variant={replaying ? 'outline' : 'ghost'} size="xs" type="button" aria-pressed={replaying}
                title={t('replay.hint')} onClick={() => { setPlaying(false); setReplaying(!replaying) }}>
                {t(replaying ? 'replay.stop' : 'replay.start')}
              </Button>
            </span>
          )}
          <Badge tone={board.tone}>{board.text}</Badge>{' '}
          {workflowId !== null && headRevision > 0 ? (
            <Button variant={showRevisions ? 'outline' : 'ghost'} size="xs" type="button" aria-expanded={showRevisions}
              title={t('revisions.hint')} onClick={() => setShowRevisions(!showRevisions)}>
              {t('revisions.button', { n: headRevision })}
            </Button>
          ) : <Badge tone="plain">rev {headRevision}</Badge>}
        </span>
      }
    >
      {fsError && <div style={S.empty}>{t('zoom.fullscreenFailed', { error: fsError })}</div>}
      {replaying && (
        <div data-replay style={{ ...S.cardBody, borderBottom: LINE, flex: '0 0 auto' }}>
          {replayLog === null ? <div style={S.empty}>{t('replay.loading')}</div>
            : replayLog.error ? <div style={S.empty}>{t('replay.failed', { error: replayLog.error })}</div>
              : frames.length === 0 ? <div style={S.empty}>{t('replay.empty')}</div> : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <Button variant="ghost" size="xs" type="button" aria-label={t('replay.back')} disabled={atFirst}
                      onClick={() => { setPlaying(false); setStep(Math.max(0, at - 1)) }}>◀</Button>
                    <Button variant="outline" size="xs" type="button"
                      onClick={() => { if (!playing && atLast) setStep(0); setPlaying(!playing) }}>
                      {t(playing ? 'replay.pause' : 'replay.play')}
                    </Button>
                    <Button variant="ghost" size="xs" type="button" aria-label={t('replay.forward')} disabled={atLast}
                      onClick={() => { setPlaying(false); setStep(Math.min(frames.length - 1, at + 1)) }}>▶</Button>
                    <input type="range" className="desktop-input-chrome" aria-label={t('replay.scrubber')}
                      min={0} max={frames.length - 1} value={at} style={{ flex: '1 1 12rem', minWidth: 120 }}
                      onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)) }} />
                  </div>
                  <div data-replay-step style={{ ...S.mono, fontSize: 12, marginTop: '0.3rem' }}>
                    {t('replay.step', { n: at + 1, of: frames.length, time: localTime(frames[at]!.ts),
                      type: frames[at]!.type, node: frames[at]!.node, state: frames[at]!.state })}
                  </div>
                  <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.15rem' }}>{t('replay.note')}</div>
                  {replayLog.boardGap && (
                    <div style={{ color: C.yellow, fontSize: 12, marginTop: '0.15rem' }}>{t('replay.boardGap', { gap: replayLog.boardGap })}</div>
                  )}
                </>
              )}
        </div>
      )}
      {showRevisions && workflowId !== null && (
        <RevisionsPanel api={api} workflowId={workflowId} head={headRevision} onClose={() => setShowRevisions(false)} />
      )}
      <div style={fillMode
        ? { ...S.cardBody, padding: '1rem', flex: '1 1 auto', minHeight: 240, display: 'flex', flexDirection: 'column' }
        : { ...S.cardBody, overflowX: 'auto', padding: '1rem' }}>
        {view === 'list' && hasGraph ? (
          <PlanList rows={listRows(detail.data!.head_graph!, replayProjection ?? (detail.data?.projection ?? []),
            detail.data?.bindings ?? [])} times={replaying ? null : times} selectedId={nodeId} onSelectNode={onSelectNode} fill={fillMode} />
        ) : (
        <GraphCanvas
          fill={fillMode}
          direction={direction}
          graph={toCanvasGraph(detail.data?.head_graph ?? null)}
          projection={replayProjection ?? toCanvasProjection(detail.data?.projection ?? [])}
          activity={replayProjection ? {} : nodeActivity(detail.data?.verification?.items ?? [], t, runningSteps)}
          zoom={zoom}
          onScale={setDrawnScale}
          selectedId={nodeId}
          onSelectNode={onSelectNode}
          t={t}
          emptyReason={
            workflowId === null
              ? t('graph.noWorkflow')
              : detail.error
                ? t('graph.notReadable', { error: detail.error })
                : t('graph.noNodes')
          }
        />
        )}
      </div>
      {detail.data && (
        <div style={{ ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }}>
          {t('canvas.meta', {
            board: detail.data.board ?? t('value.notBound'),
            bindings: detail.data.bindings.length,
            hash: (detail.data.head_content_hash ?? '—').slice(0, 12),
          })}
        </div>
      )}
      {report.data && (report.data.errors?.length ?? 0) + (report.data.warnings?.length ?? 0) > 0 && (
        <div style={S.cardBody}>
          <div style={S.subhead}>{t('graph.validationHead')}</div>
          <Findings findings={[...(report.data.errors ?? []), ...(report.data.warnings ?? [])]} />
        </div>
      )}
      {workflowId !== null && <ReadState read={detail} label={t('readState.workflowDetail')} />}
      <Gaps gaps={detail.data?.projection.length === 0 ? [t('graph.gapNoProjection')] : []} />
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Button variant="outline" size="sm" type="button" disabled={workflowId === null}
          title={workflowId === null ? t('action.needsWorkflow') : undefined}
          onClick={() => { reloadDetail(); reloadReport() }}>
          {t('graph.rereadRevision')}
        </Button>
      </div>
    </Card>
    </FillSlot.Provider>
    </div>
  )
}

/** What happened, newest first: our own append-only event log, as a compact list. Selecting a node narrows
 *  it to that node, so the activity next to the inspector is about the same thing the inspector shows. */
function ActivityCard({ log, nodeId }: { log: ReturnType<typeof useEventLog>; nodeId: string | null }): JSX.Element {
  const t = useT()
  const [onlySelected, setOnlySelected] = useState(false)
  const shown = [...log.events]
    .filter((e) => !onlySelected || nodeId === null || e.node_id === nodeId)
    .reverse()
  return (
    <Card
      title={t('panel.activity')}
      right={
        <span style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
          <Badge tone={log.tone}>{log.detail}</Badge>
          <Button type="button" variant="ghost" size="xs" onClick={() => log.setPaused(!log.paused)}
            title={log.paused ? t('log.resumeHint') : t('log.pauseHint')}>
            {log.paused ? t('log.resume') : t('log.pause')}
          </Button>
        </span>
      }
    >
      <div style={{ ...S.cardBody, paddingBottom: 0 }}>
        <SegmentedControl
          options={[{ id: 'all', label: t('activity.all') }, { id: 'node', label: t('activity.selected') }]}
          value={onlySelected ? 'node' : 'all'}
          onChange={(id: string) => setOnlySelected(id === 'node')}
          sizing="content"
        />
      </div>
      {shown.length === 0 ? (
        <div style={S.empty}>{t('log.empty', { cursor: log.cursor })}</div>
      ) : (
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          {shown.map((e) => (
            <div key={e.id} style={{ padding: '0.35rem 0.65rem', borderTop: LINE }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span style={{ ...S.mono, fontSize: 12 }}>{e.type}</span>
                <span style={{ ...S.mono, fontSize: 11, color: C.textMuted }}>#{e.id}</span>
              </div>
              <div style={{ fontSize: 12, color: C.textMuted }}>
                {[e.node_id, e.kanban_task_id].filter(Boolean).join(' · ') || '—'} · {e.source} ·{' '}
                <span style={S.mono}>{e.ts.replace('T', ' ').replace('+00:00', 'Z')}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }}>
        {t('log.window', { shown: log.events.length, window: LOG_WINDOW })}
      </div>
    </Card>
  )
}

const BUCKET_TONE: Record<Bucket, Tone> = {
  done: 'live', active: 'accent', waiting: 'plain', stuck: 'stale', not_started: 'plain',
}

/** One headline number with its basis underneath — the basis is part of the number. */
function Metric({ label, value, detail, bar }: {
  label: string
  value: string
  detail: string
  /** 0-100 for a progress bar; omitted for numbers that are not a share. */
  bar?: number | null
}): JSX.Element {
  return (
    <div style={{ ...S.card, marginBottom: 0, padding: '0.55rem 0.75rem', minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
        <span style={{ fontSize: 12, color: C.textMuted }}>{label}</span>
        <span style={{ fontSize: 20, fontWeight: 600, color: C.text, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      </div>
      {bar !== undefined && (
        <div style={{ height: 4, borderRadius: 2, background: C.subtle, margin: '0.35rem 0 0.25rem' }}>
          <div style={{ width: `${Math.max(0, Math.min(100, bar ?? 0))}%`, height: '100%', borderRadius: 2,
            background: C.green }} />
        </div>
      )}
      <div style={{ fontSize: 11, color: C.textMuted }}>{detail}</div>
    </div>
  )
}

/** The four headline numbers. Every one comes from the plan and a fresh board read; the time left is said
 *  to be unknown because Hermes reports no run times, and nothing here estimates one. */
function MetricCards({ graph, projection, narrow }: {
  graph: StudioGraph | null
  projection: readonly StudioProjection[]
  narrow: boolean
}): JSX.Element {
  const t = useT()
  const m = metrics(graph, projection)
  return (
    <div style={{ display: 'grid', gap: '0.6rem', margin: '0.75rem 0',
      gridTemplateColumns: narrow ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))' }}>
      <Metric
        label={t('metric.progress.label')}
        value={m.percent === null ? '—' : `${m.percent} %`}
        bar={m.percent}
        detail={m.percent === null ? t('metric.progress.none') : t('metric.progress.basis')}
      />
      <Metric
        label={t('metric.tasks.label')}
        value={`${m.done} / ${m.planned}`}
        detail={t('metric.tasks.detail', { active: m.active, waiting: m.waiting, stuck: m.stuck })}
      />
      <Metric label={t('metric.workers.label')} value={String(m.active)} detail={t('metric.workers.detail')} />
      <Metric label={t('metric.eta.label')} value={t('metric.eta.value')} detail={t('metric.eta.detail')} />
    </div>
  )
}

/** The work of the plan in execution order, each with its state — the compact project plan. Selecting a row
 *  selects the node, so the inspector, the canvas and the activity follow. */
function PlanPanel({ graph, projection, nodeId, onSelectNode }: {
  graph: StudioGraph | null
  projection: readonly StudioProjection[]
  nodeId: string | null
  onSelectNode: (id: string) => void
}): JSX.Element {
  const t = useT()
  const rows = planRows(graph, projection)
  const m = metrics(graph, projection)
  return (
    <Card title={t('panel.plan.title')} right={<Badge tone="plain">{t('panel.plan.count', { done: m.done, planned: m.planned })}</Badge>}>
      {rows.length === 0 ? (
        <div style={S.empty}>{t('panel.plan.empty')}</div>
      ) : (
        <div style={{ maxHeight: 340, overflowY: 'auto' }}>
          {rows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => onSelectNode(row.id)}
              style={{ ...S.pick, ...(row.id === nodeId ? S.pickOn : undefined), display: 'flex',
                justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}
            >
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <span style={{ ...S.mono, fontSize: 11, color: C.textMuted, marginRight: '0.4rem' }}>{row.wave}</span>
                {row.title}
                {row.assignee && <span style={{ color: C.textMuted }}> · {row.assignee}</span>}
              </span>
              <Badge tone={BUCKET_TONE[row.bucket]}>{t(`bucket.${row.bucket}`)}</Badge>
            </button>
          ))}
        </div>
      )}
    </Card>
  )
}

/** Which work can run together and what waits for what — the order the dependencies allow. Deliberately
 *  not a Gantt chart: a time axis needs run times, and Hermes reports none. */
function OrderPanel({ graph, projection, nodeId, onSelectNode }: {
  graph: StudioGraph | null
  projection: readonly StudioProjection[]
  nodeId: string | null
  onSelectNode: (id: string) => void
}): JSX.Element {
  const t = useT()
  const rows = planRows(graph, projection)
  const byWave = new Map<number, PlanRow[]>()
  for (const row of rows) byWave.set(row.wave, [...(byWave.get(row.wave) ?? []), row])
  return (
    <Card title={t('panel.order.title')}>
      <div style={{ ...S.cardBody, color: C.textMuted, fontSize: 12 }}>{t('panel.order.note')}</div>
      {[...byWave.entries()].map(([wave, items]) => (
        <div key={wave} style={{ padding: '0.35rem 0.65rem', borderTop: LINE }}>
          <div style={S.subhead}>{t('panel.order.wave', { n: wave })}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.25rem' }}>
            {items.map((row) => (
              <Button
                key={row.id}
                type="button"
                size="xs"
                variant={row.id === nodeId ? 'secondary' : 'outline'}
                onClick={() => onSelectNode(row.id)}
                title={t(`bucket.${row.bucket}`)}
              >
                <span aria-hidden style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4,
                  marginRight: 5, background: row.bucket === 'done' ? C.green : row.bucket === 'active' ? C.blue
                    : row.bucket === 'stuck' ? C.orange : C.textFaint }} />
                {row.title}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </Card>
  )
}

/** The width of an element, kept current — the studio lays itself out by the space it actually has. A
 *  callback ref, so an element that is unmounted and mounted again (a tab switch) is measured again. */
function useElementWidth(): [(el: HTMLDivElement | null) => void, number] {
  const [width, setWidth] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (typeof w === 'number') setWidth(w)
    })
    watch.observe(el)
    observer.current = watch
  }, [])
  useEffect(() => () => observer.current?.disconnect(), [])
  return [ref, width]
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
            {data.channel_note}{' '}
            {t('agents.sources', {
              source: data.profiles.source,
              distributed: data.run_elsewhere.run_elsewhere === 'present'
                ? t('agents.runElsewherePresent')
                : data.run_elsewhere.fallback,
            })}
          </div>
          {data.agents.length === 0 ? (
            <div style={S.empty}>{t('agents.noneRead')}</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>{t('col.agent')}</th>
                  <th style={S.th}>{t('col.profile')}</th>
                  <th style={S.th}>{t('col.onBoard')}</th>
                  <th style={S.th}>{t('col.gateway')}</th>
                  <th style={S.th}>{t('col.model')}</th>
                  <th style={S.th}>{t('col.skills')}</th>
                </tr>
              </thead>
              <tbody>
                {data.agents.map((a) => (
                  <tr key={a.name}>
                    <td style={S.td}>
                      {a.display_name ?? a.name}
                      {a.is_default === true && <span style={{ ...S.chip, marginLeft: '0.3rem' }}>{t('agents.default')}</span>}
                    </td>
                    <td style={S.td}>{a.known_profile ? t('value.yes') : t('value.no')}</td>
                    <td style={S.td}>{a.observed_on_board ? t('agents.seenOnTasks') : t('agents.neverAssigned')}</td>
                    <td style={S.td}>
                      {a.gateway_running === null
                        ? t('value.unknown')
                        : a.gateway_running ? t('agents.gatewayRunning') : t('agents.gatewayStopped')}
                    </td>
                    <td style={{ ...S.td, ...S.mono }}>{a.model ?? '—'}</td>
                    <td style={S.td}>{a.skill_count ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Gaps gaps={data.gaps} />
          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <Button variant="outline" size="sm" type="button" onClick={reload}>
              {t('agents.rereadRegistry')}
            </Button>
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
  const [scoped, setScoped] = useResource(() => api.board({ board: board ?? undefined, limit: 50, preview: true }), [board], [board])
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
                {t('row.board')}{' '}
                <select className="desktop-input-chrome"
                  value={board ?? ''}
                  onChange={(e) => setBoard(e.target.value === '' ? null : e.target.value)}
                  style={S.select}
                >
                  <option value="">{t('option.current')}</option>
                  {data.boards.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            )}
            <Button variant="outline" size="sm" type="button" onClick={() => { reload(); setScoped() }}>
              {t('board.reread')}
            </Button>{' '}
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
                  <th style={S.th}>{t('col.task')}</th>
                  <th style={S.th}>{t('col.status')}</th>
                  <th style={S.th}>{t('col.assignee')}</th>
                  <th style={S.th}>{t('col.lease')}</th>
                  <th style={S.th}>{t('col.fails')}</th>
                </tr>
              </thead>
              <tbody>
                {data.tasks.map((task) => (
                  <tr key={task.id}>
                    <td style={S.td}>
                      <div>{task.title ?? t('value.untitled')}</div>
                      <div style={{ ...S.mono, color: C.textMuted }}>{task.id}</div>
                    </td>
                    <td style={S.td}>{task.status ?? '—'}</td>
                    <td style={S.td}>{task.assignee ?? '—'}</td>
                    <td style={S.td}>{task.lease.state}</td>
                    <td style={S.td}>{task.consecutive_failures ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data.import_preview && (
            <div style={{ ...S.cardBody, borderTop: LINE }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
                {t('board.importPreviewTitle')}
              </div>
              <div style={{ margin: '0.3rem 0' }}>
                {data.import_preview.note}
              </div>
              <div style={{ marginBottom: '0.4rem' }}>
                <Badge tone="plain">{t('board.previewNodes', { count: data.import_preview.nodes.length })}</Badge>{' '}
                <Badge tone={data.import_preview.validation.errors.length > 0 ? 'stale' : 'live'}>
                  {t('board.previewFindings', {
                    errors: data.import_preview.validation.errors.length,
                    warnings: data.import_preview.validation.warnings.length,
                  })}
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
            <div style={{ ...S.cardBody, borderTop: LINE }}>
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
          <div style={{ ...S.cardBody, borderTop: LINE, opacity: 0.8 }}>{data.writes}</div>
        </>
      )}
    </Card>
  )
}

function Inspector({ api, workflowId, nodeId, onSelectNode, reloadStatus, events, detail, reloadDetail }: {
  api: Api
  workflowId: string | null
  /** The page's read of this workflow — the same one the canvas, plan and order draw from. The inspector once
   *  kept its own copy, which "Reload" never refreshed: in the real app it said "ready" next to a graph, a
   *  plan and a board badge that all said "done". */
  detail: Load<DetailPayload>
  reloadDetail: () => void
  nodeId: string | null
  onSelectNode: (id: string) => void
  /** The page's /status reload. A write changes bindings and possibly the workflow status, both of which
   *  the header badges read from /status, so a settled verb re-reads the detail AND that. */
  reloadStatus: () => void
  /** The page's event log for this workflow (`/events` rows). The detail payload carries only counts. */
  events: readonly EventRow[]
}): JSX.Element {
  const t = useT()
  const reload = reloadDetail
  // The assignee picker's options come from this read only. It is a second resource on purpose: /agents is
  // the payload that already answers "who can be assigned here" (host profiles + board history), and
  // inventing names in the pane would let a mutation carry an assignee nothing has ever observed.
  const [agents] = useResource(() => api.agents(), [])
  const d = detail.data
  const select = (id: string | null): void => {
    if (id !== null) onSelectNode(id)
  }

  if (d === null) {
    // Without a workflow there is nothing to read, so nothing has failed: say what to do instead.
    return (
      <Card title={t('inspector.title')}>
        {workflowId !== null && <ReadState read={detail} label={t('readState.inspector')} />}
        {(workflowId === null || detail.error === null) && <div style={S.empty}>{t('inspector.selectWorkflow')}</div>}
      </Card>
    )
  }

  const nodes = d.head_graph?.nodes ?? []
  const node = nodes.find((n) => n.id === nodeId) ?? null
  const projection = d.projection.find((p) => p.node_id === nodeId) ?? null
  const binding = d.bindings.find((b) => b.node_id === nodeId) ?? null
  const related = [...events].reverse().filter((e) => e.node_id === nodeId).slice(0, 8)

  return (
    <Card
      title={t('inspector.title')}
      right={<Badge tone="plain">{t('inspector.nodes', { count: nodes.length })}</Badge>}
    >
      <div style={S.cardBody}>
        <label>
          node{' '}
          <select className="desktop-input-chrome"
            value={nodeId ?? ''}
            onChange={(e) => select(e.target.value === '' ? null : e.target.value)}
            style={S.select}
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
          <Row label={t('row.id')} value={node.id} alt />
          <Row label={t('row.type')} value={node.type} alt />
          <Row label={t('row.assignee')} value={node.assignee ?? '—'} alt />
          {/* What the worker is doing now sits right under who it is, above the static plan rows. */}
          {binding && <WorkerRunRow api={api} run={d.verification?.items.find((v) => v.node_id === node.id)?.run ?? null}
            taskId={String(binding.kanban_task_id)} board={binding.board ? String(binding.board) : null} />}
          <Row label={t('row.retries')} value={node.max_automatic_retries === undefined ? t('value.policyDefault') : String(node.max_automatic_retries)} alt />
          <Row label={t('row.prompt')} value={node.prompt ? `${node.prompt.slice(0, 240)}${node.prompt.length > 240 ? '…' : ''}` : '—'} alt />
          <Row label={t('row.boundTask')} value={binding ? `${String(binding.kanban_task_id)}${binding.board ? ` @ ${String(binding.board)}` : ''}` : t('value.noBinding')} alt />
          <Row label={t('row.derivedState')} value={projection?.derived_state ?? t('value.neverObserved')} alt />
          <Row label={t('row.kanbanStatus')} value={projection?.kanban_status ?? '—'} alt />
          <Row label={t('row.lease')} value={projection?.lease_state ?? '—'} alt />
          <Row label={t('row.basis')} value={projection?.basis ?? '—'} alt />
          <Row label={t('row.seenAt')} value={projection?.seen_at ?? '—'} alt />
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
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
            {t('inspector.relatedEvents')}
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
          {t('inspector.nothingSelected')}
        </div>
      )}
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Button variant="outline" size="sm" type="button" onClick={reload}>
          {t('inspector.reread')}
        </Button>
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
      <Badge tone="plain">{t('policy.noWorkflow')}</Badge>
    )
  }

  const busy = mutation.outcome.phase === 'running'
  const unchanged = current !== null && mode === current

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <Badge tone="plain">{t('policy.current', { mode: current ?? 'unknown' })}</Badge>
      <span style={{ display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
        <select className="desktop-input-chrome"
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
    return <Badge tone="plain">{t('complete.noWorkflow')}</Badge>
  }

  const busy = mutation.outcome.phase === 'running'
  const alreadyDone = workflow.status === 'completed'

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <Badge tone={workflow.status === 'completed' ? 'live' : 'plain'}>
        {t('complete.status', { status: workflow.status ?? 'unknown' })}
      </Badge>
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
function PauseControl({ api, workflow, reloadStatus, pausedMeans, intent }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
  pausedMeans: string
  /** Chosen by the header button that opened this panel, and fixed for its lifetime: the panel's own write
   *  moves the status, and a panel that re-derived its intent from the status would turn into the opposite
   *  form the moment it succeeded, wiping the outcome the person is about to read (seen in the harness). */
  intent: 'pause' | 'resume'
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)

  const status = workflow?.status ?? null
  const isPaused = status === 'paused'
  const wantPaused = intent === 'pause'

  // Selecting another workflow invalidates both the tick and an outcome that no longer describes this row.
  useEffect(() => {
    setAck(false)
    mutation.reset()
  }, [workflow?.workflow_id])

  if (workflow === null) {
    return (
      <Badge tone="plain" title={t('control.noWorkflow')}>{t('control.pauseNoWorkflow')}</Badge>
    )
  }

  const busy = mutation.outcome.phase === 'running'
  const effect = wantPaused
    ? `I understand this stops ${PLUGIN_ID} from creating or changing Kanban work for “${workflow.title ?? workflow.workflow_id}”. It does NOT stop Hermes’ dispatcher: tasks that are already ready keep being dispatched by the host.`
    : `I understand this lets ${PLUGIN_ID} create and change Kanban work for “${workflow.title ?? workflow.workflow_id}” again. The status goes back to running (or validated if no revision exists); we do not guess what the status was before the pause — Kanban is the truth about the work.`

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <Badge tone={isPaused ? 'stale' : 'plain'}>{t('control.statusReread', { status: status ?? 'unknown' })}</Badge>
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
            disabled={wantPaused === isPaused
              ? t(wantPaused ? 'control.alreadyPaused' : 'control.alreadyRunning')
              : null}
            busy={busy}
            buttonLabel={t('send.verb', { verb: `${VERB.pause} (paused: ${wantPaused ? 'true' : 'false'})` })}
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
  t: Translate,
  nodeType: string,
  taskId: string | null,
  optionCount: number,
  agentsUnloaded: boolean,
): string | null {
  if (!(TASK_NODE_TYPES as readonly string[]).includes(nodeType)) {
    return t('task.notTaskNode', { type: nodeType })
  }
  if (taskId !== null) {
    return t('task.alreadyBound', { task: taskId })
  }
  if (optionCount === 0) {
    return agentsUnloaded ? t('task.agentsLoading') : t('task.noAgents')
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
    ? t('handoff.controlNode', { type: node.type })
    : taskId === null
      ? t('handoff.noTask')
      : kind === 'comment' && body.trim() === ''
        ? t('handoff.emptyComment')
        : kind === 'review' && summary.trim() === ''
          ? t('handoff.noSummary')
          : kind === 'link' && linkableParents.length === 0
            ? t('handoff.noParent')
            : kind === 'link' && parentId === ''
              ? t('handoff.pickParent')
              : null

  return (
    <div style={{ borderTop: LINE }}>
      {/* --- verb 1: create the Kanban task for this node ------------------------------------- */}
      <div style={{ ...S.cardBody, borderBottom: LINE }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          {t('write.title', { verb: VERB.createTasks })}
        </div>
        <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>
          {t('task.createBlurb', { workflow: workflowId })}
        </div>
        <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
          <span style={S.label}>{agents ? t('task.assigneeFromList') : t('task.assigneeLoading')}</span>
          <select className="desktop-input-chrome"
            value={assignee}
            disabled={options.length === 0}
            onChange={(e) => {
              setAssignee(e.target.value)
              // The sentence below names the assignee, so a new pick is a different action and has to be
              // ticked again.
              setCreateAck(false)
            }}
            style={S.select}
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
            createBlocked(t, node.type, taskId, options.length, agents === null) ??
            (assignee === '' ? t('task.pickAssignee') : null)
          }
          buttonLabel={t('send.verb', { verb: VERB.createTasks })}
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
          {t('task.createAck', { node: node.title ?? node.id, assignee })}
        </ConfirmControl>
      )}

      {/* --- verb: assign_agent ------------------------------------------------------------------
          `assign_agent` was a door with no button: the RPC existed, `create_tasks` honoured a pick,
          and the pane offered nothing to make one (finding A11). The select above is shared with
          `create_tasks` on purpose — both must send a name this pane actually read, never a typed one.
          The control disables itself for the three cases the backend would refuse, and says which:
          a bound node (Hermes has no re-assign), no options read, or no change. */}
      <div style={{ ...S.cardBody, borderTop: LINE }}>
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
                  () => api.mutate.assignAgent({ workflowId, nodeId: node.id, assignee, expectedRevision: revision }),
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
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          {t('write.title', { verb: VERB.handoff })}
        </div>
        <div style={{ marginTop: '0.35rem', maxWidth: '100%', overflowX: 'auto' }}>
          <SegmentedControl
            sizing="content"
            value={kind}
            onChange={setKind}
            options={HANDOFF_KINDS.map((k) => ({ id: k, label: t(`handoff.kind.${k}`) }))}
          />
        </div>
        <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>{handoffBlurb(t, kind)}</div>
        {taskId !== null && <Row label={t('row.targetTask')} value={taskId} />}
        {kind === 'comment' && (
          <Field label={t('handoff.bodyLabel')} value={body} onChange={setBody} multiline />
        )}
        {kind === 'review' && (
          <>
            <Field label={t('handoff.summaryLabel')} value={summary} onChange={setSummary} multiline />
            <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
              <span style={S.label}>{t('handoff.reviewerLabel')}</span>
              <select className="desktop-input-chrome"
                value={reviewer}
                disabled={options.length === 0}
                onChange={(e) => setReviewer(e.target.value)}
                style={S.select}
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
            <span style={S.label}>{t('handoff.parentLabel', { revision })}</span>
            <select className="desktop-input-chrome"
              value={parentId}
              disabled={linkableParents.length === 0}
              onChange={(e) => setParentId(e.target.value)}
              style={S.select}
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
                {t('handoff.unboundParents', { nodes: parentOptions.map((o) => o.nodeId).join(', ') })}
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
          buttonLabel={t('send.verb', { verb: `${VERB.handoff} (${kind})` })}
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
          {handoffAckSentence(t, kind, taskId, node, reviewer, parentId)}
        </ConfirmControl>
      )}
    </div>
  )
}

/** One honest sentence per kind about what the write does. These describe the tool the backend calls —
 *  `kanban_comment` / `kanban_link` / `kanban_request_review` / `kanban_unblock`
 *  (backend/orchestrator/actions.py:987-1001) — and nothing more, because there is no fifth kind. */
function handoffBlurb(t: Translate, kind: HandoffKind): string {
  return t(`handoff.blurb.${kind}`)
}

function handoffAckSentence(
  t: Translate,
  kind: HandoffKind,
  taskId: string | null,
  node: GraphNode,
  reviewer: string,
  parentTaskId: string,
): string {
  const target = taskId ?? t('handoff.targetFallback', { node: node.id })
  if (kind === 'link') return t('handoff.ack.link', { parent: parentTaskId, target })
  if (kind === 'review') {
    return reviewer === ''
      ? t('handoff.ack.review', { target })
      : t('handoff.ack.reviewTo', { target, reviewer })
  }
  return t(`handoff.ack.${kind}`, { target })
}

/** Live + stored sessions, read from the HOST (not from our backend), refreshed by the one gateway
 *  event we can name. `sessions.changed` carries no usable diff, so the honest reaction is a re-read —
 *  host-sessions.ts holds the payload citation. */
function HostSessionsCards(): JSX.Element {
  const t = useT()
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot)
  const focusedSessionId = useValue(host.state.focusedSessionId)
  const gateway = useValue(host.state.gateway)
  const [live, reloadLive] = useResource(() => fetchActiveSessions(scopedHost), [pulse])
  const [stored, reloadStored] = useResource(() => fetchStoredSessions(scopedHost), [pulse])
  const refetch = (): void => {
    reloadLive()
    reloadStored()
  }

  const mark = (id: string): string => (id === focusedSessionId ? ` ${t('sessions.focusedMark')}` : '')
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
                <th style={S.th}>{t('col.session')}</th>
                <th style={S.th}>{t('col.status')}</th>
                <th style={S.th}>{t('col.model')}</th>
                <th style={S.th}>{t('col.messages')}</th>
                <th style={S.th}>{t('col.lastActive')}</th>
              </tr>
            </thead>
            <tbody>
              {liveRows.map((r: LiveSession) => (
                <tr key={r.session_key ?? r.id}>
                  <td style={{ ...S.td, ...S.mono }}>{r.id}{r.current ? ` ${t('sessions.thisMark')}` : mark(r.id)}</td>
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
                <th style={S.th}>{t('col.title')}</th>
                <th style={S.th}>{t('col.session')}</th>
                <th style={S.th}>{t('col.source')}</th>
                <th style={S.th}>{t('col.messages')}</th>
                <th style={S.th}>{t('col.started')}</th>
              </tr>
            </thead>
            <tbody>
              {storedRows.map((r: StoredSession) => (
                <tr key={r.id}>
                  <td style={S.td}>{r.title || t('value.untitled')}</td>
                  <td style={{ ...S.td, ...S.mono }}>{r.id}{mark(r.id)}</td>
                  <td style={S.td}>{r.source ?? '—'}</td>
                  <td style={S.td}>{r.message_count ?? '—'}</td>
                  <td style={{ ...S.td, ...S.mono }}>{String(r.started_at ?? '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {gaps.length > 0 && <div style={{ ...S.empty, borderTop: LINE }}>{gaps.join(' ')}</div>}
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <Button variant="outline" size="sm" type="button" onClick={refetch}>
            {t('sessions.rereadHost')}
          </Button>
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
    [workflowId],
  )
  const rows = (read.data?.events ?? []).filter((e) => e.session_id !== null)
  const bySession = new Map<string, EventRow[]>()
  for (const e of rows) {
    const key = e.session_id ?? 'unknown'
    bySession.set(key, [...(bySession.get(key) ?? []), e])
  }

  return (
    <Card title={t('sessions.seen')} right={<Badge tone="plain">{t('sessions.ids', { count: bySession.size })}</Badge>}>
      <div style={S.rows}>
        <Row label={t('row.focusedSession')} value={focusedSessionId ?? t('value.noneFocused')} />
        <Row label={t('row.focusedProfile')} value={focusedSessionProfile || '—'} alt />
        <Row label={t('row.activeSession')} value={activeSessionId ?? t('value.freshDraft')} alt />
        <Row label={t('row.gatewaySocket')} value={gateway} alt />
        <Row label={t('row.busy')} value={busy ? t('value.yes') : t('value.no')} alt />
      </div>
      {rows.length === 0 ? (
        <div style={S.empty}>
          {t('sessions.noIds')}
        </div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>{t('col.session')}</th>
              <th style={S.th}>{t('col.profile')}</th>
              <th style={S.th}>{t('col.host')}</th>
              <th style={S.th}>{t('col.events')}</th>
              <th style={S.th}>{t('col.last')}</th>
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
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Button variant="outline" size="sm" type="button" onClick={reload}>
          {t('sessions.rereadLog')}
        </Button>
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
        <Row label={t('row.profile')} value={profile || '—'} />
        <Row label={t('row.model')} value={model || '—'} alt />
        <Row label={t('row.cwd')} value={cwd || t('value.detached')} alt />
        <Row label={t('row.viewport')} value={`${viewport.width}×${viewport.height}${viewport.narrow ? ` · ${t('value.narrow')}` : ''}`} alt />
      </div>
    </Card>
  )
}

const TABS = ['graph', 'projects', 'board', 'agents', 'sessions', 'attention', 'settings'] as const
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
/** Try a parked step again (REQUIREMENTS 38.16): offered only where it can work — an open failed-attempt item
 *  whose card the board shows blocked right now (Hermes' failure breaker parked it). A confirmed click runs
 *  `kanban_unblock` through the backend, which counts it as a recovery and resolves this item. */
function RetryStep({ api, item, onSettled }: { api: Api; item: AttentionItem; onSettled: () => void }): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  return (
    <div data-retry-step style={{ borderTop: LINE }}>
      <div style={{ ...S.cardBody, paddingBottom: 0, color: C.textMuted }}>{t('retry.what', { task: item.kanban_task_id ?? '—' })}</div>
      {mutation.outcome.phase === 'settled'
        ? <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAck(false); onSettled() }} />
        : (
          <ConfirmControl ack={ack} onAck={setAck} disabled={null} busy={mutation.outcome.phase === 'running'}
            buttonLabel={t('send.verb', { verb: VERB.retryStep })}
            onClick={() => {
              void mutation.run(() => api.mutate.retryStep({ workflowId: item.workflow_id!, nodeId: item.node_id! }),
                `${VERB.retryStep} ${item.node_id}`)
            }}>
            {t('retry.ack', { node: item.node_id ?? '—', task: item.kanban_task_id ?? '—' })}
          </ConfirmControl>
        )}
    </div>
  )
}

function AttentionReply({ api, item, onSettled }: {
  api: Api
  item: AttentionItem
  onSettled: () => void
}): JSX.Element {
  const t = useT()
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
    <div style={{ borderTop: LINE }}>
      {mutation.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
      )}
      {mutation.outcome.phase !== 'settled' && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>
            <Field
              label={t('attention.replyLabel', { id: item.id, task: item.kanban_task_id ?? '—' })}
              value={text}
              onChange={setText}
              multiline
            />
          </div>
          <ConfirmControl
            ack={ack}
            onAck={setAck}
            busy={busy}
            disabled={text.trim() === '' ? t('attention.replyEmpty') : null}
            buttonLabel={t('send.verb', { verb: VERB.attentionReply })}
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
            {t('attention.replyAck', { task: item.kanban_task_id ?? '—', id: item.id })}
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
            <Button variant="outline" size="sm" type="button" onClick={reload}>
              {t('attention.reread')}
            </Button>
          </span>
        }
      >
        <div style={{ ...S.cardBody, maxWidth: '100%', overflowX: 'auto' }}>
          {/* Counts come from `totals`, never from the length of a page: the page is capped at 60. */}
          <SegmentedControl
            sizing="content"
            value={stateFilter}
            onChange={setStateFilter}
            options={ATTENTION_FILTERS.map((f) => ({
              id: f,
              label: `${t(`attention.filter.${f}`)}${f !== 'all' && totals !== null ? ` (${totals[f] ?? 0})` : ''}`,
            }))}
          />
        </div>
        <ReadState read={attention} label={t('readState.attention')} />
        {payload?.controls.note && (
          <div style={{ ...S.empty, borderTop: LINE }}>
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
            <Row
              label={t('row.workflow')}
              value={t('attention.workflowValue', {
                title: item.workflow_title ?? item.workflow_id ?? '—',
                board: item.workflow_board ?? '—',
                status: item.workflow_status ?? '—',
              })}
              alt
            />
            <Row label={t('row.nodeTask')} value={`${item.node_id ?? '—'} / ${item.kanban_task_id ?? '—'}`} alt />
            <Row label={t('row.problem')} value={item.problem} alt />
            <Row label={t('row.observedCause')} value={item.observed_cause || t('value.nothingObserved')} alt />
            <Row label={t('row.tried')} value={item.tried.length === 0 ? t('value.nothingRecorded') : item.tried.join(' · ')} alt />
            <Row label={t('row.options')} value={item.options.length === 0 ? t('value.noneOffered') : item.options.join(' · ')} alt />
            <Row label={t('row.recommendation')} value={item.recommendation || '—'} alt />
            <Row label={t('row.modeContext')} value={item.mode_context || '—'} alt />
            <Row label={t('row.created')} value={item.created_at} alt />
            {/* `task_now` is a raw Kanban task row (Record<string, unknown>), so every field goes through
                cellText: an unexpected shape renders as text instead of crashing React. */}
            {item.task_now !== null && (
              <Row
                label={t('row.taskNow')}
                value={t('attention.taskNowValue', {
                  status: cellText(item.task_now.status),
                  session: cellText(item.task_now.session_id),
                })}
                alt
              />
            )}
          </div>

          {item.state === 'open' && item.cause_class === 'failed_attempt' && item.workflow_id && item.node_id
            && item.task_now?.status === 'blocked' && <RetryStep api={api} item={item} onSettled={reload} />}
          {/* The three reply-availability cases, each with the backend's own words. */}
          {item.task_missing ? (
            <div style={{ ...S.empty, borderTop: LINE }}>
              {t('attention.taskGone', { note: item.routing_note })}
            </div>
          ) : !item.replyable ? (
            <div style={{ ...S.empty, borderTop: LINE }}>
              {t('attention.noReplyBox', { note: item.routing_note })}
            </div>
          ) : item.state !== 'open' ? (
            <div style={{ ...S.empty, borderTop: LINE }}>
              {t('attention.notOpen', { state: item.state })}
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
          <Row label={t('row.pauseMeans')} value={payload.controls.paused_means ?? PAUSE_SCOPE_FALLBACK} alt />
          <Row label={t('row.replyDoor')} value={(payload.items[0]?.reply_door ?? []).join(' · ') || '—'} alt />
        </Card>
      )}
    </>
  )
}

function OrchestratorPage({ ctx }: { ctx: PluginContext }): JSX.Element {
  // The reads follow the chat in focus (ctx.rest), and so — since scope.ts — do every write, session read
  // and planning start. Subscribing here re-renders on a focus change; the key remounts everything below,
  // so nothing selected, typed or armed for one profile survives into another.
  useValue((host.state.focusedSessionOwner ?? host.state.profile) as ReadableAtom<unknown>)
  useValue(host.state.profile)
  // The orchestrator bot chosen in Settings wins over the focused chat; a new choice remounts the page.
  useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get)
  const where = acting()
  return (
    <OrchestratorForProfile key={`${where.chosen ? 'chosen' : 'focus'}::${where.connectionId ?? ''}::${where.profile}`}
      ctx={ctx} profile={where.profile} chosen={where.chosen} />
  )
}

/** The two lines that set the orchestrator up in one profile, for the standard profile layout. */
function setupLines(profile: string): string {
  const name = profile.trim() || 'default'
  return `./install.sh --profile ${name}\nhermes --profile ${name} plugins enable ${LOCAL_PLUGIN_ID}`
}

function NotSetUpHere({ profile, chosen, onChoose }: { profile: string; chosen: boolean; onChoose: () => void }): JSX.Element {
  const t = useT()
  return (
    <div role="status" style={{ ...S.card, marginTop: '0.75rem' }}>
      <div style={S.cardHead}>{chosen ? t('notHere.chosenTitle', { profile }) : t('notHere.title', { profile })}</div>
      <div style={S.cardBody}>
        <p style={{ margin: '0 0 0.6rem' }}>{chosen ? t('notHere.chosenBody', { profile }) : t('notHere.body', { profile })}</p>
        <p style={{ margin: '0 0 0.3rem' }}>{t('notHere.install', { profile })}</p>
        <pre style={{ ...S.mono, margin: '0 0 0.6rem', whiteSpace: 'pre-wrap' }}>{setupLines(profile)}</pre>
        <p style={{ margin: '0 0 0.4rem' }}>{chosen ? t('notHere.chooseOther') : t('notHere.choose')}</p>
        <Button variant="outline" size="sm" type="button" onClick={onChoose}>{t('choice.open')}</Button>
      </div>
    </div>
  )
}

/** Which bot is the orchestrator: shown under Settings ▸ Plugins ▸ Orchestrator and in the pane's own Settings
 *  tab. Every bot is probed once, on open and on request — the shared read `/health` through that bot's own
 *  route — so a person can only pick a bot where the backend really answers, and sees what to do where it does
 *  not. Choosing writes nothing to any bot: it is this app's preference (`ctx.storage`). */
function OrchestratorChoiceCard(): JSX.Element {
  const t = useT()
  const chosen = useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get)
  const [rows, setRows] = useState<Array<{ profile: string; probe: ProfileProbe | null }> | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let live = true
    setFailure(null)
    const profileRoutes = host.profileRoutes
    const requestProfile = host.requestProfile
    if (typeof profileRoutes !== 'function' || typeof requestProfile !== 'function') {
      setFailure(t('choice.noRoutes'))
      return undefined
    }
    void (async () => {
      const routes = await profileRoutes()
      const names = choosableProfiles(routes)
      if (!live) return
      setRows(names.map((profile) => ({ profile, probe: null })))
      await Promise.all(names.map(async (profile) => {
        const norm = profile.toLowerCase()
        const route = routes.find((r) => (r.profile.trim() || 'default').toLowerCase() === norm && r.mode === 'local')
          ?? routes.find((r) => (r.profile.trim() || 'default').toLowerCase() === norm)
        let probe: ProfileProbe
        try {
          probe = probeFromAnswer(await requestProfile(route ?? profile, RPC.read, { path: '/health' }, 6000))
        } catch (error) {
          probe = probeFromError(error)
        }
        if (live) setRows((current) => current?.map((row) => (row.profile === profile ? { ...row, probe } : row)) ?? null)
      }))
    })().catch((error: unknown) => {
      if (live) setFailure(error instanceof Error ? error.message : String(error))
    })
    return () => { live = false }
  }, [round])

  const isChosen = (profile: string): boolean => (chosen ?? '').toLowerCase() === profile.toLowerCase()

  return (
    <Card
      title={t('choice.title')}
      right={<Button variant="ghost" size="xs" type="button" onClick={() => setRound((r) => r + 1)}>{t('choice.recheck')}</Button>}
    >
      <div style={S.cardBody}>
        <p style={{ margin: '0 0 0.5rem' }}>{t('choice.intro')}</p>
        <p style={{ margin: 0, color: C.textMuted }}>
          {chosen ? t('choice.currentIs', { profile: chosen }) : t('choice.none')}
        </p>
      </div>
      {failure !== null && <div style={S.empty}>{failure}</div>}
      {rows === null && failure === null && <div style={S.empty}>{t('choice.checking')}</div>}
      {rows?.map(({ profile, probe }) => {
        const ready = probe?.state === 'ready'
        return (
          <div key={profile} style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
              <strong>{profile}</strong>
              {isChosen(profile) && <Badge tone="accent">{t('choice.current')}</Badge>}
              <Badge tone={probe === null ? 'plain' : ready ? 'live' : probe.state === 'missing' ? 'stale' : 'error'}>
                {probe === null
                  ? t('choice.checking')
                  : probe.state === 'ready'
                    ? t('choice.ready', { version: probe.version })
                    : probe.state === 'missing' ? t('choice.missing') : t('choice.error')}
              </Badge>
              <span style={{ flex: 1 }} />
              {!isChosen(profile) && (
                <Button variant={ready ? 'default' : 'outline'} size="sm" type="button" disabled={!ready}
                  title={ready ? undefined : t('choice.needsBackend')}
                  onClick={() => {
                    orchestratorChoice.set(profile)
                    // Continue where the choice leads: the tab, on Projects, with "New project" open in this bot.
                    requestStartFlow(pluginStorage(), profile)
                    host.navigate?.(PAGE_PATH)
                  }}>
                  {t('choice.use')}
                </Button>
              )}
            </div>
            {probe?.state === 'missing' && (
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ color: C.textMuted, fontSize: 12 }}>{t('choice.installIn', { profile })}</div>
                <pre style={{ ...S.mono, margin: '0.25rem 0 0', whiteSpace: 'pre-wrap' }}>{setupLines(profile)}</pre>
              </div>
            )}
            {probe?.state === 'error' && (
              <div style={{ marginTop: '0.3rem', color: C.textMuted, fontSize: 12 }}>{probe.detail}</div>
            )}
          </div>
        )
      })}
      {chosen !== null && (
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <Button variant="outline" size="sm" type="button" onClick={() => orchestratorChoice.set(null)}>
            {t('choice.clear')}
          </Button>
        </div>
      )}
    </Card>
  )
}

/** The height from an element's top edge to the bottom of the area that scrolls it — the room the studio may
 *  fill, so the page itself does not scroll and every panel scrolls on its own (handoff V2 § 7). Measured
 *  against the nearest scrolling ancestor, not the window: in Hermes Desktop the route sits above the status
 *  bar, and the window's height would overshoot by exactly that bar. `reserve` is what still follows below the
 *  element inside that area (the page's bottom padding). Re-measured on resize and after every render. */
function useRoomBelow(minimum: number, reserve: number): [(el: HTMLDivElement | null) => void, number] {
  const [room, setRoom] = useState(0)
  const node = useRef<HTMLDivElement | null>(null)
  const measure = useCallback(() => {
    const el = node.current
    if (!el) return
    let area: HTMLElement | null = el.parentElement
    while (area && area !== document.body) {
      const overflow = getComputedStyle(area).overflowY
      if ((overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') && area.clientHeight > 0) break
      area = area.parentElement
    }
    const bottom = area && area !== document.body
      ? area.getBoundingClientRect().top + area.clientHeight
      : window.innerHeight
    // The element's top as if the area were scrolled to the start, so a scrolled area does not shrink it.
    const top = el.getBoundingClientRect().top + (area && area !== document.body ? area.scrollTop : window.scrollY)
    setRoom(Math.max(minimum, Math.floor(bottom - top - reserve)))
  }, [minimum, reserve])
  const ref = useCallback((el: HTMLDivElement | null) => {
    node.current = el
    measure()
  }, [measure])
  useEffect(() => {
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])
  // Anything above can change height without a resize (an opened confirmation, the version notice): measure after
  // every render. Setting the same number again does not re-render, so this settles at once.
  useEffect(() => { measure() })
  return [ref, room]
}

/** The handle between a side column and the canvas: drag it, or focus it and use ← / →; a double-click (or Enter)
 *  gives the column back to the automatic layout. It sits in the grid gap, on the side column's inner edge, and
 *  reports the width the person asked for — the studio clamps and stores it. */
function ColumnSplitter({ side, width, onWidth, onDone, onReset, label }: {
  side: 'left' | 'right'
  /** The column's width right now, measured: the drag starts from what is on screen. */
  width: () => number
  onWidth: (px: number) => void
  onDone: () => void
  onReset: () => void
  label: string
}): JSX.Element {
  const [active, setActive] = useState(false)
  const [near, setNear] = useState(false)
  // Dragging toward the canvas widens a column: rightwards for the left one, leftwards for the right one.
  const sign = side === 'left' ? 1 : -1
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(width())}
      tabIndex={0}
      title={label}
      data-splitter={side}
      onPointerDown={(event) => {
        event.preventDefault()
        const startX = event.clientX
        const startWidth = width()
        const target = event.currentTarget
        target.setPointerCapture(event.pointerId)
        setActive(true)
        const move = (e: PointerEvent): void => onWidth(startWidth + sign * (e.clientX - startX))
        const up = (): void => {
          target.removeEventListener('pointermove', move)
          target.removeEventListener('pointerup', up)
          target.removeEventListener('pointercancel', up)
          setActive(false)
          onDone()
        }
        target.addEventListener('pointermove', move)
        target.addEventListener('pointerup', up)
        target.addEventListener('pointercancel', up)
      }}
      onDoubleClick={onReset}
      onPointerEnter={() => setNear(true)}
      onPointerLeave={() => setNear(false)}
      onFocus={() => setNear(true)}
      onBlur={() => setNear(false)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          onWidth(width() + sign * (event.key === 'ArrowRight' ? 16 : -16))
          onDone()
        } else if (event.key === 'Enter') {
          event.preventDefault()
          onReset()
        }
      }}
      style={{
        position: 'absolute', top: 0, bottom: 0, width: 10, zIndex: 2, cursor: 'col-resize', touchAction: 'none',
        [side === 'left' ? 'right' : 'left']: -12,
        display: 'flex', justifyContent: 'center', outline: 'none',
      }}
    >
      <div style={{ width: 2, height: '100%', borderRadius: 1,
        background: active ? C.primary : near ? C.strokeStrong : 'transparent', transition: 'background 120ms' }} />
    </div>
  )
}

/** The emergency stop (`pause_all`): every open plan paused at once — or exactly the plans it paused resumed.
 *  It stops our delegating, not Hermes' dispatcher and not a worker mid-turn, and it says so before the tick. */
function EmergencyPanel({ api, counts, onDone, onClose }: {
  api: Api
  counts: { open: number; held_by_stop: number }
  onDone: () => void
  onClose: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState<'stop' | 'resume' | null>(null)
  const busy = mutation.outcome.phase === 'running'
  const run = (paused: boolean): void => {
    void mutation.run(() => api.mutate.pauseAll({ paused }), `${VERB.pauseAll} ${paused}`).then(onDone)
  }
  return (
    <div data-emergency-panel style={{ ...S.card, marginTop: '0.75rem' }}>
      <div style={S.cardHead}>{t('emergency.title')}</div>
      <div style={S.cardBody}>
        {mutation.outcome.phase === 'settled' ? (
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAck(null); onClose() }} />
        ) : (
          <>
            <p style={{ margin: '0 0 0.4rem' }}>{t('emergency.scope')}</p>
            {counts.open > 0 && (
              <ConfirmControl ack={ack === 'stop'} onAck={(on) => setAck(on ? 'stop' : null)} disabled={null} busy={busy}
                buttonLabel={t('send.verb', { verb: `${VERB.pauseAll} (paused: true)` })} onClick={() => run(true)}>
                {t('emergency.ack.stop', { count: counts.open })}
              </ConfirmControl>
            )}
            {counts.held_by_stop > 0 && (
              <div style={{ marginTop: counts.open > 0 ? '0.6rem' : 0 }}>
                <ConfirmControl ack={ack === 'resume'} onAck={(on) => setAck(on ? 'resume' : null)} disabled={null} busy={busy}
                  buttonLabel={t('send.verb', { verb: `${VERB.pauseAll} (paused: false)` })} onClick={() => run(false)}>
                  {t('emergency.ack.resume', { count: counts.held_by_stop })}
                </ConfirmControl>
              </div>
            )}
            <div style={{ marginTop: '0.4rem' }}>
              <Button variant="ghost" size="sm" type="button" onClick={onClose}>{t('project.importClose')}</Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

type HeaderAction = 'dry' | 'new' | 'pause' | 'resume' | 'policy' | 'complete' | 'template'

/** Grid areas per layout: the canvas gets the room, the side columns stay readable (handoff V2 § 7). */
const STUDIO_GRID: Record<StudioColumns, React.CSSProperties> = {
  three: {
    gridTemplateColumns: 'minmax(280px, 340px) minmax(420px, 1fr) minmax(260px, 330px)',
    gridTemplateAreas: '"left canvas right"',
  },
  'canvas-first': { gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gridTemplateAreas: '"canvas canvas" "left right"' },
  stacked: { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateAreas: '"canvas" "left" "right"' },
}

const STATUS_TONE: Record<string, Tone> = {
  running: 'accent', paused: 'stale', completed: 'live', abandoned: 'plain', draft: 'plain',
}

/** How often the open studio asks the board again while cards of the shown workflow are out there. Nothing of
 *  ours is told when Hermes' dispatcher moves a card, so the board is read, not waited for; one read is a
 *  local read-only SQLite query, and it stops as soon as every card is done or another tab is shown. */
const BOARD_POLL_MS = 20000

function OrchestratorForProfile({ ctx, profile, chosen }: { ctx: PluginContext; profile: string; chosen: boolean }): JSX.Element {
  const api = useMemo(() => makeApi(ctx), [ctx])
  const t = useT()
  const viewport = useValue(host.state.viewport)
  const [status, reloadStatus] = useResource(() => api.status(), [])
  const [health, reloadHealth] = useResource(() => api.health(), [])
  const [workflowId, setWorkflowId] = useState<string | null>(null)
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  // Each click on the top-bar button opens a fresh panel (stop or the way back); the panel's own Close closes it.
  const [emergencyKey, setEmergencyKey] = useState(0)
  const [node, setNode] = useState<{ workflowId: string; id: string } | null>(null)
  const [tab, setTab] = useState<Tab>('graph')
  const [beat, setBeat] = useState(0)
  const [pageRef, pageWidth] = useElementWidth()
  // 32 px: the page's bottom padding (S.page, 2rem), plus 4 for rounding.
  const [roomRef, room] = useRoomBelow(560, 36)
  const [openAction, setOpenAction] = useState<HeaderAction | null>(null)
  const log = useEventLog(api, workflowId)
  // The plan's direction on the canvas: top to bottom unless the person turned it; kept for the app.
  const [direction, setDirection] = useState<GraphDirection>(() =>
    ctx.storage?.get<unknown>(DIRECTION_KEY, 'down') === 'right' ? 'right' : 'down')
  const turn = (next: GraphDirection): void => {
    setDirection(next)
    ctx.storage?.set(DIRECTION_KEY, next)
  }
  // "New project" opened from outside (the orchestrator choice, the first-steps card): a counter, so each ask
  // opens the form again even when the Projects tab is already showing.
  const [createAsk, setCreateAsk] = useState(0)
  const goNewProject = (): void => {
    setTab('projects')
    setCreateAsk((n) => n + 1)
  }
  useEffect(() => {
    if (takeStartFlow(ctx.storage, profile)) goNewProject()
  }, [profile, chosen])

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

  // The workflow the header's controls act on, taken from the same /status read that renders its status.
  const selectedWorkflow = workflows.find((w) => w.workflow_id === effectiveId) ?? null

  // The scope sentence comes from the backend when that read is available (attention.controls.paused_means,
  // views.py). It is read here rather than hardcoded so the header cannot drift from policy.PAUSE_SCOPE;
  // the fallback below is the identical string and exists only for the case where this pane has not loaded
  // /attention yet — pause is offered from /status, which does not carry it.
  const [pauseScopeRead] = useResource(() => api.attention({ state: 'open', limit: 1 }), [])
  const pausedMeans = pauseScopeRead.data?.controls.paused_means ?? PAUSE_SCOPE_FALLBACK

  // The shown workflow's plan and states, read once here so the header cards, the canvas, the plan and the
  // order are one read of the same plan and cannot disagree. `beat` re-reads it while cards are out.
  const [detail, reloadDetail] = useResource(
    () => (effectiveId ? api.detail(effectiveId) : Promise.reject(new Error('no workflow selected'))),
    [effectiveId, log.cursor, beat],
    [effectiveId],
  )
  const [report, reloadReport] = useResource<ValidateReport>(
    () => (effectiveId ? api.validate(effectiveId) : Promise.resolve({ ok: true })),
    [effectiveId, log.cursor],
    [effectiveId],
  )
  const cardsOut = (selectedWorkflow?.bindings.length ?? 0) > 0 && selectedWorkflow?.progress?.all_done !== true
  useEffect(() => {
    if (!cardsOut || tab !== 'graph') return undefined
    const timer = setInterval(() => {
      setBeat((b) => b + 1)
      reloadStatus()
    }, BOARD_POLL_MS)
    return () => clearInterval(timer)
  }, [cardsOut, tab, reloadStatus])

  const notHere = isNotInstalledHere(health.error)

  const openChoice = (): void => { window.location.hash = pluginSettingsHref(PLUGIN_ID) }
  const profileBadge = chosen ? (
    <span title={t('scope.orchestratorHint')}>
      <Badge tone="plain">{t('scope.orchestrator', { profile })}</Badge>
    </span>
  ) : (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
      <span title={t('scope.profileHint')}>
        <Badge tone="stale">{t('scope.follows', { profile })}</Badge>
      </span>
      <Button variant="ghost" size="sm" type="button" onClick={openChoice}>{t('choice.open')}</Button>
    </span>
  )

  // Hooks stay above the early return below (rules of hooks: the same hooks on every render).
  // The side columns as the person sized them (app-wide, in this plugin's storage), or the automatic layout.
  const gridEl = useRef<HTMLDivElement | null>(null)
  const leftEl = useRef<HTMLDivElement | null>(null)
  const rightEl = useRef<HTMLDivElement | null>(null)
  const [sides, setSides] = useState<StudioSides | null>(() => readSides(ctx.storage?.get<unknown>(SIDES_KEY, null)))
  const sidesNow = useRef(sides)
  sidesNow.current = sides
  const resize = (change: Partial<StudioSides>): void => {
    const base: StudioSides = sidesNow.current ?? {
      left: leftEl.current?.getBoundingClientRect().width ?? 320,
      right: rightEl.current?.getBoundingClientRect().width ?? 300,
    }
    const next = clampSides(gridEl.current?.getBoundingClientRect().width ?? 0, { ...base, ...change })
    sidesNow.current = next
    setSides(next)
  }
  const keepSides = (): void => { if (sidesNow.current) ctx.storage?.set(SIDES_KEY, sidesNow.current) }
  const resetSides = (): void => {
    sidesNow.current = null
    setSides(null)
    ctx.storage?.remove(SIDES_KEY)
  }

  if (notHere) {
    // No controls at all: every one of them would read or write a backend this profile does not have.
    return (
      <div style={S.page}>
        <div style={S.head}>
          <span style={S.title}>{t('pane.title')}</span>
          <span style={S.version}>{LOCAL_PLUGIN_ID} · pane v{LOCAL_PLUGIN_VERSION}</span>
          {profileBadge}
          <Badge tone="error">{t('badge.backend.notHere')}</Badge>
          <Button variant="outline" size="sm" type="button" onClick={() => { reloadStatus(); reloadHealth() }}>
            {t('pane.reload')}
          </Button>
        </div>
        <NotSetUpHere profile={profile} chosen={chosen} onChoose={openChoice} />
      </div>
    )
  }

  const graph = (detail.data?.head_graph ?? null) as StudioGraph | null
  const projection: StudioProjection[] = detail.data?.projection ?? []
  // Before the first measurement the page has not laid out yet; assume the wide layout rather than flash
  // the stacked one on every open.
  const columns = studioColumns(pageWidth > 0 ? pageWidth : 1600)
  const title = selectedWorkflow ? (selectedWorkflow.title ?? selectedWorkflow.key ?? selectedWorkflow.workflow_id)
    : t('pane.title')

  const toggle = (action: HeaderAction): void => setOpenAction((now) => (now === action ? null : action))
  const paused = selectedWorkflow?.status === 'paused'
  // A finished plan has nothing left to stop; pausing it would only reopen it (the backend refuses it too).
  const finished = selectedWorkflow?.status === 'completed' || selectedWorkflow?.status === 'abandoned'
  const emergency = status.data?.emergency ?? null
  // Every bound task done as the board reports it, and the workflow still open: completing is the one step left,
  // and it is the person's — nothing closes a workflow on its own — so the page points at it instead of leaving
  // "running" beside 100 %.
  const readyToComplete = !!selectedWorkflow && (selectedWorkflow.bindings.length ?? 0) > 0
    && selectedWorkflow.progress?.all_done === true
    && !['completed', 'abandoned', 'draft'].includes(String(selectedWorkflow.status ?? ''))
  // Pause and resume are separate actions: after a pause the button reads "resume" and opens a fresh resume
  // panel, instead of closing the pause panel that still shows its outcome.
  const pauseAction: HeaderAction = paused ? 'resume' : 'pause'
  const noWorkflow = selectedWorkflow === null

  return (
    <div ref={pageRef} style={S.page}>
      {/* Where we are — the workflow is picked here — and the plugin's own technical state, small. The right
          padding is the host's own titlebar rule, so nothing sits under its window controls. */}
      <div style={{ ...S.head, justifyContent: 'space-between',
        paddingRight: 'calc(var(--titlebar-tools-right, 0.75rem) + var(--titlebar-tools-width, 0px) + 0.75rem)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: 12, color: C.textMuted }}>
          {t('studio.root')} <span aria-hidden>›</span>
          {workflows.length === 0 ? (
            <span>{t('studio.noWorkflows')}</span>
          ) : (
            <select
              className="desktop-input-chrome"
              aria-label={t('studio.pickWorkflow')}
              value={effectiveId ?? ''}
              onChange={(e) => {
                setWorkflowId(e.target.value)
                setNode(null)
                setOpenAction(null)
              }}
              style={{ ...S.select, maxWidth: 360 }}
            >
              {workflows.map((w) => (
                <option key={w.workflow_id} value={w.workflow_id}>
                  {w.title ?? w.key ?? w.workflow_id} · {w.status ?? '—'}
                </option>
              ))}
            </select>
          )}
        </span>
        <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
          <span style={S.version}>
            pane v{LOCAL_PLUGIN_VERSION} · api v{serving ?? 'unknown'}
          </span>
          {profileBadge}
          <Badge tone={mismatch ? 'stale' : health.error ? 'error' : 'live'}>
            {health.error
              ? t('badge.backend.unreachable')
              : mismatch
                ? t('badge.backend.mismatch')
                : t('badge.backend.ok')}
          </Badge>
          <Badge tone={log.tone}>{log.detail}</Badge>
          {emergency && (emergency.open > 0 || emergency.held_by_stop > 0) && (
            <Button variant={emergencyOpen ? 'secondary' : 'outline'} size="sm" type="button"
              title={t('emergency.hint')} onClick={() => { setEmergencyOpen(true); setEmergencyKey((k) => k + 1) }}>
              {emergency.open > 0 ? t('emergency.button') : t('emergency.resumeButton')}
            </Button>
          )}
          <Button variant="ghost" size="sm" type="button" onClick={() => { reloadStatus(); reloadHealth(); reloadDetail() }}>
            {t('pane.reload')}
          </Button>
        </span>
      </div>
      {emergencyOpen && emergency && (
        <EmergencyPanel key={emergencyKey} api={api} counts={emergency} onDone={() => reloadStatus()} onClose={() => setEmergencyOpen(false)} />
      )}

      {/* The project head: what this is and where it stands on the left; what can be done to it on the right.
          Every action opens its own confirmation underneath — nothing here acts on a single click. */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem',
        flexWrap: 'wrap', marginTop: '0.75rem' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem', marginBottom: '0.3rem' }}>
            <Badge tone="plain">v{LOCAL_PLUGIN_VERSION}</Badge>
            {selectedWorkflow && (
              <>
                <Badge tone="plain">{t('studio.rev', { rev: selectedWorkflow.head?.revision ?? 0 })}</Badge>
                <Badge tone={STATUS_TONE[selectedWorkflow.status ?? ''] ?? 'plain'}>{selectedWorkflow.status ?? '—'}</Badge>
                <Badge tone="plain">
                  {selectedWorkflow.board ? t('studio.board', { board: selectedWorkflow.board }) : t('studio.noBoard')}
                </Badge>
                <Badge tone="plain">{t('action.autonomy', { mode: selectedWorkflow.policy.mode })}</Badge>
              </>
            )}
          </div>
          <div style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.25, color: C.text }}>{title}</div>
          <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.15rem' }}>
            {selectedWorkflow ? (selectedWorkflow.key ?? selectedWorkflow.workflow_id) : t('studio.none')}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
          <Button type="button" size="sm" variant={openAction === 'dry' ? 'secondary' : 'outline'}
            disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : undefined}
            onClick={() => toggle('dry')}>{t('action.dryRun')}</Button>
          <Button type="button" size="sm" variant={openAction === 'new' ? 'secondary' : 'outline'}
            onClick={() => toggle('new')}>{t('action.newWorkflow')}</Button>
          <Button type="button" size="sm" variant={openAction === 'policy' ? 'secondary' : 'outline'}
            disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : undefined}
            onClick={() => toggle('policy')}>{t('action.policy')}</Button>
          <Button type="button" size="sm" variant={openAction === 'template' ? 'secondary' : 'outline'}
            disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : t('template.saveHint')}
            onClick={() => toggle('template')}>{t('action.template')}</Button>
          <Button type="button" size="sm"
            variant={openAction === 'complete' ? 'secondary' : readyToComplete ? 'default' : 'outline'}
            disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : undefined}
            data-ready-to-complete={readyToComplete ? 'yes' : undefined}
            onClick={() => toggle('complete')}>{t('action.complete')}</Button>
          <Button type="button" size="sm"
            variant={openAction === pauseAction ? 'secondary' : readyToComplete || finished ? 'outline' : 'default'}
            disabled={noWorkflow || finished}
            title={noWorkflow ? t('action.needsWorkflow') : finished ? t('action.pauseFinished', { status: selectedWorkflow?.status ?? '' }) : undefined}
            onClick={() => toggle(pauseAction)}>
            {paused ? t('action.resume') : t('action.pause')}
          </Button>
        </div>
      </div>

      {readyToComplete && openAction !== 'complete' && (
        <div data-ready-note style={{ marginTop: '0.6rem', fontSize: 13, color: C.textMuted }}>{t('studio.readyToComplete')}</div>
      )}
      {openAction === 'dry' && <div style={{ marginTop: '0.75rem' }}><DryRunCard api={api} workflowId={effectiveId} /></div>}
      {openAction === 'new' && (
        <div style={{ ...S.card, marginTop: '0.75rem' }}>
          <CreateWorkflowForm api={api} onReload={reloadStatus} onClose={() => setOpenAction(null)} />
        </div>
      )}
      {(openAction === 'pause' || openAction === 'resume' || openAction === 'policy' || openAction === 'complete' || openAction === 'template') && (
        <div style={{ marginTop: '0.75rem' }}>
          <Card
            title={openAction === 'pause' ? t('action.pause') : openAction === 'resume' ? t('action.resume')
              : openAction === 'policy' ? t('action.policy') : openAction === 'template' ? t('action.template') : t('action.complete')}
            right={<Button type="button" variant="ghost" size="xs" onClick={() => setOpenAction(null)}>{t('project.close')}</Button>}
          >
            <div style={S.cardBody}>
              {(openAction === 'pause' || openAction === 'resume') && (
                <PauseControl key={openAction} api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus}
                  pausedMeans={pausedMeans} intent={openAction} />
              )}
              {openAction === 'policy' && <PolicyControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} />}
              {openAction === 'complete' && <CompleteControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} />}
              {openAction === 'template' && <SaveTemplateControl key={selectedWorkflow?.workflow_id ?? 'none'} api={api} workflow={selectedWorkflow} />}
            </div>
          </Card>
        </div>
      )}

      {skew !== null && (
        <div role="status" style={{ ...S.card, marginTop: '0.6rem' }}>
          <div style={S.cardBody}>
            {skew.behind === 'backend'
              ? t('skew.backendBehind', { pane: skew.pane, backend: skew.backend })
              : t('skew.paneBehind', { pane: skew.pane, backend: skew.backend })}
          </div>
        </div>
      )}

      <MetricCards graph={graph} projection={projection} narrow={columns !== 'three'} />

      <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)} style={{ margin: '0 0 0.75rem' }}>
        <TabsList aria-label={t('pane.title')} style={{ flexWrap: 'wrap', height: 'auto', justifyContent: 'flex-start' }}>
          {TABS.map((t2) => (
            <TabsTrigger key={t2} value={t2}>
              {t2 === 'graph'
                ? t('tab.graph')
                : t2 === 'projects'
                  ? t('tab.projects')
                  : t2 === 'board'
                    ? t('tab.board')
                    : t2 === 'agents'
                      ? t('tab.agents')
                      : t2 === 'attention'
                        ? t('tab.attention', { count: status.data?.attention_totals.open ?? 0 })
                        : t2 === 'settings'
                          ? t('tab.settings')
                          : t('tab.sessions')}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {status.error !== null && (
        <div style={S.empty}>
          {t('status.readFailed', { error: status.error })}
          {status.gaps.length > 0 && ` · ${status.gaps.join(' · ')}`}
        </div>
      )}

      {tab === 'graph' && columns === 'three' && (
        // The Workflow Studio on a wide page: three columns that fill the window, each panel scrolling on its own.
        // Every panel is fed by the same selection, so picking a node anywhere moves all of them to it.
        <div ref={(el) => { roomRef(el); gridEl.current = el }} style={{ display: 'grid', gap: '0.9rem',
          height: room || undefined, ...STUDIO_GRID.three,
          ...(sides ? { gridTemplateColumns: `${sides.left}px minmax(${SIDE_BOUNDS.canvasMin}px, 1fr) ${sides.right}px` } : {}) }}>
          <div ref={leftEl} style={{ gridArea: 'left', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0.9rem', position: 'relative' }}>
            <ColumnSplitter side="left" label={t('studio.resizeLeft')} width={() => leftEl.current?.getBoundingClientRect().width ?? 320}
              onWidth={(px) => resize({ left: px })} onDone={keepSides} onReset={resetSides} />
            <Slot grow={3}>
              <Inspector api={api} workflowId={effectiveId} nodeId={effectiveNode} onSelectNode={selectNode}
                reloadStatus={reloadStatus} events={log.events} detail={detail} reloadDetail={reloadDetail} />
            </Slot>
            <Slot grow={2}><ActivityCard log={log} nodeId={effectiveNode} /></Slot>
          </div>
          <div style={{ gridArea: 'canvas', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <Slot grow={1}>
              {effectiveId === null
                ? <FirstStepsCard api={api} status={status} onGo={(next) => (next === 'new-project' ? goNewProject() : setTab(next))} />
                : <CanvasCard api={api} status={status} workflowId={effectiveId} detail={detail} reloadDetail={reloadDetail}
                  direction={direction} onDirection={turn}
                  report={report} reloadReport={reloadReport} nodeId={effectiveNode} onSelectNode={selectNode} />}
            </Slot>
          </div>
          <div ref={rightEl} style={{ gridArea: 'right', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0.9rem', position: 'relative' }}>
            <ColumnSplitter side="right" label={t('studio.resizeRight')} width={() => rightEl.current?.getBoundingClientRect().width ?? 300}
              onWidth={(px) => resize({ right: px })} onDone={keepSides} onReset={resetSides} />
            <Slot grow={3}>
              <PlanPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode} />
            </Slot>
            <Slot grow={2}>
              <OrderPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode} />
            </Slot>
          </div>
        </div>
      )}

      {tab === 'graph' && columns !== 'three' && (
        // Narrower: the canvas first, the side panels under it, every panel at its natural height.
        <div style={{ display: 'grid', gap: '0.9rem', alignItems: 'start', ...STUDIO_GRID[columns] }}>
          <div style={{ gridArea: 'canvas', minWidth: 0 }}>
            {effectiveId === null
              ? <FirstStepsCard api={api} status={status} onGo={(next) => (next === 'new-project' ? goNewProject() : setTab(next))} />
              : <CanvasCard api={api} status={status} workflowId={effectiveId} detail={detail} reloadDetail={reloadDetail}
                  direction={direction} onDirection={turn}
                report={report} reloadReport={reloadReport} nodeId={effectiveNode} onSelectNode={selectNode} />}
          </div>
          <div style={{ gridArea: 'left', minWidth: 0 }}>
            <Inspector api={api} workflowId={effectiveId} nodeId={effectiveNode} onSelectNode={selectNode}
              reloadStatus={reloadStatus} events={log.events} detail={detail} reloadDetail={reloadDetail} />
            <ActivityCard log={log} nodeId={effectiveNode} />
          </div>
          <div style={{ gridArea: 'right', minWidth: 0 }}>
            <PlanPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode} />
            <OrderPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode} />
          </div>
        </div>
      )}

      {tab !== 'graph' && (
        // One column, capped so a line stays readable on a wide screen. The host-state panel used to fill a right
        // column on every tab (its viewport size included) — information for a diagnosis, now in Settings.
        <div style={{ maxWidth: 1400, minWidth: 0 }}>
          <div>
            {tab === 'projects' && (
              <>
                {/* The filing system: a project is what the person manages; "Show plan" opens it in the studio. */}
                <ProjectBar
                  api={api}
                  workflows={workflows}
                  refreshKey={log.cursor}
                  createAsk={createAsk}
                  onOpenWorkflow={(id) => {
                    setWorkflowId(id)
                    setNode(null)
                    setTab('graph')
                  }}
                />
                <p style={{ ...S.note, maxWidth: 900, marginTop: '0.75rem', color: C.textMuted }}>{t('pane.intro')}</p>
              </>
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
            {tab === 'settings' && (
              <>
                <OrchestratorChoiceCard />
                <SettingsPane api={api} />
                <DiagnosticsCard api={api} />
                <HostStateCard viewport={viewport} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** Tell the person when the orchestrator needs them (`notify.ts`): one read of the open Needs Attention items a
 *  minute — on the orchestrator bot, through the same door as every read — and a native notification for the
 *  items that are new since the last one. Backs off when the read fails (no backend there), stops with the plugin.
 *  The host shows these only while the person is away from Hermes and lets them switch plugin notifications off. */
function startAttentionWatch(ctx: PluginContext): void {
  const notify = ctx.os?.notify
  const storage = ctx.storage
  if (typeof notify !== 'function' || !storage) return
  const api = makeApi(ctx)
  const tr = (key: string, vars?: Record<string, string | number>): string => {
    const hostT = ctx.i18n?.t
    return typeof hostT === 'function' ? interpolate(hostT(key), vars) : translate('en', key, vars)
  }
  let failures = 0
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  // Quiet hours (Settings): read only when there is something new to announce, and kept for ten minutes, so an
  // idle tab reads nothing more than before.
  let quiet: { window: string; readAt: number } | null = null
  const quietWindow = async (): Promise<string> => {
    if (quiet && Date.now() - quiet.readAt < scaled(600_000)) return quiet.window
    try {
      const read = await api.settings({ projectId: null })
      const value = read.settings.find((s) => s.key === 'quiet_hours')?.value
      quiet = { window: typeof value === 'string' ? value : '', readAt: Date.now() }
    } catch {
      quiet = { window: '', readAt: Date.now() }  // unreadable: notify as before rather than stay silent
    }
    return quiet.window
  }
  // The browser harness runs this clock faster (`?watch=fast`); the app never sets it.
  const scaled = (ms: number): number => {
    const scale = (globalThis as { __orchestratorTimeScale?: unknown }).__orchestratorTimeScale
    return typeof scale === 'number' && scale > 0 ? ms * scale : ms
  }
  const tick = async (): Promise<void> => {
    try {
      const key = markKey(acting().profile)
      const page = await api.attention({ state: 'open', limit: 20 })
      const stored = storage.get<unknown>(key, null)
      const mark = typeof stored === 'number' ? stored : null
      const decision = decide(page.items, mark)
      const hush = decision.fresh.length > 0 && inQuietHours(await quietWindow(), new Date())
      const out = deliver(decision, mark, hush)
      storage.set(key, out.mark)
      const first = out.announce[0]
      if (first) {
        const where = first.workflow_title ? `${first.workflow_title}: ` : ''
        const what = `${where}${first.problem}`
        notify({
          title: out.announce.length === 1 ? tr('notify.one') : tr('notify.many', { count: out.announce.length }),
          body: what.length > 160 ? `${what.slice(0, 159)}…` : what,
          activate: PAGE_PATH,
        })
      }
      failures = 0
    } catch {
      failures += 1
    }
    if (!stopped) timer = setTimeout(() => { void tick() }, scaled(nextDelaySeconds(failures) * 1000))
  }
  // The first read waits a little: the app is starting, and nothing about an old question is urgent.
  timer = setTimeout(() => { void tick() }, scaled(20_000))
  ctx.onDispose?.(() => {
    stopped = true
    if (timer !== null) clearTimeout(timer)
  })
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
    // Which bot is the orchestrator: one choice for the app, kept in this plugin's own storage, and offered
    // where people look for it — Settings ▸ Plugins ▸ Orchestrator (and the pane's Settings tab).
    bindChoiceStorage(ctx.storage)
    if (typeof ctx.registerSettingsPage === 'function') {
      ctx.registerSettingsPage({ id: 'orchestrator', title: 'Orchestrator', icon: 'organization', order: 10,
        render: () => <div style={{ padding: '0.25rem 0' }}><OrchestratorChoiceCard /></div> })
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
    startAttentionWatch(ctx)
  },
}

export default plugin
