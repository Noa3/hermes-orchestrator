import assert from 'node:assert/strict'
import test from 'node:test'

import { actingProfile, scopedRequest, scopedSequence, type ProfileRoute, type ScopeHost } from '../src/scope'

type Call = { door: 'gateway' | 'profile'; route?: ProfileRoute | string; method: string }

/** A host whose two doors are visibly different: `request` is the window's gateway socket, `requestProfile`
 *  dials the route it is handed. Every call records which door it took, so a test can say where a write
 *  would have landed. */
function fakeHost(over: Partial<{
  owner: { connectionId: string | null; profile: string } | null
  focusedProfile: string
  gatewayProfile: string
  connectionId: string | null
  routes: ProfileRoute[] | (() => Promise<ProfileRoute[]>)
  withoutProfileDoor: boolean
  withoutRetain: boolean
}> = {}) {
  const calls: Call[] = []
  const retained: Array<ProfileRoute | string> = []
  const released: Array<ProfileRoute | string> = []
  const routes = over.routes ?? [
    { connectionId: 'local', mode: 'local' as const, primary: true as const, profile: 'default', targetProfile: 'default' },
    { connectionId: 'local', mode: 'local' as const, profile: 'code', targetProfile: 'code' },
  ]
  const host: ScopeHost = {
    owner: () => over.owner === undefined ? { connectionId: 'local', profile: 'code' } : over.owner,
    focusedProfile: () => over.focusedProfile ?? 'code',
    gatewayProfile: () => over.gatewayProfile ?? 'default',
    connectionId: () => over.connectionId === undefined ? 'local' : over.connectionId,
    request: (async (method: string) => {
      calls.push({ door: 'gateway', method })
      return { via: 'gateway' }
    }) as ScopeHost['request'],
  }
  if (!over.withoutProfileDoor) {
    host.requestProfile = (async (route: ProfileRoute | string, method: string) => {
      calls.push({ door: 'profile', route, method })
      return { via: 'profile' }
    }) as NonNullable<ScopeHost['requestProfile']>
    host.profileRoutes = async () => (typeof routes === 'function' ? routes() : routes)
  }
  if (!over.withoutRetain && !over.withoutProfileDoor) {
    host.retainProfile = async (route) => {
      retained.push(route)
      return () => { released.push(route) }
    }
  }
  return { host, calls, retained, released }
}

test('the acting profile is the one reads go to: the focused chat owner, not the gateway socket', () => {
  const { host } = fakeHost()
  assert.deepEqual(actingProfile(host), { profile: 'code', connectionId: 'local', viaGateway: false, chosen: false })
})

test('without a focused owner it falls back to the focused profile, then to default', () => {
  assert.equal(actingProfile(fakeHost({ owner: null }).host).profile, 'code')
  assert.equal(actingProfile(fakeHost({ owner: null, focusedProfile: '' }).host).profile, 'default')
})

test('a write for another profile goes through that profile route, never the gateway socket', async () => {
  const { host, calls } = fakeHost()
  const answer = await scopedRequest<{ via: string }>(host, 'plugin.x.project_create', {})
  assert.equal(answer.via, 'profile')
  assert.equal(calls.length, 1)
  assert.equal(calls[0]?.door, 'profile')
  assert.equal((calls[0]?.route as ProfileRoute).profile, 'code')
})

test('when the focused chat IS the gateway profile, the gateway socket is used', async () => {
  const { host, calls } = fakeHost({ owner: { connectionId: 'local', profile: 'default' } })
  assert.equal(actingProfile(host).viaGateway, true)
  await scopedRequest(host, 'm', {})
  assert.deepEqual(calls.map((c) => c.door), ['gateway'])
})

test('profile names compare like the host does: case and the empty name', async () => {
  const { host, calls } = fakeHost({ owner: { connectionId: 'local', profile: 'Default' }, gatewayProfile: '' })
  await scopedRequest(host, 'm', {})
  assert.deepEqual(calls.map((c) => c.door), ['gateway'])
})

test('no route for the profile: the bare name is passed, which the host only accepts for a sole local source', async () => {
  const { host, calls } = fakeHost({ routes: [] })
  await scopedRequest(host, 'm', {})
  assert.equal(calls[0]?.door, 'profile')
  assert.equal(calls[0]?.route, 'code')
})

test('a failing route list does not divert the write to the gateway either', async () => {
  const { host, calls } = fakeHost({ routes: async () => { throw new Error('ipc down') } })
  await scopedRequest(host, 'm', {})
  assert.deepEqual(calls.map((c) => c.door), ['profile'])
})

test('a desktop without the profile door refuses instead of writing to the gateway profile', async () => {
  const { host, calls } = fakeHost({ withoutProfileDoor: true })
  await assert.rejects(scopedRequest(host, 'm', {}), /profile "code".*nothing was sent/s)
  assert.equal(calls.length, 0)
})

test('a sequence holds the route open from the first call to the last, then releases it', async () => {
  const { host, calls, retained, released } = fakeHost()
  const order: string[] = []
  const out = await scopedSequence(host, async (request) => {
    order.push(`retained:${retained.length}`)
    await request('session.create', {})
    await request('prompt.submit', {})
    order.push(`released:${released.length}`)
    return 'done'
  })
  assert.equal(out, 'done')
  assert.deepEqual(order, ['retained:1', 'released:0'])
  assert.equal(released.length, 1)
  assert.deepEqual(calls.map((c) => `${c.door}:${c.method}`), ['profile:session.create', 'profile:prompt.submit'])
})

test('a sequence releases the route when it throws', async () => {
  const { host, released } = fakeHost()
  await assert.rejects(scopedSequence(host, async () => { throw new Error('boom') }), /boom/)
  assert.equal(released.length, 1)
})

test('a sequence on the gateway profile needs no retain', async () => {
  const { host, retained, calls } = fakeHost({ owner: { connectionId: 'local', profile: 'default' } })
  await scopedSequence(host, async (request) => request('session.create', {}))
  assert.equal(retained.length, 0)
  assert.deepEqual(calls.map((c) => c.door), ['gateway'])
})

test('an older desktop without retain still runs the sequence on the right profile', async () => {
  const { host, calls } = fakeHost({ withoutRetain: true })
  await scopedSequence(host, async (request) => request('session.create', {}))
  assert.deepEqual(calls.map((c) => c.door), ['profile'])
})
