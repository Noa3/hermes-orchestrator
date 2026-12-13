/**
 * Session facts read from the host, plus the one push signal we subscribe to.
 *
 * Why this file is separate from `api.ts`: `api.ts` talks to OUR backend through `ctx.rest`, and this
 * file talks to the HERMES host through `host.request`. Two different doors, two different failure
 * modes — a backend that is down returns an HTTP status we can read, while a host whose gateway has
 * not opened yet throws before the call is even made.
 *
 * Every method name and field below is copied from the host's own contract, with the line it was read
 * at. Nothing here is a guess: `session.list` and `session.active_list` are registered gateway methods,
 * and the row shapes are the generated contract's.
 */
/** The one host door this file uses, declared structurally so the module has no import at all.
 *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1461 */
export type HostRequest = {
  request<T = unknown>(method: string, params?: Record<string, unknown>, timeoutMs?: number): Promise<T>
}

/** The roster-refetch signal. The payload is `{ profiles?, changes?, full_refresh?, broadcast_id? }`,
 *  i.e. a hint that something moved — NOT a diff we could apply, so the only honest use is "re-read".
 *  verified: /opt/hermes-agent/tui_gateway/contracts/events.py:948 (`event("sessions.changed", …)`)
 *  verified: /opt/hermes-agent/apps/shared/src/gateway-contract.generated.ts:6726-6732 (payload shape) */
export const SESSIONS_CHANGED = 'sessions.changed'

/** `session.list` row — "Human-facing stored sessions, most recent first".
 *  verified: /opt/hermes-agent/apps/shared/src/gateway-contract.generated.ts:3574-3584 */
export type StoredSession = {
  id: string
  resolved_id?: string
  title?: string
  preview?: string
  started_at?: number | string
  message_count?: number
  live_message_count?: number
  source?: string
  _lineage_root_id?: string
}

/** `session.active_list` item — live sessions in this process, with the busy state.
 *  verified: /opt/hermes-agent/apps/shared/src/gateway-contract.generated.ts:3602-3614 */
export type LiveSession = {
  current: boolean
  id: string
  last_active?: number | string
  message_count?: number
  model?: string
  preview?: string
  session_key?: string
  source?: string
  started_at?: number | string
  status: LiveSessionStatus
  title?: string
}

/** Busy state of a live session. `session.status` is NOT this — its result is `{ output: string }`
 *  (gateway-contract.generated.ts:3767-3772), so reading busy from it would be a bug.
 *  verified: /opt/hermes-agent/apps/shared/src/gateway-contract.generated.ts:3615 */
export type LiveSessionStatus = 'idle' | 'starting' | 'waiting' | 'working' | 'streaming' | 'resuming'

export type HostRead<T> = { ok: boolean; rows: T[]; gaps: string[] }

/** Stored sessions. The server denies sub-agent and kanban sources on this method, so this table can
 *  never be the orchestrator's worker list — we say so in the pane instead of implying coverage.
 *  verified: /opt/hermes-agent/apps/shared/src/gateway-contract.generated.ts:7158-7159 (doc + params/result)
 *  verified: /opt/hermes-agent/tui_gateway/methods_session.py:443 (`@method("session.list")`) */
export async function fetchStoredSessions(
  host: HostRequest,
  limit = 25,
): Promise<HostRead<StoredSession>> {
  try {
    const result = await host.request<{ sessions?: StoredSession[] }>('session.list', { limit })
    const rows = Array.isArray(result?.sessions) ? result.sessions : []
    return {
      ok: true,
      rows,
      gaps: [
        'session.list denies sub-agent and kanban sources (gateway-contract.generated.ts:7158), ' +
          'so worker sessions never appear here.',
      ],
    }
  } catch (error) {
    return { ok: false, rows: [], gaps: [hostGap('session.list', error)] }
  }
}

/** Live sessions in this process, in insertion order — this is where `status` (busy) comes from.
 *  verified: /opt/hermes-agent/apps/shared/src/gateway-contract.generated.ts:7118-7119 (doc + params/result) */
export async function fetchActiveSessions(host: HostRequest): Promise<HostRead<LiveSession>> {
  try {
    const result = await host.request<{ sessions?: LiveSession[] }>('session.active_list', {})
    const rows = Array.isArray(result?.sessions) ? result.sessions : []
    return { ok: true, rows, gaps: [] }
  } catch (error) {
    return { ok: false, rows: [], gaps: [hostGap('session.active_list', error)] }
  }
}

/** `host.request` throws before the first gateway socket opens, and the message is the useful part.
 *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1463-1467 */
function hostGap(method: string, error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error)
  return `${method} failed: ${detail} — the gateway socket may not be open yet.`
}

/** A minimal external store, so a host push can wake a React component without a state library.
 *  React reads it through `useSyncExternalStore`; this file stays free of React so it is testable. */
export type Pulse = {
  notify: () => void
  subscribe: (listener: () => void) => () => void
  snapshot: () => number
  lastAt: () => number | null
}

export function createPulse(): Pulse {
  let count = 0
  let lastAt: number | null = null
  const listeners = new Set<() => void>()
  return {
    notify: () => {
      count += 1
      lastAt = Date.now()
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    snapshot: () => count,
    lastAt: () => lastAt,
  }
}

/** Module-level so `register()` (which runs once per load) and the page (which mounts and unmounts)
 *  share one counter. The host tracks the `onEvent` disposer itself when it is created inside
 *  `register()`, so a reload disposes the listener and re-registers against this same store.
 *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:394 (`onEvent: … track(...)`)
 *  verified: /opt/hermes-agent/apps/desktop/src/contrib/runtime-loader.ts:500-516 (reload = dispose + register) */
export const sessionPulse: Pulse = createPulse()
