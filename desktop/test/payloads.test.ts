import assert from 'node:assert/strict'
import test from 'node:test'

import {
  assignAgentParams,
  defineWorkflowParams,
  importBoardParams,
  parseGraphText,
  setPolicyParams,
} from '../src/payloads'

// These tests live outside `src/` on purpose: `src/` is what `tsc --noEmit` type-checks against the
// host's declarations, and `node:test` has no ambient types here (adding `@types/node` for one test file
// would widen the app's type surface). esbuild strips the types when it bundles this file for `node`.

test('setPolicyParams sends a literal true, never a truthy string', () => {
  const params = setPolicyParams({ workflowId: 'w1', mode: 'assisted' })
  assert.equal(params.confirmed, true)
  assert.equal(typeof params.confirmed, 'boolean')
})

test('setPolicyParams omits limits when none were given', () => {
  assert.equal('limits' in setPolicyParams({ workflowId: 'w1', mode: 'assisted' }), false)
})

test('setPolicyParams passes limits through when given', () => {
  const params = setPolicyParams({ workflowId: 'w1', mode: 'autonomous', limits: { max_parallel_tasks: 3 } })
  assert.deepEqual(params.limits, { max_parallel_tasks: 3 })
})

test('defineWorkflowParams confirms and keeps the graph verbatim', () => {
  const graph = { nodes: [{ id: 'n1', type: 'task', title: 'Do' }], edges: [] }
  const params = defineWorkflowParams({ key: 'k', graph })
  assert.equal(params.confirmed, true)
  assert.deepEqual(params.graph, graph)
  assert.equal('title' in params, false, 'an empty title is omitted rather than sent as an empty string')
})

test('defineWorkflowParams carries a base revision only when one is given', () => {
  const graph = { nodes: [], edges: [] }
  assert.equal('base_revision' in defineWorkflowParams({ key: 'k', graph }), false)
  assert.equal(defineWorkflowParams({ key: 'k', graph, baseRevision: 2 }).base_revision, 2)
})

test('importBoardParams confirms without inventing a board', () => {
  assert.deepEqual(importBoardParams({}), { confirmed: true })
  assert.equal(importBoardParams({ board: 'default' }).board, 'default')
})

test('assignAgentParams names the node and the agent it was given', () => {
  assert.deepEqual(assignAgentParams({ workflowId: 'w', nodeId: 'n1', assignee: 'runa' }),
    { workflow_id: 'w', node_id: 'n1', assignee: 'runa', confirmed: true })
})

test('parseGraphText accepts a plan with nodes and optional edges', () => {
  const ok = parseGraphText('{"nodes":[{"id":"n1","type":"task","title":"Do"}]}')
  assert.equal(ok.ok, true)
  if (ok.ok) assert.deepEqual(ok.graph.edges, [], 'edges default to an empty list')
})

test('parseGraphText refuses invalid JSON with the parser message, never by throwing', () => {
  const bad = parseGraphText('{"nodes": [}')
  assert.equal(bad.ok, false)
  if (!bad.ok) assert.match(bad.error, /not valid JSON/)
})

test('parseGraphText refuses a document without a nodes array', () => {
  const bad = parseGraphText('{"edges": []}')
  assert.equal(bad.ok, false)
  if (!bad.ok) assert.match(bad.error, /nodes/)
})
