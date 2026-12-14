import assert from 'node:assert/strict'
import test from 'node:test'

import { agentState } from '../src/planRun'

const run = (state: string, session_id: string | null = 's-1') => ({ state, session_id })

test('no run means no agent', () => {
  assert.equal(agentState(null, []), 'none')
})

test('a failed hand-over says failed, whatever the live list says', () => {
  assert.equal(agentState(run('failed'), [{ id: 's-1', status: 'working' }]), 'failed')
  assert.equal(agentState(run('requested', null), []), 'failed')
})

test('the live status maps to working / waiting / idle', () => {
  for (const status of ['starting', 'working', 'streaming', 'resuming']) {
    assert.equal(agentState(run('submitted'), [{ id: 's-1', status }]), 'working', status)
  }
  assert.equal(agentState(run('submitted'), [{ id: 's-1', status: 'waiting' }]), 'waiting')
  assert.equal(agentState(run('submitted'), [{ id: 's-1', status: 'idle' }]), 'idle')
})

test('a delivered brief whose session is not live reads closed, not done', () => {
  assert.equal(agentState(run('submitted'), [{ id: 'other', status: 'working' }]), 'closed')
  assert.equal(agentState(run('submitted'), null), 'closed')
})
