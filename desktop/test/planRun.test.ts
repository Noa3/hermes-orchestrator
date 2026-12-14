import assert from 'node:assert/strict'
import test from 'node:test'

import { runPlanning, type BackendAnswer, type PlanRunDeps } from '../src/planRun'

type Call = { method: string; params: Record<string, unknown> }

function fakes(overrides: Partial<{
  start: BackendAnswer
  create: () => unknown
  submit: () => unknown
  record: BackendAnswer
}> = {}) {
  const host: Call[] = []
  const records: Array<Record<string, unknown>> = []
  const deps: PlanRunDeps = {
    startPlan: async () => overrides.start ?? { ok: true, effect: { run_id: 'run-1', brief: 'BRIEF' } },
    recordPlan: async (input) => {
      records.push(input)
      return overrides.record ?? { ok: true }
    },
    hostRequest: (async (method: string, params: Record<string, unknown>) => {
      host.push({ method, params })
      if (method === 'session.create') return overrides.create ? overrides.create() : { session_id: 'sess-9' }
      if (method === 'prompt.submit') return overrides.submit ? overrides.submit() : { admission_id: 'a1' }
      throw new Error(`unexpected ${method}`)
    }) as PlanRunDeps['hostRequest'],
  }
  return { deps, host, records }
}

test('the happy path keys the session and the submission by the run id, then records it', async () => {
  const { deps, host, records } = fakes()
  const out = await runPlanning('pr-1', deps)
  assert.deepEqual(out, { ok: true, runId: 'run-1', sessionId: 'sess-9' })
  assert.deepEqual(host.map((c) => c.method), ['session.create', 'prompt.submit'])
  assert.equal(host[0].params.request_id, 'run-1')
  assert.deepEqual(host[1].params, { session_id: 'sess-9', text: 'BRIEF', submission_id: 'run-1' })
  assert.deepEqual(records, [{ runId: 'run-1', state: 'submitted', sessionId: 'sess-9' }])
})

test('a refused start never reaches the host', async () => {
  const { deps, host, records } = fakes({ start: { ok: false, reason: 'this project has no description yet' } })
  const out = await runPlanning('pr-1', deps)
  assert.equal(out.ok, false)
  if (!out.ok) {
    assert.equal(out.stage, 'start')
    assert.match(out.error, /no description/)
  }
  assert.equal(host.length, 0)
  assert.equal(records.length, 0)
})

test('a failed session.create is recorded as failed, with the host error', async () => {
  const { deps, host, records } = fakes({ create: () => { throw new Error('Hermes gateway unavailable') } })
  const out = await runPlanning('pr-1', deps)
  assert.equal(out.ok, false)
  if (!out.ok) assert.equal(out.stage, 'session')
  assert.deepEqual(host.map((c) => c.method), ['session.create'])
  assert.equal(records[0].state, 'failed')
  assert.match(String(records[0].detail), /Hermes gateway unavailable/)
})

test('a session without an id is treated as a failure, not as success', async () => {
  const { deps, records } = fakes({ create: () => ({}) })
  const out = await runPlanning('pr-1', deps)
  assert.equal(out.ok, false)
  assert.equal(records[0].state, 'failed')
})

test('a failed prompt.submit still records which session was opened', async () => {
  const { deps, records } = fakes({ submit: () => { throw new Error('busy') } })
  const out = await runPlanning('pr-1', deps)
  assert.equal(out.ok, false)
  if (!out.ok) {
    assert.equal(out.stage, 'submit')
    assert.equal(out.sessionId, 'sess-9')
  }
  assert.deepEqual(records[0], { runId: 'run-1', state: 'failed', sessionId: 'sess-9', detail: 'prompt.submit failed: busy' })
})

test('a bookkeeping failure after delivery says the brief was delivered', async () => {
  const { deps } = fakes({ record: { ok: false, reason: 'db locked' } })
  const out = await runPlanning('pr-1', deps)
  assert.equal(out.ok, false)
  if (!out.ok) {
    assert.equal(out.stage, 'record')
    assert.match(out.error, /reached session sess-9/)
  }
})
