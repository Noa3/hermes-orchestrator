/** Boot the shipped pane the way Hermes Desktop does: load `plugin.js`, call `register(ctx)`, render the page.
 *
 *  `ctx.rest` is the host's plugin REST door (`/api/plugins/<id>/…`, throwing on a non-2xx answer with the
 *  status in the message, as `hermesApi` does). `?notInstalled=1` answers every read like a profile without
 *  our backend: 404 `{"detail":"Plugin not found"}` — the host's plugin gate, word for word.
 */
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'

import { harness } from './sdk'

type Contribution = { id: string; area: string; render?: () => ReactNode; data?: unknown }

const query = new URLSearchParams(window.location.search)
const notInstalled = query.get('notInstalled') === '1'

async function rest<T>(path: string): Promise<T> {
  if (notInstalled) throw new Error('404: {"detail":"Plugin not found"}')
  const answer = await fetch(`/api/plugins/hermes-orchestrator${path}`)
  const text = await answer.text()
  if (!answer.ok) throw new Error(`${answer.status}: ${text}`)
  return JSON.parse(text) as T
}

const contributions: Contribution[] = []
const ctx = {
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
  onDispose: () => undefined,
  i18n: {
    register(bundles: Record<string, unknown>) {
      harness.bundles = bundles
    },
  },
}

// Built as a separate file by the harness, at the path the import map does not touch.
const plugin = (await import('/plugin.js')) as { default: { register(c: typeof ctx): void } }
plugin.default.register(ctx)
const page = contributions.find((c) => c.area === 'routes')
const root = document.getElementById('root')
if (!page?.render || !root) throw new Error('the plugin registered no page')
document.documentElement.dataset.booted = '1'
createRoot(root).render(page.render())
