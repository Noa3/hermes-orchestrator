/**
 * The whole user path in the REAL Hermes Desktop, with the scripted model: install → choose the orchestrator →
 * project → an agent plans it → start → no second card → pause → resume → restart of app AND backend → still one
 * card → a worker closes it → 100 % → complete. Real: Electron, the renderer, the plugin loader and SDK,
 * `hermes serve`, the gateway's JSON-RPC and REST doors, Hermes' Kanban and dispatcher, `install.sh`. Stood in:
 * the model (scripted; nothing here needs it to think) and the screen. The card count is read with
 * `hermes kanban list --json`, not through this plugin. Started by desktop/e2e/run.mjs.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { confirmAndSend, createRig, expect, expertView, openOrchestrator, sendButton, shot, test, waitForPaneEntry, waitForPluginDiscovery } from './rig.ts'

const REPO = process.env.ORCH_E2E_REPO as string
const PLUGIN = 'hermes-orchestrator'
/** How the plugin gets in: `script` (install.sh, default), `hermes` (the working tree's package through
 *  `hermes plugins install`), `release` (the committed release/ folder, as a person installs it from the repo). */
const INSTALL = process.env.ORCH_E2E_INSTALL ?? 'script'

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>>

test.beforeAll(async () => {
  rig = await createRig({ kind: 'mock' }, { configAfterInstall: INSTALL !== 'script' })
})

test.afterAll(async () => {
  await rig?.teardown()
})

test('a user installs the plugin, has an agent plan a project, runs it, pauses, resumes, restarts and completes — in the real app', async () => {
  test.setTimeout(25 * 60_000)  // the native install prepares a runtime for the fresh data root first
  if (INSTALL === 'hermes' || INSTALL === 'release') {
    await test.step("install the way Hermes installs plugins: `hermes plugins install <git url>`", async () => {
      let source: string
      if (INSTALL === 'release') {
        // Exactly what a person gets from the repository: the COMMITTED release/ folder of this branch, cloned
        // by Hermes through the `#subdir` form (`hermes … plugins install Noa3/hermes-orchestrator#release`).
        source = `file://${REPO}#release`
      } else {
        // The working tree's package (tools/build_package.py) in a git repo of its own.
        const pkgRoot = path.join(rig.sandbox.root, 'pkg')
        execFileSync('python3', [path.join(REPO, 'tools', 'build_package.py'), '--out', pkgRoot], { encoding: 'utf8' })
        const pkg = path.join(pkgRoot, PLUGIN)
        const git = (...args: string[]) => execFileSync('git', ['-c', 'user.email=e2e@local', '-c', 'user.name=e2e', ...args],
          { cwd: pkg, encoding: 'utf8' })
        git('init', '-q')
        git('add', '-A')
        git('commit', '-qm', 'package')
        source = `file://${pkg}`
      }
      // A fresh data root first prepares its own runtime, which takes minutes the first time.
      // Installed by Hermes, enabled through the sandbox config like the install.sh variant: `--enable` (as
      // `hermes plugins enable`) first builds a runtime for this fresh data root, which fails here because the
      // sandbox shares the machine's Hermes checkout ("uv sync exited 2", reproduced outside the test).
      const installed = rig.hermesPlain(['plugins', 'install', source, '--yes-deps', '--no-enable'], 900_000)
      expect(installed).toContain('Plugin installed')
      rig.writeConfig()
      expect(fs.existsSync(path.join(rig.sandbox.hermesHome, 'plugins', PLUGIN, 'plugin.yaml'))).toBe(true)
      // No desktop copy yet: Hermes Desktop makes it from the package's desktop/ when it starts.
      expect(fs.existsSync(path.join(rig.sandbox.hermesHome, 'plugins', PLUGIN, 'desktop', 'plugin.js'))).toBe(true)
    })
  } else {
    await test.step('install the way the README says: install.sh (consent is in the sandbox config)', async () => {
      const installed = execFileSync('bash', [path.join(REPO, 'install.sh')], { env: rig.cliEnv, cwd: REPO, encoding: 'utf8' })
      expect(installed).toContain('Files:')
      expect(fs.existsSync(path.join(rig.sandbox.hermesHome, 'plugins', PLUGIN, 'plugin.yaml'))).toBe(true)
      expect(fs.existsSync(path.join(rig.sandbox.hermesHome, 'desktop-plugins', PLUGIN, 'plugin.js'))).toBe(true)
    })
  }

  if (INSTALL !== 'script') {
    await test.step("switch the package's desktop half on, as Hermes asks: Capabilities ▸ Plugins ▸ Desktop", async () => {
      // A unified package's desktop half ships opt-in, like its agent half (runtime-loader.ts:685): Hermes Desktop
      // copied it into the app but leaves it off until the person turns it on.
      await rig.launch({ expectPane: false })
      await expect(rig.page().getByRole('button', { name: 'Orchestrator' })).toHaveCount(0)
      // Hermes Market is the Capabilities page in this Desktop; its Plugins tab lists each package's two halves.
      await rig.page().getByRole('button', { name: 'Hermes Market' }).first().click()
      const pluginsTab = rig.page().getByRole('tab', { name: /^Plugins/ }).first()
      if (await pluginsTab.isVisible().catch(() => false)) await pluginsTab.click()
      await rig.page().getByRole('button', { name: /^Installed/ }).first().click()
      // One card per package under Installed, named by the package's label (plugin.yaml `label`), shown Off.
      const desktopHalf = rig.page().getByRole('switch', { name: 'Orchestrator', exact: true }).first()
      try {
        await expect(desktopHalf).toBeVisible({ timeout: 60_000 })
      } catch (error) {
        await shot(rig.page(), 'failed-desktop-half')
        const switches = await rig.page().getByRole('switch').evaluateAll(
          (els: Element[]) => els.map((e) => e.getAttribute('aria-label')))
        console.log(`switches on the page: ${JSON.stringify(switches)}; url: ${rig.page().url()}`)
        throw error
      }
      await expect(desktopHalf).not.toBeChecked()
      await shot(rig.page(), '00-package-half-off')
      await desktopHalf.click()
      await expect(desktopHalf).toBeChecked()
      await waitForPaneEntry(rig.page())
    })
  }

  await test.step('the app starts and the Orchestrator page reaches its backend', async () => {
    if (INSTALL === 'script') await rig.launch()
    await openOrchestrator(rig.page())
    await shot(rig.page(), '01-empty')
  })
  const page = () => rig.page()

  await test.step('choose the orchestrator bot in Hermes Settings ▸ Plugins ▸ Orchestrator', async () => {
    await expect(page().getByText(/follows the focused chat/i).filter({ visible: true }).first()).toBeVisible()
    await page().getByRole('button', { name: 'Choose the orchestrator bot' }).first().click()
    // Hermes' own settings page, rendered by the host from ctx.registerSettingsPage.
    await expect(page().getByText(/orchestrator bot/i).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 })
    const row = page().locator('div').filter({ has: page().locator('strong', { hasText: /^default$/ }) }).last()
    await expect(row.getByText(/ready · v\d/).first()).toBeVisible({ timeout: 30_000 })
    await page().waitForTimeout(500)  // let the button's enable transition finish before the picture
    await shot(page(), '01b-settings-choice')
    await row.getByRole('button', { name: 'Use as orchestrator' }).click()
    // The choice leads on: Hermes' router opens the tab, on Projects, with "New project" open in that bot.
    await expect(page().getByText('orchestrator: default').filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 })
    await expect(page().getByRole('tab', { name: 'Projects' })).toHaveAttribute('aria-selected', 'true')
    await expect(page().getByLabel('Name').first()).toBeVisible()
    await shot(page(), '01c-choice-leads-on')
  })

  await test.step('create a project with a description', async () => {
    // The form is already open: the orchestrator choice led here.
    await page().getByLabel('Name').first().fill('E2E project')
    await page().getByLabel(/What should be built/).fill('Write one short E2E note. One task is enough.')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    await expect(page().getByText('E2E project').filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('rename it through its "More …" menu — the host\'s own dropdown', async () => {
    await page().getByRole('button', { name: 'More actions for “E2E project”' }).click()
    await page().getByRole('menuitem', { name: 'Rename' }).click()
    await page().getByRole('textbox', { name: 'Name', exact: true }).last().fill('E2E project (renamed)')
    await confirmAndSend(page(), /^Rename$/)
    await expect(page().getByText('E2E project (renamed)', { exact: true }).filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('"Plan & build": the brief goes to a real agent session, which stores the plan with our tool', async () => {
    // The scripted planner: on the brief, one call of this plugin's tool with the ids the brief names.
    await rig.script([{
      when: 'Orchestrator plan:',
      text: '',
      tool_calls: [{
        name: 'orchestrator_define_workflow',
        arguments: {
          key: '{{match:stable key such as "(project:pr_[0-9a-f]+)"}}',
          project_id: '{{match:project_id="(pr_[0-9a-f]+)"}}',
          title: 'E2E flow',
          graph: {
            nodes: [
              { id: 'n1', type: 'task', title: 'Do the thing', prompt: 'E2E-WORKER-TOKEN: close this card.' },
              { id: 'end', type: 'terminal', title: 'Done' },
            ],
            edges: [{ source: 'n1', target: 'end' }],
          },
          note: 'stored by the scripted planner',
        },
      }],
    }])
    // As in orchestrator.autonomous.e2e.ts: a planner turn inside the gateway's startup plugin discovery can find
    // the tool missing from the registry. Seen once in this spec at 1.0.2 ("never stored a plan").
    console.log(`plugin discovery runs before planning: ${await waitForPluginDiscovery(page(), rig.sandbox.hermesHome)}`)
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /^Plan & build$/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first())
      .toBeVisible({ timeout: 120_000 })
    // The agent's turn runs on after the click; the plan exists once its tool call went through.
    await expect.poll(async () => {
      await page().locator('[data-head-reload]').click()
      return page().locator('select option', { hasText: 'E2E flow' }).count()
    }, { timeout: 180_000, intervals: [2_000], message: 'the planning agent never stored a plan' }).toBeGreaterThan(0)
    const asked = await rig.modelRequests()
    const planner = asked.find((r: any) => r.answered.tool_calls.includes('orchestrator_define_workflow'))
    expect(planner, 'the planner called the plugin tool').toBeTruthy()
    // Hermes may list plugin tools in its deferred catalog (tool_search / tool_call) instead of offering them
    // directly; the stored plan above is the proof the call went through either way.
    console.log(`planner: orchestrator_define_workflow ${planner.tools.includes('orchestrator_define_workflow')
      ? 'offered directly' : 'not in the direct list (deferred catalog)'}; ${planner.tools.length} tools offered, `
      + `tool_call ${planner.tools.includes('tool_call') ? 'present' : 'absent'}`)
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await page().locator('select', { has: page().locator('option', { hasText: 'E2E flow' }) }).first()
      .selectOption({ label: (await page().locator('select option', { hasText: 'E2E flow' }).first().textContent())!.trim() })
    await expect(page().getByRole('button', { name: /Do the thing/ }).first()).toBeVisible()
    await shot(page(), '02-planned-by-agent')
  })

  await test.step('the workflow form stores a plan too', async () => {
    // Everything up to here ran in the simple view a new user gets; the JSON editor is the expert view's.
    await expertView(page())
    await page().getByRole('button', { name: 'New workflow' }).click()
    await page().getByLabel(/^Key/).fill('form-flow')
    await page().getByLabel(/^Title/).fill('Form flow')
    await confirmAndSend(page(), /^Save the plan$/)
    await expect(page().getByText(/stored revision 1/).filter({ visible: true }).first()).toBeVisible()
    await page().getByRole('button', { name: 'Close' }).first().click()
    await expect(page().locator('select option', { hasText: 'Form flow' })).toHaveCount(1)
    // Back to the agent's plan for the rest of the path.
    await page().locator('select', { has: page().locator('option', { hasText: 'E2E flow' }) }).first()
      .selectOption({ label: (await page().locator('select option', { hasText: 'E2E flow' }).first().textContent())!.trim() })
    await expect(page().getByRole('button', { name: /Do the thing/ }).first()).toBeVisible()
  })

  await test.step('start the task: one confirmed click creates one card', async () => {
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const assignee = page().getByLabel('Assignee (from the agent list)')
    await expect(assignee.locator('option', { hasText: 'default' })).toHaveCount(1)
    await assignee.selectOption('default')
    await confirmAndSend(page(), /^Create card$/)
    await expect(page().getByText(/created 1 Kanban task/).filter({ visible: true }).first()).toBeVisible()
    const cards = rig.boardCards()
    expect(cards, JSON.stringify(cards)).toHaveLength(1)
    // The first card pins the workflow to the board it landed on (I7), and the head says so.
    await page().locator('[data-head-reload]').click()
    await expect(page().getByText(/^board default$/i).filter({ visible: true }).first()).toBeVisible()
    await shot(page(), '03-started')
  })

  await test.step('the same node cannot be started twice', async () => {
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const send = sendButton(page(), /^Create card$/)
    if (await send.count()) await expect(send).toBeDisabled()
    expect(rig.boardCards()).toHaveLength(1)
  })

  await test.step('pause, then resume, through the header', async () => {
    await page().getByRole('button', { name: 'Pause', exact: true }).click()
    await confirmAndSend(page(), /^Pause$/)
    await expect(page().getByRole('button', { name: 'Resume', exact: true })).toBeVisible()
    await shot(page(), '04-paused')
    await page().getByRole('button', { name: 'Resume', exact: true }).click()
    await confirmAndSend(page(), /^Resume$/)
    await expect(page().getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  })

  await test.step('restart the app AND its backend: the binding survives, no second card appears', async () => {
    const { before, after } = await rig.restart()
    console.log(`backend restarted: pid ${before} → ${after}`)
    await openOrchestrator(page())
    // The choice is the app's, kept in the plugin's storage: it survives the restart of app and backend.
    await expect(page().getByText('orchestrator: default').filter({ visible: true }).first()).toBeVisible()
    await expect(page().getByText('E2E flow').filter({ visible: true }).first()).toBeVisible()
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const send = sendButton(page(), /^Create card$/)
    if (await send.count()) await expect(send).toBeDisabled()
    expect(rig.boardCards()).toHaveLength(1)
    await shot(page(), '05-after-restart')
  })

  await test.step("Hermes' dispatcher gives the card to a worker, which closes it; the tab shows 100 %", async () => {
    await rig.script([{ when: 'E2E-WORKER-TOKEN', scope: 'all', text: '',
      tool_calls: [{ name: 'kanban_complete', arguments: { summary: 'closed by the scripted worker' } }] }])
    rig.hermes(['kanban', 'dispatch', '--max', '1'])
    await expect.poll(() => rig.boardCards()[0]?.status, { timeout: 240_000, intervals: [2_000],
      message: 'the worker did not close the card' }).toBe('done')
    await expect.poll(async () => {
      await page().locator('[data-head-reload]').click()
      return page().getByText('100 %').filter({ visible: true }).count()
    }, { timeout: 60_000, intervals: [2_000], message: 'the tab never showed the finished card' }).toBeGreaterThan(0)
    await expect(page().getByText(/board: 1 of 1 done/i).filter({ visible: true }).first()).toBeVisible()
    // Every panel reads the same detail: the inspector must not still say "ready" (it once did).
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const derived = page().locator('div', { has: page().locator('span', { hasText: /^derived state$/ }) }).last()
    await expect(derived).toContainText('done')
    // The worker line comes from the board's own record of the run and its owner_admitted receipt — written by
    // the real Hermes here, so this is where a misread of that schema would show.
    await expect(page().getByText(/^attempt 1: completed · /).filter({ visible: true }).first()).toBeVisible()
    await expect(page().getByRole('button', { name: 'Open session' }).filter({ visible: true }).first()).toBeVisible()
    await shot(page(), '06-worker-done')
  })

  await test.step('complete the workflow: nothing open, nothing unread', async () => {
    await page().getByRole('button', { name: 'Complete', exact: true }).click()
    await confirmAndSend(page(), /^Complete the plan$/)
    await expect(page().getByText(/completed/).filter({ visible: true }).first()).toBeVisible()
    // A finished plan has nothing left to pause: the button says so instead of reopening it (0.5.20).
    await page().locator('[data-head-reload]').click()
    await expect(page().getByRole('button', { name: 'Pause', exact: true })).toBeDisabled()
    await shot(page(), '07-completed')
    const cards = rig.boardCards()
    expect(cards).toHaveLength(1)
    expect(cards[0].status).toBe('done')
    console.log(`board after the run: ${cards.map((c) => `${c.id} ${c.status} ${c.assignee}`).join(', ')}`)
  })
})
