import assert from 'node:assert/strict'
import test from 'node:test'

import { elapsedSeconds, shortDuration, whyLines, type WhyAgent } from '../src/stepview'

const base: WhyAgent = { assignee: 'coder', source: 'plan', chosen_by: null, chosen_at: null, revision: null, door: null,
  role: null, allowed: true, allowed_list: [] }

test('a duration reads short, like the mockup', () => {
  assert.equal(shortDuration(45), '45s')
  assert.equal(shortDuration(754), '12m 34s')
  assert.equal(shortDuration(3900), '1h 05m')
  assert.equal(shortDuration(null), '—')
})

test('elapsed time needs a start; an end before the start is not a duration', () => {
  assert.equal(elapsedSeconds('2026-12-15T10:00:00Z', '2026-12-15T10:12:34Z'), 754)
  assert.equal(elapsedSeconds(null, null), null)
  assert.equal(elapsedSeconds('2026-12-15T10:00:00Z', '2026-12-15T09:00:00Z'), null)
  assert.equal(elapsedSeconds('2026-12-15T10:00:00Z', null, Date.parse('2026-12-15T10:01:00Z')), 60)
})

test('why this bot: the plan, the role line, the allowed list — and nothing about skills', () => {
  assert.deepEqual(whyLines(base).map((l) => l.key), ['why.fromPlan', 'why.noRole'])
  assert.deepEqual(whyLines({ ...base, role: 'C# and the build', allowed_list: ['coder', 'vela'] }).map((l) => l.key),
    ['why.fromPlan', 'why.role', 'why.allowed'])
  const chosen = whyLines({ ...base, source: 'choice', chosen_by: 'user', revision: 3, door: 'ui' })
  assert.deepEqual(chosen[0], { key: 'why.chosenByPerson', vars: { who: 'user', rev: 3 } })
  assert.equal(whyLines({ ...base, source: 'choice', door: 'tool', chosen_by: 'agent', revision: 1 })[0]!.key, 'why.chosenByAgent')
  assert.equal(whyLines({ ...base, allowed: false, allowed_list: ['vela'] }).at(-1)!.key, 'why.notAllowed')
  assert.deepEqual(whyLines({ ...base, assignee: null, source: 'none' }), [{ key: 'why.none' }])
  assert.deepEqual(whyLines(undefined), [{ key: 'why.none' }])
})
