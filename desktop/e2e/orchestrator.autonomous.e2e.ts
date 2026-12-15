/**
 * The promise in one path, in the REAL Hermes Desktop: a person sets Autonomous and "Plan automatically" in Settings,
 * then creates a project with a name and a description — and from there nothing else is clicked: creating it starts
 * the planning (no "Plan & build"; that button is the main spec's path). The planning agent stores the
 * plan and starts its task through this plugin's tools (the policy allows it in Autonomous), Hermes' own dispatcher
 * in the gateway hands the card to a worker on its tick (nobody runs `kanban dispatch`), the worker closes it, and
 * the tab shows 100 %. The model is scripted (tools/mock_model.py): it does not think, it plays the calls a planner
 * and a worker make, so what is proven is the wiring and the policy, not planning quality (that is the opt-in
 * real-model spec). Reload clicks only re-read the page. Started by desktop/e2e/run.mjs.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { confirmAndSend, createRig, expect, openOrchestrator, shot, test, sendButton } from './rig.ts'

const REPO = process.env.ORCH_E2E_REPO as string

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>>

test.beforeAll(async () => {
  rig = await createRig({ kind: 'mock' }, { dispatchIntervalSeconds: 5 })
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('autonomous: a project created with a description plans, starts, runs and finishes on its own — in the real app', async () => {
  test.setTimeout(15 * 60_000)
  const page = () => rig.page()

  await test.step('install the way the README says, and open the Orchestrator page', async () => {
    const installed = execFileSync('bash', [path.join(REPO, 'install.sh')], { env: rig.cliEnv, cwd: REPO, encoding: 'utf8' })
    expect(installed).toContain('Files:')
    await rig.launch()
    await openOrchestrator(page())
  })

  await test.step('Settings: autonomy for new plans → Autonomous (one confirmed change)', async () => {
    await page().getByRole('tab', { name: 'Settings' }).click()
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: /^Autonomy for new plans$/ }) }).last()
    await row.getByRole('button', { name: 'Change' }).click()
    await page().getByLabel('Autonomy for new plans', { exact: true }).selectOption('autonomous')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(page().getByText(/now: Autonomous/).filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('Settings: plan automatically when a project is created → on (one confirmed change)', async () => {
    const label = 'Plan automatically when a project is created'
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: new RegExp(`^${label}$`) }) }).last()
    await row.getByRole('button', { name: 'Change' }).click()
    await page().getByLabel(label, { exact: true }).selectOption('on')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(row.getByText(/now: on/i).first()).toBeVisible()
    await shot(page(), 'auto-01-settings')
  })

  await test.step("wait until the gateway's startup plugin discovery has settled", async () => {
    // Observed in this sandbox: Hermes re-runs plugin discovery several times in the first ~15 s after start
    // (agent.log "Plugin discovery complete: 57 → 59 → 60 found") and rebuilds the tool registry each time. A
    // planner turn whose tool call landed inside the last run was told "Tool 'orchestrator_define_workflow' does
    // not exist." — not "in this session", i.e. absent from the registry at that instant. A person does not click
    // create a planned project within seconds of launch; this spec does, so it waits for the host to settle first.
    const log = path.join(rig.sandbox.hermesHome, 'logs', 'agent.log')
    const runs = (): number => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').match(/Plugin discovery complete/g)?.length ?? 0 : 0)
    let last = -1
    let quietSince = Date.now()
    const deadline = Date.now() + 120_000
    while (Date.now() < deadline) {
      const now = runs()
      if (now !== last) { last = now; quietSince = Date.now() }
      if (now > 0 && Date.now() - quietSince >= 8_000) break
      await page().waitForTimeout(1_000)
    }
    console.log(`plugin discovery runs before planning: ${last}`)
  })

  await test.step('create the project with a description — the last click; planning starts by itself', async () => {
    // The scripted agent: store the plan, then start it with the workflow id the store answered; then the worker.
    await rig.script([
      { when: 'Orchestrator plan:', text: '', tool_calls: [{ name: 'orchestrator_define_workflow', arguments: {
        key: '{{match:stable key such as "(project:pr_[0-9a-f]+)"}}',
        project_id: '{{match:project_id="(pr_[0-9a-f]+)"}}',
        title: 'Autonomous flow',
        graph: { nodes: [
          { id: 'n1', type: 'task', title: 'Write the note', assignee: 'default', prompt: 'E2E-WORKER-TOKEN: close this card.' },
          { id: 'end', type: 'terminal', title: 'Done' },
        ], edges: [{ source: 'n1', target: 'end' }] },
        note: 'stored by the scripted planner' } }] },
      { when: '"workflow_id":"wf_', text: '', tool_calls: [{ name: 'orchestrator_create_tasks', arguments: {
        workflow_id: '{{match:"workflow_id":"(wf_[0-9a-f]+)"}}' } }] },
      { when: 'create_tasks', text: 'Plan stored as revision 1 and its one task started.' },
      { when: 'E2E-WORKER-TOKEN', scope: 'all', text: '',
        tool_calls: [{ name: 'kanban_complete', arguments: { summary: 'closed by the scripted worker' } }] },
    ])
    await page().getByRole('tab', { name: 'Projects' }).click()
    await page().getByRole('button', { name: 'New project' }).click()
    await page().getByLabel('Name').first().fill('Autonomous project')
    await page().getByLabel(/What should be built/).fill('Write one short note. One task is enough.')
    // The button already says it plans, and the confirmation window says that creating starts a planning session now.
    await sendButton(page(), /^Create and plan$/).click()
    await expect(page().getByRole('dialog').getByText(/immediately starts a Hermes agent session/)).toBeVisible()
    await confirmAndSend(page(), /^Create and plan$/)
    await expect(page().getByText('Autonomous project').filter({ visible: true }).first()).toBeVisible()
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first())
      .toBeVisible({ timeout: 120_000 })
    // Not one "Plan & build" click: the run was started by creating the project.
  })

  await test.step('no further click: the agent starts the task, the gateway dispatches, the worker closes it', async () => {
    // What the agent was told after each call is the tool's answer: print the conversation's tool results, so a
    // refusal names its reason here instead of surfacing later as a missing card.
    const conversation = async (): Promise<string> => (await rig.modelRequests())
      .map((r: any) => `[${(r.answered.tool_calls as string[]).join(',') || 'text'}] ← ${String(r.latest).slice(0, 600)}`)
      .join('\n')
    await expect.poll(async () => (await rig.modelRequests()).some((r: any) => /"action":"create_tasks"/.test(String(r.latest))),
      { timeout: 180_000, intervals: [2_000], message: 'the agent never got an answer from orchestrator_create_tasks' })
      .toBe(true).catch(async (error: unknown) => { console.log(await conversation()); throw error })
    const started = (await rig.modelRequests()).find((r: any) => /"action":"create_tasks"/.test(String(r.latest)))
    console.log(`create_tasks answered: ${String(started.latest).slice(0, 1500)}`)
    await expect.poll(() => rig.boardCards().map((c) => c.status).join(','), { timeout: 6 * 60_000, intervals: [3_000],
      message: 'the card never reached done on its own' }).toBe('done')
    const cards = rig.boardCards()
    expect(cards, JSON.stringify(cards)).toHaveLength(1)
    const asked = await rig.modelRequests()
    const calls = asked.flatMap((r: any) => r.answered.tool_calls as string[])
    console.log(`model calls in order: ${calls.join(' → ')}`)
    expect(calls).toEqual(expect.arrayContaining(['orchestrator_define_workflow', 'orchestrator_create_tasks', 'kanban_complete']))
  })

  await test.step('the tab shows the finished plan', async () => {
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await expect.poll(async () => {
      await page().locator('[data-head-reload]').click()
      return page().getByText('100 %').filter({ visible: true }).count()
    }, { timeout: 60_000, intervals: [2_000], message: 'the tab never showed the finished card' }).toBeGreaterThan(0)
    await expect(page().getByText(/board: 1 of 1 done/i).filter({ visible: true }).first()).toBeVisible()
    // The one step left is the person's, and the page says so: Complete is the primary button now.
    await expect(page().locator('[data-ready-note]').first()).toBeVisible()
    await expect(page().locator('[data-ready-to-complete="yes"]').first()).toBeVisible()
    await shot(page(), 'auto-02-finished')
  })

  await test.step('complete: the workflow closes, and the page stops pointing at it', async () => {
    await page().getByRole('button', { name: 'Complete', exact: true }).click()
    await confirmAndSend(page(), /^Complete the plan$/)
    await expect(page().getByText(/completed/).filter({ visible: true }).first()).toBeVisible()
    // The header's reload (the closing report in the Complete panel has its own, since 1.0.0 R9).
    await page().locator('[data-head-reload]').click()
    await expect(page().locator('[data-ready-note]')).toHaveCount(0)
    // The end of the plan reads as one: the closing report names the step that ran.
    await expect(page().locator('[data-closing-report]')).toBeVisible()
    await shot(page(), 'auto-03-completed')
    expect(rig.boardCards().map((c) => c.status)).toEqual(['done'])
  })
})
