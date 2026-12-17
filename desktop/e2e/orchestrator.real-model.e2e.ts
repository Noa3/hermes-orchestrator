/**
 * The same user path with a REAL model: a project is planned by a real agent and its task worked off by a real
 * worker, inside the real Hermes Desktop — no script decides what the plan says.
 *
 * Opt-in, because it needs a model and takes minutes:
 *   ORCH_E2E_REAL_MODEL_URL=http://127.0.0.1:<port>/v1 ORCH_E2E_REAL_MODEL=<model> \
 *     npm --prefix desktop run e2e -- --grep real-model
 * Use a local or otherwise free endpoint; the sandbox sends no API key (OPENAI_API_KEY is a placeholder).
 *
 * What it can prove that the scripted spec cannot: that the brief, the deferred tool catalog and the policy are
 * enough for a real model to store a VALID plan through this plugin, and that a real worker closes the card the
 * plan produced. What it does not prove: that the plan is a good plan.
 */
import { confirmAndSend, createRig, expect, openOrchestrator, pick, pickOptions, shot, test, workerWrites } from './rig.ts'

const URL = process.env.ORCH_E2E_REAL_MODEL_URL ?? ''
const MODEL = process.env.ORCH_E2E_REAL_MODEL ?? ''
const CONTEXT = Number(process.env.ORCH_E2E_REAL_MODEL_CONTEXT ?? '') || undefined
const REPO = process.env.ORCH_E2E_REPO as string

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>> | null = null

test.beforeAll(async () => {
  if (URL && MODEL) rig = await createRig({ kind: 'real', baseUrl: URL, model: MODEL, contextLength: CONTEXT })
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('real-model: a real agent plans the project and a real worker closes its task — in the real app', async () => {
  test.skip(!URL || !MODEL, 'set ORCH_E2E_REAL_MODEL_URL and ORCH_E2E_REAL_MODEL to run this')
  test.setTimeout(40 * 60_000)
  const r = rig!
  const page = () => r.page()
  const { execFileSync } = await import('node:child_process')
  const path = await import('node:path')

  await test.step('install, start, choose the orchestrator', async () => {
    execFileSync('bash', [path.join(REPO, 'install.sh')], { env: r.cliEnv, cwd: REPO, encoding: 'utf8' })
    await r.launch()
    await openOrchestrator(page())
    await page().getByRole('button', { name: 'Choose the orchestrator bot' }).first().click()
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: /^default$/ }) }).last()
    await expect(row.getByText(/ready · v\d/).first()).toBeVisible({ timeout: 60_000 })
    await row.getByRole('button', { name: 'Use as orchestrator' }).click()
    await openOrchestrator(page())
  })

  await test.step('create a project with a small, checkable goal', async () => {
    // Choosing the orchestrator leads on to Projects with the "New project" form open (as in orchestrator.e2e.ts);
    // there is no "New project" button to press while the form is showing.
    await expect(page().getByRole('tab', { name: 'Projects' })).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 })
    await page().getByLabel('Name').first().fill('Real-model note')
    await page().getByLabel(/What should be built/).fill(
      'Write a file named NOTE.md in your working directory that contains exactly one line: hello from the '
      + 'orchestrator. This is a single small task; plan exactly one task node and one terminal node.')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    await expect(page().getByText('Real-model note').filter({ visible: true }).first()).toBeVisible()
  })

  let planTitle = ''
  await test.step('"Plan & build": a real agent stores a valid plan through the plugin', async () => {
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /^Plan & build$/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first())
      .toBeVisible({ timeout: 180_000 })
    await expect.poll(async () => {
      await page().locator('[data-head-reload]').click()
      // The header's plan dropdown appears with the first stored plan (before that it says there is none).
      return page().getByRole('combobox', { name: 'Workflow', exact: true }).count()
    }, { timeout: 15 * 60_000, intervals: [5_000], message: 'the real planner never stored a plan' }).toBeGreaterThan(0)
    planTitle = (await pickOptions(page(), 'Workflow'))[0] ?? ''
    console.log(`real planner stored: ${planTitle}`)
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await shot(page(), 'real-01-planned')
  })

  await test.step('start the first task of the plan with one confirmed click', async () => {
    // The first task node the real planner drew, whatever it called it (the graph labels nodes "<title>, type task").
    await page().getByRole('button', { name: /, type task$/ }).first().click()
    await pick(page(), 'Assignee (from the agent list)', 'default')
    await confirmAndSend(page(), /^Create card$/)
    await expect(page().getByText(/created 1 Kanban task/).filter({ visible: true }).first()).toBeVisible()
    expect(r.boardCards().length).toBeGreaterThanOrEqual(1)
  })

  await test.step("Hermes' dispatcher hands the card to a real worker, which closes it", async () => {
    r.hermes(['kanban', 'dispatch', '--max', '1'])
    // While the real worker runs, the selected node's inspector shows its tool calls by name (GET /worker-trail,
    // read-only from the worker profile's session store). Watch it the way a person would: re-read every 5 s.
    const seen: string[] = []
    const cards: string[] = []
    const deadline = Date.now() + 20 * 60_000
    let status = r.boardCards()[0]?.status
    while (!/^(done|review)$/.test(status ?? '') && Date.now() < deadline) {
      await page().waitForTimeout(5_000)
      await page().locator('[data-head-reload]').click().catch(() => undefined)
      const trail = await page().locator('[data-worker-trail]').first().textContent({ timeout: 1_000 }).catch(() => null)
      const card = await page().getByRole('button', { name: /, type task/ }).first().textContent({ timeout: 1_000 }).catch(() => null)
      status = r.boardCards()[0]?.status
      if (card && status === 'running' && !cards.includes(card)) cards.push(card)
      if (trail && status === 'running' && !seen.includes(trail)) {
        seen.push(trail)
        if (seen.length === 1) await shot(page(), 'real-01b-worker-trail')
      }
    }
    console.log(`worker trail while running: ${JSON.stringify(seen)}`)
    console.log(`node card while running: ${JSON.stringify(cards)}`)
    expect(status, 'the real worker did not close the card').toMatch(/^(done|review)$/)
    expect(seen.some((t) => /now: |recent: /.test(t)), `no tool call of the running worker was shown: ${JSON.stringify(seen)}`)
      .toBe(true)
    // Since the canvas follows the mockup (1.0.0 R7) the call sits in the card's activity box ("toolcall: write_file ✓").
    expect(cards.some((c) => /toolcall: [a-z_]+/.test(c)), `the card never showed a tool call: ${JSON.stringify(cards)}`)
      .toBe(true)
    console.log(`card after the worker: ${r.boardCards().map((c) => `${c.id} ${c.status}`).join(', ')}`)
    // The card's scratch workspace is gone once it completes; the worker's own record of the write stays.
    const notes = workerWrites(r.sandbox.root, 'NOTE.md')
    for (const note of notes) console.log(`NOTE.md: ${note.path} (${note.where}): ${JSON.stringify(note.content)}`)
    expect(notes.some((n) => n.verified && n.content.trim() === 'hello from the orchestrator'),
      `the worker wrote NOTE.md with the line asked for: ${JSON.stringify(notes)}`).toBe(true)
    await page().locator('[data-head-reload]').click()
    await shot(page(), 'real-02-worked')
  })
})
