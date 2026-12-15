import assert from 'node:assert/strict'
import test from 'node:test'

import { decide, markKey, nextDelaySeconds } from '../src/notify'

const item = (id: number, state = 'open') => ({ id, state, problem: `p${id}` })

test('the first read only sets the mark: old questions are not announced after installing', () => {
  assert.deepEqual(decide([item(3), item(7)], null), { fresh: [], mark: 7, baseline: true })
  assert.deepEqual(decide([], null), { fresh: [], mark: 0, baseline: true })
})

test('only items above the mark are new, oldest first; the mark moves to the highest id seen', () => {
  const out = decide([item(9), item(7), item(8)], 7)
  assert.deepEqual(out.fresh.map((i) => i.id), [8, 9])
  assert.equal(out.mark, 9)
  assert.equal(out.baseline, false)
})

test('nothing new, nothing announced — and a resolved item never is', () => {
  assert.deepEqual(decide([item(5), item(6)], 6).fresh, [])
  assert.deepEqual(decide([item(8, 'resolved')], 7).fresh, [])
  assert.equal(decide([item(8, 'resolved')], 7).mark, 8)
})

test('the mark never moves backwards (an older list read later)', () => {
  assert.equal(decide([item(2)], 10).mark, 10)
})

test('once a minute while reads work; backing off to fifteen minutes when they do not', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(nextDelaySeconds), [60, 120, 240, 480, 900, 900, 900])
})

test('one mark per orchestrator profile, case-folded like the host does', () => {
  assert.equal(markKey('Alpha'), 'attentionMark:alpha')
  assert.equal(markKey(' '), 'attentionMark:default')
})

test('quiet hours: inside the window, overnight windows wrap, an empty or broken spec is never quiet', async () => {
  const { inQuietHours } = await import('../src/notify')
  const at = (h: number, m = 0) => new Date(2026, 11, 15, h, m)
  assert.equal(inQuietHours('22:00-07:00', at(23, 30)), true)
  assert.equal(inQuietHours('22:00-07:00', at(6, 59)), true)
  assert.equal(inQuietHours('22:00-07:00', at(7, 0)), false)
  assert.equal(inQuietHours('22:00-07:00', at(12)), false)
  assert.equal(inQuietHours('12:00-13:30', at(13, 15)), true)
  assert.equal(inQuietHours('12:00-13:30', at(11, 59)), false)
  assert.equal(inQuietHours('', at(23)), false)
  assert.equal(inQuietHours('late', at(23)), false)
})

test('during quiet hours nothing is announced and the mark stays, so it all comes once they end', async () => {
  const { deliver } = await import('../src/notify')
  const fresh = decide([item(4), item(5)], 3)
  assert.deepEqual(deliver(fresh, 3, true), { announce: [], mark: 3 })
  assert.deepEqual(deliver(fresh, 3, false).announce.map((i) => i.id), [4, 5])
  assert.equal(deliver(fresh, 3, false).mark, 5)
  // The first read only sets the baseline, quiet or not.
  assert.deepEqual(deliver(decide([item(9)], null), null, true), { announce: [], mark: 9 })
})
