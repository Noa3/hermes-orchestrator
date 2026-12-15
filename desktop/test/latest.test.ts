import assert from 'node:assert/strict'
import test from 'node:test'

import { EMPTY_RESOURCE, latestOnly, resourceStart, scopeKey, type ResourceState } from '../src/hooks/latest'

/** A promise the test settles by hand, so answers can arrive in any order. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

/** What the hooks do with an answer: apply it only while its ticket is current. */
async function readInto(gate: ReturnType<typeof latestOnly>, load: Promise<string>, shown: string[]): Promise<void> {
  const ticket = gate.begin()
  const value = await load
  if (gate.isCurrent(ticket)) shown.push(value)
}

test("the older workflow's answer arriving last does not overwrite the newer selection", async () => {
  const gate = latestOnly()
  const shown: string[] = []
  const workflowA = deferred<string>()
  const workflowB = deferred<string>()
  const a = readInto(gate, workflowA.promise, shown) // the person looked at A …
  const b = readInto(gate, workflowB.promise, shown) // … and switched to B before A answered
  workflowB.resolve('B')
  await b
  workflowA.resolve('A') // A's answer arrives last
  await a
  assert.deepEqual(shown, ['B'])
})

test('in order, every answer is applied', async () => {
  const gate = latestOnly()
  const shown: string[] = []
  const first = deferred<string>()
  const p1 = readInto(gate, first.promise, shown)
  first.resolve('1')
  await p1
  const second = deferred<string>()
  const p2 = readInto(gate, second.promise, shown)
  second.resolve('2')
  await p2
  assert.deepEqual(shown, ['1', '2'])
})

test('a reader that went away applies nothing that arrives afterwards', async () => {
  const gate = latestOnly()
  const shown: string[] = []
  const late = deferred<string>()
  const p = readInto(gate, late.promise, shown)
  gate.invalidate() // unmounted, or the selection changed with nothing new asked yet
  late.resolve('late')
  await p
  assert.deepEqual(shown, [])
})

test("switching the selection drops the old selection's data instead of showing it as the new one's", () => {
  const onA: ResourceState<string> = { ...EMPTY_RESOURCE, data: 'A detail', scope: scopeKey(['wf_a']), at: '10:00' }
  const toB = resourceStart(onA, scopeKey(['wf_b']))
  assert.equal(toB.data, null)
  assert.equal(toB.loading, true)
  assert.equal(toB.scope, scopeKey(['wf_b']))
})

test('a refresh of the same selection keeps what is shown while it loads (no flicker on every poll)', () => {
  const onA: ResourceState<string> = { ...EMPTY_RESOURCE, data: 'A detail', scope: scopeKey(['wf_a']), at: '10:00' }
  const again = resourceStart(onA, scopeKey(['wf_a']))
  assert.equal(again.data, 'A detail')
  assert.equal(again.loading, true)
})

test('a selection key tells null, undefined and the empty string apart', () => {
  assert.notEqual(scopeKey([null]), scopeKey(['']))
  assert.notEqual(scopeKey([undefined]), scopeKey([null]))
  assert.equal(scopeKey(['wf', 'n1']), scopeKey(['wf', 'n1']))
})
