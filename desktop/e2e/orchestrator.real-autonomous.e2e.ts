/**
 * The promise with a REAL model, in the real Hermes Desktop: Autonomous in Settings, a project with a description,
 * one "Plan & build" click — and from there no click at all. A real agent must store a valid plan AND start it
 * through this plugin's tools (the brief tells it to in Autonomous; the policy allows it), Hermes' own dispatcher
 * must hand the card to a real worker on its tick, and that worker must do the work and close the card.
 *
 * Opt-in, like the other real-model spec (it needs a model and takes minutes):
 *   ORCH_E2E_REAL_MODEL_URL=http://127.0.0.1:<port>/v1 ORCH_E2E_REAL_MODEL=<model> \
 *     npm --prefix desktop run e2e -- --grep real-autonomous
 * Use a local or otherwise free endpoint; the sandbox sends no API key.
 *
 * What it proves beyond the scripted autonomous spec: that the brief and the policy are enough for a real model to
 * go from a sentence to a started plan on its own. What it does not prove: that the plan is a good plan.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { confirmAndSend, createRig, expect, openOrchestrator, shot, test, workerWrites } from './rig.ts'

const URL = process.env.ORCH_E2E_REAL_MODEL_URL ?? ''
const MODEL = process.env.ORCH_E2E_REAL_MODEL ?? ''
const CONTEXT = Number(process.env.ORCH_E2E_REAL_MODEL_CONTEXT ?? '') || undefined
const REPO = process.env.ORCH_E2E_REPO as string

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>> | null = null

test.beforeAll(async () => {
  if (URL && MODEL) {
    rig = await createRig({ kind: 'real', baseUrl: URL, model: MODEL, contextLength: CONTEXT }, { dispatchIntervalSeconds: 10 })
  }
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('real-autonomous: a real agent plans AND starts the project on its own, and a real worker builds it — in the real app', async () => {
  test.skip(!URL || !MODEL, 'set ORCH_E2E_REAL_MODEL_URL and ORCH_E2E_REAL_MODEL to run this')
  test.setTimeout(40 * 60_000)
  const r = rig!
  const page = () => r.page()

  await test.step('install, start, and set Autonomous for new plans', async () => {
    execFileSync('bash', [path.join(REPO, 'install.sh')], { env: r.cliEnv, cwd: REPO, encoding: 'utf8' })
    await r.launch()
    await openOrchestrator(page())
    await page().getByRole('tab', { name: 'Settings' }).click()
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: /^Autonomy for new plans$/ }) }).last()
    await row.getByRole('button', { name: 'Change' }).click()
    await page().getByLabel('Autonomy for new plans', { exact: true }).selectOption('autonomous')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(page().getByText(/now: Autonomous/).filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('a project with a description, then one "Plan & build" click — the last click', async () => {
    await page().getByRole('tab', { name: 'Projects' }).click()
    await page().getByRole('button', { name: 'New project' }).click()
    await page().getByLabel('Name').first().fill('Real autonomous note')
    await page().getByLabel(/What should be built/).fill(
      'Write a file named NOTE.md in your working directory that contains exactly one line: hello from the '
      + 'orchestrator. One task assigned to the agent "default" is enough.')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    // Startup plugin discovery must be quiet before an agent turn (see orchestrator.autonomous.e2e.ts).
    const log = path.join(r.sandbox.hermesHome, 'logs', 'agent.log')
    const runs = (): number => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').match(/Plugin discovery complete/g)?.length ?? 0 : 0)
    let last = -1
    let quietSince = Date.now()
    for (const until = Date.now() + 120_000; Date.now() < until;) {
      const now = runs()
      if (now !== last) { last = now; quietSince = Date.now() }
      if (now > 0 && Date.now() - quietSince >= 8_000) break
      await page().waitForTimeout(1_000)
    }
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /^Plan & build$/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 })
    await shot(page(), 'real-auto-01-handed-over')
  })

  await test.step('no further click: the agent starts its plan, the dispatcher hands it out, the worker closes it', async () => {
    const seen: string[] = []
    const deadline = Date.now() + 30 * 60_000
    let state = ''
    while (Date.now() < deadline) {
      const cards = r.boardCards()
      state = cards.map((c) => `${c.id}:${c.status}`).join(',')
      if (!seen.includes(state)) {
        seen.push(state)
        console.log(`board: ${state || '(no card yet)'}`)
      }
      if (cards.length > 0 && cards.every((c) => c.status === 'done' || c.status === 'review')) break
      await page().waitForTimeout(10_000)
    }
    const cards = r.boardCards()
    expect(cards.length, 'the agent never started its plan (no card on the board)').toBeGreaterThan(0)
    expect(cards.every((c) => c.status === 'done' || c.status === 'review'), `the worker did not finish: ${state}`).toBe(true)
    // The card's scratch workspace is gone once it completes; the worker's own record of the write stays.
    const notes = workerWrites(r.sandbox.root, 'NOTE.md')
    for (const note of notes) console.log(`NOTE.md: ${note.path} (${note.where}): ${JSON.stringify(note.content)}`)
    expect(notes.some((n) => n.verified && n.content.trim() === 'hello from the orchestrator'),
      `the worker wrote NOTE.md with the line asked for: ${JSON.stringify(notes)}`).toBe(true)
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await page().locator('[data-head-reload]').click()
    await shot(page(), 'real-auto-02-built')
  })
})
