/**
 * The rig behind the desktop E2E specs: a sandbox HOME whose `.hermes` is the data root, the REAL Hermes Desktop
 * (Electron + `hermes serve`) launched in it without a window (Chromium's headless ozone platform), and a model —
 * the scripted mock (`tools/mock_model.py`) or a real OpenAI-compatible endpoint. Specs drive it through
 * `createRig()`; everything they need from Hermes' own E2E kit is re-exported here (`test`, `expect`).
 *
 * From Hermes' kit it uses what loads on its own: the test wrapper (error-toast guard), the Electron resolver and
 * the sandbox reaper. The sandbox and the app environment are built here, mirroring
 * `apps/desktop/e2e/fixtures.ts` (createSandbox, buildAppEnv, stripCredentials): that module also pulls the
 * `tests-js` workspace, whose dependencies a normal Hermes install does not have.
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
export const OUT_DIR = OUT
const { _electron }: any = await import(path.join(DESKTOP, 'node_modules', '@playwright', 'test', 'index.mjs'))
export const { test, expect, installErrorBannerGuard, allowErrorBanners }: any = await import(path.join(DESKTOP, 'e2e', 'test.ts'))
const { resolveElectronBinary }: any = await import(path.join(DESKTOP, 'e2e', 'electron-binary.ts'))
// Hermes' own E2E harness marks its first-run splashes as seen (core/harness.ts:131): in a fresh sandbox the
// "Welcome to Hermes" splash otherwise opens once the app decides this is a new install — sometimes after a spec
// already opened the Orchestrator tab, which then sits hidden under it. Older hosts without the module: no seed.
const uiSeed: any = await import(path.join(DESKTOP, 'e2e', 'ui-preferences-seed.ts')).catch(() => null)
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
  if (uiSeed?.seedUiPreferences && uiSeed?.DISCOVERY_SPLASHES_SEEN) {
    uiSeed.seedUiPreferences(hermesHome, uiSeed.DISCOVERY_SPLASHES_SEEN, { overwrite: false })
  }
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
function hermesCli(args: string[], env: Record<string, string>, timeoutMs = 120_000): string {
  return execFileSync(PYTHON, ['-m', 'hermes_cli.main', ...args], { env, encoding: 'utf8', timeout: timeoutMs })
}

/** The config schema version this Hermes declares. Unstamped, a config reads as pre-v12 and the backend refuses
 *  to serve the profile ("profile_parked") — seen on the first runs. */
function configVersion(): number {
  const out = execFileSync(PYTHON, ['-c',
    "from hermes_cli.config_defaults import DEFAULT_CONFIG; print(DEFAULT_CONFIG['_config_version'])"],
  { encoding: 'utf8' })
  return Number(out.trim())
}

/** Which model the sandbox's agents talk to: the scripted mock, or a real OpenAI-compatible endpoint (a local
 *  server such as Strata — free, on this machine). Never a paid one by default. */
export type ModelChoice = { kind: 'mock' } | { kind: 'real'; baseUrl: string; model: string; contextLength?: number }

/** The model as a `custom` provider (what writeMockProviderConfig writes; JSON is valid YAML), and the plugin's
 *  consent: `plugins.enabled` is the list `hermes plugins enable` writes and the plugin API's consent gate reads
 *  (hermes_cli/web_server_dashboard.py, _plugin_enable_sets_here). The CLI itself is not used for it: in a fresh
 *  data root it first tries to build a venv for that root and refuses ("uv sync exited 2"). */
function writeModelConfig(box: Sandbox, endpoint: { baseUrl: string; model: string; contextLength?: number },
  dispatchIntervalSeconds?: number, approvals: 'off' | 'manual' = 'off'): void {
  const ours = {
    _config_version: configVersion(),
    plugins: { enabled: [PLUGIN] },
    model: { default: endpoint.model, provider: 'custom', base_url: endpoint.baseUrl,
      ...(endpoint.contextLength ? { context_length: endpoint.contextLength } : {}) },
    custom_providers: [{ name: 'E2E model', base_url: endpoint.baseUrl, key_env: 'OPENAI_API_KEY' }],
    auxiliary: { title_generation: { enabled: false } },
    // Off: no spec waits on Hermes' approval card — except the one that tests it (orchestrator.chat-approval).
    approvals: { mode: approvals },
    onboarding: { run: false },
    stt: { enabled: false },
    // The gateway's own dispatcher (dispatch_in_gateway, default every 60 s): a spec that must not trigger it by
    // hand shortens the tick, a setting every person has too (hermes_cli/config_defaults.py, kanban).
    ...(dispatchIntervalSeconds ? { kanban: { dispatch_interval_seconds: dispatchIntervalSeconds } } : {}),
  }
  // Merged over whatever Hermes already wrote there (`hermes plugins install --enable` writes its own config), with
  // `plugins.enabled` united rather than replaced. Hermes' own YAML loader does the reading; JSON is valid YAML.
  execFileSync(PYTHON, ['-c', [
    'import json, sys, pathlib, yaml',
    'p = pathlib.Path(sys.argv[1]); ours = json.loads(sys.argv[2])',
    'have = (yaml.safe_load(p.read_text()) or {}) if p.exists() else {}',
    'enabled = list(dict.fromkeys(list((have.get("plugins") or {}).get("enabled") or []) + ours["plugins"]["enabled"]))',
    'have.update(ours); have["plugins"] = {**(have.get("plugins") or {}), "enabled": enabled}',
    'p.write_text(json.dumps(have, indent=2))',
  ].join('\n'), path.join(box.hermesHome, 'config.yaml'), JSON.stringify(ours)], { encoding: 'utf8' })
  fs.writeFileSync(path.join(box.hermesHome, '.env'), 'OPENAI_API_KEY=e2e-no-key\n')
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

export type Launched = { app: any; page: any }

async function launchApp(appEnv: Record<string, string>, expectPane = true): Promise<Launched> {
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
  await waitForApp(app, page, expectPane)
  return { app, page }
}

/** Ready means: the window is shown, the chat composer is there (what waitForAppReady waits for), and no boot,
 *  setup or connecting overlay covers the navigation — the Orchestrator row is the topmost element at its own
 *  centre, which is what a person's click would hit. */
async function waitForApp(app: any, page: any, expectPane = true): Promise<void> {
  await page.locator('[data-slot="composer-root"]').first().waitFor({ state: 'visible', timeout: 240_000 })
  await expect.poll(() => app.evaluate(({ BrowserWindow }: any) => BrowserWindow.getAllWindows()[0]?.isVisible() ?? false),
    { timeout: 60_000 }).toBe(true)
  if (expectPane) await waitForPaneEntry(page)
}

/** The Orchestrator entry is in the navigation and nothing covers it. */
export async function waitForPaneEntry(page: any): Promise<void> {
  const nav = page.getByRole('button', { name: 'Orchestrator' }).first()
  try {
    await nav.waitFor({ state: 'visible', timeout: 120_000 })
  } catch (error) {
    // What the window showed instead of the entry — the evidence, not a guess.
    await shot(page, 'failed-nav')
    fs.writeFileSync(path.join(OUT, 'failed-nav.txt'), await page.locator('body').innerText().catch(() => ''))
    throw error
  }
  await expect.poll(() => nav.evaluate((el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && (top === el || el.contains(top))
  }), { timeout: 240_000, message: 'an overlay still covers the navigation (backend not connected?)' }).toBe(true)
}

/** The pid in the sandbox's gateway.lock: which backend process is serving right now. */
function backendPid(box: Sandbox): number | null {
  try {
    const pid = Number(JSON.parse(fs.readFileSync(path.join(box.hermesHome, 'gateway.lock'), 'utf8'))?.pid)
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

/** Wait until the gateway's startup plugin discovery has settled. Hermes re-runs discovery several times in the
 *  first seconds after a start and rebuilds the tool registry each time; a planner turn whose tool call lands inside
 *  the last run is told "Tool 'orchestrator_define_workflow' does not exist" and ends without a plan. A person does
 *  not plan within seconds of launch; a spec does, so it waits for eight quiet seconds (agent.log). Returns the
 *  number of discovery runs seen. */
export async function waitForPluginDiscovery(page: any, hermesHome: string, timeoutMs = 120_000): Promise<number> {
  const log = path.join(hermesHome, 'logs', 'agent.log')
  const runs = (): number => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').match(/Plugin discovery complete/g)?.length ?? 0 : 0)
  let last = -1
  let quietSince = Date.now()
  for (const until = Date.now() + timeoutMs; Date.now() < until;) {
    const now = runs()
    if (now !== last) { last = now; quietSince = Date.now() }
    if (now > 0 && Date.now() - quietSince >= 8_000) break
    await page.waitForTimeout(1_000)
  }
  return last
}

/** What a worker wrote under `name`, read from where Hermes keeps it, not from the file system.
 *  A card's scratch workspace is deleted when the card completes (hermes_cli/kanban_db.py complete_task →
 *  _cleanup_workspace), so a NOTE.md the worker wrote and checked is gone by the time a test looks for it. What
 *  stays is the worker's own session record: every `write_file` call with its path and content, and the tool's
 *  answer (`verified`, the resolved path). Files still on disk count too. Read-only (`mode=ro`). */
export function workerWrites(root: string, name: string): Array<{ path: string; content: string; verified: boolean; where: string }> {
  const script = String.raw`
import json, os, sqlite3, sys
root, name = sys.argv[1], sys.argv[2]
out = []
files = [os.path.join(d, f) for d, _dirs, names in os.walk(root) if '/node_modules' not in d for f in names]  # glob skips .hermes
for db in [f for f in files if os.path.basename(f) == 'state.db']:
    try:
        con = sqlite3.connect('file:' + db + '?mode=ro', uri=True)
        rows = con.execute("SELECT tool_calls FROM messages WHERE tool_calls LIKE '%write_file%'").fetchall()
        answers = [r[0] or '' for r in con.execute("SELECT content FROM messages WHERE tool_name = 'write_file'")]
    except Exception:
        continue
    for (calls,) in rows:
        for call in json.loads(calls or '[]'):
            fn = call.get('function') or {}
            if fn.get('name') != 'write_file':
                continue
            args = json.loads(fn.get('arguments') or '{}')
            path = str(args.get('path') or '')
            if os.path.basename(path) == name:
                ok = any('"verified": true' in a and path in a for a in answers)
                out.append({'path': path, 'content': str(args.get('content') or ''), 'verified': ok, 'where': db})
for found in [f for f in files if os.path.basename(f) == name]:
    if True:
        out.append({'path': found, 'content': open(found, encoding='utf-8').read(), 'verified': True, 'where': 'disk'})
print(json.dumps(out))
`
  return JSON.parse(execFileSync('python3', ['-c', script, root, name], { encoding: 'utf8' }))
}

export async function shot(page: any, name: string): Promise<void> {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
}

/** A write's button on the page — the one that opens its confirmation window — by its label. */
export function sendButton(page: any, label: RegExp): any {
  return page.locator('[data-confirm-control]').getByRole('button', { name: label }).first()
}
/** Confirm a write the way a person does: the page's button opens Hermes' confirmation window (unless the click
 *  that led here, "Delete" in a menu or "Plan & build", already opened it); the window's action sends, and the
 *  window closes. Nothing is sent from the page itself. */
export async function confirmAndSend(page: any, label: RegExp): Promise<void> {
  const dialog = page.getByRole('dialog')
  if (!(await dialog.isVisible().catch(() => false))) {
    const send = sendButton(page, label)
    await expect(send).toBeVisible()
    await expect(send).toBeEnabled()
    await send.click()
  }
  await expect(dialog, 'a write is confirmed in its window').toBeVisible()
  await dialog.getByRole('button', { name: label }).click()
  await expect(dialog).toBeHidden()
}

/** Choose in one of the host's dropdowns (Radix Select) the way a person does: open it by its name, click the
 *  option. A string matches exactly, a RegExp as written (the plan chooser reads "Project · plan" for a plan that
 *  belongs to a project, so match a plan's title without ^). */
export async function pick(page: any, label: string | RegExp, option: string | RegExp): Promise<void> {
  await page.getByRole('combobox', { name: label, exact: typeof label === 'string' }).first().click()
  await page.getByRole('listbox').getByRole('option', { name: option, exact: typeof option === 'string' }).first().click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

/** What a dropdown offers right now: it opens the list, reads it and closes it with Esc. No dropdown yet: []. */
export async function pickOptions(page: any, label: string | RegExp): Promise<string[]> {
  const box = page.getByRole('combobox', { name: label, exact: typeof label === 'string' }).first()
  if ((await box.count()) === 0 || (await box.isDisabled())) return []
  await box.click()
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  const texts: string[] = await list.getByRole('option').allInnerTexts()
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  return texts.map((s) => s.trim())
}

/** pickOptions with a screenshot of the open list in between. */
export async function pickOptionsShot(page: any, label: string, name: string): Promise<string[]> {
  await page.getByRole('combobox', { name: label, exact: true }).first().click()
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  await shot(page, name)
  const texts: string[] = await list.getByRole('option').allInnerTexts()
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  return texts.map((s) => s.trim())
}

/** One setting's row in the Settings tab, by the setting's key. */
export function settingRow(page: any, key: string): any {
  return page.locator(`[data-setting-row="${key}"]`)
}

/** A choice setting as a person changes it: pick the value in its dropdown; the window asks; Save stores it. */
export async function setChoice(page: any, label: string, option: string): Promise<void> {
  await pick(page, label, option)
  await confirmAndSend(page, /^Save$/)
  await expect(page.getByRole('combobox', { name: label, exact: true })).toHaveText(option)
}

/** What each bot is for, typed beside each bot in Settings ▸ Bots and saved in one confirmation window. */
export async function setRoles(page: any, roles: Record<string, string>): Promise<void> {
  const bots = settingRow(page, 'bots')
  for (const [name, role] of Object.entries(roles)) {
    await bots.getByRole('textbox', { name: `What ${name} is for`, exact: true }).fill(role)
  }
  await confirmAndSend(page, /^Save$/)
  for (const [name, role] of Object.entries(roles)) {
    await expect(bots.getByRole('textbox', { name: `What ${name} is for`, exact: true })).toHaveValue(role)
  }
  await expect(bots.locator('[data-confirm-control]')).toHaveCount(0)
}

/** The expert view (versions, the event log, the JSON editor, the dry run): the specs that drive those turn it on
 *  once; the choice is the app's and survives a restart. */
export async function expertView(page: any): Promise<void> {
  await page.locator('[data-view-toggle]').getByText('Expert', { exact: true }).click()
  await expect(page.locator('[data-view-toggle="expert"]')).toHaveCount(1)
}

export async function openOrchestrator(page: any): Promise<void> {
  await page.getByRole('button', { name: 'Orchestrator' }).first().click()
  try {
    // The simple view names the backend only when something is wrong; the state is on the element either way.
    await expect(page.locator('[data-backend-state="ok"]').first()).toBeAttached({ timeout: 60_000 })
  } catch (error) {
    // What the person would see instead: the evidence for the failure, not a guess.
    await shot(page, 'failed-open')
    fs.writeFileSync(path.join(OUT, 'failed-open.txt'), await page.locator('body').innerText().catch(() => ''))
    throw error
  }
}


/** One sandbox, one model, one app at a time — everything a spec drives. */
export async function createRig(choice: ModelChoice,
  options: { configAfterInstall?: boolean; dispatchIntervalSeconds?: number; appEnvExtra?: Record<string, string>;
    approvals?: 'off' | 'manual' } = {}) {
  fs.mkdirSync(OUT, { recursive: true })
  const mock = choice.kind === 'mock' ? await startModel() : null
  const sandbox = createSandbox()
  const endpoint = mock
    ? { baseUrl: `${mock.url}/v1`, model: 'mock-model', contextLength: 64000 }
    : { baseUrl: choice.kind === 'real' ? choice.baseUrl : '', model: choice.kind === 'real' ? choice.model : '',
      contextLength: choice.kind === 'real' ? choice.contextLength : undefined }
  // A fresh data root whose config already exists builds its first runtime from the plugin selection of the
  // machine's real Hermes root (pm/workspace.py) and fails on sources the sandbox does not have — so a spec that
  // installs with `hermes plugins install` writes this config only afterwards (`rig.writeConfig()`).
  if (!options.configAfterInstall) writeModelConfig(sandbox, endpoint, options.dispatchIntervalSeconds, options.approvals)
  const cliEnv = { ...stripped(process.env), HOME: sandbox.root, HERMES_HOME: sandbox.hermesHome }
  const appEnv = { ...appEnvironment(sandbox), ...(options.appEnvExtra ?? {}) }
  let current: Launched | null = null

  const rig = {
    sandbox,
    /** Write (merge) the sandbox config now — for `createRig(…, { configAfterInstall: true })`. */
    writeConfig: (): void => writeModelConfig(sandbox, endpoint, options.dispatchIntervalSeconds, options.approvals),
    /** The sandbox's environment for a host command (stripped of the caller's Hermes state). */
    cliEnv,
    /** Set (or with `undefined` remove) a variable of the app's environment for the NEXT launch — the backend the
     *  app starts inherits it. Used to take a crash point away before a restart. */
    setAppEnv: (name: string, value: string | undefined): void => {
      if (value === undefined) delete appEnv[name]
      else appEnv[name] = value
    },
    /** The host's own CLI, inside the sandbox only. */
    hermes: (args: string[], timeoutMs?: number): string => hermesCli(args, cliEnv, timeoutMs),
    /** The host's CLI with ONLY the variables a person's shell would hand it (PATH, HOME, HERMES_HOME, TERM, LANG).
     *  `hermes plugins install` prepares a runtime for a fresh data root, and with the test runner's inherited
     *  environment that preparation resolved plugin sources of the machine's real Hermes root ("Distribution not
     *  found …/plugin-sources/hermes-blueprint-…"); with a plain environment it installs cleanly. */
    hermesPlain: (args: string[], timeoutMs?: number): string => hermesCli(args, {
      PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: sandbox.root, HERMES_HOME: sandbox.hermesHome, TERM: 'dumb',
      LANG: process.env.LANG ?? 'C.UTF-8' }, timeoutMs),
    /** Cards on the sandbox board, read with Hermes' own CLI — not through this plugin. */
    boardCards(): Array<{ id: string; status: string; assignee: string | null; title: string }> {
      const parsed = JSON.parse(rig.hermes(['kanban', 'list', '--json']))
      return Array.isArray(parsed) ? parsed : (parsed.tasks ?? [])
    },
    /** Start the app. `expectPane: false` for a pane Hermes Desktop has not switched on yet (a package's
     *  desktop half ships off — apps/desktop/src/contrib/runtime-loader.ts:685). */
    async launch(options: { expectPane?: boolean } = {}): Promise<Launched> {
      current = await launchApp(appEnv, options.expectPane ?? true)
      return current
    },
    page: (): any => current!.page,
    /** Close the app AND stop its backend; relaunch; prove the backend is a new process. */
    async restart(): Promise<{ before: number; after: number }> {
      const before = backendPid(sandbox)
      expect(before, 'a backend must be serving before the restart').not.toBeNull()
      await current!.app.close()
      current = null
      reaper.stopSandboxGatewayDaemons(sandbox.root, sandbox.hermesHome)
      await expect.poll(() => alive(before!), { timeout: 30_000, message: 'the old backend did not exit' }).toBe(false)
      await rig.launch()
      const after = backendPid(sandbox)
      expect(after, 'a new backend must serve after the restart').not.toBeNull()
      expect(after, 'the backend after the restart is a new process').not.toBe(before)
      return { before: before!, after: after! }
    },
    /** Script the next answers of the mock model (tools/mock_model.py `/__script`). */
    async script(turns: unknown[]): Promise<void> {
      if (!mock) throw new Error('script() needs the mock model')
      const answer = await fetch(`${mock.url}/__script`, { method: 'POST', body: JSON.stringify({ turns }) })
      if (!answer.ok) throw new Error(`scripting the model failed: ${answer.status}`)
    },
    /** What the agents asked the mock model, in order (tools offered, tool calls answered). */
    async modelRequests(): Promise<any[]> {
      if (!mock) return []
      return ((await (await fetch(`${mock.url}/__requests`)).json()) as { requests: any[] }).requests
    },
    async teardown(): Promise<void> {
      await current?.app.close().catch(() => undefined)
      mock?.stop()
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
    },
  }
  return rig
}
