/**
 * The orchestrator on a SECOND bot, in the REAL Hermes Desktop — the way it is set up when the backend lives in one
 * profile (here `alpha`) and the app's own gateway serves another (`default`, which has no backend at all). The
 * pane follows the focused chat and says it is not set up there; the person chooses `alpha` in Settings ▸ Plugins ▸
 * Orchestrator; from then on every read and write goes to alpha through the desktop's profile route
 * (`host.requestProfile`), the planning agent runs in alpha, and its card lands on the board every profile
 * shares (`kanban_home()`). Proven at the end from the files themselves: alpha's plugin database holds the project
 * and the plan, default has no plugin database at all. Scripted model. Started by desktop/e2e/run.mjs.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { confirmAndSend, createRig, expect, pick, pickOptions, shot, test } from './rig.ts'

const REPO = process.env.ORCH_E2E_REPO as string
const PROFILE = 'alpha'

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>>

test.beforeAll(async () => {
  rig = await createRig({ kind: 'mock' })
})

test.afterAll(async () => {
  await rig?.teardown()
})

/** Rows of one of our tables in a profile's plugin database, read with sqlite3 directly (null: no database). */
function rows(home: string, sql: string): unknown[] | null {
  const db = path.join(home, 'plugin-data', 'hermes-orchestrator', 'data.db')
  if (!fs.existsSync(db)) return null
  const out = execFileSync('python3', ['-c',
    'import json,sqlite3,sys; c=sqlite3.connect("file:"+sys.argv[1]+"?mode=ro", uri=True); print(json.dumps(c.execute(sys.argv[2]).fetchall()))',
    db, sql], { encoding: 'utf8' })
  return JSON.parse(out) as unknown[]
}

/** Wait until a profile's startup plugin discovery is quiet (see orchestrator.autonomous.e2e.ts for why). */
async function settled(page: any, home: string): Promise<number> {
  const log = path.join(home, 'logs', 'agent.log')
  const runs = (): number => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').match(/Plugin discovery complete/g)?.length ?? 0 : 0)
  let last = -1
  let quietSince = Date.now()
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    const now = runs()
    if (now !== last) { last = now; quietSince = Date.now() }
    if (now > 0 && Date.now() - quietSince >= 8_000) break
    await page.waitForTimeout(1_000)
  }
  return last
}

test('second bot: the backend lives in alpha, the app serves default — every read and write goes to alpha', async () => {
  test.setTimeout(15 * 60_000)
  const page = () => rig.page()
  const alphaHome = path.join(rig.sandbox.hermesHome, 'profiles', PROFILE)

  await test.step(`a second profile "${PROFILE}" with the backend; default without it`, async () => {
    rig.hermes(['profile', 'create', PROFILE, '--clone', '--no-alias'])
    const installed = execFileSync('bash', [path.join(REPO, 'install.sh'), '--profile', PROFILE],
      { env: rig.cliEnv, cwd: REPO, encoding: 'utf8' })
    expect(installed).toContain('Files:')
    expect(fs.existsSync(path.join(alphaHome, 'plugins', 'hermes-orchestrator', 'plugin.yaml'))).toBe(true)
    expect(fs.existsSync(path.join(rig.sandbox.hermesHome, 'plugins', 'hermes-orchestrator'))).toBe(false)
    expect(fs.existsSync(path.join(rig.sandbox.hermesHome, 'desktop-plugins', 'hermes-orchestrator', 'plugin.js'))).toBe(true)
  })

  await test.step('the app opens on default: the pane says the orchestrator is not set up here', async () => {
    await rig.launch()
    await page().getByRole('button', { name: 'Orchestrator' }).first().click()
    await expect(page().getByText(/Not set up in profile “default”/).filter({ visible: true }).first())
      .toBeVisible({ timeout: 60_000 })
    await shot(page(), 'second-01-not-here')
  })

  await test.step(`Settings ▸ Plugins ▸ Orchestrator: ${PROFILE} answers, and becomes the orchestrator`, async () => {
    await page().getByRole('button', { name: 'Choose the orchestrator bot' }).first().click()
    // The dropdown offers only the bots where the backend answers: here that is alpha, not the app's default.
    await expect.poll(async () => (await pickOptions(page(), 'Orchestrator bot')).some((o) => new RegExp(`^${PROFILE}.*ready · v\\d`, 's').test(o)),
      { timeout: 120_000, intervals: [2_000] }).toBe(true)
    const offered = await pickOptions(page(), 'Orchestrator bot')
    expect(offered, JSON.stringify(offered)).toHaveLength(1)
    expect(offered[0]).toMatch(new RegExp(`^${PROFILE}`))
    await page().getByRole('combobox', { name: 'Orchestrator bot', exact: true }).click()
    await shot(page(), 'second-02-choice')
    await page().getByRole('listbox').getByRole('option', { name: PROFILE }).first().click()
    // The choice leads on to the tab, on Projects, with "New project" open — in alpha, not in the app's default.
    await expect(page().getByText(`orchestrator: ${PROFILE}`).filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 })
    await expect(page().getByRole('tab', { name: 'Projects' })).toHaveAttribute('aria-selected', 'true')
    await expect(page().getByLabel('Name').first()).toBeVisible()
    await expect(page().locator('[data-backend-state="ok"]').first()).toBeAttached({ timeout: 60_000 })
  })

  await test.step('create a project: it is stored in alpha', async () => {
    await page().getByLabel('Name').first().fill('Second-bot project')
    await page().getByLabel(/What should be built/).fill('Write one short note. One task is enough.')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    await expect(page().getByText('Second-bot project').filter({ visible: true }).first()).toBeVisible()
    expect(rows(alphaHome, 'SELECT name FROM project')).toEqual([['Second-bot project']])
  })

  await test.step('"Plan & build": the planning agent runs in alpha and stores the plan there', async () => {
    console.log(`alpha plugin discovery runs before planning: ${await settled(page(), alphaHome)}`)
    await rig.script([{ when: 'Orchestrator plan:', text: '', tool_calls: [{ name: 'orchestrator_define_workflow', arguments: {
      key: '{{match:stable key such as "(project:pr_[0-9a-f]+)"}}',
      project_id: '{{match:project_id="(pr_[0-9a-f]+)"}}',
      title: 'Second-bot flow',
      graph: { nodes: [
        { id: 'n1', type: 'task', title: 'Write the note', prompt: 'E2E-WORKER-TOKEN: close this card.' },
        { id: 'end', type: 'terminal', title: 'Done' },
      ], edges: [{ source: 'n1', target: 'end' }] },
      note: 'stored by the scripted planner' } }] }])
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /^Plan & build$/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first())
      .toBeVisible({ timeout: 120_000 })
    await expect.poll(() => (rows(alphaHome, "SELECT title FROM workflow") ?? []).length,
      { timeout: 180_000, intervals: [2_000], message: 'the planning agent never stored a plan in alpha' }).toBe(1)
  })

  await test.step('start the task: one card on the shared board, assigned from the pane', async () => {
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await expect.poll(async () => {
      await page().locator('[data-head-reload]').click()
      return (await pickOptions(page(), 'Workflow')).filter((o) => o.includes('Second-bot flow')).length
    }, { timeout: 60_000, intervals: [2_000] }).toBeGreaterThan(0)
    await pick(page(), 'Workflow', /^Second-bot flow/)
    await page().getByRole('button', { name: /Write the note/ }).first().click()
    await pick(page(), 'Assignee (from the agent list)', PROFILE)
    await confirmAndSend(page(), /^Create card$/)
    await expect(page().getByText(/created 1 Kanban task/).filter({ visible: true }).first()).toBeVisible()
    const cards = rig.boardCards()
    expect(cards.map((c) => c.assignee)).toEqual([PROFILE])
    await shot(page(), 'second-03-started')
  })

  await test.step('the files say where everything went: alpha has it all, default has no plugin database', async () => {
    expect(rows(alphaHome, 'SELECT COUNT(*) FROM node_task_binding')).toEqual([[1]])
    expect(rows(rig.sandbox.hermesHome, 'SELECT 1'), 'default got a plugin database').toBeNull()
    console.log(`alpha: projects ${JSON.stringify(rows(alphaHome, 'SELECT name FROM project'))}, workflows `
      + `${JSON.stringify(rows(alphaHome, 'SELECT title, status FROM workflow'))}; default: no plugin database`)
  })
})
