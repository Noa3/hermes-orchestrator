import assert from 'node:assert/strict'
import test from 'node:test'

import {
  CHOICE_KEY,
  choiceLists,
  choosableProfiles,
  isUnknownMethod,
  makeChoiceStore,
  probeFromAnswer,
  probeFromError,
  type ChoiceStorage,
} from '../src/orchestrator'
import { actingProfile, scopedRequest, type ProfileRoute, type ScopeHost } from '../src/scope'

function memoryStorage(initial: Record<string, unknown> = {}): ChoiceStorage & { data: Record<string, unknown> } {
  const data = { ...initial }
  return {
    data,
    get: <T,>(key: string, fallback: T): T => (key in data ? (data[key] as T) : fallback),
    set: (key, value) => { data[key] = value },
    remove: (key) => { delete data[key] },
  }
}

test('the choice is kept in plugin storage and read back on the next start', () => {
  const storage = memoryStorage()
  const first = makeChoiceStore(storage)
  assert.equal(first.get(), null)
  first.set('  alpha ')
  assert.equal(storage.data[CHOICE_KEY], 'alpha')
  assert.equal(makeChoiceStore(storage).get(), 'alpha')
})

test('clearing the choice removes it, and an empty name is no choice', () => {
  const storage = memoryStorage({ [CHOICE_KEY]: 'alpha' })
  const store = makeChoiceStore(storage)
  store.set('   ')
  assert.equal(store.get(), null)
  assert.equal(CHOICE_KEY in storage.data, false)
  assert.equal(makeChoiceStore(memoryStorage({ [CHOICE_KEY]: 42 })).get(), null)
})

test('subscribers hear every change; a host without storage still has a choice for the session', () => {
  const store = makeChoiceStore(null)
  let heard = 0
  const off = store.subscribe(() => { heard += 1 })
  store.set('alpha')
  assert.equal(store.get(), 'alpha')
  off()
  store.set(null)
  assert.equal(heard, 1)
})

function host(chosen: string | null, calls: Array<{ door: string; route?: unknown; method: string }>): ScopeHost {
  const routes: ProfileRoute[] = [
    { connectionId: 'local', mode: 'local', primary: true, profile: 'default', targetProfile: 'default' },
    { connectionId: 'local', mode: 'local', profile: 'alpha', targetProfile: 'alpha' },
    { connectionId: 'local', mode: 'local', profile: 'code', targetProfile: 'code' },
  ]
  return {
    owner: () => ({ connectionId: 'local', profile: 'code' }),
    focusedProfile: () => 'code',
    gatewayProfile: () => 'default',
    connectionId: () => 'local',
    chosen: () => chosen,
    request: (async (method: string) => { calls.push({ door: 'gateway', method }); return {} }) as ScopeHost['request'],
    requestProfile: (async (route: ProfileRoute | string, method: string) => {
      calls.push({ door: 'profile', route, method })
      return {}
    }) as NonNullable<ScopeHost['requestProfile']>,
    profileRoutes: async () => routes,
  }
}

test('with an orchestrator chosen, every call goes to it — whichever bot is focused', async () => {
  const calls: Array<{ door: string; route?: unknown; method: string }> = []
  const h = host('alpha', calls)
  assert.deepEqual(actingProfile(h), { profile: 'alpha', connectionId: 'local', viaGateway: false, chosen: true })
  await scopedRequest(h, 'plugin.hermes-orchestrator.read', { path: '/status' })
  await scopedRequest(h, 'plugin.hermes-orchestrator.pause', {})
  assert.deepEqual(calls.map((c) => [c.door, (c.route as ProfileRoute).profile]), [['profile', 'alpha'], ['profile', 'alpha']])
})

test('the chosen profile that IS the gateway profile uses the gateway socket', async () => {
  const calls: Array<{ door: string; route?: unknown; method: string }> = []
  const h = host('default', calls)
  assert.equal(actingProfile(h).viaGateway, true)
  await scopedRequest(h, 'plugin.hermes-orchestrator.read', { path: '/status' })
  assert.equal(calls[0]?.door, 'gateway')
})

test('without a choice, the pane follows the focused chat as before', () => {
  assert.deepEqual(actingProfile(host(null, [])), { profile: 'code', connectionId: 'local', viaGateway: false, chosen: false })
})

test('a profile without the plugin is told apart from a failing one', () => {
  const missing = probeFromError(new Error('unknown method: plugin.hermes-orchestrator.read — not available on this Hermes backend'))
  assert.equal(missing.state, 'missing')
  assert.equal(probeFromError(new Error('socket closed')).state, 'error')
  assert.equal(isUnknownMethod('JSON-RPC error -32601'), true)
  assert.deepEqual(probeFromAnswer({ ok: true, status: 200, body: { plugin_version: '0.5.5' } }), { state: 'ready', version: '0.5.5' })
  assert.equal(probeFromAnswer({ ok: false, status: 503 }).state, 'error')
})

test('the profiles to choose from are listed once each, local first', () => {
  assert.deepEqual(choosableProfiles([
    { profile: 'alpha', mode: 'remote', connectionId: 'nas' },
    { profile: 'default', mode: 'local', connectionId: 'local' },
    { profile: 'Alpha', mode: 'local', connectionId: 'local' },
    { profile: '', mode: 'local', connectionId: 'local' },
  ]), ['default', 'Alpha'])
})

test('"not set up here" is every way a profile without our backend answers — and nothing else', async () => {
  const { isNotInstalledHere } = await import('../src/orchestrator')
  // The host's plugin gate: installed but not enabled in that profile.
  assert.equal(isNotInstalledHere('404: {"detail":"Plugin not found"}'), true)
  // Not installed in that profile at all: no plugin route is mounted, FastAPI's own 404 (seen in the real app).
  assert.equal(isNotInstalledHere('/health: 404: {"detail":"Not Found"}'), true)
  // The RPC read door on a chosen bot without the plugin (JSON-RPC -32601).
  assert.equal(isNotInstalledHere('unknown method: plugin.hermes-orchestrator.read'), true)
  // A backend that is there but degraded, or a network failure, is something else.
  assert.equal(isNotInstalledHere('503: {"ok":false,"gaps":["board not readable"]}'), false)
  assert.equal(isNotInstalledHere('Failed to fetch'), false)
  assert.equal(isNotInstalledHere(null), false)
})

test('choosing the orchestrator asks the tab, once, to continue with a new project in that bot', async () => {
  const { requestStartFlow, takeStartFlow } = await import('../src/orchestrator')
  const storage = memoryStorage()
  requestStartFlow(storage, 'Alpha', 1_000)
  assert.equal(takeStartFlow(storage, 'default', 2_000), false, 'another bot does not take it')
  assert.equal(takeStartFlow(storage, 'alpha', 2_000), true, 'the chosen bot does, whatever the case')
  assert.equal(takeStartFlow(storage, 'alpha', 3_000), false, 'only once')
})

test('a request nobody took for ten minutes is dropped, not acted on later by surprise', async () => {
  const { requestStartFlow, takeStartFlow } = await import('../src/orchestrator')
  const storage = memoryStorage()
  requestStartFlow(storage, 'alpha', 0)
  assert.equal(takeStartFlow(storage, 'alpha', 10 * 60_000 + 1), false)
  assert.equal(takeStartFlow(storage, 'alpha', 10 * 60_000 + 2), false)
  assert.equal(takeStartFlow(memoryStorage({ startFlow: 'garbage' }), 'alpha', 0), false)
})

test('the orchestrator dropdown offers the bots where the backend answers; the rest are for setting up', () => {
  const rows = [
    { profile: 'default', probe: { state: 'missing' as const, detail: 'unknown method' } },
    { profile: 'alpha', probe: { state: 'ready' as const, version: '1.0.5' } },
    { profile: 'code', probe: null },
    { profile: 'vela', probe: { state: 'error' as const, detail: 'timed out' } },
    { profile: 'runa', probe: { state: 'ready' as const, version: '1.0.4' } },
  ]
  const lists = choiceLists(rows, null)
  assert.deepEqual(lists.ready.map((r) => r.profile), ['alpha', 'runa'])
  assert.deepEqual(lists.setup.map((r) => r.profile), ['default', 'vela'])
  assert.equal(lists.checking, 1)
})

test('the chosen bot stays in the dropdown even when it does not answer right now, so the choice stays visible', () => {
  const rows = [
    { profile: 'alpha', probe: { state: 'error' as const, detail: 'gateway down' } },
    { profile: 'runa', probe: { state: 'ready' as const, version: '1.0.5' } },
  ]
  const lists = choiceLists(rows, 'Alpha')
  assert.deepEqual(lists.ready.map((r) => r.profile), ['alpha', 'runa'])
  assert.equal(lists.ready[0]!.probe?.state, 'error')
  // It is also offered for setting up, because something is wrong with it.
  assert.deepEqual(lists.setup.map((r) => r.profile), ['alpha'])
  // A chosen bot Hermes no longer lists at all is still shown as the choice.
  assert.deepEqual(choiceLists(rows, 'gone').ready.map((r) => r.profile), ['gone', 'runa'])
})
