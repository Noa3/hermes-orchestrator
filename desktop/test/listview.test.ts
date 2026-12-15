import assert from 'node:assert/strict'
import test from 'node:test'

import { planRows, stateCounts } from '../src/listview'

const graph = {
  nodes: [
    { id: 'end', type: 'terminal', title: 'Done' },
    { id: 'review', type: 'review', title: 'Review', assignee: 'vela' },
    { id: 'write', type: 'task', title: 'Write', assignee: 'runa' },
    { id: 'fan', type: 'parallel', title: 'fan out' },
    { id: 'notes', type: 'task', title: 'Notes' },
  ],
  edges: [
    { source: 'fan', target: 'write' }, { source: 'fan', target: 'notes' },
    { source: 'write', target: 'review' }, { source: 'notes', target: 'review' }, { source: 'review', target: 'end' },
  ],
}

test('rows follow the plan from its start to its end, ties in the order the plan lists them', () => {
  assert.deepEqual(planRows(graph, [], []).map((r) => r.id), ['fan', 'write', 'notes', 'review', 'end'])
})

test('each row carries its state, its card and who does it; control nodes are marked as such', () => {
  const rows = planRows(graph,
    [{ node_id: 'write', derived_state: 'running' }, { node_id: 'review', derived_state: null }],
    [{ node_id: 'write', kanban_task_id: 't_1' }])
  const write = rows.find((r) => r.id === 'write')!
  assert.deepEqual([write.state, write.card, write.assignee, write.control], ['running', 't_1', 'runa', false])
  const fan = rows.find((r) => r.id === 'fan')!
  assert.deepEqual([fan.state, fan.card, fan.assignee, fan.control], [null, null, null, true])
  assert.equal(rows.find((r) => r.id === 'notes')!.assignee, null)
})

test('a cycle does not lose nodes: what cannot be ordered follows in plan order', () => {
  const cyclic = { nodes: [{ id: 'a', type: 'task', title: 'A' }, { id: 'b', type: 'task', title: 'B' }],
    edges: [{ source: 'a', target: 'b' }, { source: 'b', target: 'a' }] }
  assert.deepEqual(planRows(cyclic, [], []).map((r) => r.id), ['a', 'b'])
})

test('the summary counts work nodes by state, not control nodes', () => {
  const rows = planRows(graph, [{ node_id: 'write', derived_state: 'done' }, { node_id: 'notes', derived_state: 'running' }], [])
  assert.deepEqual(stateCounts(rows), { done: 1, running: 1, 'not started': 1 })
})

test('a duration reads as seconds, minutes or hours and minutes', async () => {
  const { formatDuration } = await import('../src/listview')
  assert.equal(formatDuration(45), '45 s')
  assert.equal(formatDuration(240), '4 min')
  assert.equal(formatDuration(3780), '1 h 3 min')
  assert.equal(formatDuration(null), '—')
})

test('times come from the board: first start to completed, retries included; no start, no entry', async () => {
  const { boardTimes } = await import('../src/listview')
  const times = boardTimes([
    { node_id: 'write', started_at: '2026-12-15T01:00:10+00:00', completed_at: '2026-12-15T01:04:10+00:00' },
    { node_id: 'review', started_at: '2026-12-15T01:05:00+00:00', completed_at: null },
    { node_id: 'notes', started_at: null, completed_at: null },
  ])
  assert.deepEqual(times.write, { started: '2026-12-15T01:00:10+00:00', finished: '2026-12-15T01:04:10+00:00', seconds: 240 })
  assert.deepEqual(times.review, { started: '2026-12-15T01:05:00+00:00', finished: null, seconds: null })
  assert.equal(times.notes, undefined)
})
