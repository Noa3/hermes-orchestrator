import assert from 'node:assert/strict'
import test from 'node:test'

import { metrics, planRows, studioColumns, waves, type StudioGraph } from '../src/studio'

// A split into two parallel branches that merge, then a review: the shape every view below has to agree on.
const graph: StudioGraph = {
  nodes: [
    { id: 'plan', type: 'task', title: 'Plan', assignee: 'alpha' },
    { id: 'split', type: 'parallel', title: 'fan out' },
    { id: 'api', type: 'task', title: 'API', assignee: 'runa' },
    { id: 'ui', type: 'task', title: 'UI', assignee: 'mica' },
    { id: 'join', type: 'merge', title: 'join' },
    { id: 'review', type: 'review', title: 'Review', assignee: 'vela' },
    { id: 'end', type: 'terminal', title: 'Done' },
  ],
  edges: [
    { source: 'plan', target: 'split' }, { source: 'split', target: 'api' }, { source: 'split', target: 'ui' },
    { source: 'api', target: 'join' }, { source: 'ui', target: 'join' }, { source: 'join', target: 'review' },
    { source: 'review', target: 'end' },
  ],
}

test('only task, review and recovery nodes are work; control nodes never count', () => {
  const m = metrics(graph, [])
  assert.equal(m.planned, 4)
  assert.equal(m.notStarted, 4)
  assert.equal(m.percent, 0)
})

test('progress counts finished work only — a running agent is not half done', () => {
  const m = metrics(graph, [
    { node_id: 'plan', derived_state: 'done' },
    { node_id: 'api', derived_state: 'running' },
    { node_id: 'ui', derived_state: 'blocked' },
  ])
  assert.deepEqual([m.done, m.active, m.stuck, m.waiting, m.notStarted], [1, 1, 1, 0, 1])
  assert.equal(m.percent, 25)
})

test('an unknown state is not started, never done', () => {
  const m = metrics(graph, [{ node_id: 'plan', derived_state: 'unknown' }, { node_id: 'api', derived_state: null }])
  assert.equal(m.done, 0)
  assert.equal(m.notStarted, 4)
})

test('a plan without work has no percentage rather than 0 % of something', () => {
  assert.equal(metrics({ nodes: [{ id: 'end', type: 'terminal' }], edges: [] }, []).percent, null)
  assert.equal(metrics(null, []).percent, null)
})

test('waves follow the dependencies: parallel branches share a wave, the join waits for both', () => {
  const w = waves(graph)
  assert.deepEqual(w.map((wave) => wave.map((n) => n.id)), [['plan'], ['api', 'ui'], ['review']])
})

test('waves survive a cycle instead of looping forever', () => {
  const cyclic: StudioGraph = { nodes: [{ id: 'a', type: 'task' }, { id: 'b', type: 'task' }],
    edges: [{ source: 'a', target: 'b' }, { source: 'b', target: 'a' }] }
  const w = waves(cyclic)
  assert.equal(w.flat().length, 2)
})

test('plan rows list the work in execution order with each node’s state and wave', () => {
  const rows = planRows(graph, [{ node_id: 'api', derived_state: 'running' }])
  assert.deepEqual(rows.map((r) => [r.id, r.wave, r.state]),
    [['plan', 1, 'not_started'], ['api', 2, 'running'], ['ui', 2, 'not_started'], ['review', 3, 'not_started']])
  assert.equal(rows[1]?.assignee, 'runa')
})

test('the studio uses the width of its own container, not the screen', () => {
  assert.equal(studioColumns(1920), 'three')
  assert.equal(studioColumns(1180), 'three')
  assert.equal(studioColumns(1179), 'canvas-first')
  assert.equal(studioColumns(760), 'canvas-first')
  assert.equal(studioColumns(759), 'stacked')
  assert.equal(studioColumns(0), 'stacked')
})
