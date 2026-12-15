/** First steps (REQUIREMENTS 38.28 "onboarding"): what a new person has to have, and do, before the orchestrator can
 *  plan and build — read from what the pane already reads, never asked again. Each step is done, open, or unknown
 *  (when the backend does not answer, nothing behind it can be judged), and `next` marks the first required step
 *  still open. Recommended and optional steps never block. No SDK import, so `desktop/test/onboarding.test.ts`
 *  covers it. */

export type FirstRunFacts = {
  /** The backend's answer: `ok`, or `missing` when this bot has no backend / it cannot be reached. */
  backend: 'ok' | 'missing'
  /** Whether an orchestrator bot is chosen app-wide (otherwise the tab follows the focused chat). */
  orchestratorChosen: boolean
  /** Kanban boards Hermes reports, and bots that can be given work. */
  boards: number
  agents: number
  /** Whether "autonomy for new plans" was set by a person (not the built-in default). */
  autonomySet: boolean
  projects: number
  workflows: number
}

export type FirstStep = {
  key: 'backend' | 'bot' | 'board' | 'agents' | 'autonomy' | 'project' | 'plan'
  kind: 'required' | 'recommended' | 'optional'
  state: 'done' | 'open' | 'unknown'
  done: boolean
  next: boolean
}

export function firstSteps(f: FirstRunFacts): FirstStep[] {
  const reachable = f.backend === 'ok'
  const raw: Array<Pick<FirstStep, 'key' | 'kind'> & { ok: boolean }> = [
    { key: 'backend', kind: 'required', ok: reachable },
    { key: 'bot', kind: 'recommended', ok: f.orchestratorChosen },
    { key: 'board', kind: 'required', ok: f.boards > 0 },
    { key: 'agents', kind: 'required', ok: f.agents > 0 },
    { key: 'autonomy', kind: 'optional', ok: f.autonomySet },
    { key: 'project', kind: 'required', ok: f.projects > 0 },
    { key: 'plan', kind: 'required', ok: f.workflows > 0 },
  ]
  let nextGiven = false
  return raw.map(({ key, kind, ok }) => {
    const state: FirstStep['state'] = key !== 'backend' && !reachable ? 'unknown' : ok ? 'done' : 'open'
    const next = !nextGiven && kind === 'required' && state !== 'done'
    if (next) nextGiven = true
    return { key, kind, state, done: state === 'done', next }
  })
}
