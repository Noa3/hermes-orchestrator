/**
 * A REAL crash in the window this plugin exists to survive, in the real Hermes Desktop: Hermes' `kanban_create`
 * has committed the card, our binding is not committed yet — and the backend process dies on the spot
 * (`os._exit`, the way a power cut or an OOM kill ends it; armed by HERMES_ORCHESTRATOR_FAULT in this sandbox
 * only). Then the app and its backend restart without the crash point, and the person clicks the same button
 * again. Required: never a second card. Right after the restart the dead attempt's claim is still young, so the
 * click is refused as "still in flight"; once the claim is older than the stale window (STALE_CLAIM_S, 15 min —
 * aged here by moving its timestamp in the sandbox database instead of waiting), the click takes the claim over,
 * Hermes answers the same idempotency key with the card it already made, and the node binds to THAT card.
 * The card count is read with `hermes kanban list`, not through this plugin. Started by desktop/e2e/run.mjs.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { allowErrorBanners, confirmAndSend, createRig, expect, expertView, openOrchestrator, pick, sendButton, shot, test } from './rig.ts'

const REPO = process.env.ORCH_E2E_REPO as string
const FAULT = 'HERMES_ORCHESTRATOR_FAULT'

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>>

test.beforeAll(async () => {
  rig = await createRig({ kind: 'mock' }, { appEnvExtra: { [FAULT]: 'after_kanban_create' } })
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('a real crash after Hermes made the card and before we bound it: after the restart, never a second card', async () => {
  test.setTimeout(15 * 60_000)
  // The deliberate crash cuts the gateway connection; Hermes says so in a toast, which is the point here.
  allowErrorBanners()
  const page = () => rig.page()
  const dataDb = path.join(rig.sandbox.hermesHome, 'plugin-data', 'hermes-orchestrator', 'data.db')
  const sql = (statement: string): string => execFileSync('python3', ['-c',
    'import sqlite3,sys,json; c=sqlite3.connect(sys.argv[1]); r=c.execute(sys.argv[2]).fetchall(); c.commit(); print(json.dumps(r))',
    dataDb, statement], { encoding: 'utf8' }).trim()

  await test.step('install, open, and store a plan with one task', async () => {
    const installed = execFileSync('bash', [path.join(REPO, 'install.sh')], { env: rig.cliEnv, cwd: REPO, encoding: 'utf8' })
    expect(installed).toContain('Files:')
    await rig.launch()
    await openOrchestrator(page())
    // A plan typed as JSON is the expert view's tool.
    await expertView(page())
    await page().getByRole('button', { name: 'New workflow' }).click()
    await page().getByLabel(/^Key/).fill('crash-flow')
    await page().getByLabel(/^Title/).fill('Crash flow')
    await confirmAndSend(page(), /^Save the plan$/)
    await expect(page().getByText(/stored revision 1/).filter({ visible: true }).first()).toBeVisible()
    await page().getByRole('button', { name: 'Close' }).first().click()
  })

  const startTask = async (): Promise<void> => {
    await pick(page(), 'Workflow', /^Crash flow/)
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    await pick(page(), 'Assignee (from the agent list)', 'default')
    await confirmAndSend(page(), /^Create card$/)
  }

  let card = ''
  await test.step('start the task: the backend dies right after Hermes created the card', async () => {
    await startTask()
    await expect.poll(() => rig.boardCards().length, { timeout: 60_000, message: 'Hermes never created the card' }).toBe(1)
    card = rig.boardCards()[0]!.id
    // Our side never committed: no binding in our database.
    await expect.poll(() => sql('SELECT COUNT(*) FROM node_task_binding'), { timeout: 30_000 }).toBe('[[0]]')
    await shot(page(), 'crash-01-died')
  })

  await test.step('restart the app and its backend without the crash point', async () => {
    rig.setAppEnv(FAULT, undefined)
    const { before, after } = await rig.restart()
    console.log(`backend restarted after the crash: pid ${before} → ${after}`)
    await openOrchestrator(page())
  })

  await test.step('the same click right away: refused as still in flight, and still one card', async () => {
    await startTask()
    await expect(page().getByText(/still in flight/).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 })
    expect(rig.boardCards().map((c) => c.id)).toEqual([card])
    await shot(page(), 'crash-02-in-flight')
  })

  await test.step('after the stale window: the click takes the claim over and binds the card Hermes already made', async () => {
    // Fifteen minutes, aged instead of waited: the dead attempt's claim is moved back by 20 minutes.
    const aged = sql("UPDATE idempotency_key SET created_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-20 minutes')"
      + " WHERE state = 'started' RETURNING op_id")
    expect(JSON.parse(aged).length, `claims aged: ${aged}`).toBe(1)
    await page().locator('[data-head-reload]').click()
    const send = sendButton(page(), /^Create card$/)
    // The refusal from the step before is still on screen; a person dismisses it to try again.
    const dismiss = page().getByRole('button', { name: 'Dismiss answer' })
    if (!(await send.count()) && (await dismiss.count())) await dismiss.first().click()
    if (await send.count()) {
      await confirmAndSend(page(), /^Create card$/)
    } else {
      await startTask()
    }
    await expect(page().getByText(/created 1 Kanban task/).filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 })
    expect(rig.boardCards().map((c) => c.id), 'a second card appeared').toEqual([card])
    expect(sql('SELECT kanban_task_id FROM node_task_binding')).toBe(JSON.stringify([[card]]))
    await shot(page(), 'crash-03-bound')
    console.log(`after crash, restart and retry: one card (${card}), bound to the node`)
  })
})
