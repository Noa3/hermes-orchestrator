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
