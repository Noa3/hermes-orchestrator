/** The bots table in Settings: which of Hermes' bots the orchestrator may give work to (`allowed_agents`) and what
 *  each one is for (`agent_roles`), as one row per bot. SDK-free, so the rules below are tested with node:test.
 *
 *  The two settings stay what the backend stores and enforces (settings.py): `allowed_agents` is a list where the
 *  empty list means every bot Hermes has, `agent_roles` is text with one "bot: role" line per bot. The table only
 *  reads and writes them in that shape. */

/** A Hermes bot name, as the backend checks it (settings.py AGENT_NAME). */
const AGENT_NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/

export type BotRow = {
  name: string
  /** Hermes reports this bot now; a name only the settings mention is not known. */
  known: boolean
  /** The orchestrator may give it work. */
  on: boolean
  /** What it is for, from `agent_roles`; '' when it has no line. */
  role: string
  /** Hermes' own profile description, when it has one (read-only here). */
  description: string | null
}

/** `agent_roles` as (bot, role) pairs, in the order written — exactly what the backend reads (settings.py roles()):
 *  a line that is not "bot: role" is skipped. */
export function parseRoles(text: string): Array<[string, string]> {
  const out: Array<[string, string]> = []
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at < 0) continue
    const name = line.slice(0, at).trim()
    const role = line.slice(at + 1).trim()
    if (AGENT_NAME.test(name) && role) out.push([name, role])
  }
  return out
}

/** One row per bot: Hermes' bots in Hermes' order, then the names only the stored settings still mention (allowed
 *  list first, then roles), so nothing stored is hidden and each can be switched off or cleared. */
export function botRows(
  bots: ReadonlyArray<{ name: string; description?: string | null }>,
  allowed: readonly string[],
  rolesValue: string,
): BotRow[] {
  const roles = new Map(parseRoles(rolesValue))
  const every = allowed.length === 0
  const rows: BotRow[] = bots.map((b) => ({
    name: b.name,
    known: true,
    on: every || allowed.includes(b.name),
    role: roles.get(b.name) ?? '',
    description: b.description ?? null,
  }))
  const seen = new Set(rows.map((r) => r.name))
  for (const name of [...allowed, ...roles.keys()]) {
    if (seen.has(name)) continue
    seen.add(name)
    rows.push({ name, known: false, on: every || allowed.includes(name), role: roles.get(name) ?? '', description: null })
  }
  return rows
}

/** The allowed list after switching one bot on or off. All of Hermes' bots on (and no other name listed) is the
 *  empty list — "every bot", which also lets a bot added later get work. `null`: the change would leave no bot
 *  on, which the backend cannot store (an empty list means every bot), so the switch refuses it. */
export function allowedAfter(allowed: readonly string[], name: string, on: boolean, known: readonly string[]): string[] | null {
  const chosen = new Set(allowed.length === 0 ? known : allowed)
  if (on) chosen.add(name)
  else chosen.delete(name)
  if (chosen.size === 0) return null
  const shown = known.filter((n) => chosen.has(n))
  const rest = [...allowed, name].filter((n, i, all) => chosen.has(n) && !known.includes(n) && all.indexOf(n) === i)
  if (rest.length === 0 && shown.length === known.length) return []
  return [...shown, ...rest]
}

/** `agent_roles` from the table: one "bot: role" line per filled field, in the table's order; a role is one line. */
export function rolesText(rows: ReadonlyArray<{ name: string; role: string }>): string {
  return rows
    .map((r) => [r.name, r.role.replace(/\s+/g, ' ').trim()] as const)
    .filter(([, role]) => role !== '')
    .map(([name, role]) => `${name}: ${role}`)
    .join('\n')
}

/** The roles a save would change, from what to what (trimmed), in the table's order. `drafts` holds only the
 *  fields the person touched; an untouched field keeps its stored role. */
export function roleChanges(rows: readonly BotRow[], drafts: Readonly<Record<string, string>>): Array<{ name: string; from: string; to: string }> {
  return rows
    .filter((r) => r.name in drafts)
    .map((r) => ({ name: r.name, from: r.role, to: drafts[r.name]!.replace(/\s+/g, ' ').trim() }))
    .filter((c) => c.from !== c.to)
}
