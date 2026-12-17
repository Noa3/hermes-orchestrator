/** Which bot is the orchestrator — one choice for the whole app.
 *
 *  The pane is part of Hermes Desktop and appears beside every bot's chats; the backend (projects, plans,
 *  the planning agent, the control plane) lives in ONE profile. Without a choice the pane follows the chat in
 *  focus, as it always did; with a choice every read, write and planning session goes to the chosen profile,
 *  whichever bot's chat is on screen. The other bots stay what they are: workers on Hermes' shared board.
 *
 *  Kept apart from the SDK (storage is injected) so `desktop/test/orchestrator.test.ts` can exercise it. The
 *  host's plugin storage is app-wide and namespaced to this plugin (`hermes.plugin.<id>.*`), which is the
 *  scope this choice has: a person picks the orchestrator once, not once per bot.
 */

/** `ctx.storage` (apps/desktop/src/contrib/plugin.ts `PluginStorage`). */
export interface ChoiceStorage {
  get<T>(key: string, fallback: T): T
  set(key: string, value: unknown): void
  remove(key: string): void
}

export interface ChoiceStore {
  /** The chosen profile, or null: follow the chat in focus. */
  get(): string | null
  set(profile: string | null): void
  subscribe(listener: () => void): () => void
}

export const CHOICE_KEY = 'orchestratorProfile'

function clean(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export function makeChoiceStore(storage: ChoiceStorage | null): ChoiceStore {
  // A host without plugin storage still gets a working choice for this session; it just is not kept.
  let memory: string | null = null
  let current: string | null = clean(storage ? storage.get<unknown>(CHOICE_KEY, null) : null)
  const listeners = new Set<() => void>()
  return {
    get: () => (storage ? current : memory),
    set(profile) {
      const next = clean(profile)
      if (storage) {
        if (next === null) storage.remove(CHOICE_KEY)
        else storage.set(CHOICE_KEY, next)
        current = next
      } else {
        memory = next
      }
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** One probe of a profile: does an orchestrator backend answer there, and which version. */
export type ProfileProbe =
  | { state: 'ready'; version: string }
  | { state: 'missing'; detail: string }
  | { state: 'error'; detail: string }

/** One bot as the choice card sees it: its name and what its `/health` answered (`null`: still checking). */
export type ChoiceRow = { profile: string; probe: ProfileProbe | null }

/** What the orchestrator choice offers. `ready`: the bots where our backend answers — the dropdown's entries —
 *  with the chosen bot always among them (first), even while it does not answer, so the current choice stays
 *  visible. `setup`: the bots it is not set up in or that fail, for the "set it up elsewhere" lines. `checking`:
 *  how many still have no answer. */
export function choiceLists(rows: readonly ChoiceRow[], chosen: string | null): {
  ready: ChoiceRow[]
  setup: ChoiceRow[]
  checking: number
} {
  const key = (name: string): string => name.trim().toLowerCase()
  const mine = chosen === null ? null : key(chosen)
  const own = mine === null ? [] : [rows.find((r) => key(r.profile) === mine) ?? { profile: chosen!, probe: null }]
  const ready = [...own, ...rows.filter((r) => r.probe?.state === 'ready' && key(r.profile) !== mine)]
  const setup = rows.filter((r) => r.probe !== null && r.probe.state !== 'ready')
  return { ready, setup, checking: rows.filter((r) => r.probe === null).length }
}

/** The host's answer for a method no plugin registered in that profile (tui_gateway/contracts/registry.py:74,
 *  JSON-RPC -32601). It is what a profile without this plugin — or with one older than the shared read —
 *  answers to `plugin.hermes-orchestrator.read`. */
export function isUnknownMethod(message: string): boolean {
  return /unknown method/i.test(message) || /-32601/.test(message) || /method not found/i.test(message)
}

/** Whether a read failed because the profile it went to has no backend of ours. Every way that profile answers:
 *  the host's plugin gate, `404 "Plugin not found"`, for a plugin installed but not enabled there
 *  (hermes_cli/web_server.py `_plugin_api_runtime_gate`); FastAPI's own `404 "Not Found"` when the plugin is not
 *  installed there at all, so no plugin route is mounted (seen in the real app on a bot without the backend); and
 *  "unknown method" from the RPC read door (`isUnknownMethod`). Our backend itself never answers 404 for
 *  `/health`, which is the read this is asked about. A degraded backend (503) or a network error is not this. */
export function isNotInstalledHere(error: string | null): boolean {
  if (error === null) return false
  return (/\b404\b/.test(error) && /not found/i.test(error)) || isUnknownMethod(error)
}

export function probeFromAnswer(answer: unknown): ProfileProbe {
  const body = (answer as { ok?: boolean; status?: number; body?: { plugin_version?: unknown } } | null) ?? null
  if (body && body.ok && typeof body.body?.plugin_version === 'string') {
    return { state: 'ready', version: body.body.plugin_version }
  }
  return { state: 'error', detail: `unexpected answer (status ${body?.status ?? '—'})` }
}

export function probeFromError(error: unknown): ProfileProbe {
  const message = error instanceof Error ? error.message : String(error)
  return isUnknownMethod(message) ? { state: 'missing', detail: message } : { state: 'error', detail: message }
}

/** The profiles a person can choose from, once each, local routes first, in the host's own order. */
export function choosableProfiles(routes: ReadonlyArray<{ profile: string; mode: string; connectionId: string }>): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const route of [...routes].sort((a, b) => Number(b.mode === 'local') - Number(a.mode === 'local'))) {
    const name = route.profile.trim() || 'default'
    const k = name.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(name)
  }
  return out
}

/** The storage key of the one-shot "continue with a new project" request. */
export const START_FLOW_KEY = 'startFlow'
const START_FLOW_TTL_MS = 10 * 60_000

/** Choosing the orchestrator (Settings ▸ Plugins, or the tab's own settings) asks the tab to continue with a new
 *  project in that bot: the tab opens on Projects with the "New project" form open. Stored, because the tab is a
 *  different page that mounts after the choice; addressed to one bot, so another bot's tab ignores it. */
export function requestStartFlow(storage: ChoiceStorage | null | undefined, profile: string, now: number = Date.now()): void {
  storage?.set(START_FLOW_KEY, { flow: 'new-project', profile: profile.trim().toLowerCase(), at: now })
}

/** Whether the tab acting on `profile` should continue with a new project now. Taking it clears it, so it happens
 *  once; a request older than ten minutes is dropped instead of surprising someone later. */
export function takeStartFlow(storage: ChoiceStorage | null | undefined, profile: string, now: number = Date.now()): boolean {
  if (!storage) return false
  const raw = storage.get<unknown>(START_FLOW_KEY, null)
  if (raw === null) return false
  const flag = raw as { flow?: unknown; profile?: unknown; at?: unknown }
  const valid = typeof flag === 'object' && flag.flow === 'new-project' && typeof flag.profile === 'string'
    && typeof flag.at === 'number'
  if (!valid || now - (flag.at as number) > START_FLOW_TTL_MS) {
    storage.remove(START_FLOW_KEY)
    return false
  }
  if (flag.profile !== profile.trim().toLowerCase()) return false
  storage.remove(START_FLOW_KEY)
  return true
}
