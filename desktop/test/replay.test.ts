import assert from 'node:assert/strict'
import test from 'node:test'

import { replayFrames, replayStates, type ReplayEvent } from '../src/replay'

const ev = (id: number, type: string, extra: Partial<ReplayEvent> = {}): ReplayEvent => ({
  id, ts: `2026-12-15T00:00:${String(id).padStart(2, '0')}Z`, type, node_id: null, kanban_task_id: null, payload: null, ...extra,
})
const cards = { t1: 'draft', t2: 'review' }

test('the states a node went through are folded from what the log saw, up to a point', () => {
  const log = [
    ev(1, 'orchestrator.workflow.defined'),
    ev(2, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1', payload: { status: 'ready' } }),
    ev(3, 'kanban.task.claimed', { kanban_task_id: 't1' }),
    ev(4, 'orchestrator.task.created', { node_id: 'review', kanban_task_id: 't2', payload: { status: 'todo' } }),
    ev(5, 'kanban.task.completed', { kanban_task_id: 't1' }),
    ev(6, 'kanban.task.blocked', { kanban_task_id: 't2' }),
  ]
  assert.deepEqual(replayStates(log, cards, 1), {})
  assert.deepEqual(replayStates(log, cards, 3), { draft: 'running' })
  assert.deepEqual(replayStates(log, cards, 4), { draft: 'running', review: 'todo' })
  assert.deepEqual(replayStates(log, cards, 6), { draft: 'done', review: 'blocked' })
})

test('a worker that stopped without finishing reads as waiting, and a failed create as failed', () => {
  const log = [
    ev(1, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1' }),
    ev(2, 'kanban.worker.spawned', { kanban_task_id: 't1' }),
    ev(3, 'kanban.worker.exited', { kanban_task_id: 't1' }),
    ev(4, 'orchestrator.task.create_failed', { node_id: 'review' }),
  ]
  assert.deepEqual(replayStates(log, cards, 4), { draft: 'waiting', review: 'failed' })
  // A card that finished stays done when its worker exits afterwards.
  const done = [...log.slice(0, 2), ev(3, 'kanban.task.completed', { kanban_task_id: 't1' }), ev(4, 'kanban.worker.exited', { kanban_task_id: 't1' })]
  assert.deepEqual(replayStates(done, cards, 4), { draft: 'done' })
})

test('frames are the events that changed a node, in order — the steps the scrubber walks', () => {
  const log = [
    ev(1, 'plugin.loaded'),
    ev(2, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1' }),
    ev(3, 'kanban.dispatch.tick'),
    ev(4, 'kanban.task.claimed', { kanban_task_id: 't1' }),
    ev(5, 'kanban.task.claimed', { kanban_task_id: 't9' }),
  ]
  assert.deepEqual(replayFrames(log, cards).map((f) => [f.id, f.node]), [[2, 'draft'], [4, 'draft']])
})

test('an event that leaves the state as it was is not a step of its own', () => {
  const log = [
    ev(1, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1' }),
    ev(2, 'kanban.task.claimed', { kanban_task_id: 't1' }),
    ev(3, 'kanban.worker.spawned', { kanban_task_id: 't1' }),
    ev(4, 'kanban.task.completed', { kanban_task_id: 't1' }),
  ]
  assert.deepEqual(replayFrames(log, cards).map((f) => [f.id, f.state]), [[1, 'ready'], [2, 'running'], [4, 'done']])
})

test('the board\'s attempts fill in what our log never saw, in time order, and the steps follow them', async () => {
  const { withBoardRuns } = await import('../src/replay')
  // What alpha's real log holds: only that the card was made. Everything after happened in other profiles.
  const log = [{ ...ev(7, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1' }), ts: '2026-12-15T01:00:00+00:00' }]
  const runs = [
    { node_id: 'draft', kanban_task_id: 't1', attempt: 1, outcome: 'crashed', started_at: '2026-12-15T01:00:10+00:00', ended_at: '2026-12-15T01:01:00+00:00' },
    { node_id: 'draft', kanban_task_id: 't1', attempt: 2, outcome: 'completed', started_at: '2026-12-15T01:02:00+00:00', ended_at: '2026-12-15T01:04:10+00:00' },
    { node_id: 'review', kanban_task_id: 't2', attempt: 1, outcome: null, started_at: '2026-12-15T01:05:00+00:00', ended_at: null },
  ]
  const merged = withBoardRuns(log, runs)
  assert.deepEqual(merged.map((e) => e.id), [1, 2, 3, 4, 5, 6], 'renumbered in time order, so a scrubber can walk them')
  const frames = replayFrames(merged, cards)
  assert.deepEqual(frames.map((f) => [f.node, f.state]),
    [['draft', 'ready'], ['draft', 'running'], ['draft', 'waiting'], ['draft', 'running'], ['draft', 'done'], ['review', 'running']])
  assert.equal(frames[2]!.type, 'board.attempt.ended')
  assert.deepEqual(replayStates(merged, cards, merged[merged.length - 1]!.id), { draft: 'done', review: 'running' })
})

test('a claim our hooks did see and the board\'s record of it are one step, not two', async () => {
  const { withBoardRuns } = await import('../src/replay')
  const log = [
    { ...ev(1, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1' }), ts: '2026-12-15T01:00:00+00:00' },
    { ...ev(2, 'kanban.task.claimed', { kanban_task_id: 't1' }), ts: '2026-12-15T01:00:10+00:00' },
  ]
  const runs = [{ node_id: 'draft', kanban_task_id: 't1', attempt: 1, outcome: null, started_at: '2026-12-15T01:00:10+00:00', ended_at: null }]
  assert.deepEqual(replayFrames(withBoardRuns(log, runs), cards).map((f) => f.state), ['ready', 'running'])
})

test('what both the hooks and the board recorded counts once, even within the same second', async () => {
  const { withBoardRuns } = await import('../src/replay')
  const T = '2026-12-15T01:00:00+00:00'
  const log = [
    { ...ev(1, 'orchestrator.task.created', { node_id: 'draft', kanban_task_id: 't1' }), ts: T },
    { ...ev(2, 'kanban.task.claimed', { kanban_task_id: 't1' }), ts: T },
    { ...ev(3, 'kanban.task.completed', { kanban_task_id: 't1' }), ts: T },
  ]
  const runs = [{ node_id: 'draft', kanban_task_id: 't1', attempt: 1, outcome: 'completed', started_at: T, ended_at: T }]
  assert.deepEqual(replayFrames(withBoardRuns(log, runs), cards).map((f) => f.state), ['ready', 'running', 'done'],
    'no bounce from done back to running')
  // A second attempt only the board saw still counts.
  const later = [...runs, { node_id: 'draft', kanban_task_id: 't1', attempt: 2, outcome: 'completed',
    started_at: '2026-12-15T01:10:00+00:00', ended_at: '2026-12-15T01:12:00+00:00' }]
  assert.deepEqual(replayFrames(withBoardRuns(log, later), cards).map((f) => f.state), ['ready', 'running', 'done', 'running', 'done'])
})
