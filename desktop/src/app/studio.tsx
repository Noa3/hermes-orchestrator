/** The Orchestrator page itself: the header, the studio layout, the tabs and the emergency stop.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, host, pluginSettingsHref, SegmentedControl, Tabs, TabsList, TabsTrigger, useValue, type PluginContext, type ReadableAtom } from '@hermes/plugin-sdk'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { type GraphDirection } from '../graph'
import { versionSkew } from '../versionSkew'
import { takeStartFlow } from '../orchestrator'
import {
  SIDE_BOUNDS, clampSides, readSides, shownWorkflows, type StudioSides, studioColumns, type StudioColumns, type StudioGraph,
  type StudioProjection,
} from '../studio'
import { C } from '../theme'
import { makeApi, PLUGIN_ID, acting, isNotInstalledHere, orchestratorChoice, type Api, type ValidateReport } from '../api'
import { Badge, Card, ConfirmControl, ExpertView, MutationOutcomeView, Pick, S, Slot } from '../components/kit'
import { BOARD_POLL_MS, DIRECTION_KEY, LOCAL_PLUGIN_ID, LOCAL_PLUGIN_VERSION, PAUSE_SCOPE_FALLBACK, SIDES_KEY, VERB, VIEW_KEY } from '../constants'
import { AgentsPane, BoardPane, HostSessionsCards, HostStateCard, SessionPane } from '../features/agents'
import { AttentionView } from '../features/attention'
import { CompleteControl, Inspector, PauseControl, PolicyControl } from '../features/inspector'
import { MetricCards, OrderPanel, PlanPanel } from '../features/plan'
import { ProgressCard } from '../features/progress'
import { AcceptanceControl, ClosingReportView } from '../features/acceptance'
import { FirstStepsCard, NoPlanCard, ProjectBar } from '../features/projects'
import { DiagnosticsCard, NotSetUpHere, OrchestratorChoiceCard, SettingsPane } from '../features/settings'
import { ActivityCard, CanvasCard, CreateWorkflowForm, DryRunCard, SaveTemplateControl } from '../features/workflow'
import { useElementWidth, useEventLog, useMutation, useResource, useRoomBelow, useT } from '../hooks/pane'

export const TABS = ['graph', 'projects', 'board', 'agents', 'sessions', 'attention', 'settings'] as const

export type Tab = (typeof TABS)[number]

/** The tabs a person planning work uses; the board's raw import and the host's session list join them in the
 *  expert view. */
export const SIMPLE_TABS: readonly Tab[] = ['graph', 'projects', 'agents', 'attention', 'settings']

export type PaneView = 'simple' | 'expert'

export function OrchestratorPage({ ctx }: { ctx: PluginContext }): JSX.Element {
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

/** The handle between a side column and the canvas: drag it, or focus it and use ← / →; a double-click (or Enter)
 *  gives the column back to the automatic layout. It sits in the grid gap, on the side column's inner edge, and
 *  reports the width the person asked for — the studio clamps and stores it. */
export function ColumnSplitter({ side, width, onWidth, onDone, onReset, label }: {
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
 *  It stops our delegating, not Hermes' dispatcher and not a worker mid-turn, and it says so before the confirm. */
export function EmergencyPanel({ api, counts, onDone, onClose }: {
  api: Api
  counts: { open: number; held_by_stop: number }
  onDone: () => void
  onClose: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const busy = mutation.outcome.phase === 'running'
  const run = (paused: boolean): void => {
    void mutation.run(() => api.mutate.pauseAll({ paused }), `${VERB.pauseAll} ${paused}`).then(onDone)
  }
  return (
    <div data-emergency-panel style={{ ...S.card, marginTop: '0.75rem' }}>
      <div style={S.cardHead}>{t('emergency.title')}</div>
      <div style={S.cardBody}>
        {mutation.outcome.phase === 'settled' ? (
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); onClose() }} />
        ) : (
          <>
            <p style={{ margin: '0 0 0.4rem' }}>{t('emergency.scope')}</p>
            {/* The header button already said which one the person wants (stop while plans are open, else the way
                back), so that window opens at once; declining it closes the panel. */}
            {counts.open > 0 && (
              <ConfirmControl disabled={null} busy={busy} destructive openNow onCancel={onClose}
                buttonLabel={t('emergency.do.stop')} onClick={() => run(true)}>
                {t('emergency.ack.stop', { count: counts.open })}
              </ConfirmControl>
            )}
            {counts.held_by_stop > 0 && (
              <div style={{ marginTop: counts.open > 0 ? '0.6rem' : 0 }}>
                <ConfirmControl disabled={null} busy={busy} openNow={counts.open === 0} onCancel={onClose}
                  buttonLabel={t('emergency.do.resume')} onClick={() => run(false)}>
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

export type HeaderAction = 'dry' | 'new' | 'pause' | 'resume' | 'policy' | 'complete' | 'template'

/** Grid areas per layout: the canvas gets the room, the side columns stay readable (handoff V2 § 7). */
/** The header's lifecycle badge: running and done read live, waiting and acceptance as needing a look, a failure as one. */
const LIFECYCLE_TONE: Record<string, 'live' | 'stale' | 'error' | 'plain'> = {
  running: 'live', completed: 'live', reviewing: 'stale', waiting: 'stale', blocked: 'stale', paused: 'stale',
  failed: 'error', abandoned: 'plain', draft: 'plain', validated: 'plain',
}

export const STUDIO_GRID: Record<StudioColumns, React.CSSProperties> = {
  three: {
    gridTemplateColumns: 'minmax(280px, 340px) minmax(420px, 1fr) minmax(260px, 330px)',
    gridTemplateAreas: '"left canvas right"',
  },
  'canvas-first': { gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gridTemplateAreas: '"canvas canvas" "left right"' },
  stacked: { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateAreas: '"canvas" "left" "right"' },
}

export function OrchestratorForProfile({ ctx, profile, chosen }: { ctx: PluginContext; profile: string; chosen: boolean }): JSX.Element {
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
  // Simple unless the person chose the expert view (kept for the app, like the column widths).
  const [view, setView] = useState<PaneView>(() => (ctx.storage?.get<unknown>(VIEW_KEY, 'simple') === 'expert' ? 'expert' : 'simple'))
  const expert = view === 'expert'
  const chooseView = (next: PaneView): void => {
    setView(next)
    ctx.storage?.set(VIEW_KEY, next)
    if (next === 'simple') {
      setTab((now) => (SIMPLE_TABS.includes(now) ? now : 'graph'))
      setOpenAction((now) => (now === 'dry' || now === 'new' || now === 'template' ? null : now))
    }
  }
  const log = useEventLog(api, workflowId)
  // Something was logged for this plan (an item raised, a card moved by a hook, a write): the header's state, its
  // attention pill and the progress read from /status follow — not only while the board is polled.
  const seenCursor = useRef(log.cursor)
  useEffect(() => {
    if (log.cursor === seenCursor.current) return
    seenCursor.current = log.cursor
    reloadStatus()
  }, [log.cursor, reloadStatus])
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

  // The plans this view offers: in the simple view only those that belong to a project (a deleted project's plan is
  // kept but decoupled), so a page without projects is empty and says so (studio.ts shownWorkflows).
  const allWorkflows = status.data?.workflows ?? []
  const { shown: workflows, withoutProject } = shownWorkflows(allWorkflows, expert)
  const effectiveId = (workflowId !== null && workflows.some((w) => w.workflow_id === workflowId) ? workflowId : null)
    ?? workflows[0]?.workflow_id ?? null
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
  // Open items plus workers asking a person right now (M102-13): both wait on the person.
  const waitingOnYou = (selectedWorkflow?.attention?.open ?? 0) + (selectedWorkflow?.attention?.questions ?? 0)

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
    <ExpertView.Provider value={expert}>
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
            <Pick
              label={t('studio.pickWorkflow')}
              value={effectiveId ?? ''}
              placeholder={t('option.select')}
              width="clamp(12rem, 30vw, 22rem)"
              options={workflows.map((w) => {
                const plan = w.title ?? w.key ?? w.workflow_id
                return {
                  value: w.workflow_id,
                  // The project first, as the head reads ("Project · plan"); the state in the open list only.
                  label: w.project && w.project.name.trim() !== plan.trim() ? `${w.project.name} · ${plan}` : plan,
                  hint: t(`lifecycle.${w.lifecycle?.state ?? w.status ?? 'draft'}`),
                }
              })}
              onChange={(v) => {
                setWorkflowId(v)
                setNode(null)
                setOpenAction(null)
              }}
            />
          )}
        </span>
        <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
          {expert && (
            <span style={S.version}>
              pane v{LOCAL_PLUGIN_VERSION} · api v{serving ?? 'unknown'}
            </span>
          )}
          {profileBadge}
          {/* The simple view names the backend only when something is wrong with it; the state is on the element
              either way, for a check that waits for a reachable backend. */}
          <span data-backend-state={health.error ? 'unreachable' : mismatch ? 'mismatch' : health.data ? 'ok' : 'unknown'}
            style={{ display: 'inline-flex' }}>
            {(expert || health.error || mismatch) && (
              <Badge tone={mismatch ? 'stale' : health.error ? 'error' : 'live'}>
                {health.error
                  ? t('badge.backend.unreachable')
                  : mismatch
                    ? t('badge.backend.mismatch')
                    : t('badge.backend.ok')}
              </Badge>
            )}
          </span>
          {expert && <Badge tone={log.tone}>{log.detail}</Badge>}
          {emergency && (emergency.open > 0 || emergency.held_by_stop > 0) && (
            <Button variant={emergencyOpen ? 'secondary' : 'outline'} size="sm" type="button"
              title={t('emergency.hint')} onClick={() => { setEmergencyOpen(true); setEmergencyKey((k) => k + 1) }}>
              {emergency.open > 0 ? t('emergency.button') : t('emergency.resumeButton')}
            </Button>
          )}
          <Button data-head-reload variant="ghost" size="sm" type="button" onClick={() => { reloadStatus(); reloadHealth(); reloadDetail() }}>
            {t('pane.reload')}
          </Button>
          <span role="group" aria-label={t('view.label')} title={t('view.hint')} data-view-toggle={view}>
            <SegmentedControl<PaneView> sizing="content" value={view} onChange={chooseView}
              options={[{ id: 'simple', label: t('view.simple') }, { id: 'expert', label: t('view.expert') }]} />
          </span>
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
          {/* Like the mockup: where this is ("Project / Orchestrator"), then "project · plan", then the plan's state
              as a person reads it (the derived lifecycle), its autonomy, and how many things wait for them. */}
          <div data-head-crumb style={{ fontSize: 11, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.textMuted }}>
            {selectedWorkflow?.project ? `${selectedWorkflow.project.name} / ${t('studio.root')}` : t('studio.root')}
          </div>
          <div data-head-title style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.25, color: C.text }}>
            {selectedWorkflow?.project && selectedWorkflow.project.name.trim() !== title.trim()
              ? `${selectedWorkflow.project.name} · ${title}` : title}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem', marginTop: '0.35rem' }}>
            {selectedWorkflow && (
              <>
                <span data-head-lifecycle title={selectedWorkflow.lifecycle?.reason ?? undefined}>
                  <Badge tone={LIFECYCLE_TONE[selectedWorkflow.lifecycle?.state ?? selectedWorkflow.status ?? ''] ?? 'plain'}>
                    {t(`lifecycle.${selectedWorkflow.lifecycle?.state ?? selectedWorkflow.status ?? 'draft'}`)}
                  </Badge>
                </span>
                <Badge tone={selectedWorkflow.policy.mode === 'manual' ? 'plain' : 'live'}>
                  {t('head.mode', { mode: t(`policy.mode.short.${selectedWorkflow.policy.mode}`) })}
                </Badge>
                {waitingOnYou > 0 && (
                  <Button data-head-attention variant="outline" size="xs" type="button" onClick={() => setTab('attention')}
                    title={t('head.attentionHint')}>
                    {waitingOnYou === 1 ? t('head.attentionOne') : t('head.attention', { count: waitingOnYou })}
                  </Button>
                )}
                {expert && (
                  <>
                    <Badge tone="plain">{t('studio.rev', { rev: selectedWorkflow.head?.revision ?? 0 })}</Badge>
                    <Badge tone="plain">
                      {selectedWorkflow.board ? t('studio.board', { board: selectedWorkflow.board }) : t('studio.noBoard')}
                    </Badge>
                    <Badge tone="plain">v{LOCAL_PLUGIN_VERSION}</Badge>
                  </>
                )}
              </>
            )}
            {/* Without a plan the Workflow tab itself says why and what to do; the expert gets the short form here. */}
            {!selectedWorkflow && expert && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('studio.none')}</span>}
          </div>
        </div>
        {(expert || !noWorkflow) && <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
          {/* The dry run, a plan typed as JSON and saving a template are the expert's tools; a person planning
              work starts from a project and its Plan & build. Without a plan the simple view offers none of them. */}
          {expert && (
            <>
              <Button type="button" size="sm" variant={openAction === 'dry' ? 'secondary' : 'outline'}
                disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : undefined}
                onClick={() => toggle('dry')}>{t('action.dryRun')}</Button>
              <Button type="button" size="sm" variant={openAction === 'new' ? 'secondary' : 'outline'}
                onClick={() => toggle('new')}>{t('action.newWorkflow')}</Button>
            </>
          )}
          <Button type="button" size="sm" variant={openAction === 'policy' ? 'secondary' : 'outline'}
            disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : undefined}
            onClick={() => toggle('policy')}>{t('action.policy')}</Button>
          {expert && (
            <Button type="button" size="sm" variant={openAction === 'template' ? 'secondary' : 'outline'}
              disabled={noWorkflow} title={noWorkflow ? t('action.needsWorkflow') : t('template.saveHint')}
              onClick={() => toggle('template')}>{t('action.template')}</Button>
          )}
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
        </div>}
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
                  pausedMeans={pausedMeans} intent={openAction} onClose={() => setOpenAction(null)} />
              )}
              {openAction === 'policy' && <PolicyControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} />}
              {openAction === 'complete' && selectedWorkflow && (
                // The end of a plan: the person's verdict on the result first, then completing it, then the closing
                // report built from records (1.0.0 R9).
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <AcceptanceControl api={api} workflowId={selectedWorkflow.workflow_id} verdict={detail.data?.verdict ?? null}
                    onRecorded={() => { reloadDetail(); reloadStatus() }} />
                  <CompleteControl api={api} workflow={selectedWorkflow} reloadStatus={reloadStatus} />
                  <ClosingReportView api={api} workflowId={selectedWorkflow.workflow_id}
                    refreshKey={`${selectedWorkflow.status}|${detail.data?.verdict?.id ?? 0}|${log.cursor}`} />
                </div>
              )}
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

      {/* Progress of a plan; with no plan there is nothing to measure, and zeros would read as a plan at 0 %. */}
      {!noWorkflow && <MetricCards graph={graph} projection={projection} narrow={columns !== 'three'} />}

      <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)} style={{ margin: '0 0 0.75rem' }}>
        <TabsList aria-label={t('pane.title')} style={{ flexWrap: 'wrap', height: 'auto', justifyContent: 'flex-start' }}>
          {(expert ? TABS : SIMPLE_TABS).map((t2) => (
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
                        ? t('tab.attention', { count: (status.data?.attention_totals.open ?? 0) + (status.data?.attention_totals.questions ?? 0) })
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

      {tab === 'graph' && noWorkflow && (
        // Nothing to draw: one column that says why and leads to the step that fills it, then the first steps.
        <div data-no-workflow style={{ maxWidth: 900, display: 'grid', gap: '0.9rem' }}>
          <NoPlanCard api={api} withoutProject={expert ? 0 : withoutProject} refreshKey={log.cursor}
            onGo={(next) => (next === 'new-project' ? goNewProject() : setTab('projects'))} />
          <FirstStepsCard api={api} status={status} onGo={(next) => (next === 'new-project' ? goNewProject() : setTab(next))} />
        </div>
      )}

      {tab === 'graph' && !noWorkflow && columns === 'three' && (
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
            {expert && <Slot grow={2}><ActivityCard log={log} nodeId={effectiveNode} /></Slot>}
          </div>
          <div style={{ gridArea: 'canvas', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <Slot grow={1}>
              <CanvasCard api={api} status={status} workflowId={effectiveId!} detail={detail} reloadDetail={reloadDetail}
                direction={direction} onDirection={turn}
                report={report} reloadReport={reloadReport} nodeId={effectiveNode} onSelectNode={selectNode} />
            </Slot>
          </div>
          <div ref={rightEl} style={{ gridArea: 'right', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0.9rem', position: 'relative' }}>
            <ColumnSplitter side="right" label={t('studio.resizeRight')} width={() => rightEl.current?.getBoundingClientRect().width ?? 300}
              onWidth={(px) => resize({ right: px })} onDone={keepSides} onReset={resetSides} />
            <Slot grow={3}>
              <PlanPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode}
                revision={selectedWorkflow?.head?.revision ?? null} />
            </Slot>
            <Slot grow={2}>
              <ProgressCard api={api} workflowId={effectiveId} detail={detail.data} lifecycle={selectedWorkflow?.lifecycle?.state ?? null}
                onSelectNode={selectNode} onOpenAttention={() => setTab('attention')} />
            </Slot>
            {expert && (
              <Slot grow={2}>
                <OrderPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode} />
              </Slot>
            )}
          </div>
        </div>
      )}

      {tab === 'graph' && !noWorkflow && columns !== 'three' && (
        // Narrower: the canvas first, the side panels under it, every panel at its natural height.
        <div style={{ display: 'grid', gap: '0.9rem', alignItems: 'start', ...STUDIO_GRID[columns] }}>
          <div style={{ gridArea: 'canvas', minWidth: 0 }}>
            <CanvasCard api={api} status={status} workflowId={effectiveId!} detail={detail} reloadDetail={reloadDetail}
              direction={direction} onDirection={turn}
              report={report} reloadReport={reloadReport} nodeId={effectiveNode} onSelectNode={selectNode} />
          </div>
          <div style={{ gridArea: 'left', minWidth: 0 }}>
            <Inspector api={api} workflowId={effectiveId} nodeId={effectiveNode} onSelectNode={selectNode}
              reloadStatus={reloadStatus} events={log.events} detail={detail} reloadDetail={reloadDetail} />
            {expert && <ActivityCard log={log} nodeId={effectiveNode} />}
          </div>
          <div style={{ gridArea: 'right', minWidth: 0 }}>
            <PlanPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode}
                revision={selectedWorkflow?.head?.revision ?? null} />
            <ProgressCard api={api} workflowId={effectiveId} detail={detail.data} lifecycle={selectedWorkflow?.lifecycle?.state ?? null}
              onSelectNode={selectNode} onOpenAttention={() => setTab('attention')} />
            {expert && <OrderPanel graph={graph} projection={projection} nodeId={effectiveNode} onSelectNode={selectNode} />}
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
                  workflows={allWorkflows}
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
                {expert && <HostStateCard viewport={viewport} />}
              </>
            )}
          </div>
        </div>
      )}
    </div>
    </ExpertView.Provider>
  )
}
