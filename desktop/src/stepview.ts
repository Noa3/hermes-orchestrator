/** What the inspector says about one step (1.0.0 R5), as pure functions over the reads the page already has: how
 *  long the current attempt has been going, and why this bot does the step — from stored facts only. */

export type WhyAgent = {
  assignee: string | null
  /** 'choice': someone recorded the choice for the shown revision; 'plan': the plan names the bot; 'none'. */
  source: 'choice' | 'plan' | 'none'
  chosen_by: string | null
  chosen_at: string | null
  revision: number | null
  door: string | null
  role: string | null
  allowed: boolean | null
  allowed_list: string[]
}

/** Seconds between two ISO times (or now), or null when either is missing or unreadable. */
export function elapsedSeconds(fromIso: string | null | undefined, toIso: string | null | undefined, now = Date.now()): number | null {
  if (!fromIso) return null
  const from = Date.parse(fromIso)
  const to = toIso ? Date.parse(toIso) : now
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null
  return Math.round((to - from) / 1000)
}

/** "12m 34s", "1h 05m", "45s" — the inspector's duration, short like the mockup's. */
export function shortDuration(seconds: number | null): string {
  if (seconds === null) return '—'
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`
}

/** The lines under *Why this bot?*, as translation keys with their values: who chose it (or that the plan names
 *  it), the bot's role as the settings state it, and whether the allowed list admits it. Never a skill claim. */
export function whyLines(why: WhyAgent | null | undefined): Array<{ key: string; vars?: Record<string, string | number> }> {
  if (!why || !why.assignee) return [{ key: 'why.none' }]
  const out: Array<{ key: string; vars?: Record<string, string | number> }> = []
  if (why.source === 'choice') {
    out.push({ key: why.door === 'tool' ? 'why.chosenByAgent' : 'why.chosenByPerson',
      vars: { who: why.chosen_by ?? '—', rev: why.revision ?? '—' } })
  } else {
    out.push({ key: 'why.fromPlan' })
  }
  out.push(why.role ? { key: 'why.role', vars: { role: why.role } } : { key: 'why.noRole' })
  if (why.allowed === false) out.push({ key: 'why.notAllowed', vars: { list: why.allowed_list.join(', ') } })
  else if (why.allowed_list.length > 0) out.push({ key: 'why.allowed' })
  return out
}

/** A trail step's clock time ("12:41") in the viewer's zone, or '' when the store gave none. */
export function clockTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const t = new Date(iso)
  return Number.isNaN(t.getTime()) ? '' : t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
