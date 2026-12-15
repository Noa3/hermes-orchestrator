import assert from 'node:assert/strict'
import test from 'node:test'

import { firstSteps, type FirstRunFacts } from '../src/onboarding'

const fresh: FirstRunFacts = {
  backend: 'ok', orchestratorChosen: false, boards: 1, agents: 2, autonomySet: false, projects: 0, workflows: 0,
}

test('a fresh install: the backend answers, a board and bots exist, nothing is created yet — the project is next', () => {
  const steps = firstSteps(fresh)
  assert.deepEqual(steps.map((s) => s.key), ['backend', 'bot', 'board', 'agents', 'autonomy', 'project', 'plan'])
  assert.deepEqual(steps.filter((s) => s.done).map((s) => s.key), ['backend', 'board', 'agents'])
  // The next thing to do is the first required step that is not done; recommended and optional ones do not block.
  assert.equal(steps.find((s) => s.next)?.key, 'project')
  assert.equal(steps.find((s) => s.key === 'bot')?.kind, 'recommended')
  assert.equal(steps.find((s) => s.key === 'autonomy')?.kind, 'optional')
})

test('without a reachable backend nothing else can be judged, and the backend is the next step', () => {
  const steps = firstSteps({ ...fresh, backend: 'missing' })
  assert.equal(steps.find((s) => s.next)?.key, 'backend')
  assert.equal(steps.filter((s) => s.done).length, 0)
  assert.ok(steps.filter((s) => s.key !== 'backend').every((s) => s.state === 'unknown'))
})

test('no board or no bots: that is the next step, before any project', () => {
  assert.equal(firstSteps({ ...fresh, boards: 0 }).find((s) => s.next)?.key, 'board')
  assert.equal(firstSteps({ ...fresh, agents: 0 }).find((s) => s.next)?.key, 'agents')
})

test('a project without a plan: planning is next; with a plan everything required is done', () => {
  assert.equal(firstSteps({ ...fresh, projects: 1 }).find((s) => s.next)?.key, 'plan')
  const done = firstSteps({ ...fresh, projects: 1, workflows: 1, orchestratorChosen: true, autonomySet: true })
  assert.ok(done.every((s) => s.done))
  assert.equal(done.find((s) => s.next), undefined)
})
