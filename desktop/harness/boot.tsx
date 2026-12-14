/** Boot the shipped pane the way Hermes Desktop does: load `plugin.js`, call `register(ctx)`, render the page.
 *
 *  `ctx.rest` is the host's plugin REST door (`/api/plugins/<id>/…`, throwing on a non-2xx answer with the
 *  status in the message, as `hermesApi` does). `?notInstalled=1` answers every read like a profile without
 *  our backend: 404 `{"detail":"Plugin not found"}` — the host's plugin gate, word for word.
 */
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'

import { harnessTranslate, harness } from './sdk'

type Contribution = { id: string; area: string; render?: () => ReactNode; data?: unknown }

const query = new URLSearchParams(window.location.search)
// `?watch=fast`: the notification watcher runs on a 1/40 clock (first read after 0.5 s, then every 1.5 s).
// Set before register(), which starts the watcher.
if (query.get('watch') === 'fast') (globalThis as unknown as { __orchestratorTimeScale: number }).__orchestratorTimeScale = 1 / 40
const notInstalled = query.get('notInstalled') === '1'

async function rest<T>(path: string): Promise<T> {
  if (notInstalled) throw new Error('404: {"detail":"Plugin not found"}')
  const answer = await fetch(`/api/plugins/hermes-orchestrator${path}`)
  const text = await answer.text()
  if (!answer.ok) throw new Error(`${answer.status}: ${text}`)
  return JSON.parse(text) as T
}

const contributions: Contribution[] = []
const disposers: Array<() => void> = []
type SettingsPage = { id: string; title: string; render: () => ReactNode }
const settingsPages: SettingsPage[] = []
/** The host's plugin storage: app-wide, namespaced `hermes.plugin.<id>.` (contrib/plugin.ts:55-61). */
const storagePrefix = 'hermes.plugin.hermes-orchestrator.'
const storage = {
  get<T>(key: string, fallback: T): T {
    const raw = localStorage.getItem(storagePrefix + key)
    if (raw === null) return fallback
    try { return JSON.parse(raw) as T } catch { return fallback }
  },
  set(key: string, value: unknown) { localStorage.setItem(storagePrefix + key, JSON.stringify(value)) },
  remove(key: string) { localStorage.removeItem(storagePrefix + key) },
}
const ctx = {
  storage,
  // The host's OS door: recorded, so a check can see what would have been shown (contrib/plugin.ts:63-75).
  os: {
    notify(input: Record<string, unknown>) {
      ;(window as unknown as { __harness: { calls: unknown[] } }).__harness.calls.push(
        { door: 'os', method: 'notify', params: input })
    },
  },
  onDispose(fn: () => void) {
    disposers.push(fn)
  },
  registerSettingsPage(page: SettingsPage) {
    settingsPages.push(page)
    return () => undefined
  },
  rest,
  registerMany(list: Contribution[]) {
    contributions.push(...list)
    return () => undefined
  },
  register(item: Contribution) {
    contributions.push(item)
    return () => undefined
  },
  onEvent: () => () => undefined,
  i18n: {
    register(bundles: Record<string, unknown>) {
      harness.bundles = bundles
    },
    // The host's non-reactive translator against the active locale (i18n/plugin-i18n.ts:70-72).
    t: (key: string) => harnessTranslate(key),
  },
}

// Built as a separate file by the harness, at the path the import map does not touch.
const plugin = (await import('/plugin.js')) as { default: { register(c: typeof ctx): void } }
plugin.default.register(ctx)
const root = document.getElementById('root')
if (!root) throw new Error('no #root')
// `?view=settings` renders the plugin's Settings ▸ Plugins page instead of its route, as the host would there.
const view = query.get('view')
const page = view === 'settings' ? settingsPages[0] : contributions.find((c) => c.area === 'routes')
if (!page?.render) throw new Error(view === 'settings' ? 'the plugin registered no settings page' : 'the plugin registered no page')
document.documentElement.dataset.booted = '1'
document.documentElement.dataset.settingsPages = String(settingsPages.length)
createRoot(root).render(page.render())
