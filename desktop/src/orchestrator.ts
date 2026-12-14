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
