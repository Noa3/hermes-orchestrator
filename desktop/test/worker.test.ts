import assert from 'node:assert/strict'
import test from 'node:test'

import { HEARTBEAT_OVERDUE_S, cardStep, span, stepLabel, workerLine, type RunNow } from '../src/worker'

const NOW = 1_800_000_000

function run(over: Partial<RunNow> = {}): RunNow {
  return { run_id: 2, attempt: 2, status: 'running', profile: 'code', started_at: NOW - 180,
    last_heartbeat_at: NOW - 20, ended_at: null, outcome: null, session_id: 'local-abc', read_at_epoch: NOW, ...over }
}

test('a running worker with a recent heartbeat is live, measured on the read\'s own clock', () => {
  assert.deepEqual(workerLine(run()), { tone: 'live', key: 'worker.running',
    vars: { attempt: 2, for: '3 min', beat: '20 s', profile: 'code' } })
})

test('a claimed run its owner has not admitted yet says so, not "running"', () => {
  const line = workerLine(run({ session_id: null, started_at: NOW - 5 }))
  assert.equal(line?.key, 'worker.claimed')
  assert.equal(line?.tone, 'stale')
})

test('a heartbeat older than the limit is shown as overdue — not as dead', () => {
  const line = workerLine(run({ last_heartbeat_at: NOW - HEARTBEAT_OVERDUE_S - 1 }))
  assert.equal(line?.key, 'worker.quiet')
  assert.equal(line?.vars.quiet, '5 min')
  assert.equal(workerLine(run({ last_heartbeat_at: NOW - HEARTBEAT_OVERDUE_S }))?.key, 'worker.running')
})

test('a finished attempt names its outcome; failures are errors, a block is a warning', () => {
  assert.deepEqual(workerLine(run({ status: 'done', outcome: 'completed', ended_at: NOW - 240 })),
    { tone: 'plain', key: 'worker.ended', vars: { attempt: 2, outcome: 'completed', ago: '4 min' } })
  assert.equal(workerLine(run({ status: 'crashed', outcome: 'crashed', ended_at: NOW }))?.tone, 'error')
  assert.equal(workerLine(run({ status: 'blocked', outcome: 'blocked', ended_at: NOW }))?.tone, 'stale')
})

test('no run, no line', () => {
  assert.equal(workerLine(null), null)
  assert.equal(workerLine(undefined), null)
})

test('spans read like a person would say them', () => {
  assert.deepEqual([span(0), span(59), span(60), span(3599), span(7200), span(-4)], ['0 s', '59 s', '1 min', '59 min', '2 h', '0 s'])
})

test('a card shows the call in flight, else the latest finished call, else nothing', () => {
  const done = (name: string) => ({ name, running: false })
  assert.deepEqual(cardStep([done('read_file'), { name: 'terminal', running: true }, done('x')]), { name: 'terminal', running: true })
  assert.deepEqual(cardStep([done('read_file'), done('write_file')]), done('write_file'))
  assert.equal(cardStep([]), null)
  assert.equal(stepLabel({ name: 'terminal', running: true }), 'terminal')
  assert.equal(stepLabel(done('write_file')), 'write_file ✓')
})
