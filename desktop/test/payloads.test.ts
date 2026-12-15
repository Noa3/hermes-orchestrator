import assert from 'node:assert/strict'
import test from 'node:test'

import {
  archiveProjectParams,
  assignAgentParams,
  completeWorkflowParams,
  createProjectParams,
  defineWorkflowParams,
  deleteProjectParams,
  importBoardParams,
  parseGraphText,
  planRecordParams,
  planStartParams,
  projectLinkParams,
  projectUnlinkParams,
  renameProjectParams,
  restoreProjectParams,
  setPolicyParams,
  settingsSetParams,
  advisorJobEnableParams,
  advisorRunParams,
  recordVerdictParams,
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

test('assignAgentParams carries the revision the person looked at, so a moved plan refuses the choice', () => {
  assert.equal(assignAgentParams({ workflowId: 'w', nodeId: 'n1', assignee: 'runa', expectedRevision: 3 }).expected_revision, 3)
  assert.equal('expected_revision' in assignAgentParams({ workflowId: 'w', nodeId: 'n1', assignee: 'runa' }), false)
})

test('assignAgentParams names the node and the agent it was given', () => {
  assert.deepEqual(assignAgentParams({ workflowId: 'w', nodeId: 'n1', assignee: 'runa' }),
    { workflow_id: 'w', node_id: 'n1', assignee: 'runa', confirmed: true })
})

test('createProjectParams trims the name and omits empty extras', () => {
  assert.deepEqual(createProjectParams({ name: '  Release notes  ' }),
    { name: 'Release notes', confirmed: true })
  assert.equal(createProjectParams({ name: 'X', goal: 'Ship' }).goal, 'Ship')
})

test('renameProjectParams sends the trimmed name and a literal true', () => {
  assert.deepEqual(renameProjectParams({ projectId: 'pr-1', name: '  New  ' }),
    { project_id: 'pr-1', name: 'New', confirmed: true })
})

test('archiveProjectParams carries a reason only when one was given', () => {
  assert.equal('reason' in archiveProjectParams({ projectId: 'pr-1' }), false)
  assert.equal(archiveProjectParams({ projectId: 'pr-1', reason: 'shipped' }).reason, 'shipped')
})

test('restoreProjectParams is the plain confirmed verb', () => {
  assert.deepEqual(restoreProjectParams({ projectId: 'pr-1' }),
    { project_id: 'pr-1', confirmed: true })
})

test('deleteProjectParams carries the second lock the handler demands', () => {
  const params = deleteProjectParams({ projectId: 'pr-1' })
  assert.equal(params.confirmed, true)
  assert.equal(params.intent, 'delete')
})

test('projectLinkParams and projectUnlinkParams send both ids and a literal true', () => {
  assert.deepEqual(projectLinkParams({ projectId: 'pr-1', workflowId: 'wf-1' }),
    { project_id: 'pr-1', workflow_id: 'wf-1', confirmed: true })
  assert.deepEqual(projectUnlinkParams({ projectId: 'pr-1', workflowId: 'wf-1' }),
    { project_id: 'pr-1', workflow_id: 'wf-1', confirmed: true })
})

test('completeWorkflowParams needs no second lock and omits an empty reason', () => {
  const params = completeWorkflowParams({ workflowId: 'wf-1' })
  assert.equal(params.confirmed, true)
  assert.equal('intent' in params, false, 'completing deletes nothing, so it takes only the tick')
  assert.equal('reason' in params, false)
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

test('settingsSetParams keeps a boolean a boolean, and confirms', () => {
  const params = settingsSetParams({ key: 'auto_resolve', value: false })
  assert.equal(params.value, false)
  assert.equal(typeof params.value, 'boolean')
  assert.equal(params.confirmed, true)
  assert.equal('project_id' in params, false, 'a global write carries no project id')
})

test('settingsSetParams sends no value on reset, and scopes to a project when given one', () => {
  const params = settingsSetParams({ key: 'default_autonomy', reset: true, projectId: 'pr-1' })
  assert.equal('value' in params, false)
  assert.equal(params.reset, true)
  assert.equal(params.project_id, 'pr-1')
})

test('planStartParams confirms and names the project', () => {
  assert.deepEqual(planStartParams({ projectId: 'pr-1' }), { project_id: 'pr-1', confirmed: true })
})

test('planRecordParams keeps the session on a failure and omits what is unknown', () => {
  assert.deepEqual(planRecordParams({ runId: 'run-1', state: 'failed', sessionId: 's-1', detail: 'busy' }),
    { run_id: 'run-1', state: 'failed', confirmed: true, session_id: 's-1', detail: 'busy' })
  assert.deepEqual(planRecordParams({ runId: 'run-1', state: 'failed', detail: 'no gateway' }),
    { run_id: 'run-1', state: 'failed', confirmed: true, detail: 'no gateway' })
})

test('a check of the shown plan names it; with none shown it checks every plan; both are confirmed', () => {
  assert.deepEqual(advisorRunParams({ workflowId: 'wf_1' }), { workflow_id: 'wf_1', confirmed: true })
  assert.deepEqual(advisorRunParams({ workflowId: null }), { confirmed: true })
})

test('turning the scheduled check on is the enable action, confirmed; there is no disable verb to send', () => {
  assert.deepEqual(advisorJobEnableParams(), { action: 'enable', confirmed: true })
})

test('a verdict carries its literal confirmation, and a note only when there is one', () => {
  assert.deepEqual(recordVerdictParams({ workflowId: 'w', verdict: 'accepted' }), { workflow_id: 'w', verdict: 'accepted', confirmed: true })
  assert.deepEqual(recordVerdictParams({ workflowId: 'w', verdict: 'changes_needed', note: '  add install  ' }),
    { workflow_id: 'w', verdict: 'changes_needed', confirmed: true, note: 'add install' })
})
