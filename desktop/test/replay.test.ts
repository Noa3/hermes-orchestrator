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
