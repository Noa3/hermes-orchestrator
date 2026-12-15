import assert from 'node:assert/strict'
import test from 'node:test'

import { phaseGroups } from '../src/phases'

const plan = {
  nodes: [
    { id: 'req', type: 'task', title: 'Requirements', phase: 'Research' },
    { id: 'arch', type: 'task', title: 'Architecture', phase: 'Research' },
    { id: 'api', type: 'task', title: 'Network API', phase: 'Implementation' },
    { id: 'lobby', type: 'task', title: 'Lobby system', phase: 'Implementation' },
    { id: 'match', type: 'task', title: 'Matchmaking', phase: 'Implementation' },
    { id: 'tests', type: 'review', title: 'Integration tests', phase: 'Testing' },
    { id: 'split', type: 'parallel', title: 'fan out' },
    { id: 'end', type: 'terminal', title: 'Done' },
  ],
  edges: [
    { source: 'req', target: 'arch' }, { source: 'arch', target: 'split' },
    { source: 'split', target: 'api' }, { source: 'split', target: 'lobby' }, { source: 'split', target: 'match' },
    { source: 'api', target: 'tests' }, { source: 'lobby', target: 'tests' }, { source: 'match', target: 'tests' },
    { source: 'tests', target: 'end' },
  ],
}
const states = [
  { node_id: 'req', derived_state: 'done' }, { node_id: 'arch', derived_state: 'done' },
  { node_id: 'api', derived_state: 'done' }, { node_id: 'lobby', derived_state: 'running' },
  { node_id: 'tests', derived_state: 'blocked' },
]

test('steps are grouped by phase in the order the plan runs, numbered 1, 1.1, 1.2 …', () => {
  const groups = phaseGroups(plan, states)
  assert.deepEqual(groups.map((g) => [g.number, g.name]), [[1, 'Research'], [2, 'Implementation'], [3, 'Testing']])
  assert.deepEqual(groups[1]!.rows.map((r) => [r.number, r.title]), [['2.1', 'Network API'], ['2.2', 'Lobby system'], ['2.3', 'Matchmaking']])
})

test('a phase is done only when every step in it is; one stuck step marks the phase; control nodes never count', () => {
  const [research, impl, testing] = phaseGroups(plan, states)
  assert.deepEqual([research!.mark, research!.done, research!.total], ['done', 2, 2])
  assert.deepEqual([impl!.mark, impl!.done, impl!.total], ['active', 1, 3])
  assert.equal(testing!.mark, 'stuck')
  assert.equal(phaseGroups(plan, states).flatMap((g) => g.rows).some((r) => r.id === 'split' || r.id === 'end'), false)
})

test('a plan without phases is one unnamed group, numbered 1, 2, 3', () => {
  const flat = { nodes: [{ id: 'a', type: 'task', title: 'A' }, { id: 'b', type: 'task', title: 'B' }, { id: 'end', type: 'terminal' }],
    edges: [{ source: 'a', target: 'b' }, { source: 'b', target: 'end' }] }
  const groups = phaseGroups(flat, [])
  assert.equal(groups.length, 1)
  assert.equal(groups[0]!.name, null)
  assert.deepEqual(groups[0]!.rows.map((r) => r.number), ['1', '2'])
  assert.equal(groups[0]!.mark, 'not_started')
})

test('steps without a phase in a phased plan are kept, under their own group, not dropped', () => {
  const mixed = { nodes: [{ id: 'a', type: 'task', title: 'A', phase: 'Build' }, { id: 'b', type: 'task', title: 'B' }],
    edges: [{ source: 'a', target: 'b' }] }
  const groups = phaseGroups(mixed, [])
  assert.deepEqual(groups.map((g) => g.name), ['Build', null])
  assert.equal(groups.flatMap((g) => g.rows).length, 2)
})
