import assert from 'node:assert/strict'
import test from 'node:test'

import { SIDE_BOUNDS, boardCounts, clampSides, matchesProject, metrics, planRows, readSides, sameSetting, shownWorkflows, studioColumns, waves, type StudioGraph } from '../src/studio'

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

test('board counts: the cards of this workflow by status, a missing card is not counted as anything', () => {
  const cards = { t1: { status: 'done' }, t2: { status: 'running' }, other: { status: 'blocked' } }
  const read = boardCounts(['t1', 't2', 't3', 't1'], cards, true)
  assert.deepEqual(read, { bound: 3, found: 2, missing: 1, unread: false, counts: { done: 1, running: 1 } })
})

test('board counts: a read that returned nothing while reporting gaps is unread, not "all missing"', () => {
  assert.equal(boardCounts(['t1'], {}, true).unread, true)
  // The same empty answer without a gap is a real answer: the card is not on the board.
  assert.deepEqual(boardCounts(['t1'], {}, false), { bound: 1, found: 0, missing: 1, unread: false, counts: {} })
  assert.deepEqual(boardCounts([], undefined, false), { bound: 0, found: 0, missing: 0, unread: false, counts: {} })
})


test('side columns stay within their bounds', () => {
  assert.deepEqual(clampSides(3000, { left: 100, right: 900 }), { left: SIDE_BOUNDS.left[0], right: SIDE_BOUNDS.right[1] })
  assert.deepEqual(clampSides(0, { left: 300, right: 300 }), { left: 300, right: 300 })
})

test('on a page too narrow for both sides, they shrink in proportion and the canvas keeps its minimum', () => {
  const total = 1180
  const out = clampSides(total, { left: 500, right: 500 })
  assert.ok(out.left + out.right <= total - SIDE_BOUNDS.canvasMin - SIDE_BOUNDS.gaps, JSON.stringify(out))
  assert.ok(out.left >= SIDE_BOUNDS.left[0] && out.right >= SIDE_BOUNDS.right[0])
  assert.equal(out.left, out.right)
})

test('a stored width that is not two numbers is no choice at all', () => {
  assert.deepEqual(readSides({ left: 320, right: 300 }), { left: 320, right: 300 })
  assert.equal(readSides({ left: '320', right: 300 }), null)
  assert.equal(readSides(null), null)
  assert.equal(readSides({ left: Number.NaN, right: 1 }), null)
})

test('the project search: every word must appear in name, goal, description or id', () => {
  const p = { project_id: 'pr_1a2b', name: 'Release notes 0.5', goal: 'Write the feature section', description: '' }
  assert.equal(matchesProject(p, ''), true)
  assert.equal(matchesProject(p, '  '), true)
  assert.equal(matchesProject(p, 'release'), true)
  assert.equal(matchesProject(p, 'FEATURE notes'), true)
  assert.equal(matchesProject(p, 'pr_1a2b'), true)
  assert.equal(matchesProject(p, 'release backup'), false)
  assert.equal(matchesProject({ ...p, goal: null as unknown as string }, 'feature'), false)
})

test('a setting is unchanged when its content is, lists included', () => {
  assert.equal(sameSetting(['alpha', 'runa'], ['alpha', 'runa']), true)
  assert.equal(sameSetting(['alpha', 'runa'], ['runa', 'alpha']), false)
  assert.equal(sameSetting([], []), true)
  assert.equal(sameSetting(true, true), true)
  assert.equal(sameSetting('a', 'b'), false)
  assert.equal(sameSetting([], ''), false)
})

test('the simple view shows the plans of projects only; a plan whose project is gone waits in the expert view', () => {
  const all = [
    { workflow_id: 'a', project: { id: 'p1', name: 'Docs' } },
    { workflow_id: 'orphan', project: null },
    { workflow_id: 'b', project: { id: 'p2', name: 'Game' } },
    { workflow_id: 'old' },
  ]
  const simple = shownWorkflows(all, false)
  assert.deepEqual(simple.shown.map((w) => w.workflow_id), ['a', 'b'])
  assert.equal(simple.withoutProject, 2)
  const expert = shownWorkflows(all, true)
  assert.deepEqual(expert.shown.map((w) => w.workflow_id), ['a', 'orphan', 'b', 'old'])
  assert.equal(expert.withoutProject, 2)
  // No project left at all: nothing to show in the simple view, which then says so instead of an old plan.
  assert.deepEqual(shownWorkflows([{ workflow_id: 'orphan', project: null }], false).shown, [])
})
