/**
 * Only the newest request may write. A selection (workflow, node, agent) can change while a read is out; when the
 * older answer arrives last it must not overwrite what the person now looks at. Each request takes a ticket; an
 * answer is applied only while its ticket is still the latest, and a change of selection invalidates every ticket
 * handed out before it. Pure, so the ordering can be tested with promises that settle out of order.
 */

export interface LatestOnly {
  /** A ticket for a request starting now; every earlier ticket stops being current. */
  begin(): number
  /** Whether an answer carrying this ticket may still be applied. */
  isCurrent(ticket: number): boolean
  /** Invalidate every ticket handed out so far (the selection changed, or the reader went away). */
  invalidate(): void
}

export function latestOnly(): LatestOnly {
  let current = 0
  return {
    begin: () => {
      current += 1
      return current
    },
    isCurrent: (ticket) => ticket === current,
    invalidate: () => {
      current += 1
    },
  }
}

/** A read's state, with the selection it belongs to: data of another selection is never shown as this one's. */
export interface ResourceState<T> {
  data: T | null
  loading: boolean
  error: string | null
  gaps: string[]
  at: string | null
  /** The selection the data belongs to (`scopeKey` of the request that produced it). */
  scope: string | null
}

export const EMPTY_RESOURCE: ResourceState<never> = { data: null, loading: false, error: null, gaps: [], at: null, scope: null }

/** The state when a read starts for `scope`. Same selection: keep showing what is there while it refreshes (no
 *  flicker on every poll). Another selection: drop it — the old workflow's data must not stand in for the new one. */
export function resourceStart<T>(state: ResourceState<T>, scope: string | null): ResourceState<T> {
  if (state.scope === scope) return { ...state, loading: true, error: null }
  return { data: null, loading: true, error: null, gaps: [], at: null, scope }
}

/** A stable text for a selection: the parts that say *which* thing is read, not how often (a poll counter is not
 *  part of it). `null`/`undefined` parts are kept apart from the empty string. */
export function scopeKey(parts: readonly unknown[]): string {
  return parts.map((p) => (p === null ? '\u0000null' : p === undefined ? '\u0000undef' : String(p))).join('\u0001')
}
