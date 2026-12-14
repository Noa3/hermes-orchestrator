import assert from 'node:assert/strict'
import test from 'node:test'

import {
  CHOICE_KEY,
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
