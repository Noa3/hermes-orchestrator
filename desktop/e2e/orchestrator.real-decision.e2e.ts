/**
 * A decision only a person can make, with a REAL worker, in the real Hermes Desktop (roadmap § 6 "a necessary user
 * decision"). The project asks for a file whose content the worker cannot know: it must stop and ask. The pane must
 * say so at once — the Needs Attention tab counts it and the next action points at it, with no advisor run — and the
 * person answers there in one confirmed click: the answer goes to the card and the card continues. The worker must
 * read the answer and finish with it. Proven from the pane, the board (blocked, then done) and the worker's own
 * record of the file it wrote.
 *
 * Its first run (on 1.0.1's code) found the gap this now guards: while the worker waited, the pane said "Needs
 * Attention (0)" and "Nothing needs you right now", and a reply would not have released the card (MASTER_ROADMAP
 * M102-13). That run answered through the inspector's handoff (comment, then unblock) and passed.
 *
 * Opt-in, like the other real-model specs (it needs a model and takes minutes):
 *   ORCH_E2E_REAL_MODEL_URL=http://127.0.0.1:<port>/v1 ORCH_E2E_REAL_MODEL=<model> \
 *     npm --prefix desktop run e2e -- --grep real-decision
 * Use a local or otherwise free endpoint; the sandbox sends no API key.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { confirmAndSend, createRig, expect, openOrchestrator, shot, test, workerWrites } from './rig.ts'

const URL = process.env.ORCH_E2E_REAL_MODEL_URL ?? ''
const MODEL = process.env.ORCH_E2E_REAL_MODEL ?? ''
const CONTEXT = Number(process.env.ORCH_E2E_REAL_MODEL_CONTEXT ?? '') || undefined
const REPO = process.env.ORCH_E2E_REPO as string
const COLOUR = 'teal'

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

test('real-decision: a real worker stops to ask, the person answers in the pane, the worker finishes with the answer', async () => {
  test.skip(!URL || !MODEL, 'set ORCH_E2E_REAL_MODEL_URL and ORCH_E2E_REAL_MODEL to run this')
  test.setTimeout(60 * 60_000)
  const r = rig!
  const page = () => r.page()
  const started = Date.now()
  const at = (): string => `${Math.round((Date.now() - started) / 1000)} s`

  await test.step('install, start, and set Autonomous for new plans', async () => {
    execFileSync('bash', [path.join(REPO, 'install.sh')], { env: r.cliEnv, cwd: REPO, encoding: 'utf8' })
    await r.launch()
    await openOrchestrator(page())
    await page().getByRole('tab', { name: 'Settings' }).click()
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: /^Autonomy for new plans$/ }) }).last()
    await row.getByRole('button', { name: 'Change' }).click()
    await page().getByLabel('Autonomy for new plans', { exact: true }).selectOption('autonomous')
    await confirmAndSend(page(), /Send settings_set/)
    await expect(page().getByText(/now: Autonomous/).filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('a project whose content only the person knows, then one "Plan & build" click', async () => {
    await page().getByRole('tab', { name: 'Projects' }).click()
    await page().getByRole('button', { name: 'New project' }).click()
    await page().getByLabel('Name').first().fill('Real decision')
    await page().getByLabel(/What should be built/).fill(
      'One task for the agent "default": write COLOUR.md in its working directory with exactly one line, the colour '
      + 'the person chooses. The worker does not know the colour and must not guess: before writing anything it '
      + 'blocks its task with kanban_block, asking "Which colour?". When the task is unblocked it reads the answer '
      + 'in the task\'s comments and writes exactly that colour. One task node and one terminal node.')
    await confirmAndSend(page(), /Send project_create/)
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
    await confirmAndSend(page(), /Send project_plan_start/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 })
  })

  let card = ''
  await test.step('the worker stops and asks', async () => {
    const deadline = Date.now() + 30 * 60_000
    let state = ''
    while (Date.now() < deadline) {
      const cards = r.boardCards()
      const now = cards.map((c) => `${c.id}:${c.status}`).join(',')
      if (now !== state) { state = now; console.log(`board (${at()}): ${state || '(no card yet)'}`) }
      const blocked = cards.find((c) => c.status === 'blocked')
      if (blocked) { card = blocked.id; break }
      expect(cards.every((c) => c.status !== 'done'), `the worker finished without asking: ${state}`).toBe(true)
      await page().waitForTimeout(5_000)
    }
    expect(card, `the worker never stopped to ask: ${state}`).not.toBe('')
    console.log(`blocked card: ${r.hermes(['kanban', 'show', card, '--json']).slice(0, 1200)}`)
    // The pane must say so now, without an advisor run (M102-13).
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await expect.poll(async () => {
      await page().locator('[data-head-reload]').click()
      return page().getByRole('tab', { name: /Needs Attention/ }).first().textContent()
    }, { timeout: 60_000, intervals: [3_000], message: 'the Needs Attention tab never counted the question' }).toMatch(/\(1\)/)
    const next = await page().locator('[data-next-action]').first().textContent()
    console.log(`while the worker waits — next action: ${JSON.stringify(next)}`)
    expect(next, 'the next action points at the question').toMatch(/asks you something/)
    await shot(page(), 'real-decision-01-asked')
  })

  await test.step('the person answers in Needs Attention: one confirmed click, the card continues', async () => {
    await page().getByRole('tab', { name: /Needs Attention/ }).first().click()
    const question = page().locator('[data-worker-question]').first()
    await expect(question).toBeVisible({ timeout: 30_000 })
    console.log(`question card: ${JSON.stringify((await question.textContent())?.slice(0, 300))}`)
    await question.getByLabel(/Your answer/).fill(`The colour is ${COLOUR}.`)
    await confirmAndSend(page(), /Send attention_reply/)
    console.log(`answered at ${at()}`)
    await shot(page(), 'real-decision-02-answered')
  })

  await test.step('the worker reads the answer and finishes with it', async () => {
    const deadline = Date.now() + 30 * 60_000
    let state = ''
    while (Date.now() < deadline) {
      const cards = r.boardCards()
      const now = cards.map((c) => `${c.id}:${c.status}`).join(',')
      if (now !== state) { state = now; console.log(`board (${at()}): ${state}`) }
      if (cards.length > 0 && cards.every((c) => c.status === 'done')) break
      await page().waitForTimeout(5_000)
    }
    expect(r.boardCards().every((c) => c.status === 'done'), `the card did not finish after the answer: ${state}`).toBe(true)
    const writes = workerWrites(r.sandbox.root, 'COLOUR.md')
    for (const w of writes) console.log(`COLOUR.md: ${w.path} (${w.where}): ${JSON.stringify(w.content)}`)
    expect(writes.some((w) => w.verified && w.content.trim().toLowerCase() === COLOUR),
      `the worker wrote the colour the person gave: ${JSON.stringify(writes)}`).toBe(true)
    console.log(`real-decision took ${at()}`)
    await page().locator('[data-head-reload]').click()
    await shot(page(), 'real-decision-03-done')
  })
})
