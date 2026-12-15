/**
 * The features added on top of the main path, clicked through in the REAL Hermes Desktop (the harness checks them
 * against stand-ins of the host's components; this spec uses the host's own): first steps on a fresh install, a
 * new workflow from a built-in template, a second revision and its panel, the replay bar, fullscreen in Electron,
 * saving the plan as a template, allowed agents in Settings, the emergency stop and its way back, a project
 * duplicated through its "More …" menu, and the diagnostics card. Actions that open a native save dialog (export,
 * saving diagnostics) are left out on purpose: a modal dialog would hold the test. Started by desktop/e2e/run.mjs.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { confirmAndSend, createRig, expect, expertView, openOrchestrator, shot, test } from './rig.ts'

const REPO = process.env.ORCH_E2E_REPO as string

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>>

test.beforeAll(async () => {
  rig = await createRig({ kind: 'mock' })
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('features tour: templates, revisions, replay, list, fullscreen, settings, emergency stop, duplicate — in the real app', async () => {
  test.setTimeout(10 * 60_000)
  const page = () => rig.page()
  const visible = (text: string | RegExp) => page().getByText(text).filter({ visible: true }).first()

  await test.step('install, open: the first steps on a fresh install', async () => {
    execFileSync('bash', [path.join(REPO, 'install.sh')], { env: rig.cliEnv, cwd: REPO, encoding: 'utf8' })
    await rig.launch()
    await openOrchestrator(page())
    // The tour drives the expert's tools too (the JSON editor, templates, revisions, the dry run).
    await expertView(page())
    await expect(visible('First steps')).toBeVisible()
    await expect(page().locator('[data-first-steps] [data-step="project"]')).toHaveAttribute('data-state', 'open')
  })

  await test.step('a new workflow from a built-in template', async () => {
    await page().getByRole('button', { name: 'New workflow' }).click()
    await page().getByLabel('Start from a template').selectOption({ label: 'Build with review (built in)' })
    await expect(page().getByLabel(/^Key/)).toHaveValue('build-with-review')
    await confirmAndSend(page(), /^Save the plan$/)
    await expect(visible(/stored revision 1/)).toBeVisible()
    await page().getByRole('button', { name: 'Close' }).first().click()
  })

  await test.step('a second revision, and its panel names what changed', async () => {
    await page().getByRole('button', { name: 'New workflow' }).click()
    await page().getByLabel('Start from a template').selectOption({ label: 'Bug fix (built in)' })
    await page().getByLabel(/^Key/).fill('build-with-review')
    await confirmAndSend(page(), /^Save the plan$/)
    await expect(visible(/stored revision 2/)).toBeVisible()
    await page().getByRole('button', { name: 'Close' }).first().click()
    await page().locator('[data-head-reload]').click()
    await page().getByRole('button', { name: /^rev 2/ }).click()
    await expect(visible('Revisions of this plan (2)')).toBeVisible()
    await expect(page().locator('[data-revision="2"]')).toContainText('+3 (')
    await expect(page().locator('[data-revision="2"]')).toContainText('−2 (')
    await shot(page(), 'tour-01-revisions')
  })

  await test.step('replay: no card exists yet, so neither the log nor the board has a step, and it says so', async () => {
    await page().getByRole('button', { name: 'Replay', exact: true }).click()
    await expect(visible(/Nothing recorded a step of this plan changing yet/)).toBeVisible()
    await page().getByRole('button', { name: 'Live view', exact: true }).click()
  })

  await test.step('the plan as a list, and back to the graph', async () => {
    await page().getByRole('group', { name: 'Show the plan as' }).getByRole('button', { name: 'List', exact: true }).click()
    const rows = page().locator('[data-plan-list] tbody tr')
    await expect(rows).toHaveCount(4)
    await expect(rows.first()).toHaveAttribute('data-row', 'repro')
    await expect(page().locator('[data-plan-list]')).toContainText('3 not started')
    await rows.nth(1).click()
    await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'true')
    await shot(page(), 'tour-02a-list')
    await page().getByRole('group', { name: 'Show the plan as' }).getByRole('button', { name: 'Graph', exact: true }).click()
    await expect(page().locator('[data-plan-list]')).toHaveCount(0)
  })

  await test.step('fullscreen in Electron, and back', async () => {
    await page().getByRole('button', { name: 'Fullscreen', exact: true }).click()
    await page().waitForFunction(() => document.fullscreenElement !== null, undefined, { timeout: 10_000 })
    await shot(page(), 'tour-02-fullscreen')
    await page().getByRole('button', { name: 'Exit fullscreen', exact: true }).click()
    await page().waitForFunction(() => document.fullscreenElement === null, undefined, { timeout: 10_000 })
  })

  await test.step('save the plan as a template', async () => {
    await page().getByRole('button', { name: 'Save as template', exact: true }).click()
    await page().getByLabel('Template name').fill('Tour template')
    await confirmAndSend(page(), /^Save template$/)
    await expect(visible(/saved template 'Tour template'/)).toBeVisible()
  })

  await test.step('the emergency stop pauses the open plan, and the way back resumes it', async () => {
    await page().getByRole('button', { name: 'Emergency stop', exact: true }).click()
    await confirmAndSend(page(), /^Stop all plans$/)
    await expect(visible(/paused 1 plan/)).toBeVisible()
    await shot(page(), 'tour-03-emergency')
    // Straight from the stop's answer to the way back: the top-bar button now offers it, and a click opens it.
    await page().getByRole('button', { name: 'Resume after the stop', exact: true }).click()
    await confirmAndSend(page(), /^Resume the stopped plans$/)
    await expect(visible(/resumed 1 plan/)).toBeVisible()
  })

  await test.step('Settings: allowed agents, and the diagnostics card', async () => {
    await page().getByRole('tab', { name: 'Settings' }).click()
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: /^Allowed agents$/ }) }).last()
    await row.getByRole('button', { name: 'Change' }).click()
    await page().getByRole('checkbox', { name: 'Allow default' }).click()
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(visible(/now: default/)).toBeVisible()
    await expect(page().locator('[data-diagnostics]')).toContainText(/hermes-orchestrator \d+\.\d+\.\d+ · schema \d+ · Hermes/)
    await shot(page(), 'tour-04-settings')
  })

  await test.step('Settings: what each bot is for, and quiet hours — a bad value refused, a good one stored', async () => {
    const setting = (label: RegExp) => page().locator('div').filter({ has: page().locator('strong', { hasText: label }) }).last()
    await setting(/^What each bot is for$/).getByRole('button', { name: 'Change' }).click()
    await page().getByRole('textbox', { name: /^What each bot is for/ }).fill('default: builds and reviews everything')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(visible(/now: default: builds and reviews everything/)).toBeVisible()
    await setting(/^Quiet hours for desktop notifications$/).getByRole('button', { name: 'Change' }).click()
    await page().getByRole('textbox', { name: /^Quiet hours for desktop notifications/ }).fill('late')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(visible(/write HH:MM-HH:MM/)).toBeVisible()
    await shot(page(), 'tour-04a-quiet-refused')
  })

  await test.step('a project duplicated through its "More …" menu', async () => {
    await page().getByRole('tab', { name: 'Projects' }).click()
    await page().getByRole('button', { name: 'New project' }).click()
    await page().getByLabel('Name').first().fill('Tour project')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    await expect(visible('Tour project')).toBeVisible()
    await page().getByRole('button', { name: 'More actions for “Tour project”' }).click()
    await page().getByRole('menuitem', { name: 'Duplicate' }).click()
    await expect(page().getByRole('textbox', { name: 'Name', exact: true }).last()).toHaveValue('Tour project (copy)')
    await confirmAndSend(page(), /^Duplicate$/)
    await expect(visible('Tour project (copy)')).toBeVisible({ timeout: 15_000 })
    await shot(page(), 'tour-05-duplicated')
  })

  await test.step('Delete in the menu asks in Hermes\' own window: Cancel keeps the project, Delete removes it', async () => {
    const copy = 'Tour project (copy)'
    const chooseDelete = async (): Promise<void> => {
      await page().getByRole('button', { name: `More actions for “${copy}”` }).click()
      await page().getByRole('menuitem', { name: 'Delete' }).click()
    }
    const dialog = page().getByRole('dialog')
    await chooseDelete()
    await expect(dialog.getByText(`Delete the project “${copy}”?`)).toBeVisible()
    await expect(dialog.getByText(/Its plans are NOT deleted/)).toBeVisible()
    await shot(page(), 'tour-06-delete-window')
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(visible(copy)).toBeVisible()
    await chooseDelete()
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page().getByText(copy, { exact: true }).filter({ visible: true })).toHaveCount(0, { timeout: 15_000 })
    await expect(visible('Tour project')).toBeVisible()
  })
})
