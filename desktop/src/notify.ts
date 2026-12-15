/** When the orchestrator needs a person, tell them — once per question, while they are away.
 *
 *  Needs Attention only helps if someone looks at the tab. This decides, from one cheap read of the open items,
 *  which are NEW since the last notification: a stored high-water mark of item ids (per orchestrator profile, so
 *  switching bots does not re-announce another bot's questions), and on the very first run the items already
 *  there count as seen — installing the plugin must not fire a burst about old questions. Delivery is the host's
 *  native notification (`ctx.os.notify`), which Hermes shows only while the person is away from the app, throttles
 *  per plugin, and lets them switch off under Settings ▸ Notifications. No SDK import, so
 *  `desktop/test/notify.test.ts` covers it.
 */

export type OpenItem = { id: number; state: string; problem?: string | null; workflow_title?: string | null }

export type Decision<T extends OpenItem> = {
  /** Items to announce now, oldest first. */
  fresh: T[]
  /** The mark to store: the highest id seen, announced or not. */
  mark: number
  /** True when this read only set the first mark (nothing announced). */
  baseline: boolean
}

export function decide<T extends OpenItem>(items: readonly T[], mark: number | null): Decision<T> {
  const ids = items.map((i) => i.id).filter((id) => Number.isFinite(id))
  const highest = ids.length > 0 ? Math.max(...ids) : 0
  if (mark === null) return { fresh: [], mark: highest, baseline: true }
  const fresh = items.filter((i) => i.state === 'open' && i.id > mark).sort((a, b) => a.id - b.id)
  return { fresh, mark: Math.max(mark, highest), baseline: false }
}

/** Seconds until the next read: once a minute while the read works; after failures (no backend there, gateway
 *  down) doubling from two minutes up to fifteen, so a bot without the plugin costs almost nothing. */
export function nextDelaySeconds(consecutiveFailures: number): number {
  if (consecutiveFailures <= 0) return 60
  return Math.min(900, 120 * 2 ** (consecutiveFailures - 1))
}

/** The storage key of the mark for one orchestrator profile. */
export function markKey(profile: string): string {
  return `attentionMark:${(profile.trim() || 'default').toLowerCase()}`
}

/** Whether `now` (the desktop's local time) falls inside a quiet-hours window "HH:MM-HH:MM"; the end may be
 *  earlier than the start (overnight). An empty or unreadable window is never quiet — the server refuses a bad
 *  one, so this only guards against an old value. */
export function inQuietHours(window: string, now: Date): boolean {
  const m = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(window.trim())
  if (!m) return false
  const start = Number(m[1]) * 60 + Number(m[2])
  const end = Number(m[3]) * 60 + Number(m[4])
  if (start === end || start >= 1440 || end >= 1440) return false
  const at = now.getHours() * 60 + now.getMinutes()
  return start < end ? at >= start && at < end : at >= start || at < end
}

/** What to announce and which mark to keep. During quiet hours nothing is announced and the old mark stays, so
 *  what came up meanwhile is announced once, when the window ends; the very first read only sets the baseline. */
export function deliver<T extends OpenItem>(decision: Decision<T>, mark: number | null, quiet: boolean): { announce: T[]; mark: number } {
  if (decision.baseline || mark === null) return { announce: [], mark: decision.mark }
  if (quiet && decision.fresh.length > 0) return { announce: [], mark }
  return { announce: decision.fresh, mark: decision.mark }
}
