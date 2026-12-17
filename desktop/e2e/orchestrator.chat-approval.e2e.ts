/**
 * Hermes' own approval for a write an ordinary chat asks for (MASTER_ROADMAP M102-12), in the REAL Hermes Desktop.
 *
 * A person chats with the orchestrator bot; the (scripted) model calls `orchestrator_define_workflow`. Before the
 * tool runs, Hermes shows its own approval card — the one a dangerous shell command gets — because this plugin's
 * `pre_tool_call` hook asks for it (backend/orchestrator/chat_gate.py). *Deny*: nothing is stored and the model
 * gets the refusal as the tool's result. *Run once*: the plan is stored. The planning agent a person's
 * *Plan & build* starts is exempt; orchestrator.e2e.ts plans through it with no card. Started by desktop/e2e/run.mjs.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { confirmAndSend, createRig, expect, openOrchestrator, pickOptions, shot, test, waitForPluginDiscovery } from './rig.ts'

const REPO = process.env.ORCH_E2E_REPO as string

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>>

test.beforeAll(async () => {
  // Approvals on, as a person has them: this spec is about Hermes' approval card.
  rig = await createRig({ kind: 'mock' }, { approvals: 'manual' })
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('a chat\'s write waits for Hermes\' approval: Deny stores nothing, Run once stores it, Plan & build is not asked — in the real app', async () => {
  test.setTimeout(10 * 60_000)
  const page = () => rig.page()
  const dataDb = path.join(rig.sandbox.hermesHome, 'plugin-data', 'hermes-orchestrator', 'data.db')
  const plans = (key: string): number => Number(JSON.parse(execFileSync('python3', ['-c',
    'import sqlite3,sys,json; c=sqlite3.connect(sys.argv[1]); print(json.dumps(c.execute(sys.argv[2], (sys.argv[3],)).fetchone()[0]))',
    dataDb, 'SELECT COUNT(*) FROM workflow WHERE key = ?', key], { encoding: 'utf8' }).trim()))
  const titled = (title: string): number => Number(execFileSync('python3', ['-c',
    'import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(c.execute("SELECT COUNT(*) FROM workflow WHERE title = ?", (sys.argv[2],)).fetchone()[0])',
    dataDb, title], { encoding: 'utf8' }).trim())
  const composer = () => page().locator('[data-slot="composer-root"] [contenteditable="true"]').filter({ visible: true }).first()
  // In a chat, Hermes defers plugin tools behind its tool_call bridge; the host runs pre_tool_call for the real
  // tool behind it (tools/calls.py), so the scripted model calls the bridge, as a real one would.
  const plan = (key: string, title: string) => ({ name: 'tool_call', arguments: { calls: [{
    name: 'orchestrator_define_workflow', arguments: {
      key, title, graph: { nodes: [{ id: 'n1', type: 'task', title: 'Write the note' }, { id: 'end', type: 'terminal', title: 'Done' }],
        edges: [{ source: 'n1', target: 'end' }] } } }] } })
  const say = async (text: string): Promise<void> => {
    await composer().click()
    await composer().fill(text)
    await composer().press('Enter')
  }

  await test.step('install, start, and wait until the gateway has the plugin', async () => {
    execFileSync('bash', [path.join(REPO, 'install.sh')], { env: rig.cliEnv, cwd: REPO, encoding: 'utf8' })
    await rig.launch()
    await openOrchestrator(page())
    console.log(`plugin discovery runs before chatting: ${await waitForPluginDiscovery(page(), rig.sandbox.hermesHome)}`)
    // A new chat with the bot (the app's own new-chat route).
    await page().evaluate(() => { window.location.hash = '#/' })
    await expect(composer()).toBeVisible({ timeout: 60_000 })
  })

  await test.step('Deny: the card names the plan, nothing is stored, the model hears the refusal', async () => {
    await rig.script([{ when: 'E2E-CHAT-DENY', offers: 'tool_call', text: '', tool_calls: [plan('chat-deny', 'Chat deny plan')] }])
    await say('E2E-CHAT-DENY please store a small plan')
    await expect.poll(async () => (await rig.modelRequests()).some((r: any) => /E2E-CHAT-DENY/.test(String(r.latest))
      && (r.tools ?? []).includes('tool_call') && (r.answered?.tool_calls ?? []).includes('tool_call')),
    { timeout: 120_000, message: 'the chat never called the orchestrator tool through tool_call' }).toBe(true)
    const deny = page().locator('[data-approval-deny]').filter({ visible: true })
    try {
      await expect(deny).toHaveCount(1, { timeout: 120_000 })
    } catch (error) {
      // What the processes loaded and what the model saw, so a missing card says why.
      console.log(execFileSync('python3', ['-c', [
        'import sqlite3, sys',
        'c = sqlite3.connect(sys.argv[1])',
        'for row in c.execute("SELECT payload FROM event WHERE type = \'plugin.loaded\' ORDER BY id DESC LIMIT 4"): print("loaded:", row[0][:900])',
      ].join('\n'), dataDb], { encoding: 'utf8' }))
      for (const r of await rig.modelRequests()) console.log('model:', JSON.stringify({ latest: String(r.latest).slice(0, 400), answered: r.answered }))
      throw error
    }
    await expect(page().getByText(/Orchestrator: store the plan “Chat deny plan” \(2 steps\)/).filter({ visible: true }).first())
      .toBeVisible()
    expect(plans('chat-deny'), 'the tool must not run before the person decides').toBe(0)
    await shot(page(), 'chat-approval-01-card')
    await deny.click()
    await expect(deny).toHaveCount(0, { timeout: 30_000 })
    await expect.poll(async () => (await rig.modelRequests()).some((r: any) => /BLOCKED|denied|approval/i.test(String(r.latest))),
      { timeout: 60_000, message: 'the refusal never reached the model as the tool result' }).toBe(true)
    expect(plans('chat-deny'), 'a denied write stored nothing').toBe(0)
  })

  await test.step('Run once: the plan is stored', async () => {
    await rig.script([{ when: 'E2E-CHAT-ALLOW', offers: 'tool_call', text: '', tool_calls: [plan('chat-allow', 'Chat allow plan')] }])
    await say('E2E-CHAT-ALLOW please store a small plan')
    const run = page().locator('[data-approval-run]').filter({ visible: true })
    await expect(run).toHaveCount(1, { timeout: 120_000 })
    expect(plans('chat-allow')).toBe(0)
    await run.click()
    await expect.poll(() => plans('chat-allow'), { timeout: 60_000, message: 'the approved write never stored the plan' }).toBe(1)
    expect(plans('chat-deny'), 'the denied plan stays absent').toBe(0)
    await shot(page(), 'chat-approval-02-allowed')
  })

  await test.step('Plan & build: the planning agent a person started stores its plan with no card, approvals still on', async () => {
    // The person's click on Plan & build is the request; asking again inside the agent's turn would stall every
    // plan (and Autonomous at each step). Nobody clicks anything below: a gated call would wait and store nothing.
    await rig.script([{ when: 'Orchestrator plan:', text: '', tool_calls: [{ name: 'orchestrator_define_workflow', arguments: {
      key: '{{match:stable key such as "(project:pr_[0-9a-f]+)"}}', project_id: '{{match:project_id="(pr_[0-9a-f]+)"}}',
      title: 'Planner flow', graph: { nodes: [{ id: 'n1', type: 'task', title: 'Write the note' }, { id: 'end', type: 'terminal', title: 'Done' }],
        edges: [{ source: 'n1', target: 'end' }] } } }] }])
    await openOrchestrator(page())
    await page().getByRole('button', { name: 'Choose the orchestrator bot' }).first().click()
    await expect.poll(async () => (await pickOptions(page(), 'Orchestrator bot')).some((o) => /^default.*ready · v\d/s.test(o)),
      { timeout: 30_000, intervals: [1_000] }).toBe(true)
    await page().getByRole('combobox', { name: 'Orchestrator bot', exact: true }).click()
    await page().getByRole('listbox').getByRole('option', { name: 'default' }).first().click()
    await expect(page().getByRole('tab', { name: 'Projects' })).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 })
    await page().getByLabel('Name').first().fill('Planner project')
    await page().getByLabel(/What should be built/).fill('Write one short note.')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    await expect(page().getByText('Planner project').filter({ visible: true }).first()).toBeVisible()
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /^Plan & build$/)
    await expect.poll(() => titled('Planner flow'), { timeout: 180_000, intervals: [2_000],
      message: 'the planning agent\'s plan was never stored — was it held at an approval?' }).toBe(1)
    const asked = await rig.modelRequests()
    const planner = asked.findIndex((r: any) => r.answered.tool_calls.includes('orchestrator_define_workflow'))
    expect(planner, 'the planner called the plugin tool').toBeGreaterThanOrEqual(0)
    expect(String(asked[planner + 1]?.latest ?? ''), 'the planner\'s tool answer was no approval refusal').not.toMatch(/BLOCKED|approval/i)
    await shot(page(), 'chat-approval-03-planner')
  })
})
