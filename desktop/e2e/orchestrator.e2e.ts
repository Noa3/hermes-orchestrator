/**
 * The whole user path in the REAL Hermes Desktop: install → project → plan → start → no second card → pause →
 * resume → restart of app AND backend → still one card → complete.
 *
 * Real: Electron, the renderer, the plugin loader and SDK, `hermes serve`, the gateway's JSON-RPC and REST doors,
 * Hermes' Kanban, `install.sh` and `hermes plugins enable` — everything a user's click goes through. Stood in:
 * the model (`tools/mock_model.py`, scripted; nothing here needs it to think) and the screen (Chromium's headless
 * ozone platform, so no window appears). Everything lives in a sandbox HOME/HERMES_HOME that is deleted
 * afterwards; the card count is read with `hermes kanban list --json`, not through this plugin.
 *
 * From Hermes' own E2E kit it uses what loads on its own: the test wrapper (error-toast guard), the Electron
 * resolver and the sandbox reaper. The sandbox and the app environment are built here, mirroring
 * `apps/desktop/e2e/fixtures.ts` (createSandbox, buildAppEnv, stripCredentials): that module also pulls the
 * `tests-js` workspace, whose dependencies a normal Hermes install does not have.
 *
 * Started by desktop/e2e/run.mjs, which points ORCH_E2E_HERMES_DESKTOP at a Hermes checkout's apps/desktop.
 */
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DESKTOP = process.env.ORCH_E2E_HERMES_DESKTOP as string
const REPO = process.env.ORCH_E2E_REPO as string
const OUT = process.env.ORCH_E2E_OUT as string
if (!DESKTOP || !REPO || !OUT) throw new Error('start this through desktop/e2e/run.mjs')
const AGENT_ROOT = path.resolve(DESKTOP, '..', '..')

/* eslint-disable @typescript-eslint/no-explicit-any -- the Hermes modules are loaded at run time from another tree */
const { _electron }: any = await import(path.join(DESKTOP, 'node_modules', '@playwright', 'test', 'index.mjs'))
const { test, expect, installErrorBannerGuard }: any = await import(path.join(DESKTOP, 'e2e', 'test.ts'))
const { resolveElectronBinary }: any = await import(path.join(DESKTOP, 'e2e', 'electron-binary.ts'))
const reaper: any = await import(path.join(DESKTOP, 'e2e', 'run-tmp-reaper.ts'))

// --- sandbox and environment, as apps/desktop/e2e/fixtures.ts builds them ---------------------------------------
const CREDENTIAL_SUFFIXES = ['_API_KEY', '_TOKEN', '_SECRET', '_PASSWORD', '_CREDENTIALS', '_ACCESS_KEY',
  '_PRIVATE_KEY', '_OAUTH_TOKEN']
const CREDENTIAL_NAMES = new Set(['ANTHROPIC_BASE_URL', 'ANTHROPIC_TOKEN', 'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'CUSTOM_API_KEY', 'GEMINI_BASE_URL', 'OPENAI_BASE_URL',
  'OPENROUTER_BASE_URL', 'OLLAMA_BASE_URL', 'GROQ_BASE_URL', 'XAI_BASE_URL'])

/** No credential, and no runtime state of the Hermes this run was started from (its HERMES_HOME, session id,
 *  yolo flag…): the sandboxed backend must not bind the caller's profile or session. */
function stripped(env: NodeJS.ProcessEnv): Record<string, string> {
  const clean: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    if (!value) continue
    if (CREDENTIAL_NAMES.has(key) || CREDENTIAL_SUFFIXES.some((suffix) => key.endsWith(suffix))) continue
    if (key.startsWith('HERMES_') && !key.startsWith('HERMES_DESKTOP_') && !key.startsWith('HERMES_E2E_')) continue
    // The terminal backend of the Hermes this run was started from (e.g. bubblewrap) is not the sandbox's.
    if (key === 'TERMINAL_ENV') continue
    clean[key] = value
  }
  return clean
}

type Sandbox = { root: string; hermesHome: string; userDataDir: string }

function createSandbox(): Sandbox {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-e2e-orchestrator-')))
  // The data root IS the default root under the sandbox HOME (`$HOME/.hermes`). fixtures.ts uses
  // `<root>/hermes-home`; on this Hermes that reads as a named profile of `<root>/.hermes`, whose standalone
  // gateway then refuses it ("profile_parked: only one profile exists") — reproduced with `gateway ensure`.
  const hermesHome = path.join(root, '.hermes')
  const userDataDir = path.join(root, 'electron-user-data')
  fs.mkdirSync(hermesHome, { recursive: true })
  fs.mkdirSync(userDataDir, { recursive: true })
  fs.writeFileSync(path.join(userDataDir, 'window-state.json'),
    JSON.stringify({ x: 0, y: 0, width: WIDTH, height: HEIGHT, isMaximized: false }))
  fs.writeFileSync(path.join(userDataDir, 'zoom-state.json'), JSON.stringify({ zoomLevel: 0 }))
  return { root, hermesHome, userDataDir }
}

/** The app's environment (fixtures.ts buildAppEnv) — and no display at all, so no window appears. */
function appEnvironment(box: Sandbox): Record<string, string> {
  const env: Record<string, string> = {
    ...stripped(process.env),
    HERMES_HOME: box.hermesHome,
    HERMES_DESKTOP_USER_DATA_DIR: box.userDataDir,
    HERMES_DESKTOP_IGNORE_EXISTING: '1',
    HERMES_DESKTOP_ISOLATED_BACKEND: '1',
    HOME: box.root,
    HERMES_DESKTOP_HERMES_ROOT: AGENT_ROOT,
    HERMES_DESKTOP_APP_NAME: `HermesE2E-orchestrator-${Date.now()}`,
    HERMES_DESKTOP_SKIP_QUIT_CONFIRM: '1',
    HERMES_DESKTOP_SKIP_PROTOCOL_REGISTRATION: '1',
  }
  delete env.DISPLAY
  delete env.WAYLAND_DISPLAY
  // The app (and the pane, which follows it) takes its language from the system; the steps below read English
  // labels, so the run must not inherit the developer's locale.
  for (const key of Object.keys(env)) if (key.startsWith('LC_') || key === 'LANGUAGE') delete env[key]
  env.LANG = 'en_US.UTF-8'
  return env
}

const PYTHON = process.env.HERMES_DESKTOP_PYTHON as string
if (!PYTHON) throw new Error('HERMES_DESKTOP_PYTHON is not set (run.mjs sets it)')

/** The host's own CLI, run with the Python of this Hermes — not the `hermes` launcher, which prepares a whole
 *  isolated runtime (~800 MB) for every new data root. */
function hermesCli(args: string[], env: Record<string, string>): string {
  return execFileSync(PYTHON, ['-m', 'hermes_cli.main', ...args], { env, encoding: 'utf8', timeout: 120_000 })
}

/** The config schema version this Hermes declares. Unstamped, a config reads as pre-v12 and the backend refuses
 *  to serve the profile ("profile_parked") — seen on the first runs. */
function configVersion(): number {
  const out = execFileSync(PYTHON, ['-c',
    "from hermes_cli.config_defaults import DEFAULT_CONFIG; print(DEFAULT_CONFIG['_config_version'])"],
  { encoding: 'utf8' })
  return Number(out.trim())
}

/** The scripted model as a `custom` provider (what writeMockProviderConfig writes; JSON is valid YAML), and the
 *  plugin's consent: `plugins.enabled` is the list `hermes plugins enable` writes and the plugin API's consent
 *  gate reads (hermes_cli/web_server_dashboard.py, _plugin_enable_sets_here). The CLI itself is not used for
 *  it: in a fresh data root it first tries to build a venv for that root and refuses ("uv sync exited 2"). */
function writeModelConfig(box: Sandbox, url: string): void {
  fs.writeFileSync(path.join(box.hermesHome, 'config.yaml'), JSON.stringify({
    _config_version: configVersion(),
    plugins: { enabled: [PLUGIN] },
    model: { default: 'mock-model', provider: 'custom', base_url: `${url}/v1`, context_length: 64000 },
    custom_providers: [{ name: 'Mock', base_url: `${url}/v1`, key_env: 'OPENAI_API_KEY' }],
    auxiliary: { title_generation: { enabled: false } },
    approvals: { mode: 'off' },
    onboarding: { run: false },
    stt: { enabled: false },
  }, null, 2))
  fs.writeFileSync(path.join(box.hermesHome, '.env'), 'OPENAI_API_KEY=e2e-mock-key\nMOCK_API_KEY=e2e-mock-key\n')
}

async function startModel(): Promise<{ url: string; stop: () => void }> {
  const child = spawn('python3', [path.join(REPO, 'tools', 'mock_model.py'), '--port', '0'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const port = await new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('mock_model.py did not start')), 15_000)
    child.stdout!.once('data', (d) => { clearTimeout(timer); resolve(JSON.parse(String(d).split('\n')[0]).port) })
  })
  return { url: `http://127.0.0.1:${port}`, stop: () => child.kill() }
}

const PLUGIN = 'hermes-orchestrator'
const WIDTH = 1600
const HEIGHT = 1000

type Launched = { app: any; page: any }

test.describe.configure({ mode: 'serial' })

let model: { url: string; stop: () => void } | null = null
let sandbox: Sandbox
let cliEnv: Record<string, string>
let appEnv: Record<string, string>
let current: Launched | null = null

/** The host's own CLI, inside the sandbox only. */
function hermes(args: string[]): string {
  return hermesCli(args, cliEnv)
}

/** Cards on the sandbox board, read with Hermes' own CLI — not through this plugin. */
function boardCards(): Array<{ id: string; status: string; assignee: string | null; title: string }> {
  const out = hermes(['kanban', 'list', '--json'])
  const parsed = JSON.parse(out)
  return Array.isArray(parsed) ? parsed : (parsed.tasks ?? [])
}

async function launch(): Promise<Launched> {
  const app = await _electron.launch({
    executablePath: resolveElectronBinary([DESKTOP]),
    args: [DESKTOP, '--disable-gpu', '--no-sandbox', '--ozone-platform=headless',
      `--ozone-override-screen-size=${WIDTH},${HEIGHT}`, '--lang=en-US'],
    env: appEnv,
    cwd: DESKTOP,
  })
  const page = await app.firstWindow()
  // Hermes' own guard: any error toast ([role=alert]) that appears fails the test with its text.
  installErrorBannerGuard(page)
  await waitForApp(app, page)
  return { app, page }
}

/** Ready means: the window is shown, the chat composer is there (what waitForAppReady waits for), and no boot,
 *  setup or connecting overlay covers the navigation — the Orchestrator row is the topmost element at its own
 *  centre, which is what a person's click would hit. */
async function waitForApp(app: any, page: any): Promise<void> {
  await page.locator('[data-slot="composer-root"]').first().waitFor({ state: 'visible', timeout: 240_000 })
  await expect.poll(() => app.evaluate(({ BrowserWindow }: any) => BrowserWindow.getAllWindows()[0]?.isVisible() ?? false),
    { timeout: 60_000 }).toBe(true)
  const nav = page.getByRole('button', { name: 'Orchestrator' }).first()
  await nav.waitFor({ state: 'visible', timeout: 120_000 })
  await expect.poll(() => nav.evaluate((el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && (top === el || el.contains(top))
  }), { timeout: 240_000, message: 'an overlay still covers the navigation (backend not connected?)' }).toBe(true)
}

/** The pid in the sandbox's gateway.lock: which backend process is serving right now. */
function backendPid(): number | null {
  try {
    const pid = Number(JSON.parse(fs.readFileSync(path.join(sandbox.hermesHome, 'gateway.lock'), 'utf8'))?.pid)
    return Number.isInteger(pid) && pid > 0 ? pid : null
  } catch {
    return null
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** Every process this run left behind: a HOME or HERMES_HOME inside the sandbox (Linux /proc). The lock-based
 *  reaper only knows the gateway named in the sandbox's gateway.lock; an early run left a second gateway whose
 *  home had resolved elsewhere, alive for minutes. This finds it by where it believes HOME is. */
function sandboxProcesses(root: string): number[] {
  if (process.platform !== 'linux') return []
  const found: number[] = []
  for (const entry of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(entry) || Number(entry) === process.pid) continue
    let environ = ''
    try {
      environ = fs.readFileSync(`/proc/${entry}/environ`, 'latin1')
    } catch {
      continue
    }
    if (environ.split('\0').some((kv) => (kv.startsWith('HOME=') || kv.startsWith('HERMES_HOME='))
      && (kv.slice(kv.indexOf('=') + 1) + '/').startsWith(root + '/'))) found.push(Number(entry))
  }
  return found
}

/** Script the next answers of the mock model (tools/mock_model.py `/__script`). */
async function script(turns: unknown[]): Promise<void> {
  const answer = await fetch(`${model!.url}/__script`, { method: 'POST', body: JSON.stringify({ turns }) })
  if (!answer.ok) throw new Error(`scripting the model failed: ${answer.status}`)
}

/** What the agents asked the model, in order (tools offered, tool calls answered). */
async function modelRequests(): Promise<any[]> {
  return ((await (await fetch(`${model!.url}/__requests`)).json()) as { requests: any[] }).requests
}

async function shot(page: any, name: string): Promise<void> {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
}

/** The send button whose label matches, and the checkbox of the confirmation that holds it. */
function sendButton(page: any, label: RegExp): any {
  return page.getByRole('button', { name: label }).first()
}
function tickFor(send: any): any {
  return send.locator('xpath=ancestor::div[.//*[@role="checkbox"]][1]').getByRole('checkbox').first()
}
async function confirmAndSend(page: any, label: RegExp): Promise<void> {
  const send = sendButton(page, label)
  await expect(send).toBeVisible()
  await expect(send, 'a write must not be sendable before its tick').toBeDisabled()
  await tickFor(send).click()
  await expect(send).toBeEnabled()
  await send.click()
}

async function openOrchestrator(page: any): Promise<void> {
  await page.getByRole('button', { name: 'Orchestrator' }).first().click()
  try {
    await expect(page.getByText('backend reachable').filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 })
  } catch (error) {
    // What the person would see instead: the evidence for the failure, not a guess.
    await shot(page, 'failed-open')
    fs.writeFileSync(path.join(OUT, 'failed-open.txt'), await page.locator('body').innerText().catch(() => ''))
    throw error
  }
}

test.beforeAll(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  model = await startModel()
  sandbox = createSandbox()
  writeModelConfig(sandbox, model.url)
  cliEnv = { ...stripped(process.env), HOME: sandbox.root, HERMES_HOME: sandbox.hermesHome }
  appEnv = appEnvironment(sandbox)
})

test.afterAll(async () => {
  await current?.app.close().catch(() => undefined)
  model?.stop()
  if (sandbox) {
    // app.close() leaves the backend the app started; stop it (sandbox-scoped) before removing its home —
    // and anything else that still believes it lives in the sandbox.
    reaper.stopSandboxGatewayDaemons(sandbox.root, sandbox.hermesHome)
    let left = sandboxProcesses(sandbox.root)
    for (const pid of left) {
      try { process.kill(pid, 'SIGTERM') } catch { /* already gone */ }
    }
    for (let i = 0; i < 40 && left.length; i += 1) {
      await new Promise((r) => setTimeout(r, 250))
      left = left.filter(alive)
    }
    if (left.length) console.log(`sandbox processes still alive after SIGTERM: ${left.join(', ')}`)
    if (!process.env.ORCH_E2E_KEEP) fs.rmSync(sandbox.root, { recursive: true, force: true })
    else console.log(`sandbox kept: ${sandbox.root}`)
  }
})

test('a user installs the plugin, has an agent plan a project, runs it, pauses, resumes, restarts and completes — in the real app', async () => {
  await test.step('install the way the README says: install.sh (consent is in the sandbox config)', async () => {
    const installed = execFileSync('bash', [path.join(REPO, 'install.sh')], { env: cliEnv, cwd: REPO, encoding: 'utf8' })
    expect(installed).toContain('Files:')
    expect(fs.existsSync(path.join(sandbox.hermesHome, 'plugins', PLUGIN, 'plugin.yaml'))).toBe(true)
    expect(fs.existsSync(path.join(sandbox.hermesHome, 'desktop-plugins', PLUGIN, 'plugin.js'))).toBe(true)
  })

  await test.step('the app starts and the Orchestrator page reaches its backend', async () => {
    current = await launch()
    await openOrchestrator(current.page)
    await shot(current.page, '01-empty')
  })
  const page = () => current!.page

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
    await expect(page().getByText('The orchestrator is “default”.').filter({ visible: true }).first()).toBeVisible()
    await openOrchestrator(page())
    await expect(page().getByText('orchestrator: default').filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('create a project with a description', async () => {
    await page().getByRole('tab', { name: 'Projects' }).click()
    await page().getByRole('button', { name: 'New project' }).click()
    await page().getByLabel('Name').first().fill('E2E project')
    await page().getByLabel(/What should be built/).fill('Write one short E2E note. One task is enough.')
    await confirmAndSend(page(), /Send project_create/)
    await expect(page().getByText('E2E project').filter({ visible: true }).first()).toBeVisible()
  })

  await test.step('"Plan & build": the brief goes to a real agent session, which stores the plan with our tool', async () => {
    // The scripted planner: on the brief, one call of this plugin's tool with the ids the brief names.
    await script([{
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
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /Send project_plan_start/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first())
      .toBeVisible({ timeout: 120_000 })
    // The agent's turn runs on after the click; the plan exists once its tool call went through.
    await expect.poll(async () => {
      await page().getByRole('button', { name: 'Reload', exact: true }).click()
      return page().locator('select option', { hasText: 'E2E flow' }).count()
    }, { timeout: 180_000, intervals: [2_000], message: 'the planning agent never stored a plan' }).toBeGreaterThan(0)
    const asked = await modelRequests()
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
    await page().getByRole('button', { name: 'New workflow' }).click()
    await page().getByLabel(/^Key/).fill('form-flow')
    await page().getByLabel(/^Title/).fill('Form flow')
    await confirmAndSend(page(), /Send define_workflow/)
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
    await confirmAndSend(page(), /Send create_tasks/)
    await expect(page().getByText(/created 1 Kanban task/).filter({ visible: true }).first()).toBeVisible()
    const cards = boardCards()
    expect(cards, JSON.stringify(cards)).toHaveLength(1)
    // The first card pins the workflow to the board it landed on (I7), and the head says so.
    await page().getByRole('button', { name: 'Reload', exact: true }).click()
    await expect(page().getByText(/^board default$/i).filter({ visible: true }).first()).toBeVisible()
    await shot(page(), '03-started')
  })

  await test.step('the same node cannot be started twice', async () => {
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const send = sendButton(page(), /Send create_tasks/)
    if (await send.count()) await expect(send).toBeDisabled()
    expect(boardCards()).toHaveLength(1)
  })

  await test.step('pause, then resume, through the header', async () => {
    await page().getByRole('button', { name: 'Pause', exact: true }).click()
    await confirmAndSend(page(), /Send pause \(paused: true\)/)
    await expect(page().getByRole('button', { name: 'Resume', exact: true })).toBeVisible()
    await shot(page(), '04-paused')
    await page().getByRole('button', { name: 'Resume', exact: true }).click()
    await confirmAndSend(page(), /Send pause \(paused: false\)/)
    await expect(page().getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  })

  await test.step('restart the app AND its backend: the binding survives, no second card appears', async () => {
    const before = backendPid()
    expect(before, 'a backend must be serving before the restart').not.toBeNull()
    await current!.app.close()
    current = null
    reaper.stopSandboxGatewayDaemons(sandbox.root, sandbox.hermesHome)
    await expect.poll(() => alive(before!), { timeout: 30_000, message: 'the old backend did not exit' }).toBe(false)
    current = await launch()
    const after = backendPid()
    expect(after, 'a new backend must serve after the restart').not.toBeNull()
    expect(after, 'the backend after the restart is a new process').not.toBe(before)
    console.log(`backend restarted: pid ${before} → ${after}`)
    await openOrchestrator(page())
    // The choice is the app's, kept in the plugin's storage: it survives the restart of app and backend.
    await expect(page().getByText('orchestrator: default').filter({ visible: true }).first()).toBeVisible()
    await expect(page().getByText('E2E flow').filter({ visible: true }).first()).toBeVisible()
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const send = sendButton(page(), /Send create_tasks/)
    if (await send.count()) await expect(send).toBeDisabled()
    expect(boardCards()).toHaveLength(1)
    await shot(page(), '05-after-restart')
  })

  await test.step("Hermes' dispatcher gives the card to a worker, which closes it; the tab shows 100 %", async () => {
    await script([{ when: 'E2E-WORKER-TOKEN', scope: 'all', text: '',
      tool_calls: [{ name: 'kanban_complete', arguments: { summary: 'closed by the scripted worker' } }] }])
    hermes(['kanban', 'dispatch', '--max', '1'])
    await expect.poll(() => boardCards()[0]?.status, { timeout: 240_000, intervals: [2_000],
      message: 'the worker did not close the card' }).toBe('done')
    await expect.poll(async () => {
      await page().getByRole('button', { name: 'Reload', exact: true }).click()
      return page().getByText('100 %').filter({ visible: true }).count()
    }, { timeout: 60_000, intervals: [2_000], message: 'the tab never showed the finished card' }).toBeGreaterThan(0)
    await expect(page().getByText(/board: 1 of 1 done/i).filter({ visible: true }).first()).toBeVisible()
    // Every panel reads the same detail: the inspector must not still say "ready" (it once did).
    await page().getByRole('button', { name: /Do the thing/ }).first().click()
    const derived = page().locator('div', { has: page().locator('span', { hasText: /^derived state$/ }) }).last()
    await expect(derived).toContainText('done')
    await shot(page(), '06-worker-done')
  })

  await test.step('complete the workflow: nothing open, nothing unread', async () => {
    await page().getByRole('button', { name: 'Complete', exact: true }).click()
    await confirmAndSend(page(), /Send workflow_complete/)
    await expect(page().getByText(/completed/).filter({ visible: true }).first()).toBeVisible()
    await shot(page(), '07-completed')
    const cards = boardCards()
    expect(cards).toHaveLength(1)
    expect(cards[0].status).toBe('done')
    console.log(`board after the run: ${cards.map((c) => `${c.id} ${c.status} ${c.assignee}`).join(', ')}`)
  })
})
