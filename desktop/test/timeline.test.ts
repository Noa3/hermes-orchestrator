import assert from 'node:assert/strict'
import test from 'node:test'

import { nextActions, readySteps, timelineBars } from '../src/timeline'

const NOW = Date.parse('2026-12-15T12:00:00Z')

test('the timeline draws measured time only: a bar per started phase, open-ended bars end now, nothing in the future', () => {
  const rows = [
    { id: 'req', phase: 'Plan', started: '2026-12-15T10:00:00Z', finished: '2026-12-15T10:20:00Z' },
    { id: 'arch', phase: 'Plan', started: '2026-12-15T10:20:00Z', finished: '2026-12-15T10:40:00Z' },
    { id: 'api', phase: 'Develop', started: '2026-12-15T10:40:00Z', finished: null },
    { id: 'tests', phase: 'Tests', started: null, finished: null },
  ]
  const t = timelineBars(rows, NOW)
  assert.deepEqual(t.lanes.map((l) => l.name), ['Plan', 'Develop', 'Tests'])
  const [plan, develop, tests] = t.lanes
  assert.deepEqual([plan!.start, plan!.end, plan!.open], [0, 40 / 120, false])
  assert.deepEqual([develop!.start, develop!.end, develop!.open], [40 / 120, 1, true])
  assert.equal(tests!.start, null, 'a phase that never started has no bar, not a guessed one')
  assert.equal(t.spanSeconds, 7200)
  assert.equal(t.nowAt, 1)
})

test('no started step means no timeline, said as such', () => {
  const t = timelineBars([{ id: 'a', phase: null, started: null, finished: null }], NOW)
  assert.equal(t.spanSeconds, 0)
  assert.equal(t.lanes[0]!.start, null)
})

test('next action: what needs a person first, then what can start, then what runs — each with its reason', () => {
  const actions = nextActions({
    attention: [{ id: 7, node_id: 'tests', cause_class: 'needs_input', problem: 'Which port?' }],
    lifecycle: 'running',
    rows: [
      { id: 'api', title: 'Network API', state: 'running', assignee: 'mica' },
      { id: 'lobby', title: 'Lobby', state: null, assignee: 'mica', ready: true },
      { id: 'tests', title: 'Integration tests', state: 'blocked', assignee: 'vela' },
    ],
  })
  assert.deepEqual(actions.map((a) => a.key), ['next.answer', 'next.startOne', 'next.runningOne'], 'one of each: no "and 0 more"')
  assert.deepEqual(actions[0]!.vars, { problem: 'Which port?', step: 'Integration tests' })
  assert.equal(actions[0]!.attentionId, 7)
})

test('a plan whose work is all done waits for acceptance; a paused one says so; nothing to do is said too', () => {
  assert.deepEqual(nextActions({ attention: [], lifecycle: 'reviewing', rows: [] }).map((a) => a.key), ['next.accept'])
  assert.deepEqual(nextActions({ attention: [], lifecycle: 'paused', rows: [{ id: 'a', title: 'A', state: 'running' }] }).map((a) => a.key),
    ['next.paused', 'next.runningOne'])
  assert.deepEqual(nextActions({ attention: [], lifecycle: 'completed', rows: [] }).map((a) => a.key), ['next.completed'])
  assert.deepEqual(nextActions({ attention: [], lifecycle: 'running', rows: [] }).map((a) => a.key), ['next.nothing'])
})

test('a step can start when every step before it is done; control nodes pass that through; a carded step is not ready', () => {
  const graph = { nodes: [{ id: 'a', type: 'task' }, { id: 'fan', type: 'parallel' }, { id: 'b', type: 'task' }, { id: 'c', type: 'task' },
    { id: 'join', type: 'merge' }, { id: 'd', type: 'review' }],
  edges: [{ source: 'a', target: 'fan' }, { source: 'fan', target: 'b' }, { source: 'fan', target: 'c' },
    { source: 'b', target: 'join' }, { source: 'c', target: 'join' }, { source: 'join', target: 'd' }] }
  assert.deepEqual([...readySteps(graph, [])], ['a'])
  assert.deepEqual([...readySteps(graph, [{ node_id: 'a', derived_state: 'done' }])].sort(), ['b', 'c'])
  assert.deepEqual([...readySteps(graph, [{ node_id: 'a', derived_state: 'done' }, { node_id: 'b', derived_state: 'done' },
    { node_id: 'c', derived_state: 'running' }])], [])
  assert.deepEqual([...readySteps(graph, [{ node_id: 'a', derived_state: 'done' }, { node_id: 'b', derived_state: 'done' },
    { node_id: 'c', derived_state: 'done' }])], ['d'])
})

test('a worker asking a person comes first and leads to Needs Attention; without it the step reads as blocked, not as nothing', () => {
  // M102-13: the real worker asked "Which colour?" and the pane said "Nothing needs you right now".
  const rows = [{ id: 'pick', title: 'Pick the colour', state: 'blocked' }]
  const asked = nextActions({ attention: [], questions: [{ node_id: 'pick', step_title: 'Pick the colour' }], lifecycle: 'running', rows })
  assert.equal(asked[0]!.key, 'next.question')
  assert.equal(asked[0]!.vars!.step, 'Pick the colour')
  assert.equal(asked[0]!.openAttention, true)
  assert.equal(asked[0]!.nodeId, 'pick')
  assert.ok(!asked.some((a) => a.key === 'next.nothing'))
})
