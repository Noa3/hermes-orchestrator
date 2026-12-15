/** The pane's hooks: the translator, reads that survive reordering, mutations, the event log and the worker trails.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { usePluginI18n } from '@hermes/plugin-sdk'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type GraphDoc as CanvasGraph, type NodeActivity, type ProjectionRow as CanvasProjection } from '../graph'
import { EMPTY_RESOURCE, latestOnly, resourceStart, scopeKey, type LatestOnly, type ResourceState } from '../hooks/latest'
import { interpolate, translate, type Translate } from '../i18n'
import { cardStep, stepLabel, workerLine, type RunNow, type TrailStep } from '../worker'
import { nextCursor, ReadFailure, PLUGIN_ID, type Api, type EventRow, type GraphDoc, type MutationResult, type ProjectionRow, type VerificationItem } from '../api'
import { type Tone } from '../components/kit'
import { LOG_WINDOW, POLL_MS, TRAIL_POLL_MS } from '../constants'

/** The recent tool calls of a running worker, by name: read from OUR backend (`GET /worker-trail`, which reads the
 *  worker profile's session store read-only), every few seconds while this hook is mounted — it is mounted only in
 *  the inspector, for the selected node — and only while the attempt runs. No host session is touched. */
export function useWorkerTrail(api: Api, run: RunNow | null, taskId: string | null, board: string | null):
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
export function useT(): Translate {
  const hostT = usePluginI18n(PLUGIN_ID)
  return useMemo<Translate>(
    () =>
      typeof hostT === 'function'
        ? (key, vars) => interpolate(hostT(key), vars)
        : (key, vars) => translate('en', key, vars),
    [hostT],
  )
}

/** The three states a read can be in, kept visible. `error` renders its message rather than an
 *  empty table, because an empty table would be a lie about the system being empty. */
export type Load<T> = ResourceState<T>

/** One read, kept honest against reordering. `deps` decide when it is read again; `scope` names *which thing* it
 *  reads (the selected workflow, node, board …). Every request takes a ticket (`hooks/latest.ts`): an answer is
 *  applied only while its ticket is the newest, so a slow answer for the workflow the person just left cannot
 *  overwrite the one they now look at; and a change of `scope` drops the old data at once instead of showing it
 *  as the new selection's while that loads. Without `scope`, a re-read keeps the data it has (a poll does not
 *  flicker) and only the ordering guard applies. */
export function useResource<T>(load: () => Promise<T>, deps: readonly unknown[], scope: readonly unknown[] = []): [Load<T>, () => void] {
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
        // A load may answer null on purpose (nothing selected to read); it has no gaps then.
        const gaps = (data as { gaps?: unknown } | null)?.gaps
        const honest = (data as { honesty?: { gaps?: unknown } } | null)?.honesty?.gaps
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
export type MutationPhase = 'idle' | 'running' | 'settled'

export type MutationOutcome = {
  phase: MutationPhase
  /** The last thing this control tried, kept while running so the label can say WHICH verb is in flight. */
  label: string | null
  result: MutationResult | null
  transportError: string | null
}

export const IDLE_MUTATION: MutationOutcome = { phase: 'idle', label: null, result: null, transportError: null }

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
export function useMutation() {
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

/** The live log. Cursor-based polling with a single in-flight read: a slow response never overlaps
 *  the next one, and the cursor only advances over rows we actually kept, so no event is applied
 *  twice and none is skipped (§ 6 "cursor, not clock"). */
export function useEventLog(api: Api, workflowId: string | null): {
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
export function nodeActivity(items: readonly VerificationItem[], t: Translate,
  steps: Record<string, TrailStep | null> = {}): Record<string, NodeActivity> {
  const out: Record<string, NodeActivity> = {}
  for (const item of items) {
    const line = workerLine(item.run ?? null)
    const blocked = item.board_status === 'blocked'
    if (!line && !blocked) continue
    let worker: { text: string; tone: NodeActivity['tone']; live: boolean } | null = null
    let detail: string | undefined
    if (line) {
      const kind = line.key.slice('worker.'.length)
      // A live worker's latest tool call is the card's first line (GET /worker-trail): a fresh call is itself a sign
      // of life. The heartbeat line moves below it. A stale pulse keeps its own words.
      const step = kind === 'running' ? steps[item.node_id] ?? null : null
      const own = t(`worker.node.${kind}`, line.vars)
      const text = step ? t('node.toolcall', { tool: stepLabel(step) }) : own
      if (step) detail = own
      worker = { text: item.run && item.run.attempt > 1 ? `#${item.run.attempt} ${text}` : text, tone: line.tone,
        live: line.tone === 'live' }
    }
    if (blocked) {
      // Why it waits, in the host's own word (block_kind) — or that Hermes gave up on it (A15) — before the worker line.
      const why = item.derived_state === 'failed' ? 'failed' : item.block_kind ? item.block_kind : 'stopped'
      const known = ['failed', 'stopped', 'needs_input', 'dependency', 'capability', 'transient'].includes(why)
      out[item.node_id] = { text: t(`node.blocked.${known ? why : 'other'}`), tone: why === 'failed' ? 'error' : 'stale',
        live: false, ...(worker ? { detail: worker.text } : {}) }
      continue
    }
    if (worker) out[item.node_id] = { ...worker, ...(detail ? { detail } : {}) }
  }
  return out
}


/** Every running card's latest tool call, by node: one batched read of `GET /worker-trail` every 3 s while any
 *  node's attempt runs, nothing while none does. */
export function useRunningSteps(api: Api, items: readonly VerificationItem[], board: string | null):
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

export function toCanvasGraph(graph: GraphDoc | null): CanvasGraph | null {
  if (graph === null) return null
  return {
    nodes: graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      ...(n.title !== null && n.title !== undefined ? { title: n.title } : {}),
      ...(n.assignee !== null && n.assignee !== undefined ? { assignee: n.assignee } : {}),
      ...(n.summary ? { summary: n.summary } : {}),
    })),
    edges: graph.edges.map((e) => ({
      source: e.source,
      target: e.target,
      ...(e.condition !== null && e.condition !== undefined ? { condition: e.condition } : {}),
    })),
  }
}

export function toCanvasProjection(rows: readonly ProjectionRow[]): CanvasProjection[] {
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

/** The width of an element, kept current — the studio lays itself out by the space it actually has. A
 *  callback ref, so an element that is unmounted and mounted again (a tab switch) is measured again. */
export function useElementWidth(): [(el: HTMLDivElement | null) => void, number] {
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

/** The height from an element's top edge to the bottom of the area that scrolls it — the room the studio may
 *  fill, so the page itself does not scroll and every panel scrolls on its own (handoff V2 § 7). Measured
 *  against the nearest scrolling ancestor, not the window: in Hermes Desktop the route sits above the status
 *  bar, and the window's height would overshoot by exactly that bar. `reserve` is what still follows below the
 *  element inside that area (the page's bottom padding). Re-measured on resize and after every render. */
export function useRoomBelow(minimum: number, reserve: number): [(el: HTMLDivElement | null) => void, number] {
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
