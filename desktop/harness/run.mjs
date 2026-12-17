// Browser harness: the SHIPPED dist/plugin.js in headless Chromium, against this repository's real backend.
//
// What it proves that the unit tests cannot: the bundle renders with real payloads (a payload/type mismatch crashed
// the pane in the running desktop once), every studio control does what it says through the door the pane uses,
// every tab renders, the layout holds at the widths the design names — and it leaves screenshots to look at.
//
//   build   harness/sdk.tsx (stand-in SDK) + boot.tsx + one shared React, import map → dist/plugin.js unchanged
//   serve   tools/pane_server.py: the real GET routes and RPC verbs on a scratch database, stand-in board
//   drive   chromium --headless over the DevTools protocol (Node's own WebSocket, no extra package)
//
// Usage: npm --prefix desktop run harness            (needs `npm run build` first and a chromium on PATH)
//        HARNESS_CHROMIUM=/path/to/chrome npm --prefix desktop run harness
// Exit 0 only when every check passed. Screenshots: desktop/harness/out/*.png
import os from 'node:os'
import { build } from 'esbuild'
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const desktop = join(here, '..')
const repo = join(desktop, '..')
const dist = join(here, 'dist')
const out = join(here, 'out')
const require = createRequire(import.meta.url)

// --- build --------------------------------------------------------------------------------------------------
function findChromium() {
  if (process.env.HARNESS_CHROMIUM) return process.env.HARNESS_CHROMIUM
  for (const name of ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome']) {
    const found = spawnSync('which', [name], { encoding: 'utf8' })
    if (found.status === 0 && found.stdout.trim()) return found.stdout.trim()
  }
  return null
}

async function buildHarness() {
  if (!existsSync(join(desktop, 'dist', 'plugin.js'))) throw new Error('dist/plugin.js missing — run `npm run build` first')
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(join(dist, 'gen'), { recursive: true })
  // `react` is CommonJS: name every export so the import map can hand the pane real named bindings.
  const reactNames = Object.keys(require('react')).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default')
  writeFileSync(join(dist, 'gen', 'react.js'),
    `import React from 'react'\nexport default React\nexport { ${reactNames.join(', ')} } from 'react'\n`)
  writeFileSync(join(dist, 'gen', 'jsx-runtime.js'), `export { jsx, jsxs, Fragment } from 'react/jsx-runtime'\n`)
  await build({
    entryPoints: {
      react: join(dist, 'gen', 'react.js'),
      'jsx-runtime': join(dist, 'gen', 'jsx-runtime.js'),
      sdk: join(here, 'sdk.tsx'),
      boot: join(here, 'boot.tsx'),
    },
    bundle: true, splitting: true, format: 'esm', outdir: dist, platform: 'browser', target: 'es2022',
    jsx: 'automatic', external: ['/plugin.js'], logLevel: 'warning',
    nodePaths: [join(desktop, 'node_modules')], define: { 'process.env.NODE_ENV': '"development"' },
  })
  copyFileSync(join(desktop, 'dist', 'plugin.js'), join(dist, 'plugin.js'))
  writeFileSync(join(dist, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>orchestrator harness</title>
<link rel="icon" href="data:,">
<script type="importmap">{"imports": {"@hermes/plugin-sdk": "/sdk.js", "react": "/react.js",
  "react/jsx-runtime": "/jsx-runtime.js"}}</script>
<style>
  /* Approximations of Hermes Desktop's theme variables — layout checks, not the final pixels. */
  :root[data-theme=dark] { --ui-text-primary:#e7e7ea; --ui-text-secondary:#b7b8be; --ui-text-tertiary:#8e9097;
    --ui-text-quaternary:#6c6e75; --ui-bg-card:#1c1d21; --ui-bg-elevated:#2a2b31; --ui-bg-tertiary:#26272c;
    --ui-bg-secondary:#202125; --ui-bg-input:#fcfcfc; --ui-stroke-primary:#55575e; --ui-stroke-secondary:#34353b;
    --ui-stroke-tertiary:#2a2b30; --chrome-action-hover:#2a2b31; --dt-primary:#4c7dff; --page-bg:#17181b;
    --input-bg:#1f2024; color-scheme: dark; }
  :root[data-theme=light] { --ui-text-primary:#1b1c1f; --ui-text-secondary:#43454b; --ui-text-tertiary:#6b6e75;
    --ui-text-quaternary:#9a9ca2; --ui-bg-card:#ffffff; --ui-bg-elevated:#f2f3f5; --ui-bg-tertiary:#eef0f2;
    --ui-bg-secondary:#f5f6f7; --ui-bg-input:#fcfcfc; --ui-stroke-primary:#b9bcc2; --ui-stroke-secondary:#dcdee2;
    --ui-stroke-tertiary:#e8e9ec; --chrome-action-hover:#eef0f2; --dt-primary:#0053fd; --page-bg:#fafafa;
    --input-bg:#ffffff; color-scheme: light; }
  html, body { margin: 0; background: var(--page-bg); color: var(--ui-text-primary);
    font: 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  /* As in Hermes Desktop: the route scrolls inside its own area, and a status bar sits under it. */
  body { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
  #root { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
  #statusbar { flex: 0 0 28px; border-top: 1px solid var(--ui-stroke-tertiary); font-size: 11px;
    color: var(--ui-text-tertiary); padding: 5px 12px; box-sizing: border-box; }
  /* The host's own input chrome class (its compiled CSS: background from the card colour, ring-coloured border). */
  .desktop-input-chrome { background: var(--input-bg); border-color: var(--ui-stroke-secondary); }
</style></head>
<body><div id="root"></div><div id="statusbar">harness · not Hermes Desktop</div>
<script>document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') || 'dark'</script>
<script type="module" src="/boot.js"></script></body></html>
`)
}

// --- serve --------------------------------------------------------------------------------------------------
async function startServer(port, seed = 'studio') {
  const child = spawn('python3', [join(repo, 'tools', 'pane_server.py'), '--port', String(port), '--static', dist,
    '--seed', seed], { stdio: ['ignore', 'pipe', 'pipe'] })
  let stderr = ''
  child.stderr.on('data', (d) => { stderr += d })
  const ready = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`pane_server did not start: ${stderr}`)), 20000)
    child.stdout.on('data', (d) => {
      const line = String(d).split('\n').find((l) => l.includes('"ready"'))
      if (line) { clearTimeout(timer); resolve(JSON.parse(line)) }
    })
    child.on('exit', (code) => reject(new Error(`pane_server exited ${code}: ${stderr}`)))
  })
  return { child, ready }
}

// --- drive (DevTools protocol) ------------------------------------------------------------------------------
async function startChromium(binary) {
  const profile = mkdtempSync(join(tmpdir(), 'orch-harness-'))
  const child = spawn(binary, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] })
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('chromium did not open a DevTools port')), 20000)
    const poll = setInterval(() => {
      const file = join(profile, 'DevToolsActivePort')
      if (existsSync(file)) {
        const [p] = readFileSync(file, 'utf8').split('\n')
        if (p) { clearInterval(poll); clearTimeout(timer); resolve(Number(p)) }
      }
    }, 100)
  })
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = targets.find((t) => t.type === 'page')
  return { child, profile, wsUrl: page.webSocketDebuggerUrl }
}

class Page {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.id = 0
    this.pending = new Map()
    this.issues = []
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(String(event.data))
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        msg.error ? reject(new Error(`${msg.error.message}`)) : resolve(msg.result)
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails
        this.issues.push(`exception: ${d.exception?.description ?? d.text}`)
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.issues.push(`console.error: ${msg.params.args.slice(1).map((a) => a.value ?? a.description).join(' / ')} :: ${String(msg.params.args[0]?.value ?? '').slice(0, 80)}`)
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        this.issues.push(`log: ${msg.params.entry.text} ${msg.params.entry.url ?? ''}`)
      }
    }
  }
  async open() {
    await new Promise((resolve, reject) => { this.ws.onopen = resolve; this.ws.onerror = reject })
    await this.call('Runtime.enable')
    await this.call('Log.enable')
    await this.call('Page.enable')
  }
  call(method, params = {}) {
    const id = ++this.id
    this.ws.send(JSON.stringify({ id, method, params }))
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }))
  }
  async size(width, height) {
    await this.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  }
  async goto(url) {
    await this.call('Page.navigate', { url })
    await this.waitFor('document.documentElement.dataset.booted === "1"', 15000)
  }
  async js(expression) {
    const r = await this.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(`js failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`)
    return r.result.value
  }
  async waitFor(expression, timeout = 8000) {
    const until = Date.now() + timeout
    for (;;) {
      if (await this.js(`Boolean(${expression})`).catch(() => false)) return true
      if (Date.now() > until) throw new Error(`timed out waiting for: ${expression}`)
      await new Promise((r) => setTimeout(r, 120))
    }
  }
  /** A real mouse click at the centre of the first element matching `finder` (a JS expression). */
  async click(finder) {
    const box = await this.js(`(() => { const el = ${finder}; if (!el) return null; el.scrollIntoView({block: 'nearest'});
      const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    if (!box) throw new Error(`nothing to click: ${finder}`)
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.call('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 })
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  /** A real mouse drag (trusted pointer events, so pointer capture works as in the app). */
  async drag(finder, dx) {
    const box = await this.js(`(() => { const el = ${finder}; if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    if (!box) throw new Error(`nothing to drag: ${finder}`)
    await this.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y })
    await this.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 })
    for (let i = 1; i <= 8; i += 1) {
      await this.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + (dx * i) / 8, y: box.y, button: 'left', buttons: 1 })
    }
    await this.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x + dx, y: box.y, button: 'left', clickCount: 1 })
  }

  async dblclick(finder) {
    const box = await this.js(`(() => { const el = ${finder}; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    if (!box) throw new Error(`nothing to double-click: ${finder}`)
    for (const clickCount of [1, 2]) {
      await this.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount })
      await this.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount })
    }
  }

  async shot(name) {
    const r = await this.call('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, name), Buffer.from(r.data, 'base64'))
  }
  takeIssues() {
    const list = this.issues
    this.issues = []
    return list
  }
}

// Finders, kept to the visible text a person would read.
const byText = (tag, text) => `[...document.querySelectorAll(${JSON.stringify(tag)})].find((e) => e.textContent.trim() === ${JSON.stringify(text)})`
const byTextStart = (tag, text) => `[...document.querySelectorAll(${JSON.stringify(tag)})].find((e) => e.textContent.trim().startsWith(${JSON.stringify(text)}))`
const hasText = (text) => `document.body.innerText.includes(${JSON.stringify(text)})`
/** A write's button on the page (the one that opens its confirmation window), by its visible label. */
const actionButton = (pattern) => `[...document.querySelectorAll('[data-confirm-control] button')].find((e) => ${pattern}.test(e.textContent.trim()))`
/** The confirmation window (the host's ConfirmDialog) and a button in it. */
const dialogOpen = `!!document.querySelector('[role=dialog]')`
const dialogButton = (pattern) => `[...document.querySelectorAll('[role=dialog] button')].find((e) => ${pattern}.test(e.textContent.trim()))`
/** Confirm a write as a person does: the page's button opens the window (unless the click that led here already
 *  opened it), the window's action sends, and the window closes. */
async function confirmVia(pattern) {
  if (!(await page.js(dialogOpen))) {
    await page.waitFor(actionButton(pattern), 10000)
    await page.click(actionButton(pattern))
  }
  await page.waitFor(dialogButton(pattern), 10000)
  await page.click(dialogButton(pattern))
  await page.waitFor(`!document.querySelector('[role=dialog]')`, 10000)
}

// The host's dropdowns (Radix Select; harness/sdk.tsx stands in): a `combobox` named by its label opens a `listbox`
// of `option`s; a person opens it and clicks an option. The stand-in keeps the closed list in the DOM, hidden, so a
// check can wait for an option to exist first — right after a navigation the list is still loading.
const combobox = (label) => `document.querySelector('[role=combobox][aria-label=${JSON.stringify(label)}]')`
const openList = `document.querySelector('[role=listbox]:not([hidden])')`
async function openPick(label) {
  await page.waitFor(`!!${combobox(label)} && !${combobox(label)}.disabled`, 10000)
  if (!(await page.js(`!!${openList}`))) await page.click(combobox(label))
  await page.waitFor(`!!${openList}`, 5000)
}
/** Pick by the option's value (the pane's own id). */
async function pickOption(label, value) {
  await openPick(label)
  const option = `${openList}.querySelector('[role=option][data-value=${JSON.stringify(value)}]')`
  await page.waitFor(`!!${option}`, 10000)
  await page.click(option)
  await page.waitFor(`!${openList}`, 5000)
}
/** Pick by the text a person reads. */
async function pickText(label, text) {
  await openPick(label)
  const option = `[...${openList}.querySelectorAll('[role=option]')].find((o) => o.textContent.trim() === ${JSON.stringify(text)})`
  await page.waitFor(`!!(${option})`, 10000)
  await page.click(option)
  await page.waitFor(`!${openList}`, 5000)
}
const hasOption = (value) => `!!document.querySelector('[role=option][data-value=${JSON.stringify(value)}]')`
async function chooseWorkflow(id) {
  await page.waitFor(hasOption(id), 10000)
  await pickOption('Workflow', id)
}

// --- scenario -----------------------------------------------------------------------------------------------
const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(52)} ${String(detail).slice(0, 160)}`)
}

// HARNESS_ONLY=<substring>: run only the checks whose name contains it (the setup checks before them still run
// where a later check needs their state) — for proving one new check red before the fix, without the full tour.
const ONLY = process.env.HARNESS_ONLY || ''

async function attempt(name, body) {
  if (ONLY && !name.includes(ONLY)) return
  try {
    const detail = await body()
    check(name, true, detail ?? '')
  } catch (error) {
    check(name, false, error instanceof Error ? error.message : String(error))
  }
}

async function scenario(page, base, seeded) {
  const studio = `${base}/?locale=de&theme=dark`
  await page.size(1920, 1080)
  await page.goto(studio)
  // The tour checks every panel, so it runs in the expert view; the simple view (the default) has its own check.
  await page.js(`localStorage.setItem('hermes.plugin.hermes-orchestrator.view', JSON.stringify('expert'))`)
  await page.goto(studio)

  await attempt('the studio renders with real data (de, dark, 1920×1080)', async () => {
    await page.waitFor(hasText('Verifizierter Fortschritt') + ' && ' + hasText('Release notes 0.5'))
    await page.waitFor(hasText('25 %'))
    return 'title, metric cards, 25 % from one done task of four'
  })
  await attempt('no exception or console error on load', async () => {
    const issues = page.takeIssues()
    if (issues.length) throw new Error(issues.join(' | '))
  })
  await attempt('the route neither scrolls nor overflows sideways', async () => {
    await new Promise((r) => setTimeout(r, 300))
    const m = await page.js(`(() => { const r = document.getElementById('root');
      return { sw: r.scrollWidth, w: r.clientWidth, sh: r.scrollHeight, h: r.clientHeight } })()`)
    if (m.sw > m.w + 1) throw new Error(`horizontal overflow ${m.sw} > ${m.w}`)
    if (m.sh > m.h + 1) throw new Error(`the route scrolls ${m.sh} > ${m.h}`)
    return `${m.sw}×${m.sh} in a ${m.w}×${m.h} route above a status bar`
  })
  await attempt('all four studio panels and the canvas are on screen', async () => {
    const titles = ['Knoten-Inspektor', 'Aktivität', 'Graph', 'Projektplan', 'Reihenfolge']
    const boxes = await page.js(`${JSON.stringify(titles)}.map((t) => { const el = [...document.querySelectorAll('span')]
      .find((s) => s.textContent.trim().toLowerCase() === t.toLowerCase()); if (!el) return [t, null];
      const r = el.getBoundingClientRect(); return [t, { top: Math.round(r.top), bottom: Math.round(r.bottom) }] })`)
    const missing = boxes.filter(([, b]) => !b || b.bottom > 1080 || b.top < 0).map(([t]) => t)
    if (missing.length) throw new Error(`not visible: ${missing.join(', ')}`)
    return boxes.map(([t, b]) => `${t}@${b.top}`).join(' ')
  })
  await page.shot('studio-1920-dark-de.png')

  await attempt('a plan row selects the node in the inspector', async () => {
    await page.click(`[...document.querySelectorAll('[data-plan-phases] button')].find((b) => b.textContent.includes('Write the feature section'))`)
    await page.waitFor(`(${combobox('Schritt')}?.textContent ?? '').includes('Write the feature section')`)
    return 'the inspector dropdown shows the step'
  })

  await attempt('Pause: a window asks first; Cancel sends nothing', async () => {
    const before = await page.js('window.__harness.calls.length')
    await page.click(byText('button', 'Pausieren'))
    await page.waitFor(dialogButton('/^Abbrechen$/'), 10000)
    const said = await page.js(`document.querySelector('[role=dialog]').textContent`)
    if (!/Pausieren\?/.test(said) || !/NICHT angehalten/.test(said)) throw new Error(`the window says: ${said.slice(0, 200)}`)
    await page.shot('confirm-dialog-pause-de.png')
    await page.click(dialogButton('/^Abbrechen$/'))
    await page.waitFor(`!document.querySelector('[role=dialog]')`, 10000)
    const calls = await page.js(`window.__harness.calls.slice(${before}).map((c) => c.method)`)
    if (calls.some((m) => m.endsWith('.pause'))) throw new Error('a pause call was made without the confirm')
    if (await page.js(`Boolean(${actionButton('/^Pausieren$/')})`)) throw new Error('declining left the pause panel open')
    return 'window: "Pausieren?" + what a pause does not stop; Cancel: no call, panel closed'
  })
  await attempt('Pause: the window’s confirm writes through the acting profile', async () => {
    await page.click(byText('button', 'Pausieren'))
    await confirmVia('/^Pausieren$/')
    await page.waitFor(`window.__harness.calls.some((c) => c.method.endsWith('.pause'))`)
    const call = await page.js(`window.__harness.calls.find((c) => c.method.endsWith('.pause'))`)
    if (call.door !== 'profile' || call.route?.profile !== 'alpha') throw new Error(`went through ${call.door} ${JSON.stringify(call.route)}`)
    if (call.params.confirmed !== true || call.params.paused !== true) throw new Error(JSON.stringify(call.params))
    await page.waitFor(`${byText('button', 'Fortsetzen')}`)
    const status = await (await fetch(`${base}/api/plugins/hermes-orchestrator/status?workflow_id=${seeded.workflow_id}`)).json()
    if (status.workflows[0].status !== 'paused') throw new Error(`backend says ${status.workflows[0].status}`)
    // The outcome stays readable in the panel that sent it; it does not turn into the opposite form.
    if (await page.js(`Boolean(${actionButton('/^Fortsetzen$/')})`)) throw new Error('the pause panel turned into a resume form')
    await page.shot('studio-paused-outcome.png')
    return 'requestProfile(alpha), confirmed: true; backend paused; outcome kept; button now "Fortsetzen"'
  })
  await attempt('Resume: the header opens a fresh resume panel, same door back', async () => {
    await page.click(byText('button', 'Fortsetzen'))
    await confirmVia('/^Fortsetzen$/')
    await page.waitFor(`${byText('button', 'Pausieren')}`)
    const status = await (await fetch(`${base}/api/plugins/hermes-orchestrator/status?workflow_id=${seeded.workflow_id}`)).json()
    if (status.workflows[0].status === 'paused') throw new Error('backend still paused')
    return `backend status ${status.workflows[0].status}`
  })

  await attempt("a successful answer opens folded: its sentence, and the engine's report one click away", async () => {
    const state = () => page.js(`[...document.querySelectorAll('[data-outcome]')].map((e) => e.dataset.outcome)`)
    const before = await state()
    if (!before.includes('folded') || before.includes('open')) throw new Error(`outcomes after resume: ${JSON.stringify(before)}`)
    const tall = await page.js(`document.querySelector('[data-outcome="folded"]').getBoundingClientRect().height`)
    await page.shot('outcome-folded-de.png')
    await page.click(byText('button', 'Details'))
    await page.waitFor(hasText('Richtlinie'))
    if (!(await state()).includes('open')) throw new Error('Details did not open the report')
    await page.click(byText('button', 'Weniger Details'))
    if (!(await state()).includes('folded')) throw new Error('Weniger Details did not fold it again')
    return `folded answer is ${Math.round(tall)} px tall`
  })
  await attempt('the running node shows its worker on the card, and only that one pulses', async () => {
    const cards = await page.js(`[...document.querySelectorAll('svg g[role="button"]')].map((g) => ({
      label: g.getAttribute('aria-label') || '',
      text: g.textContent || '',
      pulsing: g.querySelector('.hermes-graph-live') !== null,
    }))`)
    const running = cards.find((c) => c.label.startsWith('Write the feature section'))
    if (!running) throw new Error(`no card for the running node: ${JSON.stringify(cards.map((c) => c.label))}`)
    // The line says how long it runs and then the pulse, or — once the worker's trail is read — its latest call.
    if (!/läuft \d+ (s|min) · (Puls vor \d+ s|[a-z_]+( ✓)?)/.test(running.text)) throw new Error(`card text: ${running.text}`)
    if (!running.pulsing) throw new Error('the running node does not pulse')
    const others = cards.filter((c) => c !== running && c.pulsing)
    if (others.length) throw new Error(`other cards pulse: ${others.map((c) => c.label).join(' | ')}`)
    if (!running.text.includes('@runa')) throw new Error(`no agent chip: ${running.text}`)
    await page.shot('canvas-live-de.png')
    return running.text
  })
  await attempt('the canvas stays readable: fit never shrinks past the floor, + and Einpassen work', async () => {
    const scaleOf = () => page.js(`Number(document.querySelector('[data-canvas-scale]').dataset.canvasScale)`)
    const fit = await scaleOf()
    if (!(fit >= 0.8)) throw new Error(`fit scale ${fit} is below the readable floor`)
    const wraps = await page.js(`(() => { const w = document.querySelector('[data-canvas-scale]'); return w.scrollWidth > w.clientWidth })()`)
    const pageScrolls = await page.js(`document.documentElement.scrollWidth > document.documentElement.clientWidth`)
    if (pageScrolls) throw new Error('the page scrolls sideways instead of the canvas')
    await page.click(`[...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Vergrößern')`)
    await new Promise((r) => setTimeout(r, 150))
    const bigger = await scaleOf()
    if (!(bigger > fit)) throw new Error(`+ did not enlarge: ${fit} → ${bigger}`)
    await page.shot('canvas-zoomed-de.png')
    await page.click(`[...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('Einpassen'))`)
    await new Promise((r) => setTimeout(r, 150))
    if ((await scaleOf()) !== fit) throw new Error('Einpassen did not return to fit')
    return `fit ${fit} (canvas scrolls: ${wraps}) · + → ${bigger}`
  })
  await attempt("the inspector shows a running worker's tool calls by name — never their arguments or results", async () => {
    await page.click(`[...document.querySelectorAll('svg g[role="button"]')].find((g) => (g.getAttribute('aria-label') || '').startsWith('Write the feature section'))`)
    await page.waitFor(`document.querySelector('[data-worker-trail]') && document.querySelector('[data-worker-trail]').textContent.includes('jetzt: terminal')`, 10000)
    const text = await page.js(`document.querySelector('[data-worker-trail]').textContent`)
    if (!text.includes('zuletzt: read_file ✓')) throw new Error(`trail: ${text}`)
    const pageText = await page.js('document.body.innerText')
    for (const secret of ['secret-plan', 'SECRET FILE BODY', 'make secret-target']) {
      if (pageText.includes(secret)) throw new Error(`leaked: ${secret}`)
    }
    // The node card carries the latest call too, so it is visible without opening anything.
    await page.waitFor(`[...document.querySelectorAll('svg g[role="button"]')].some((g) => (g.getAttribute('aria-label') || '').startsWith('Write the feature section') && g.textContent.includes('terminal'))`, 10000)
    const card = await page.js(`[...document.querySelectorAll('svg g[role="button"]')].find((g) => (g.getAttribute('aria-label') || '').startsWith('Write the feature section')).textContent`)
    if (card.includes('secret')) throw new Error(`card leaked: ${card}`)
    // Read from our backend through the ordinary read door; no host session method is called for it.
    const reads = await page.js(`window.__harness.calls.filter((c) => JSON.stringify(c.params || {}).includes('/worker-trail')).length`)
    const hostSession = await page.js(`window.__harness.calls.filter((c) => /^session\\.(events|resume)/.test(c.method)).length`)
    if (reads < 1) throw new Error('the trail was not read through /worker-trail')
    if (hostSession !== 0) throw new Error(`${hostSession} host session call(s) for the trail`)
    await page.shot('inspector-trail-de.png')
    return `inspector "${text}" · card "${card}" · ${reads} read(s) of /worker-trail, 0 host session calls`
  })

  await attempt('a worker finishing a card shows up on reload', async () => {
    const res = await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: seeded.cards[1], status: 'done' }) })
    if (!res.ok) throw new Error('board move refused')
    await page.click(byText('button', 'Neu laden'))
    await page.waitFor(hasText('50 %'))
    return '25 % → 50 % after the card went done on the board'
  })
  await attempt('the inspector says what the graph says (one read for every panel)', async () => {
    // The selected node is "features", whose card just went done. The inspector once kept its own copy of
    // the workflow and kept saying "ready" after Reload, next to a graph that said "done" (seen in the app).
    const derived = await page.js(`(() => {
      const label = [...document.querySelectorAll('span, div')].find((e) => e.children.length === 0
        && e.textContent.trim() === 'abgeleiteter Zustand')
      return label ? label.parentElement.textContent.replace('abgeleiteter Zustand', '').trim() : null
    })()`)
    if (derived !== 'done') throw new Error(`inspector derived state: ${JSON.stringify(derived)}`)
    return 'inspector: done, like the graph and the plan'
  })
  await attempt("the inspector shows the node's worker and opens its session in the worker's profile", async () => {
    // The board recorded attempt 1 of "features": running (session admitted), then done → outcome completed.
    await page.waitFor(hasText('Versuch 1: completed'))
    // The attempt ended: its trail is gone and its session is no longer read.
    await new Promise((r) => setTimeout(r, 3500))
    const trailAfter = await page.js(`document.querySelector('[data-worker-trail]') === null`)
    if (!trailAfter) throw new Error('the trail of a finished attempt is still shown')
    const readsBefore = await page.js(`window.__harness.calls.filter((c) => JSON.stringify(c.params || {}).includes('/worker-trail')).length`)
    await new Promise((r) => setTimeout(r, 3500))
    const readsAfter = await page.js(`window.__harness.calls.filter((c) => JSON.stringify(c.params || {}).includes('/worker-trail')).length`)
    if (readsAfter !== readsBefore) throw new Error(`a finished session is still read (${readsBefore} → ${readsAfter})`)
    const stillPulsing = await page.js(`document.querySelectorAll('.hermes-graph-live').length`)
    if (stillPulsing !== 0) throw new Error(`${stillPulsing} node(s) still pulse after the card finished`)
    // The sentence wraps inside the inspector instead of running past its edge (seen clipped at 1920 × 1080).
    const overflow = await page.js(`(() => {
      const text = [...document.querySelectorAll('span')].find((e) => e.textContent.startsWith('Versuch 1: completed'))
      const column = text && text.closest('[data-studio-col]') || text && text.parentElement.parentElement.parentElement
      return text ? text.getBoundingClientRect().right - column.getBoundingClientRect().right : null
    })()`)
    if (overflow === null || overflow > 1) throw new Error(`worker line overflows its column by ${overflow}px`)
    await page.js('window.__harness.calls.length = 0')
    await page.click(byText('button', 'Sitzung öffnen'))
    const opened = await page.js(`window.__harness.calls.filter((c) => c.method === 'openSession').map((c) => c.params)`)
    if (opened.length !== 1 || !String(opened[0].id).startsWith('local-harness-') || !opened[0].profile) {
      throw new Error(`openSession calls: ${JSON.stringify(opened)}`)
    }
    await page.shot('inspector-worker-de.png')
    return `opened ${opened[0].id} in profile ${opened[0].profile}`
  })

  for (const tab of ['Projekte', 'Board & Import', 'Agenten', 'Sitzungen', 'Needs Attention (0)', 'Einstellungen', 'Workflow']) {
    await attempt(`tab "${tab}" renders without an error`, async () => {
      await page.click(byText('button', tab))
      await new Promise((r) => setTimeout(r, 700))
      const issues = page.takeIssues()
      if (issues.length) throw new Error(issues.join(' | '))
      const crashed = await page.js(hasText('failed to render'))
      if (crashed) throw new Error('error boundary text on screen')
    })
  }

  await attempt('every tab renders without an error and without sideways overflow', async () => {
    const tabs = ['Projekte', 'Board & Import', 'Agenten', 'Sitzungen', 'Needs Attention', 'Einstellungen', 'Workflow']
    const seen = []
    for (const name of tabs) {
      await page.click(`[...document.querySelectorAll('[role="tab"], button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(name)}))`)
      await new Promise((r) => setTimeout(r, 500))
      const wide = await page.js(`document.documentElement.scrollWidth > document.documentElement.clientWidth + 1`)
      if (wide) throw new Error(`${name}: the page scrolls sideways`)
      const slug = name.toLowerCase().replace(/[^a-z]+/g, '-')
      if (name !== 'Workflow') await page.shot(`tab-${slug}-de.png`)
      seen.push(name)
    }
    const issues = page.takeIssues()
    if (issues.length) throw new Error(issues.join(' | '))
    return seen.join(', ')
  })
  await attempt('the project list searches by name, goal or id, and says when nothing matches', async () => {
    const made = await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.project_create',
      params: { name: 'Backup-Konzept', goal: 'Sicherungen planen', confirmed: true } }) })).json()
    if (!made.result?.ok) throw new Error(`second project not created: ${JSON.stringify(made.result).slice(0, 200)}`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Projekte'))`)
    await page.waitFor(`document.querySelector('input[aria-label="Projekte durchsuchen"]')`, 8000)
    const type = (text) => page.js(`(() => { const el = document.querySelector('input[aria-label="Projekte durchsuchen"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)});
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    const names = () => page.js(`[...document.querySelectorAll('strong')].map((e) => e.textContent).filter((t) => t === 'Release notes 0.5' || t === 'Backup-Konzept')`)
    const both = await names()
    if (both.length !== 2) throw new Error(`before searching: ${JSON.stringify(both)}`)
    await type('sicherungen')
    await page.waitFor(hasText('1 von 2'))
    const found = await names()
    if (JSON.stringify(found) !== '["Backup-Konzept"]') throw new Error(`searching "sicherungen": ${JSON.stringify(found)}`)
    await page.shot('projects-search-de.png')
    await type('quantencomputer')
    await page.waitFor(hasText('Kein Projekt passt zu „quantencomputer“.'))
    await type('')
    if ((await names()).length !== 2) throw new Error('clearing the search did not bring both back')
    return 'goal word finds one of two ("1 von 2"); no match is said; clearing shows both'
  })

  await attempt('a project goes out as a file, comes back as a new project, and duplicates — none of it with cards or autonomy', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Projekte'))`)
    await page.waitFor(hasText('Release notes 0.5'))
    // Downloads are recorded instead of saved (the desktop routes them to its native save dialog).
    await page.js(`(() => { window.__downloads = []; HTMLAnchorElement.prototype.click = function () {
      window.__downloads.push({ name: this.download, href: this.href }) } })()`)
    const inCard = (projectName, buttonText) => `(() => { const title = [...document.querySelectorAll('strong')].find((e) => e.textContent === ${JSON.stringify(projectName)});
      let n = title; while (n && ![...n.querySelectorAll('button')].some((b) => b.textContent.trim() === ${JSON.stringify(buttonText)})) n = n.parentElement;
      return n && [...n.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(buttonText)}) })()`
    const pick = async (projectName, item) => {
      await page.click(inCard(projectName, 'Mehr …'))
      await page.waitFor(`[...document.querySelectorAll('[role="menuitem"]')].some((e) => e.textContent.trim() === ${JSON.stringify(item)})`)
      if (item === 'Exportieren') await page.shot('projects-menu-de.png')
      await page.click(`[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(item)})`)
    }
    await pick('Release notes 0.5', 'Exportieren')
    await page.waitFor('window.__downloads.length === 1')
    const download = await page.js('window.__downloads[0]')
    if (!/^release-notes-0-5\.\d{4}-\d\d-\d\d\.orchestrator\.json$/.test(download.name)) throw new Error(`file name: ${download.name}`)
    const text = await page.js(`fetch(window.__downloads[0].href).then((r) => r.text())`)
    const doc = JSON.parse(text)
    if (doc.format !== 'hermes-orchestrator.project' || doc.workflows.length < 1) throw new Error(`export: ${text.slice(0, 200)}`)
    for (const card of seeded.cards) if (text.includes(card)) throw new Error(`the export carries card ${card}`)
    await page.waitFor(hasText('Als release-notes-0-5.'))

    // Back in as a new project: the picked file is read and checked before anything is sent.
    await page.js(`(() => { const input = document.querySelector('input[type=file][aria-label="Ein Projekt aus einer Exportdatei importieren"]');
      const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(text)}], 'export.json', { type: 'application/json' }));
      input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await page.waitFor(`document.querySelector('[data-import-panel]') && document.querySelector('[data-import-panel]').textContent.includes('aus export.json')`)
    await page.js(`(() => { const el = document.querySelector('[data-import-panel] input[type="text"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'Release notes (Import)');
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await page.shot('projects-import-de.png')
    await confirmVia('/^Projekt importieren$/')
    await page.waitFor(`[...document.querySelectorAll('strong')].some((e) => e.textContent === 'Release notes (Import)')`, 10000)

    // Duplicate: the same, in one step.
    await pick('Release notes 0.5', 'Duplizieren')
    await confirmVia('/^Duplizieren$/')
    await page.waitFor(`[...document.querySelectorAll('strong')].some((e) => e.textContent === 'Release notes 0.5 (Kopie)')`, 10000)

    const projects = (await (await fetch(`${base}/api/plugins/hermes-orchestrator/projects`)).json()).projects
    const copies = projects.filter((p) => p.name === 'Release notes (Import)' || p.name === 'Release notes 0.5 (Kopie)')
    if (copies.length !== 2 || copies.some((p) => p.workflow_count !== doc.workflows.length)) {
      throw new Error(`copies: ${JSON.stringify(copies.map((p) => [p.name, p.workflow_count]))}`)
    }
    const status = await (await fetch(`${base}/api/plugins/hermes-orchestrator/status`)).json()
    const imported = status.workflows.filter((w) => String(w.key ?? '').includes('@pr_'))
    if (imported.length !== 2 * doc.workflows.length) throw new Error(`imported plans: ${imported.length}`)
    if (imported.some((w) => w.status !== 'draft' || (w.bindings ?? []).length > 0 || (w.policy?.mode ?? 'manual') !== 'manual')) {
      throw new Error(`an imported plan is not a fresh draft: ${JSON.stringify(imported.map((w) => [w.status, (w.bindings ?? []).length, w.policy?.mode]))}`)
    }
    return `${download.name} (${doc.workflows.length} plan, no card ids) → imported and duplicated: 2 new projects, `
      + `${imported.length} plans, all drafts in Manual without cards`
  })

  await attempt('Löschen in a project’s menu asks in a small window: Abbrechen sends nothing, Löschen deletes', async () => {
    const made = (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.project_create', params: { name: 'Wegwerfprojekt', goal: 'Gleich wieder weg', confirmed: true } }) })).json()).result
    if (!made?.ok) throw new Error(`project not created: ${JSON.stringify(made).slice(0, 200)}`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Projekte'))`)
    await page.waitFor(hasText('Wegwerfprojekt'))
    const menu = `(() => { const title = [...document.querySelectorAll('strong')].find((e) => e.textContent === 'Wegwerfprojekt');
      let n = title; while (n && ![...n.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Mehr …')) n = n.parentElement;
      return n && [...n.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Mehr …') })()`
    const chooseDelete = async () => {
      await page.click(menu)
      await page.waitFor(`[...document.querySelectorAll('[role="menuitem"]')].some((e) => e.textContent.trim() === 'Löschen')`)
      await page.click(`[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent.trim() === 'Löschen')`)
      await page.waitFor(dialogButton('/^Abbrechen$/'), 10000)
    }
    const deletes = () => page.js(`window.__harness.calls.filter((c) => c.method.endsWith('.project_delete')).length`)
    const before = await deletes()
    await chooseDelete()
    const box = await page.js(`(() => { const d = document.querySelector('[role=dialog]');
      return { text: d.textContent, confirm: [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Löschen')?.dataset.variant } })()`)
    if (!box.text.includes('Das Projekt „Wegwerfprojekt“ löschen?')) throw new Error(`title: ${box.text.slice(0, 160)}`)
    if (!/NICHT gelöscht/.test(box.text)) throw new Error('the window does not say the plans stay')
    if (box.confirm !== 'destructive') throw new Error(`the confirm is ${box.confirm}, not destructive`)
    await page.shot('confirm-dialog-delete-de.png')
    await page.click(dialogButton('/^Abbrechen$/'))
    await page.waitFor(`!document.querySelector('[role=dialog]')`, 10000)
    if (await deletes() !== before) throw new Error('Abbrechen sent a delete')
    if (await page.js(`Boolean(${actionButton('/^Löschen$/')})`)) throw new Error('Abbrechen left the delete panel open')
    if (!(await page.js(hasText('Wegwerfprojekt')))) throw new Error('the project went away on Abbrechen')
    await chooseDelete()
    await page.click(dialogButton('/^Löschen$/'))
    await page.waitFor(`![...document.querySelectorAll('strong')].some((e) => e.textContent === 'Wegwerfprojekt')`, 10000)
    const call = await page.js(`window.__harness.calls.filter((c) => c.method.endsWith('.project_delete')).at(-1)`)
    if (call?.params?.confirmed !== true || call?.params?.intent !== 'delete') throw new Error(`sent ${JSON.stringify(call?.params)}`)
    const left = (await (await fetch(`${base}/api/plugins/hermes-orchestrator/projects`)).json()).projects
    if (left.some((p) => p.name === 'Wegwerfprojekt')) throw new Error('the backend still lists the project')
    return 'window "Das Projekt … löschen?" with a destructive Löschen; Abbrechen: no call, nothing gone; Löschen: confirmed + intent, gone'
  })

  await attempt('the emergency stop pauses every open plan, and its way back resumes only what it stopped', async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const statusOf = async () => (await (await fetch(`${base}/api/plugins/hermes-orchestrator/status`)).json())
    // A plan the person paused on purpose before the emergency: it must still be paused after the way back.
    const before = await statusOf()
    const mine = before.workflows.find((w) => w.status === 'draft')
    const held = await rpc('pause', { workflow_id: mine.workflow_id, paused: true, confirmed: true, reason: 'my own pause' })
    if (!held?.ok) throw new Error(`own pause: ${JSON.stringify(held).slice(0, 200)}`)
    const open = (await statusOf()).emergency.open
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(`!!(${byText('button', 'Notstopp')})`, 10000)  // drawn once /status answered
    await page.click(byText('button', 'Notstopp'))
    await page.waitFor(`document.querySelector('[data-emergency-panel]')`)
    await page.shot('emergency-stop-de.png')
    await confirmVia('/^Alle Pläne anhalten$/')
    await page.waitFor(`document.querySelector('[data-emergency-panel]') && /angehalten|paused [0-9]+ plan/.test(document.querySelector('[data-emergency-panel]').textContent)`, 10000)
    const stopped = await statusOf()
    const stillOpen = stopped.workflows.filter((w) => !['paused', 'completed', 'abandoned'].includes(w.status))
    if (stillOpen.length) throw new Error(`still open after the stop: ${stillOpen.map((w) => w.status).join(', ')}`)
    if (stopped.emergency.held_by_stop !== open) throw new Error(`held ${stopped.emergency.held_by_stop}, expected ${open}`)
    // The way back: the button turns into "resume", and resumes exactly what the stop paused.
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(`!!(${byText('button', 'Nach dem Notstopp fortsetzen')})`, 10000)
    await page.click(byText('button', 'Nach dem Notstopp fortsetzen'))
    await confirmVia('/^Angehaltene Pläne fortsetzen$/')
    await page.waitFor(`document.querySelector('[data-emergency-panel]') && /fortgesetzt|resumed [0-9]+ plan/.test(document.querySelector('[data-emergency-panel]').textContent)`, 10000)
    const after = await statusOf()
    const seededNow = after.workflows.find((w) => w.workflow_id === seeded.workflow_id)
    const mineNow = after.workflows.find((w) => w.workflow_id === mine.workflow_id)
    if (after.emergency.held_by_stop !== 0) throw new Error(`still held: ${after.emergency.held_by_stop}`)
    if (seededNow.status !== before.workflows.find((w) => w.workflow_id === seeded.workflow_id).status) {
      throw new Error(`the seeded plan came back as ${seededNow.status}`)
    }
    if (mineNow.status !== 'paused') throw new Error(`the plan paused by hand came back as ${mineNow.status}`)
    return `stopped ${open} open plan(s); the way back restored them (seeded plan: ${seededNow.status}); the plan paused by hand stayed paused`
  })

  await attempt('Settings ▸ Diagnose shows versions and recent problems, and saves a file without content or home path', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Einstellungen'))`)
    await page.waitFor(`document.querySelector('[data-diagnostics]')`, 10000)
    const text = await page.js(`document.querySelector('[data-diagnostics]').textContent`)
    if (!/hermes-orchestrator \d+\.\d+\.\d+ · Schema \d+/.test(text)) throw new Error(`versions line: ${text.slice(0, 200)}`)
    await page.js(`(() => { window.__downloads = []; HTMLAnchorElement.prototype.click = function () {
      window.__downloads.push({ name: this.download, href: this.href }) } })()`)
    await page.click(byText('button', 'Diagnose speichern'))
    await page.waitFor('window.__downloads.length === 1')
    const file = await page.js(`fetch(window.__downloads[0].href).then((r) => r.text())`)
    const doc = JSON.parse(file)
    if (doc.format !== 'hermes-orchestrator.diagnostics') throw new Error(`format: ${doc.format}`)
    // The seeded plan's prompt (tools/pane_server.py) must not travel, nor the home folder this harness runs under.
    if (file.includes('Outline the release notes.')) throw new Error('the file carries a prompt')
    if (file.includes(os.homedir() + '/')) throw new Error('the file names the home directory')
    if (!doc.data.directory.startsWith('~') && doc.data.directory.startsWith(os.homedir())) throw new Error(`directory: ${doc.data.directory}`)
    await page.shot('settings-diagnostics-de.png')
    return `${doc.versions.plugin}, schema ${doc.versions.schema}, ${doc.probes.length} probes, ${doc.recent_problems.length} recent problem(s); `
      + `saved as ${(await page.js('window.__downloads[0].name'))}`
  })

  await attempt('Settings: a dropdown pick asks in the window — Abbrechen keeps Manuell, Speichern stores Assistiert; the switch asks too', async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const label = 'Autonomie für neue Pläne'
    const writes = (from) => page.js(`window.__harness.calls.slice(${from}).filter((c) => c.method.endsWith('.settings_set')).map((c) => c.params)`)
    // As a new user sees it: the simple view (the rest of the harness runs in Experte).
    await page.js(`localStorage.setItem('hermes.plugin.hermes-orchestrator.view', JSON.stringify('simple'))`)
    try {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Einstellungen'))`)
    await page.waitFor(`!!${combobox(label)}`, 10000)
    // The value in force sits in the dropdown itself, in the row of the setting; there is no Ändern step before it.
    const shown = await page.js(`${combobox(label)}.textContent.trim()`)
    if (shown !== 'Manuell') throw new Error(`the dropdown shows ${JSON.stringify(shown)}`)
    if (await page.js(`[...document.querySelectorAll('[data-setting-row="default_autonomy"] button')].some((b) => b.textContent.trim() === 'Ändern')`)) {
      throw new Error('the choice row still has a Change button')
    }
    const before = await page.js('window.__harness.calls.length')
    await openPick(label)
    const offered = await page.js(`[...${openList}.querySelectorAll('[role=option]')].map((o) => o.textContent.trim())`)
    if (offered.join('|') !== 'Manuell|Assistiert|Autonom') throw new Error(`offered: ${offered.join('|')}`)
    await page.shot('settings-dropdown-open-de.png')
    await pickOption(label, 'assisted')
    await page.waitFor(dialogButton('/^Abbrechen$/'), 5000)
    const said = await page.js(`document.querySelector('[role=dialog]').textContent`)
    if (!said.includes('„Autonomie für neue Pläne“ ändern?') || !said.includes('„Manuell“') || !said.includes('„Assistiert“')) {
      throw new Error(`the window says: ${said.slice(0, 240)}`)
    }
    await page.shot('settings-dropdown-confirm-de.png')
    await page.click(dialogButton('/^Abbrechen$/'))
    await page.waitFor(`!document.querySelector('[role=dialog]')`, 5000)
    if ((await writes(before)).length) throw new Error('a write left without the confirm')
    if ((await page.js(`${combobox(label)}.textContent.trim()`)) !== 'Manuell') throw new Error('Abbrechen did not keep Manuell')
    await pickOption(label, 'assisted')
    await page.waitFor(dialogButton('/^Speichern$/'), 5000)
    await page.click(dialogButton('/^Speichern$/'))
    await page.waitFor(`(${combobox(label)}?.textContent ?? '').trim() === 'Assistiert'`, 10000)
    const sent = await writes(before)
    if (sent.length !== 1 || sent[0].key !== 'default_autonomy' || sent[0].value !== 'assisted' || sent[0].confirmed !== true) {
      throw new Error(`sent: ${JSON.stringify(sent)}`)
    }
    await page.waitFor(hasText('Gespeichert.'), 5000)
    // On/off is the host's switch, and it asks the same way.
    const toggle = `document.querySelector('[role=switch][aria-label="Automatisch planen, wenn ein Projekt angelegt wird"]')`
    await page.click(toggle)
    await page.waitFor(dialogButton('/^Abbrechen$/'), 5000)
    await page.click(dialogButton('/^Abbrechen$/'))
    await page.waitFor(`!document.querySelector('[role=dialog]')`, 5000)
    if ((await page.js(`${toggle}.getAttribute('aria-checked')`)) !== 'false') throw new Error('Abbrechen flipped the switch')
    if ((await writes(before)).length !== 1) throw new Error('the switch wrote without the confirm')
    await page.shot('settings-rows-de.png')
    } finally {
      await page.js(`localStorage.setItem('hermes.plugin.hermes-orchestrator.view', JSON.stringify('expert'))`)
      const back = await rpc('settings_set', { key: 'default_autonomy', reset: true, confirmed: true })
      if (!back?.ok) throw new Error(`reset: ${JSON.stringify(back).slice(0, 200)}`)
    }
    return 'value in the dropdown; pick -> window with both ends; Abbrechen: no call, still Manuell; Speichern: one confirmed write, shows Assistiert; switch: Abbrechen keeps it off'
  })

  await attempt('Settings ▸ Bots: every bot is listed; switching vela off asks first, then a plan for vela is refused', async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const writes = (from) => page.js(`window.__harness.calls.slice(${from}).filter((c) => c.method.endsWith('.settings_set')).map((c) => c.params)`)
    const sw = (name) => `document.querySelector('[data-setting-row="bots"] [data-bot=${JSON.stringify(name)}] [role=switch]')`
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Einstellungen'))`)
    await page.waitFor(`!!${sw('vela')}`, 10000)
    // Found automatically: every bot Hermes reports has its row, a switch and a role line; nothing to tick or type first.
    const offered = await page.js(`[...document.querySelectorAll('[data-setting-row="bots"] [data-bot]')].map((r) => r.dataset.bot)`)
    if ([...offered].sort().join(',') !== 'alpha,code,mica,runa,vela') throw new Error(`bots: ${offered.join(',')}`)
    const on = await page.js(`[...document.querySelectorAll('[data-setting-row="bots"] [role=switch]')].map((s) => s.getAttribute('aria-checked'))`)
    if (on.some((v) => v !== 'true')) throw new Error(`switches: ${on.join(',')}`)
    if ((await page.js(`document.querySelectorAll('[data-setting-row="bots"] input').length`)) !== 5) throw new Error('a role line is missing')
    await page.shot('settings-bots-de.png')
    const before = await page.js('window.__harness.calls.length')
    await page.click(sw('vela'))
    await page.waitFor(dialogButton('/^Abbrechen$/'), 5000)
    const said = await page.js(`document.querySelector('[role=dialog]').textContent`)
    if (!said.includes('„vela“ keine Arbeit mehr geben?') || !said.includes('Karten, die er schon hat, laufen weiter')) {
      throw new Error(`the window says: ${said.slice(0, 240)}`)
    }
    await page.click(dialogButton('/^Abbrechen$/'))
    await page.waitFor(`!document.querySelector('[role=dialog]')`, 5000)
    if ((await writes(before)).length) throw new Error('a write left without the confirm')
    if ((await page.js(`${sw('vela')}.getAttribute('aria-checked')`)) !== 'true') throw new Error('Abbrechen switched vela off')
    await page.click(sw('vela'))
    await confirmVia('/^Speichern$/')
    await page.waitFor(`${sw('vela')}.getAttribute('aria-checked') === 'false'`, 10000)
    const sent = await writes(before)
    if (sent.length !== 1 || sent[0].key !== 'allowed_agents' || [...sent[0].value].sort().join(',') !== 'alpha,code,mica,runa' || sent[0].confirmed !== true) {
      throw new Error(`sent: ${JSON.stringify(sent)}`)
    }
    const graph = (who) => ({ nodes: [{ id: 'a', type: 'task', title: 'Write', assignee: who }, { id: 'end', type: 'terminal', title: 'Done' }],
      edges: [{ source: 'a', target: 'end' }] })
    const refused = await rpc('define_workflow', { key: 'allow-vela', graph: graph('vela'), confirmed: true })
    if (refused?.ok !== false || !String(refused.reason).includes('V14')) throw new Error(`vela: ${JSON.stringify(refused).slice(0, 240)}`)
    const stored = await rpc('define_workflow', { key: 'allow-runa', graph: graph('runa'), confirmed: true })
    if (!stored?.ok) throw new Error(`runa: ${JSON.stringify(stored).slice(0, 240)}`)
    // Back on: all five on again is the empty list (every bot, new ones too), not a list of five names.
    const back = await rpc('settings_set', { key: 'allowed_agents', reset: true, confirmed: true })
    if (!back?.ok) throw new Error(`reset: ${JSON.stringify(back).slice(0, 200)}`)
    return `${offered.length} bots found; vela off: window, Abbrechen sends nothing, Speichern sends [alpha,code,mica,runa]; a plan for vela refused (V14), for runa stored; reset`
  })

  await attempt('Settings ▸ Bots: roles typed beside each bot are saved in one window and reach the planning brief', async () => {
    const role = (name) => `document.querySelector('[data-setting-row="bots"] [data-bot=${JSON.stringify(name)}] input')`
    const typeRole = (name, text) => page.js(`(() => { const el = ${role(name)};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)});
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Einstellungen'))`)
    await page.waitFor(`!!${role('runa')}`, 10000)
    if (await page.js(`Boolean(${actionButton('/^Speichern$/')})`)) throw new Error('Speichern shows before anything was typed')
    await typeRole('runa', 'Regeln und Spielzustand')
    await typeRole('vela', 'Review')
    await page.click(actionButton('/^Speichern$/'))
    await page.waitFor(dialogButton('/^Speichern$/'), 5000)
    const said = await page.js(`document.querySelector('[role=dialog]').textContent`)
    if (!said.includes('runa → „Regeln und Spielzustand“') || !said.includes('vela → „Review“')) throw new Error(`the window says: ${said.slice(0, 260)}`)
    await page.shot('settings-bots-roles-confirm-de.png')
    await confirmVia('/^Speichern$/')
    await page.waitFor(`!document.querySelector('[data-setting-row="bots"] [data-confirm-control]')`, 10000)
    const shown = await page.js(`[${role('runa')}.value, ${role('vela')}.value, ${role('mica')}.value]`)
    if (shown.join('|') !== 'Regeln und Spielzustand|Review|') throw new Error(`fields after the save: ${shown.join('|')}`)
    // The brief the planner would get now names both roles and the review rule.
    const created = (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.project_create', params: { name: 'Rollenprobe', goal: 'Etwas bauen', confirmed: true } }) })).json()).result
    // The brief "Plan & build" would send: project_plan_start records a planning run and returns it (no agent starts here).
    const brief = (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.project_plan_start', params: { project_id: created.effect.project_id, confirmed: true } }) })).json()).result
    const text = String(brief?.effect?.brief || '')
    for (const want of ['- runa: Regeln und Spielzustand', '- vela: Review', 'V15']) {
      if (!text.includes(want)) throw new Error(`the brief lacks "${want}": ${JSON.stringify(brief).slice(0, 300)}`)
    }
    const back = (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.settings_set', params: { key: 'agent_roles', reset: true, confirmed: true } }) })).json()).result
    if (!back?.ok) throw new Error(`reset: ${JSON.stringify(back).slice(0, 200)}`)
    return 'two roles typed beside their bots; one window lists both; stored as "bot: role" lines; the planning brief names both and the review rule; reset'
  })

  await attempt('the plan as a list: rows in flow order with bot, state and card; a click selects the step', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`document.querySelectorAll('svg g[role="button"]').length >= 5`, 10000)
    await page.click(`document.querySelector('[role="group"][aria-label="Den Plan zeigen als"] button:nth-child(2)')`)
    await page.waitFor(`document.querySelector('[data-plan-list] tbody tr')`, 5000)
    const rows = await page.js(`[...document.querySelectorAll('[data-plan-list] tbody tr')].map((tr) => [tr.dataset.row, ...[...tr.cells].slice(2).map((c) => c.textContent.trim())])`)
    const ids = rows.map((r) => r[0])
    if (ids[0] !== 'plan') throw new Error(`the list does not start where the plan starts: ${ids.join(', ')}`)
    const plan = rows.find((r) => r[0] === 'plan'), features = rows.find((r) => r[0] === 'features')
    if (plan[2] !== 'done' || !/^t_/.test(plan[3])) throw new Error(`plan row: ${JSON.stringify(plan)}`)
    if (features[1] !== 'runa' || !/^t_/.test(features[3])) throw new Error(`features row: ${JSON.stringify(features)}`)
    // The list and the canvas read the same projection: every work row's state is the one its graph node names.
    await page.click(`document.querySelector('[role="group"][aria-label="Den Plan zeigen als"] button:nth-child(1)')`)
    await page.waitFor(`document.querySelectorAll('svg g[role="button"]').length >= 5`, 5000)
    const onCanvas = await page.js(`Object.fromEntries([...document.querySelectorAll('svg g[role="button"]')].map((g) => [g.getAttribute('aria-label') || '', 1]))`)
    for (const [id, , state] of rows.filter((r) => r[2] !== '—' && r[2] !== 'nicht gestartet')) {
      if (!Object.keys(onCanvas).some((label) => label.includes(state))) throw new Error(`${id}: the list says ${state}, no canvas node does`)
    }
    await page.click(`document.querySelector('[role="group"][aria-label="Den Plan zeigen als"] button:nth-child(2)')`)
    await page.waitFor(`document.querySelector('[data-plan-list] tbody tr')`, 5000)
    // Times from the board: plan was claimed and completed, so it has a start and a duration.
    const planTimes = await page.js(`[...document.querySelector('[data-plan-list] tr[data-row="plan"]').cells].slice(5).map((c) => c.textContent.trim())`)
    if (!/^\d\d:\d\d$/.test(planTimes[0]) || !/^\d+ (s|min)$/.test(planTimes[1])) throw new Error(`plan's times: ${JSON.stringify(planTimes)}`)
    const summary = await page.js(`document.querySelector('[data-plan-list]').firstElementChild.textContent`)
    await page.click(`document.querySelector('[data-plan-list] tr[data-row="features"]')`)
    await page.waitFor(`document.querySelector('[data-plan-list] tr[data-row="features"]').getAttribute('aria-selected') === 'true'`, 5000)
    await page.waitFor(hasText('Write the feature section'), 5000)
    await page.shot('plan-list-de.png')
    await page.click(`document.querySelector('[role="group"][aria-label="Den Plan zeigen als"] button:nth-child(1)')`)
    await page.waitFor(`!document.querySelector('[data-plan-list]') && !!document.querySelector('[data-canvas-scale] svg')`, 5000)
    return `${rows.length} rows from "plan" on (plan ${plan[2]} on ${plan[3]}, features ${features[2]} for ${features[1]} on ${features[3]}; each state as on the canvas; plan began ${planTimes[0]} and took ${planTimes[1]}); "${summary}"; a click selected features; back to the graph`
  })

  await attempt('Settings ▸ Diagnose: "Jetzt sichern" copies the database, and the card names that copy as the newest', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Einstellungen'))`)
    await page.waitFor(`document.querySelector('[data-diagnostics]')`, 10000)
    await page.click(byText('button', 'Jetzt sichern'))
    await confirmVia('/^Jetzt sichern$/')
    await page.waitFor(hasText('copied the database to backups/'), 10000)
    await page.waitFor(`/-manual-\\d{8}T\\d{6}Z\\.db/.test(document.querySelector('[data-diagnostics]').textContent)`, 10000)
    const line = await page.js(`[...document.querySelectorAll('[data-diagnostics] div')].map((d) => d.textContent).find((x) => /-manual-/.test(x) && x.length < 200)`)
    await page.shot('settings-backup-de.png')
    return `answered with the copy; the card now says: ${line}`
  })

  await attempt('the canvas reads like the mockup: the orchestrator on top, pills for control nodes, an activity box', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`!!document.querySelector('[data-canvas-root]')`, 10000)
    const rootLabel = await page.js(`document.querySelector('[data-canvas-root]').getAttribute('aria-label')`)
    if (!/Planung & Orchestrierung/.test(rootLabel)) throw new Error(`root: ${rootLabel}`)
    const rootTop = await page.js(`document.querySelector('[data-canvas-root]').getBoundingClientRect().top`)
    const firstStep = await page.js(`[...document.querySelectorAll('svg g[role="button"]')].find((g) => (g.getAttribute('aria-label') || '').startsWith('Plan the')).getBoundingClientRect().top`)
    if (!(rootTop < firstStep)) throw new Error(`the orchestrator is not above the first step (${rootTop} vs ${firstStep})`)
    const pills = await page.js(`document.querySelectorAll('g[data-node-kind="control"]').length`)
    if (pills < 3) throw new Error(`control nodes drawn as pills: ${pills}`)
    const boxes = await page.js(`document.querySelectorAll('g[data-node-kind="work"] [data-node-activity]').length`)
    if (boxes < 2) throw new Error(`activity boxes: ${boxes}`)
    const pending = await page.js(`document.querySelectorAll('path[data-edge="pending"]').length`)
    if (pending < 1) throw new Error('no dashed edge into work that has not started')
    await page.shot('canvas-mockup-de.png')
    return `root "${rootLabel}", ${pills} control pills, ${boxes} activity boxes, ${pending} dashed edges`
  })

  await attempt('the inspector says what a step is, why this bot, what it does now — and sends it an instruction', async () => {
    // Its own plan, so the shared seed's history (which later checks replay) stays untouched.
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const plan = { nodes: [{ id: 'draft', type: 'task', title: 'Draft the guide', assignee: 'runa',
      summary: 'Write a first version of the user guide.', acceptance: ['covers install', 'covers the first project'] },
      { id: 'end', type: 'terminal', title: 'Done' }], edges: [{ source: 'draft', target: 'end' }] }
    const defined = await rpc('define_workflow', { key: 'inspector-guide', title: 'Guide plan', graph: plan, confirmed: true })
    if (!defined?.ok) throw new Error(`define: ${JSON.stringify(defined).slice(0, 200)}`)
    const wid = defined.workflow_id
    const created = await rpc('create_tasks', { workflow_id: wid, node_ids: ['draft'], assignees: { draft: 'runa' }, confirmed: true })
    const card = created?.effect?.created?.[0]?.task_id ?? created?.created?.[0]?.task_id
    if (!card) throw new Error(`create: ${JSON.stringify(created).slice(0, 200)}`)
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'running' }) })
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(hasOption(wid), 10000)
    await chooseWorkflow(wid)
    await page.waitFor(`!!document.querySelector('[data-plan-phases]')`, 10000)
    await page.click(`[...document.querySelectorAll('[data-plan-phases] button')].find((b) => b.textContent.includes('Draft the guide'))`)
    await page.waitFor(`!!document.querySelector('[data-step-summary]')`, 10000)
    const why = await page.js(`document.querySelector('[data-why-agent]').textContent`)
    if (!why.includes('runa') || !why.includes('Warum dieser Bot?') || !why.includes('Der Plan nennt diesen Bot')) throw new Error(`why: ${why}`)
    const criteria = await page.js(`[...document.querySelectorAll('[data-acceptance] li')].map((l) => l.textContent)`)
    if (!criteria.includes('covers install')) throw new Error(`criteria: ${JSON.stringify(criteria)}`)
    await page.waitFor(`/[0-9][0-9]:[0-9][0-9]/.test(document.querySelector('[data-live-activity]')?.innerText ?? '')`, 10000)
    await page.shot('inspector-mockup-de.png')
    await page.click(byText('button', 'Anweisung senden'))
    await page.waitFor(`!!document.querySelector('[data-instruct] textarea')`, 5000)
    await page.js(`(() => { const el = document.querySelector('[data-instruct] textarea');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'Keep it under 200 words.');
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await confirmVia('/^Anweisung senden$/')
    let state = null
    for (let i = 0; i < 40; i += 1) {
      state = await (await fetch(`${base}/__state`)).json()
      if (state.board_calls.some((c) => c.tool === 'kanban_comment' && c.args.body === 'Keep it under 200 words.')) break
      await new Promise((r) => setTimeout(r, 250))
    }
    const comment = state.board_calls.filter((c) => c.tool === 'kanban_comment' && c.args.body === 'Keep it under 200 words.')
    if (comment.length !== 1 || comment[0].args.task_id !== card) throw new Error(`kanban_comment calls with the text: ${JSON.stringify(comment)}`)
    // Back to the shared plan, as the next checks expect.
    await chooseWorkflow(seeded.workflow_id)
    return `why: ${why.replace(/\s+/g, ' ').slice(0, 80)} · ${criteria.length} criteria · times in the activity · one kanban_comment on ${card}`
  })

  await attempt('the dry run holds back what "Cards at once" does not allow, and says so', async () => {
    // Three steps that could all run together, and a limit of one: a start makes one card and the dry run says
    // which two wait (MASTER_ROADMAP M102-5; tests/test_cards_at_once.py proves the start itself).
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const plan = { nodes: ['a', 'b', 'c'].map((id) => ({ id, type: 'task', title: `Part ${id.toUpperCase()}`, assignee: 'runa' }))
      .concat([{ id: 'end', type: 'terminal', title: 'Done' }]),
      edges: ['a', 'b', 'c'].map((id) => ({ source: id, target: 'end' })) }
    const defined = await rpc('define_workflow', { key: 'cards-at-once', title: 'Three parts', graph: plan, confirmed: true })
    if (!defined?.ok) throw new Error(`define: ${JSON.stringify(defined).slice(0, 200)}`)
    const wid = defined.workflow_id
    const limited = await rpc('policy_set', { workflow_id: wid, mode: 'assisted', limits: { max_parallel_tasks: 1 }, confirmed: true })
    if (!limited?.ok) throw new Error(`policy: ${JSON.stringify(limited).slice(0, 200)}`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(hasOption(wid), 10000)
    await chooseWorkflow(wid)
    await page.click(byText('button', 'Probelauf'))
    await page.click(byText('button', 'Probelauf anzeigen'))
    await page.waitFor(`!!document.querySelector('[data-dry-held]')`, 10000)
    const held = await page.js(`document.querySelector('[data-dry-held]').textContent`)
    if (!held.includes('Karten gleichzeitig (1)') || !held.includes('Part B') || !held.includes('Part C') || held.includes('Part A'))
      throw new Error(`held line: ${held}`)
    await page.shot('dry-run-held-de.png')
    await chooseWorkflow(seeded.workflow_id)
    return held.replace(/\s+/g, ' ').slice(0, 140)
  })

  await attempt('the timeline draws what ran (measured, up to now) and the next action points at one thing to do', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`!!document.querySelector('[data-timeline] [data-lane="Research"]')`, 10000)
    const lanes = await page.js(`[...document.querySelectorAll('[data-timeline] [data-lane]')].map((l) => [l.dataset.lane, !!l.querySelector('span[title]')])`)
    const research = lanes.find(([name]) => name === 'Research')
    if (!research || !research[1]) throw new Error(`the finished Research phase has no bar: ${JSON.stringify(lanes)}`)
    const review = lanes.find(([name]) => name === 'Review')
    if (review && review[1]) throw new Error('a phase that never started has a bar — that would be a forecast')
    const next = await page.js(`document.querySelector('[data-next-action]').innerText`)
    if (!/Läuft:|Kann starten:|Antworten:|Gerade braucht nichts/.test(next)) throw new Error(`next action: ${next}`)
    await page.shot('timeline-next-de.png')
    return `lanes ${lanes.map(([n, bar]) => `${n}${bar ? '▮' : '·'}`).join(' ')} · next: ${next.replace(/\s+/g, ' ').slice(0, 90)}`
  })

  await attempt('the header reads like the mockup: project · plan, its state in words, the mode, an attention pill', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    // The seed's plan carries its project's name; the title says it once, not "Release notes 0.5 · Release notes 0.5".
    await page.waitFor(`document.querySelector('[data-head-title]')?.textContent.trim() === 'Release notes 0.5'`, 10000)
    const crumb = await page.js(`document.querySelector('[data-head-crumb]').textContent`)
    if (!crumb.includes('Release notes 0.5 / Orchestrator')) throw new Error(`crumb: ${crumb}`)
    const state = await page.js(`document.querySelector('[data-head-lifecycle]').textContent`)
    if (!['läuft', 'wartet', 'blockiert', 'wartet auf Abnahme'].includes(state.trim())) throw new Error(`lifecycle: ${state}`)
    // An open item puts the pill up; the pill opens the list.
    await fetch(`${base}/__attention`, { method: 'POST', body: JSON.stringify({ node_id: 'review', cause_class: 'needs_input',
      problem: 'Which tone should the notes have?' }) })
    await page.waitFor(`!!document.querySelector('[data-head-attention]')`, 15000)
    const pill = await page.js(`document.querySelector('[data-head-attention]').textContent`)
    await page.shot('header-mockup-de.png')
    await page.click(`document.querySelector('[data-head-attention]')`)
    await page.waitFor(hasText('Which tone should the notes have?'), 10000)
    // § 12: the item says which steps wait on it and what follows the answer.
    await page.waitFor(hasText('wartet darauf') + ' && ' + hasText('Review the notes') + ' && ' + hasText('deine Antwort geht als Kommentar'), 10000)
    return `${crumb.trim()} · ${state.trim()} · pill "${pill.trim()}" opens Needs Attention; the item names the waiting step and what follows`
  })

  await attempt('the end of a plan: a person says the result needs changes, then accepts it, completes it, and reads the report', async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const plan = { nodes: [{ id: 'doc', type: 'task', title: 'Write the changelog', assignee: 'runa', acceptance: ['lists every fix'] },
      { id: 'end', type: 'terminal', title: 'Done' }], edges: [{ source: 'doc', target: 'end' }] }
    const defined = await rpc('define_workflow', { key: 'verdict-plan', title: 'Changelog plan', graph: plan, confirmed: true })
    if (!defined?.ok) throw new Error(`define: ${JSON.stringify(defined).slice(0, 200)}`)
    const wid = defined.workflow_id
    const created = await rpc('create_tasks', { workflow_id: wid, node_ids: ['doc'], assignees: { doc: 'runa' }, confirmed: true })
    const card = created?.effect?.created?.[0]?.task_id ?? created?.created?.[0]?.task_id
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'running' }) })
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'done' }) })
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(wid)
    await page.waitFor(`document.querySelector('[data-head-title]')?.textContent.includes('Changelog plan')`, 10000)
    await page.click(byText('button', 'Abschließen'))
    await page.waitFor(`!!document.querySelector('[data-acceptance-control]')`, 10000)
    // First: changes needed, with a note.
    await page.click(`[...document.querySelectorAll('[data-acceptance-control] button')].find((b) => b.textContent.trim() === 'Änderungen nötig')`)
    await page.js(`(() => { const el = document.querySelector('[data-acceptance-control] textarea');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'The 0.5.21 fixes are missing.');
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await confirmVia('/^Urteil speichern$/')
    await page.waitFor(`document.querySelector('[data-verdict-now]')?.textContent.includes('The 0.5.21 fixes are missing.')`, 10000)
    // Then: the fixed result is accepted.
    await page.click(`[...document.querySelectorAll('[data-acceptance-control] button')].find((b) => b.textContent.trim() === ${JSON.stringify('Antwort ausblenden')})`)
    await page.waitFor(`!!document.querySelector('[data-acceptance-control] [data-confirm-control] button')`, 10000)
    await page.click(`[...document.querySelectorAll('[data-acceptance-control] button')].find((b) => b.textContent.trim() === 'Abnehmen')`)
    await confirmVia('/^Urteil speichern$/')
    await page.waitFor(`/Von .* für Revision 1 abgenommen/.test(document.querySelector('[data-verdict-now]')?.textContent ?? '')`, 10000)
    await confirmVia('/^Plan abschließen$/')
    await page.waitFor(`document.querySelector('[data-closing-report]')?.textContent.includes('von einer Person abgenommen')`, 15000)
    const report = await page.js(`document.querySelector('[data-closing-report]').innerText`)
    for (const want of ['Write the changelog', 'runa', 'lists every fix', '1/1']) {
      if (!report.includes(want)) throw new Error(`report lacks ${want}: ${report.replace(/\s+/g, ' ').slice(0, 300)}`)
    }
    await page.shot('closing-report-de.png')
    const detail = await (await fetch(`${base}/api/plugins/hermes-orchestrator/workflows/${wid}`)).json()
    if (detail.verdict_history.length !== 2 || detail.status !== 'completed') throw new Error(`history ${detail.verdict_history.length}, status ${detail.status}`)
    return `changes needed (with a note) → accepted → completed; the report names the step, its bot and criteria; 2 verdicts in the history`
  })

  await attempt('Autonomie: a person sets a limit; a wrong value keeps the button off; the rest of the limits stay', async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const plan = { nodes: [{ id: 'a', type: 'task', title: 'Limit me', assignee: 'runa' }, { id: 'end', type: 'terminal', title: 'Done' }],
      edges: [{ source: 'a', target: 'end' }] }
    const defined = await rpc('define_workflow', { key: 'limits-plan', title: 'Limits plan', graph: plan, confirmed: true })
    const wid = defined.workflow_id
    await rpc('policy_set', { workflow_id: wid, mode: 'manual', limits: { max_automatic_recoveries_per_workflow: 5 }, confirmed: true })
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(wid)
    await page.waitFor(`document.querySelector('[data-head-title]')?.textContent.includes('Limits plan')`, 10000)
    await page.click(byText('button', 'Autonomie'))
    await page.waitFor(`!!document.querySelector('[data-limits] input[data-limit="max_parallel_tasks"]')`, 10000)
    const setField = (key, value) => page.js(`(() => { const el = document.querySelector('[data-limits] input[data-limit="${key}"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(String(value))});
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await setField('max_parallel_tasks', 0)
    await page.waitFor(hasText('Nur ganze Zahlen innerhalb der Grenzen'), 5000)
    await setField('max_parallel_tasks', 2)
    await page.click(actionButton('/^Übernehmen$/'))
    await page.waitFor(`(document.querySelector('[role=dialog]')?.textContent ?? '').includes('Außerdem ändert sich')`, 5000)
    await confirmVia('/^Übernehmen$/')
    let limits = null
    for (let i = 0; i < 40; i += 1) {
      const status = await (await fetch(`${base}/api/plugins/hermes-orchestrator/status?workflow_id=${wid}`)).json()
      limits = status.workflows[0].policy.limits
      if (limits.max_parallel_tasks === 2) break
      await new Promise((r) => setTimeout(r, 250))
    }
    if (limits.max_parallel_tasks !== 2 || limits.max_automatic_recoveries_per_workflow !== 5) throw new Error(`limits: ${JSON.stringify(limits)}`)
    await page.shot('limits-de.png')
    return `cards at once 2 (0 refused in the pane first), recoveries per plan still 5`
  })

  await attempt('the project plan reads as phases: numbered, marked, counted, with the revision and a bar', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`!!document.querySelector('[data-plan-phases] [data-phase="Writing"]')`, 10000)
    const phases = await page.js(`[...document.querySelectorAll('[data-plan-phases] [data-phase]')].map((g) => g.dataset.phase)`)
    if (JSON.stringify(phases) !== JSON.stringify(['Research', 'Writing', 'Review'])) throw new Error(`phases: ${JSON.stringify(phases)}`)
    const text = await page.js(`document.querySelector('[data-plan-phases]').innerText`)
    for (const want of ['Revision', '1. Research', '1.1', 'Plan the notes', '2. Writing', '2.1', '2.2', '3. Review', '3.1']) {
      if (!text.includes(want)) throw new Error(`missing ${want} in: ${text.replace(/\s+/g, ' ').slice(0, 300)}`)
    }
    if (!text.includes('✓')) throw new Error('the done step carries no mark')
    await page.shot('plan-phases-de.png')
    return `phases ${phases.join(' → ')}; numbered, the done step marked ✓`
  })

  await attempt("a late answer for the workflow the person left does not overwrite the one now shown", async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const other = await rpc('define_workflow', { key: 'race-other', title: 'Race other plan', confirmed: true,
      graph: { nodes: [{ id: 'solo', type: 'task', title: 'Only step of the other plan' }, { id: 'fin', type: 'terminal', title: 'Fin' }],
        edges: [{ source: 'solo', target: 'fin' }] } })
    if (!other?.ok) throw new Error(`define: ${JSON.stringify(other).slice(0, 200)}`)
    const otherId = other.workflow_id
    const choose = (id) => pickOption('Workflow', id)
    const nodeTitles = `[...document.querySelectorAll('svg g[role="button"]')].map((g) => g.getAttribute('aria-label') || '').join(' | ')`
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(hasOption(otherId), 10000)
    await choose(otherId)
    await page.waitFor(`${nodeTitles}.includes('Only step of the other plan')`, 10000)
    // The seeded plan's detail now answers 2.5 s late: switch to it, then straight back before it answers.
    await fetch(`${base}/__delay`, { method: 'POST', body: JSON.stringify({ match: `/workflows/${seeded.workflow_id}`, ms: 2500 }) })
    try {
      await choose(seeded.workflow_id)
      await new Promise((r) => setTimeout(r, 300))
      await choose(otherId)
      await page.waitFor(`${nodeTitles}.includes('Only step of the other plan')`, 10000)
      await new Promise((r) => setTimeout(r, 3500)) // the late answer has arrived by now
      const shown = await page.js(nodeTitles)
      if (!shown.includes('Only step of the other plan') || shown.includes('Plan the')) throw new Error(`after the late answer the canvas shows: ${shown}`)
      const selected = await page.js(`${combobox('Workflow')}.dataset.value`)
      if (selected !== otherId) throw new Error(`selection moved to ${selected}`)
      await page.shot('late-answer-dropped-de.png')
    } finally {
      await fetch(`${base}/__delay`, { method: 'POST', body: JSON.stringify({ match: `/workflows/${seeded.workflow_id}` }) })
    }
    await choose(seeded.workflow_id)
    await page.waitFor(`${nodeTitles}.includes('Plan the')`, 10000)
    return `A (seeded) answered 2.5 s late after the person had gone back to B: B's plan stayed on the canvas`
  })

  await attempt('the plan flows top to bottom by default; "Richtung" turns it left to right, and that is kept', async () => {
    const pick = async () => {
      await page.goto(studio)
      await page.waitFor(hasText('Verifizierter Fortschritt'))
      await chooseWorkflow(seeded.workflow_id)
      await page.waitFor(`document.querySelectorAll('svg g[role="button"]').length >= 5`, 10000)
    }
    const box = (title) => `(() => { const g = [...document.querySelectorAll('svg g[role="button"]')].find((n) => (n.getAttribute('aria-label') || '').startsWith(${JSON.stringify(title)})); const r = g.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top) } })()`
    const turnButton = `[...document.querySelectorAll('button')].find((b) => /^Richtung [↓→]$/.test(b.textContent.trim()))`
    await pick()
    const planDown = await page.js(box('Plan the ')), featDown = await page.js(box('Write the feature section'))
    if (!(planDown.y < featDown.y)) throw new Error(`not top to bottom: plan ${JSON.stringify(planDown)}, features ${JSON.stringify(featDown)}`)
    await page.click(turnButton)
    await page.waitFor(`${turnButton}.textContent.trim() === 'Richtung →'`, 5000)
    const planRight = await page.js(box('Plan the ')), featRight = await page.js(box('Write the feature section'))
    if (!(planRight.x < featRight.x)) throw new Error(`not left to right: plan ${JSON.stringify(planRight)}, features ${JSON.stringify(featRight)}`)
    await pick()
    if (await page.js(`${turnButton}.textContent.trim()`) !== 'Richtung →') throw new Error('the direction was not kept across a reload')
    await page.click(turnButton)
    await page.waitFor(`${turnButton}.textContent.trim() === 'Richtung ↓'`, 5000)
    return `down: plan above features (${planDown.y} < ${featDown.y}); turned: plan left of features (${planRight.x} < ${featRight.x}); kept across reload; turned back`
  })

  await attempt('the canvas: a minimap only when the plan is larger than its panel, a click there moves the view, and fullscreen', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(`document.querySelector('[data-canvas-scale] svg')`)
    const scroller = `document.querySelector('[data-canvas-scale]')`
    // The seeded plan fits its panel at "fit": no minimap then.
    const fits = await page.js(`(() => { const el = ${scroller}; return el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 })()`)
    if (fits && await page.js(`!!document.querySelector('[data-minimap]')`)) throw new Error('a minimap although the whole plan is visible')
    // A tall plan (20 steps in a row, inside V5's limits), stored through the RPC door, then chosen.
    const nodes = Array.from({ length: 20 }, (_, i) => ({ id: `k${i}`, type: 'task', title: `Etappe ${i + 1}` }))
    nodes.push({ id: 'end', type: 'terminal', title: 'Ziel' })
    const edges = nodes.slice(1).map((n, i) => ({ source: nodes[i].id, target: n.id }))
    const stored = (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.define_workflow',
      params: { key: 'kartenplan', title: 'Kartenplan', graph: { nodes, edges }, confirmed: true } }) })).json()).result
    if (!stored?.ok) throw new Error(`not stored: ${JSON.stringify(stored).slice(0, 200)}`)
    await page.goto(studio)
    await page.waitFor(hasOption(stored.workflow_id), 10000)
    await chooseWorkflow(stored.workflow_id)
    await page.waitFor(`document.querySelectorAll('svg g[role="button"]').length >= 20`, 10000)
    await page.waitFor(`document.querySelector('[data-minimap]')`, 5000)
    const before = await page.js(`(() => { const el = ${scroller}; return el.scrollLeft + el.scrollTop })()`)
    await page.click(`document.querySelector('[data-minimap]')`)
    await page.waitFor(`(() => { const el = ${scroller}; return el.scrollLeft + el.scrollTop > ${before} })()`, 5000)
    const moved = await page.js(`(() => { const el = ${scroller}; return { left: el.scrollLeft, width: el.scrollWidth - el.clientWidth, top: el.scrollTop, height: el.scrollHeight - el.clientHeight } })()`)
    await page.shot('canvas-minimap-de.png')

    await page.click(byText('button', 'Vollbild'))
    await page.waitFor(`document.fullscreenElement !== null && !!document.fullscreenElement.querySelector('[data-canvas-scale] svg')`, 5000)
    const fullHeight = await page.js(`Math.round(document.fullscreenElement.getBoundingClientRect().height)`)
    await page.shot('canvas-fullscreen-de.png')
    await page.click(byText('button', 'Vollbild beenden'))
    await page.waitFor(`document.fullscreenElement === null`, 5000)
    return `no minimap while the plan fits; a 21-node plan -> minimap; a click scrolled to ${moved.left}/${moved.width} px across, ${moved.top}/${moved.height} px down; `
      + `fullscreen ${fullHeight} px tall, left again`
  })

  await attempt('re-planning is visible: the revision button lists why, what changed, and the card it touches', async () => {
    const head = await (await fetch(`${base}/api/plugins/hermes-orchestrator/workflows/${seeded.workflow_id}`)).json()
    const graph = JSON.parse(JSON.stringify(head.head_graph))
    graph.nodes.find((n) => n.id === 'plan').title = 'Plan the release notes'
    const stored = (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.define_workflow',
      params: { key: 'release-notes-0.5', graph, note: 'Planungsschritt präziser benannt', confirmed: true } }) })).json()).result
    if (!stored?.ok || stored.revision !== 2) throw new Error(`revision 2 not stored: ${JSON.stringify(stored).slice(0, 200)}`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Rev. 2 ▾')`, 10000)
    await page.click(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Rev. 2 ▾')`)
    await page.waitFor(`document.querySelector('[data-revisions] [data-revision="2"]')`, 10000)
    const text = await page.js(`document.querySelector('[data-revisions] [data-revision="2"]').textContent`)
    for (const want of ['Planungsschritt präziser benannt', 'geändert: Plan the release notes (title)', 'plan → ']) {
      if (!text.includes(want)) throw new Error(`revision 2 lacks "${want}": ${text.slice(0, 300)}`)
    }
    const first = await page.js(`document.querySelector('[data-revisions] [data-revision="1"]').textContent`)
    if (!first.includes('Die erste Revision')) throw new Error(`revision 1: ${first.slice(0, 200)}`)
    await page.shot('canvas-revisions-de.png')
    return 'revision 2 with its reason, the changed title, and its impact on the finished card; revision 1 marked as the first'
  })

  await attempt('replay: the scrubber walks what the hooks AND the board recorded, and nothing runs again', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`document.querySelectorAll('svg g[role="button"]').length >= 5`, 10000)
    const before = (await (await fetch(`${base}/api/plugins/hermes-orchestrator/status`)).json()).event_cursor
    await page.click(byText('button', 'Verlauf'))
    await page.waitFor(`document.querySelector('[data-replay-step]')`, 10000)
    const nodeLabel = (title) => `([...document.querySelectorAll('svg g[role="button"]')].find((g) => (g.getAttribute('aria-label') || '').startsWith(${JSON.stringify(title)})) || {}).getAttribute?.('aria-label') || ''`
    const last = await page.js(`document.querySelector('[data-replay-step]').textContent`)
    const m = /Schritt (\d+) von (\d+)/.exec(last)
    if (!m || m[1] !== m[2]) throw new Error(`not at the last step: ${last}`)
    const planEnd = await page.js(nodeLabel('Plan the release notes'))
    const featuresEnd = await page.js(nodeLabel('Write the feature section'))
    // "features" was finished on the board with no hook firing (an earlier check, like the dispatcher in another
    // profile): our log alone ends at "running"; the board's record of the attempt makes the last step "done".
    if (!/done/.test(planEnd) || !/done/.test(featuresEnd)) throw new Error(`last step: ${planEnd} | ${featuresEnd}`)
    if (!/board\.attempt\.ended → features: done/.test(last)) throw new Error(`the last step is not the board's: ${last}`)
    await page.shot('canvas-replay-de.png')
    // Back to the first step: the feature node had no state yet.
    await page.js(`(() => { const r = document.querySelector('input[type=range][aria-label="Position im Verlauf des Plans"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, '0');
      r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await page.waitFor(`/Schritt 1 von/.test(document.querySelector('[data-replay-step]').textContent)`, 5000)
    const featuresStart = await page.js(nodeLabel('Write the feature section'))
    if (/running|done|ready/.test(featuresStart)) throw new Error(`step 1 already has a feature state: ${featuresStart}`)
    const after = (await (await fetch(`${base}/api/plugins/hermes-orchestrator/status`)).json()).event_cursor
    if (typeof before !== 'number' || after !== before) throw new Error(`the replay wrote events: cursor ${before} -> ${after}`)
    await page.click(byText('button', 'Live-Ansicht'))
    return `${m[2]} steps from the hooks' events and the board's attempts; last: "${last.replace(/^Schritt \d+ von \d+ · /, '')}" (only the board saw it); step 1: features without a state; `
      + `event cursor ${before} -> ${after} (a replay writes nothing)`
  })

  await attempt('first run: on a fresh install the canvas place shows the first steps, and the next one is a real button', async () => {
    // A second server with nothing in it: what a person sees right after installing.
    const freshPort = Number(new URL(base).port) + 1
    const { child: fresh } = await startServer(freshPort, 'empty')
    try {
      await page.goto(`http://127.0.0.1:${freshPort}/?locale=de&theme=dark`)
      await page.waitFor(`document.querySelector('[data-first-steps]')`, 15000)
      await page.waitFor(`document.querySelector('[data-step="agents"]').dataset.state !== 'unknown' && document.querySelector('[data-step="board"]').dataset.state !== 'unknown'`, 10000)
      const states = await page.js(`Object.fromEntries([...document.querySelectorAll('[data-first-steps] [data-step]')].map((e) => [e.dataset.step, e.dataset.state]))`)
      for (const [key, want] of [['backend', 'done'], ['board', 'done'], ['agents', 'done'], ['project', 'open'], ['plan', 'open']]) {
        if (states[key] !== want) throw new Error(`${key}: ${states[key]} (all: ${JSON.stringify(states)})`)
      }
      const next = await page.js(`(() => { const row = [...document.querySelectorAll('[data-first-steps] [data-step]')].find((e) => e.textContent.includes('Dein erstes Projekt')); return row && row.querySelector('button') && row.querySelector('button').textContent })()`)
      if (next !== 'Projekt anlegen') throw new Error(`the project step's button: ${next}`)
      await page.shot('first-steps-de.png')
      await page.click(byText('button', 'Projekt anlegen'))
      await page.waitFor(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.getAttribute('aria-selected') === 'true' || b.dataset.state === 'active')?.textContent.trim().startsWith('Projekte')`, 5000)
      return `fresh install: ${Object.entries(states).map(([k, v]) => `${k} ${v}`).join(', ')}; "Projekt anlegen" opened the Projects tab`
    } finally {
      // Back to the seeded server before the empty one stops, so no later check inherits its requests.
      await page.goto(studio)
      await page.waitFor(hasText('Verifizierter Fortschritt'), 10000).catch(() => undefined)
      fresh.kill()
    }
  })

  await attempt('no project left: the Workflow tab is empty and says so; the deleted project\'s plan waits in the expert view', async () => {
    // Noa3's case: every project deleted, its plan kept (project_delete only decouples it).
    const freshPort = Number(new URL(base).port) + 2
    const freshBase = `http://127.0.0.1:${freshPort}`
    const { child: fresh } = await startServer(freshPort, 'empty')
    const rpcF = async (method, params) => (await (await fetch(`${freshBase}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const viewKey = 'hermes.plugin.hermes-orchestrator.view'
    try {
      const project = await rpcF('project_create', { name: 'Wegwerf', goal: 'Etwas bauen', confirmed: true })
      const pid = project?.effect?.project_id
      if (!pid) throw new Error(`project: ${JSON.stringify(project).slice(0, 200)}`)
      const graph = { nodes: [{ id: 'a', type: 'task', title: 'Live smoke task' }, { id: 'end', type: 'terminal', title: 'Done' }],
        edges: [{ source: 'a', target: 'end' }] }
      const plan = await rpcF('define_workflow', { key: 'live-smoke', title: 'Live smoke task', graph, project_id: pid, confirmed: true })
      if (!plan?.ok) throw new Error(`plan: ${JSON.stringify(plan).slice(0, 200)}`)
      const gone = await rpcF('project_delete', { project_id: pid, intent: 'delete', confirmed: true })
      if (!gone?.ok) throw new Error(`delete: ${JSON.stringify(gone).slice(0, 200)}`)
      // The view is kept per origin: the fresh server's page starts in the simple view a new user gets.
      await page.goto(`${freshBase}/?locale=de&theme=dark`)
      await page.js(`localStorage.setItem(${JSON.stringify(viewKey)}, JSON.stringify('simple'))`)
      await page.goto(`${freshBase}/?locale=de&theme=dark`)
      await page.waitFor(`document.querySelector('[data-no-plan="no-project"]')`, 15000)
      const look = await page.js(`(() => ({
        text: document.querySelector('[data-no-workflow]').textContent,
        canvas: document.querySelectorAll('svg g[role="button"]').length,
        metrics: document.body.innerText.includes('Verifizierter Fortschritt'),
        actions: [...document.querySelectorAll('button')].some((b) => ['Pausieren', 'Abschließen', 'Autonomie'].includes(b.textContent.trim())),
        chooser: !!document.querySelector('[role=combobox][aria-label="Workflow"]'),
      }))()`)
      for (const want of ['Noch kein Projekt', 'Pläne ohne Projekt: 1', 'Neues Projekt']) {
        if (!look.text.includes(want)) throw new Error(`missing "${want}" in: ${look.text.slice(0, 300)}`)
      }
      if (look.canvas || look.metrics || look.actions || look.chooser) throw new Error(`an old plan still shows: ${JSON.stringify({ ...look, text: undefined })}`)
      // The first steps agree: the kept plan is no plan for a project.
      const planStep = await page.js(`document.querySelector('[data-first-steps] [data-step="plan"]')?.dataset.state`)
      if (planStep !== 'open') throw new Error(`first steps say the plan step is ${planStep}`)
      await page.shot('no-project-de.png')
      // The button leads to the one step that fills the page.
      await page.click(`[...document.querySelectorAll('[data-no-plan] button')].find((b) => b.textContent.trim() === 'Neues Projekt')`)
      await page.waitFor(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.getAttribute('aria-selected') === 'true' || b.dataset.state === 'active')?.textContent.trim().startsWith('Projekte')`, 5000)
      // The expert view still offers the kept plan.
      await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === 'Workflow')`)
      await page.click(`[...document.querySelectorAll('[data-view-toggle] button, [data-view-toggle] [role="radio"]')].find((b) => b.textContent.trim() === 'Experte')`)
      await page.waitFor(`(document.querySelector('[data-head-title]')?.textContent ?? '').includes('Live smoke task')`, 10000)
      return 'simple: "Noch kein Projekt", "Pläne ohne Projekt: 1", no canvas, metrics, actions or plan chooser; "Neues Projekt" opens Projects; Experte shows the kept plan'
    } finally {
      await page.goto(studio)
      await page.waitFor(hasText('Verifizierter Fortschritt'), 10000).catch(() => undefined)
      fresh.kill()
    }
  })

  await attempt('templates: a plan saved as a template starts a new workflow, a built-in one fills the form, your own can go', async () => {
    const field = (label) => `[...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith(${JSON.stringify(label)}))?.querySelector('input, textarea')`
    const type = (label, text) => page.js(`(() => { const el = ${field(label)}; const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    const pick = (text) => pickText('Mit einer Vorlage beginnen', text)
    const templates = async () => (await (await fetch(`${base}/api/plugins/hermes-orchestrator/templates`)).json()).templates
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await chooseWorkflow(seeded.workflow_id)
    // Save the seeded plan as a template.
    await page.click(byText('button', 'Als Vorlage'))
    await page.waitFor(`!!(${field('Name der Vorlage')})`)
    await type('Name der Vorlage', 'Notizen-Ablauf')
    await confirmVia('/^Vorlage speichern$/')
    await page.waitFor(hasText('saved template'), 10000)
    const own = (await templates()).filter((x) => !x.builtin)
    if (own.length !== 1 || own[0].name !== 'Notizen-Ablauf') throw new Error(`own templates: ${JSON.stringify(own.map((x) => x.name))}`)
    // A new workflow from it: the form is filled, nothing is stored until it is sent.
    await page.click(byText('button', 'Neuer Workflow'))
    await page.waitFor(`!!${combobox('Mit einer Vorlage beginnen')}`)
    await page.waitFor(`[...document.querySelectorAll('[role=option]')].some((o) => o.textContent.trim() === 'Bug fix (eingebaut)')`, 5000)
    await pick('Bug fix (eingebaut)')
    if (!(await page.js(`${field('Plan als JSON')}.value.includes('Reproduce the bug')`))) throw new Error('the built-in template did not fill the graph')
    await pick('Notizen-Ablauf')
    if (!(await page.js(`${field('Plan als JSON')}.value.includes('Plan the release notes')`))) throw new Error('the own template did not fill the graph')
    const key = await page.js(`${field('Schlüssel')}.value`)
    if (key !== 'notizen-ablauf') throw new Error(`the key did not follow the chosen template: ${key}`)
    await page.shot('templates-new-workflow-de.png')
    await confirmVia('/^Plan speichern$/')
    await page.waitFor(hasText('stored revision 1'), 10000)
    const status = await (await fetch(`${base}/api/plugins/hermes-orchestrator/status`)).json()
    const made = status.workflows.find((w) => w.key === key)
    if (!made) throw new Error(`no workflow with key ${key}`)
    // Delete the own template again.
    await pick('Notizen-Ablauf')
    await page.click(byText('button', 'Diese Vorlage löschen'))
    await confirmVia('/^Löschen$/')
    await page.waitFor(hasText('deleted template'), 10000)
    if ((await templates()).some((x) => !x.builtin)) throw new Error('the template is still listed after deleting it')
    return `saved "Notizen-Ablauf" -> a new workflow "${key}" from it (built-in "Bug fix" filled the form too) -> deleted again`
  })

  // --- performance (REQUIREMENTS 38.25): measured in the browser, against budgets ------------------------------
  await attempt('a plan at the size limit (57 nodes) is drawn within 1.5 s and stays readable', async () => {
    // The largest plan the Validator admits (V5: 60 nodes, depth 24, fan-out 4), stored through the RPC door.
    const nodes = [{ id: 's', type: 'task', title: 'Start' }]
    const edges = [0, 1, 2, 3].map((i) => ({ source: 's', target: `b0_${i}` }))
    for (let wave = 0; wave < 11; wave += 1) {
      for (let i = 0; i < 4; i += 1) nodes.push({ id: `b${wave}_${i}`, type: 'task', title: `Schritt ${wave}.${i}` })
      nodes.push({ id: `c${wave}`, type: 'task', title: `Abschluss ${wave}` })
      for (let i = 0; i < 4; i += 1) edges.push({ source: `b${wave}_${i}`, target: `c${wave}` })
      if (wave < 10) for (let i = 0; i < 4; i += 1) edges.push({ source: `c${wave}`, target: `b${wave + 1}_${i}` })
      else edges.push({ source: 'c10', target: 'end' })
    }
    nodes.push({ id: 'end', type: 'terminal', title: 'Fertig' })
    const stored = await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.define_workflow',
      params: { key: 'grenzplan', title: 'Grenzplan', graph: { nodes, edges }, confirmed: true } }) })).json()
    if (!stored.result?.ok) throw new Error(`not stored: ${JSON.stringify(stored.result).slice(0, 300)}`)
    const id = stored.result.workflow_id
    await page.goto(studio)
    await page.waitFor(hasOption(id), 10000)
    const started = Date.now()
    await chooseWorkflow(id)
    await page.waitFor(`document.querySelectorAll('svg g[role="button"]').length >= 57`, 10000)
    const drawnMs = Date.now() - started
    // The zoom group's pressed button (Einpassen · N %); the Graph/Liste toggle before it has aria-pressed too.
    const scale = await page.js(`(document.querySelector('[role="group"][aria-label="Größe der Zeichenfläche"] [aria-pressed]') || {}).textContent || ''`)
    await page.shot('studio-limit-plan-de.png')
    await page.call('Performance.enable')
    const metrics = (await page.call('Performance.getMetrics')).metrics
    const heapMb = Math.round((metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0) / 1e6)
    if (drawnMs > 1500) throw new Error(`57 nodes took ${drawnMs} ms to draw (budget 1500)`)
    if (!/(8\d|9\d|1\d\d) %/.test(scale)) throw new Error(`fit dropped below the readable floor: ${scale}`)
    if (heapMb > 150) throw new Error(`${heapMb} MB JS heap with the limit plan drawn (budget 150)`)
    return `57 nodes drawn ${drawnMs} ms after choosing the plan · ${scale.trim()} · JS heap ${heapMb} MB (whole page)`
  })

  await attempt('idle: what the pane reads per minute — on a tab with nothing running, and beside a running card', async () => {
    const count = () => page.js('window.__harness.calls.length')
    const perMinute = async (seconds) => {
      const before = await count()
      await new Promise((r) => setTimeout(r, seconds * 1000))
      return Math.round(((await count()) - before) * (60 / seconds))
    }
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.click(`[...document.querySelectorAll('[role="tab"], button')].find((b) => b.textContent.trim().startsWith('Projekte'))`)
    const quiet = await perMinute(20)
    // A card running again (an earlier check finished it): a second attempt, as Hermes' dispatcher would start it.
    const restarted = await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: seeded.cards[1], status: 'running' }) })
    if (!restarted.ok) throw new Error('the card could not be started again')
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === 'Workflow')`)
    // The seeded plan with its running card (the limit plan above is the newest, so it is the default now).
    await chooseWorkflow(seeded.workflow_id)
    await page.waitFor(`[...document.querySelectorAll('svg g[role="button"]')].some((g) => (g.getAttribute('aria-label') || '').startsWith('Write the feature section'))`, 10000)
    await page.click(`[...document.querySelectorAll('svg g[role="button"]')].find((g) => (g.getAttribute('aria-label') || '').startsWith('Write the feature section'))`)
    await page.waitFor(`document.querySelector('[data-worker-trail]') !== null`, 15000)
    const busy = await perMinute(20)
    // Leave the board as the later checks expect it.
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: seeded.cards[1], status: 'done' }) })
    if (quiet > 30) throw new Error(`${quiet} reads/min with nothing running (budget 30)`)
    if (busy > 120) throw new Error(`${busy} reads/min beside a running card (budget 120)`)
    return `nothing running: ${quiet} reads/min · a running card selected in the studio: ${busy} reads/min`
  })

  await attempt('the side columns resize by drag, keep their width across a reload, and reset on double-click', async () => {
    const width = (side) => page.js(`document.querySelector('[data-splitter="${side}"]').parentElement.getBoundingClientRect().width`)
    const before = await width('left')
    await page.drag(`document.querySelector('[data-splitter="left"]')`, 120)
    await new Promise((r) => setTimeout(r, 150))
    const after = await width('left')
    if (Math.abs(after - before - 120) > 4) throw new Error(`left column ${before} → ${after}, wanted +120`)
    const stored = await page.js(`localStorage.getItem('hermes.plugin.hermes-orchestrator.studioSides')`)
    if (!stored) throw new Error('the width was not stored')
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    const reloaded = await width('left')
    if (Math.abs(reloaded - after) > 2) throw new Error(`after reload ${reloaded}, before ${after}`)
    await page.shot('studio-resized-de.png')
    await page.dblclick(`document.querySelector('[data-splitter="left"]')`)
    await new Promise((r) => setTimeout(r, 150))
    const reset = await width('left')
    if (Math.abs(reset - before) > 2) throw new Error(`reset to ${reset}, automatic was ${before}`)
    if (await page.js(`localStorage.getItem('hermes.plugin.hermes-orchestrator.studioSides')`) !== null) throw new Error('reset kept the stored width')
    return `left ${Math.round(before)} → ${Math.round(after)} px, kept across reload, reset to ${Math.round(reset)}`
  })
  await attempt('a new Needs Attention item becomes one native notification — old ones never do', async () => {
    await page.goto(`${studio}&watch=fast`)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    // The first read only sets the mark: nothing is announced for what was already there.
    await page.waitFor(`Object.keys(localStorage).some((k) => k.startsWith('hermes.plugin.hermes-orchestrator.attentionMark:'))`, 15000)
    const before = await page.js(`window.__harness.calls.filter((c) => c.method === 'notify').length`)
    if (before !== 0) throw new Error(`notified ${before}× before anything new happened`)
    const raised = await (await fetch(`${base}/__attention`, { method: 'POST', body: JSON.stringify({ problem: 'Welches Dateiformat soll der Bericht haben?' }) })).json()
    await page.waitFor(`window.__harness.calls.some((c) => c.method === 'notify')`, 15000)
    await new Promise((r) => setTimeout(r, 4000)) // two more reads: still one notification
    const sent = await page.js(`window.__harness.calls.filter((c) => c.method === 'notify').map((c) => c.params)`)
    if (sent.length !== 1) throw new Error(`notifications: ${JSON.stringify(sent)}`)
    if (sent[0].title !== 'Der Orchestrator braucht dich' || !String(sent[0].body).includes('Welches Dateiformat')
        || sent[0].activate !== '/hermes-orchestrator') throw new Error(`notification: ${JSON.stringify(sent[0])}`)
    return `item #${raised.id} → "${sent[0].title}: ${sent[0].body}"`
  })

  await attempt('quiet hours: nothing is announced inside the window, and everything once it ends', async () => {
    const set = async (value) => (await (await fetch(`${base}/rpc`, { method: 'POST', body: JSON.stringify({
      method: 'plugin.hermes-orchestrator.settings_set',
      params: value === null ? { key: 'quiet_hours', reset: true, confirmed: true } : { key: 'quiet_hours', value, confirmed: true } }) })).json()).result
    // A window around the browser's own "now", so the check does not depend on when it runs.
    const window = await page.js(`(() => { const pad = (n) => String(n).padStart(2, '0'); const at = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
      return at(new Date(Date.now() - 3600e3)) + '-' + at(new Date(Date.now() + 3600e3)) })()`)
    const stored = await set(window)
    if (!stored?.ok) throw new Error(`quiet hours not stored: ${JSON.stringify(stored).slice(0, 200)}`)
    await page.goto(`${studio}&watch=fast`)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(`Object.keys(localStorage).some((k) => k.startsWith('hermes.plugin.hermes-orchestrator.attentionMark:'))`, 15000)
    // Two NEW questions (open_attention folds a repeat of the same cause on the same step into its open item).
    const raised = []
    for (const [cause_class, problem] of [['quiet_check_one', 'Ruhezeit-Frage eins'], ['quiet_check_two', 'Ruhezeit-Frage zwei']]) {
      const r = await (await fetch(`${base}/__attention`, { method: 'POST', body: JSON.stringify({ cause_class, problem }) })).json()
      if (!r.ok || r.existed) throw new Error(`no new item for ${cause_class}: ${JSON.stringify(r)}`)
      raised.push(r.id)
    }
    await new Promise((r) => setTimeout(r, 6000)) // several reads inside the window
    const during = await page.js(`window.__harness.calls.filter((c) => c.method === 'notify').length`)
    if (during !== 0) throw new Error(`notified ${during}× inside quiet hours ${window}`)
    const off = await set(null)
    if (!off?.ok) throw new Error(`reset: ${JSON.stringify(off).slice(0, 200)}`)
    // The window is re-read after (scaled) ten minutes; then both questions come as one notification.
    try {
      await page.waitFor(`window.__harness.calls.some((c) => c.method === 'notify')`, 40000)
    } catch (error) {
      const reads = await page.js(`window.__harness.calls.slice(-12).map((c) => c.method + ' ' + (c.params?.path ?? ''))`)
      const mark = await page.js(`Object.entries(localStorage).filter(([k]) => k.includes('attentionMark')).map(([k, v]) => k + '=' + v)`)
      const now = (await (await fetch(`${base}/api/plugins/hermes-orchestrator/settings`)).json()).settings?.find((x) => x.key === 'quiet_hours')
      const open = (await (await fetch(`${base}/api/plugins/hermes-orchestrator/attention?state=open&limit=20`)).json()).items?.map((i) => i.id)
      throw new Error(`no notification after the window: open ${JSON.stringify(open)}; mark ${JSON.stringify(mark)}; quiet_hours ${JSON.stringify(now?.value)}; last ${JSON.stringify(reads.slice(-3))}`)
    }
    await new Promise((r) => setTimeout(r, 3000))
    const sent = await page.js(`window.__harness.calls.filter((c) => c.method === 'notify').map((c) => c.params)`)
    if (sent.length !== 1 || sent[0].title !== 'Der Orchestrator braucht dich (2 neue Punkte)') throw new Error(`after: ${JSON.stringify(sent)}`)
    return `quiet ${window}: new items #${raised.join(', #')}, no notification; after the window: one, "${sent[0].title}"`
  })

  await attempt('Needs Attention ▸ a worker asks: shown at once in the header and the next action, answered in one click, the card goes on', async () => {
    // M102-13: a real worker blocked as needs_input and the pane said "nothing needs you". Its own plan, no advisor run.
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    const plan = { nodes: [{ id: 'pick', type: 'task', title: 'Farbe wählen', assignee: 'runa' },
      { id: 'end', type: 'terminal', title: 'Done' }], edges: [{ source: 'pick', target: 'end' }] }
    const defined = await rpc('define_workflow', { key: 'worker-question', title: 'Frage-Plan', graph: plan, confirmed: true })
    if (!defined?.ok) throw new Error(`define: ${JSON.stringify(defined).slice(0, 200)}`)
    const wid = defined.workflow_id
    const created = await rpc('create_tasks', { workflow_id: wid, node_ids: ['pick'], assignees: { pick: 'runa' }, confirmed: true })
    const card = created?.effect?.created?.[0]?.task_id ?? created?.created?.[0]?.task_id
    if (!card) throw new Error(`create: ${JSON.stringify(created).slice(0, 240)}`)
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'running' }) })
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'blocked',
      block_kind: 'needs_input', reason: 'Welche Farbe?' }) })
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(hasOption(wid), 10000)
    await chooseWorkflow(wid)
    await page.waitFor(`!!document.querySelector('[data-head-attention]')`, 10000)
    const pill = await page.js(`document.querySelector('[data-head-attention]').textContent`)
    await page.waitFor(`(document.querySelector('[data-next-action]')?.textContent ?? '').includes('Farbe wählen')`, 10000)
    const next = await page.js(`document.querySelector('[data-next-action]').textContent`)
    if (!/fragt dich/.test(next)) throw new Error(`next action: ${next}`)
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Needs Attention'))`)
    await page.waitFor(`!!document.querySelector('[data-worker-question]')`, 10000)
    const shown = await page.js(`document.querySelector('[data-worker-question]').textContent`)
    if (!shown.includes('Welche Farbe?') || !shown.includes('Farbe wählen')) throw new Error(`question card: ${shown.slice(0, 200)}`)
    await page.js(`(() => { const el = document.querySelector('[data-worker-question] textarea');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'Türkis.');
      el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await page.shot('attention-question-de.png')
    await confirmVia('/^Antwort senden$/')
    let state = null
    for (let i = 0; i < 40; i += 1) {
      state = await (await fetch(`${base}/__state`)).json()
      if (state.board.some((t) => t.id === card && t.status === 'ready')) break
      await new Promise((r) => setTimeout(r, 250))
    }
    const comments = state.board_calls.filter((c) => c.tool === 'kanban_comment' && c.args.task_id === card && String(c.args.body).startsWith('Türkis.'))
    const unblocks = state.board_calls.filter((c) => c.tool === 'kanban_unblock' && c.args.task_id === card)
    const now = state.board.find((t) => t.id === card)
    if (comments.length !== 1 || unblocks.length !== 1 || now.status !== 'ready')
      throw new Error(`comment ${comments.length}, unblock ${unblocks.length}, card ${now.status}`)
    const after = await (await fetch(`${base}/api/plugins/hermes-orchestrator/attention?state=open&workflow_id=${wid}`)).json()
    if ((after.questions ?? []).length !== 0) throw new Error(`still asked: ${JSON.stringify(after.questions)}`)
    await chooseWorkflow(seeded.workflow_id)
    return `pill "${pill.trim()}" · next "${next.replace(/\s+/g, ' ').slice(0, 60)}" · one comment + one unblock, card ${now.status}`
  })

  await attempt('Needs Attention ▸ a step Hermes parked is tried again: one confirmed click, counted, the item resolved', async () => {
    const card = seeded.cards[1]
    // Hermes' failure breaker parks the card (blocked, no block kind), and the advisor's failed-attempt item is open.
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'blocked' }) })
    const raised = await (await fetch(`${base}/__attention`, { method: 'POST', body: JSON.stringify({
      node_id: 'features', kanban_task_id: card, cause_class: 'failed_attempt', problem: 'An attempt at this node ended in failure.' }) })).json()
    if (!raised.ok || raised.existed) throw new Error(`no new item: ${JSON.stringify(raised)}`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    // Needs Attention lists the selected plan's items; an earlier check left another plan selected.
    await chooseWorkflow(seeded.workflow_id)
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Needs Attention'))`)
    await page.waitFor(`document.querySelector('[data-retry-step]')`, 10000)
    await page.shot('attention-retry-de.png')
    await confirmVia('/^Erneut versuchen$/')
    await page.waitFor(hasText('is tried again'), 10000)
    const status = await (await fetch(`${base}/api/plugins/hermes-orchestrator/attention?state=open&limit=50`)).json()
    if (status.items.some((i) => i.id === raised.id)) throw new Error(`item #${raised.id} is still open`)
    const unblocks = await page.js(`window.__harness.calls.filter((c) => c.method === 'plugin.hermes-orchestrator.retry_step').length`)
    return `card ${card} parked → one confirmed click → kanban_unblock, item #${raised.id} resolved (${unblocks} retry call)`
  })

  await attempt('Needs Attention ▸ Advisor: "Jetzt prüfen" tries a stopped step again where the plan allows it, and says so', async () => {
    const rpc = async (method, params) => (await (await fetch(`${base}/rpc`, { method: 'POST',
      body: JSON.stringify({ method: `plugin.hermes-orchestrator.${method}`, params }) })).json()).result
    // A plan whose one step may be retried once automatically, in Autonomous mode, with its card created.
    const plan = { nodes: [{ id: 'build', type: 'task', title: 'Build the thing', assignee: 'runa', max_automatic_retries: 1 },
      { id: 'end', type: 'terminal', title: 'Done' }], edges: [{ source: 'build', target: 'end' }] }
    const defined = await rpc('define_workflow', { key: 'advisor-auto', title: 'Advisor plan', graph: plan, confirmed: true })
    if (!defined?.ok) throw new Error(`define: ${JSON.stringify(defined).slice(0, 200)}`)
    const wid = defined.workflow_id
    const mode = await rpc('policy_set', { workflow_id: wid, mode: 'autonomous', confirmed: true })
    if (!mode?.ok) throw new Error(`policy: ${JSON.stringify(mode).slice(0, 200)}`)
    const created = await rpc('create_tasks', { workflow_id: wid, node_ids: ['build'], assignees: { build: 'runa' }, confirmed: true })
    const card = created?.effect?.created?.[0]?.task_id ?? created?.created?.[0]?.task_id
    if (!card) throw new Error(`create: ${JSON.stringify(created).slice(0, 240)}`)
    // Hermes' failure breaker stops the card.
    await fetch(`${base}/__board`, { method: 'POST', body: JSON.stringify({ task_id: card, status: 'blocked' }) })
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(hasOption(wid), 10000)
    await chooseWorkflow(wid)
    await page.click(`[...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim().startsWith('Needs Attention'))`)
    await page.waitFor(`!!document.querySelector('[data-advisor]')`, 10000)
    await page.click(byText('button', 'Jetzt prüfen'))
    await page.waitFor(`!!document.querySelector('[data-advisor-run]')`, 5000)
    await confirmVia('/^Jetzt prüfen$/')
    try {
      await page.waitFor(`!!document.querySelector('[data-advisor-recovery="performed"]')`, 15000)
    } catch (error) {
      await page.shot('advisor-check-fail-de.png')
      const shown = await page.js(`(document.querySelector('[data-advisor-run]')?.innerText ?? '(no run panel)') + ' || ' + (document.querySelector('[data-advisor-last]')?.innerText ?? '')`)
      const calls = (await (await fetch(`${base}/__state`)).json()).board_calls.map((c) => c.tool).join(',')
      throw new Error(`no performed recovery; the card says: ${shown.replace(/\s+/g, ' ').slice(0, 900)} · board calls: ${calls}`)
    }
    await page.shot('advisor-check-de.png')
    const line = await page.js(`document.querySelector('[data-advisor-recovery="performed"]').textContent`)
    if (!line.includes('build') || !line.includes('erneut versucht')) throw new Error(`recovery line: ${line}`)
    const state = await (await fetch(`${base}/__state`)).json()
    const unblocked = state.board_calls.filter((c) => c.tool === 'kanban_unblock' && c.args.task_id === card).length
    if (unblocked !== 1) throw new Error(`kanban_unblock calls for ${card}: ${unblocked}`)
    await page.waitFor(`document.querySelector('[data-advisor-last]')?.textContent.includes('1 Schritt(e) erneut versucht')`, 10000)
    return `card ${card} stopped → Jetzt prüfen (confirmed) → one kanban_unblock, the line says "${line.trim().slice(0, 60)}"`
  })

  // --- one orchestrator for every bot ---------------------------------------------------------------------------
  await attempt('reads go through the shared read verb, to the focused bot while none is chosen', async () => {
    const reads = await page.js(`window.__harness.calls.filter((c) => c.method === 'plugin.hermes-orchestrator.read')
      .map((c) => [c.door, c.route?.profile ?? null, c.params.path])`)
    if (reads.length === 0) throw new Error('no read went through plugin.hermes-orchestrator.read')
    // The choice card probes every bot's /health on purpose; everything else must stay on the focused bot.
    const elsewhere = reads.filter(([door, profile, path]) => path !== '/health' && (door !== 'profile' || profile !== 'alpha'))
    if (elsewhere.length) throw new Error(`reads left the focused bot: ${JSON.stringify(elsewhere.slice(0, 3))}`)
    return `${reads.length} reads, all requestProfile(alpha)`
  })
  await attempt('the plugin registers a page under Settings ▸ Plugins', async () => {
    const n = await page.js('document.documentElement.dataset.settingsPages')
    if (n !== '1') throw new Error(`settings pages registered: ${n}`)
  })
  await attempt('choosing the orchestrator continues to a new project in it, and moves every call to it', async () => {
    await page.click(byText('button', 'Einstellungen'))
    await page.waitFor(hasText('Orchestrator-Bot'))
    // One dropdown, with the bots where the backend answers (default and alpha here), each with its version.
    await page.waitFor(`[...document.querySelectorAll('[role=option]')]
      .filter((o) => o.textContent.includes('bereit · v')).length >= 2`, 15000)
    await openPick('Orchestrator-Bot')
    // Nothing chosen yet, so no "follow the chat" entry either: only bots.
    const offered = await page.js(`[...${openList}.querySelectorAll('[role=option]')].map((o) => o.dataset.value)`)
    if (offered.join(',') !== 'default,alpha') throw new Error(`offered: ${offered.join(',')}`)
    await page.shot('choice-de.png')
    await pickOption('Orchestrator-Bot', 'default')
    await page.waitFor(hasText('Orchestrator: default'))
    // The choice leads on: the app is sent to the tab, which opens on Projects with "New project" open.
    const went = await page.js(`window.__harness.calls.filter((c) => c.method === 'navigate').map((c) => c.params.path)`)
    if (went[went.length - 1] !== '/hermes-orchestrator') throw new Error(`navigate: ${JSON.stringify(went)}`)
    await page.waitFor(`[...document.querySelectorAll('[role="tab"]')].some((b) => (b.getAttribute('aria-selected') === 'true' || b.dataset.state === 'active') && b.textContent.trim().startsWith('Projekte'))`, 8000)
    await page.waitFor(`!![...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Name'))?.querySelector('input')`, 8000)
    await page.shot('choice-continues-de.png')
    await page.js('window.__harness.calls.length = 0')
    await page.click(byText('button', 'Neu laden'))
    await page.waitFor(`window.__harness.calls.some((c) => c.method === 'plugin.hermes-orchestrator.read')`)
    await new Promise((r) => setTimeout(r, 400))
    const doors = await page.js(`[...new Set(window.__harness.calls.filter((c) => c.method.startsWith('plugin.hermes-orchestrator.'))
      .map((c) => c.door + ':' + (c.route?.profile ?? 'gateway')))]`)
    if (doors.length !== 1 || doors[0] !== 'gateway:gateway') throw new Error(`calls went to ${doors.join(', ')}`)
    return 'chose default → navigate(/hermes-orchestrator), Projects with "New project" open; every plugin call via the gateway socket'
  })
  await attempt('the choice survives a restart of the app', async () => {
    await page.goto(studio)
    await page.waitFor(hasText('Orchestrator: default'))
  })
  await attempt('the Settings ▸ Plugins page renders the same choice', async () => {
    await page.goto(`${base}/?locale=en&theme=dark&view=settings`)
    await page.waitFor(`document.body.innerText.toLowerCase().includes('orchestrator bot')` + ' && ' + hasText('The orchestrator is “default”.'))
    await page.waitFor(`(${combobox('Orchestrator bot')}?.textContent ?? '').trim() === 'default'`, 10000)
    await page.shot('settings-page-en.png')
    const issues = page.takeIssues()
    if (issues.length) throw new Error(issues.join(' | '))
  })
  await attempt('moving the orchestrator to another bot asks first: the projects stay where they are; Cancel keeps it', async () => {
    await page.waitFor(hasOption('alpha'), 10000)
    await pickOption('Orchestrator bot', 'alpha')
    await page.waitFor(dialogButton('/^Cancel$/'), 5000)
    const said = await page.js(`document.querySelector('[role=dialog]').textContent`)
    if (!said.includes('Use “alpha” as the orchestrator?') || !said.includes('The projects and plans in “default” stay there')) {
      throw new Error(`the window says: ${said.slice(0, 240)}`)
    }
    await page.shot('choice-move-confirm-en.png')
    await page.click(dialogButton('/^Cancel$/'))
    await page.waitFor(`!document.querySelector('[role=dialog]')`, 5000)
    const kept = await page.js(`localStorage.getItem('hermes.plugin.hermes-orchestrator.orchestratorProfile')`)
    if (kept !== JSON.stringify('default')) throw new Error(`stored: ${kept}`)
    if ((await page.js(`${combobox('Orchestrator bot')}.textContent.trim()`)) !== 'default') throw new Error('Cancel moved the choice')
    return 'window: "Use “alpha” as the orchestrator?" + the projects stay in default; Cancel: still default'
  })
  await attempt('clearing the choice returns to following the focused chat', async () => {
    await pickText('Orchestrator bot', 'Follow the focused chat instead')
    await page.waitFor(hasText('No orchestrator chosen yet'))
    const kept = await page.js(`localStorage.getItem('hermes.plugin.hermes-orchestrator.orchestratorProfile')`)
    if (kept !== null) throw new Error(`still stored: ${kept}`)
  })

  await page.goto(studio)
  await page.waitFor(hasText('Verifizierter Fortschritt'))
  for (const [w, h, name] of [[3440, 1440, 'studio-3440-dark-de.png'], [1280, 800, 'studio-1280-dark-de.png'],
    [1024, 768, 'studio-1024-dark-de.png']]) {
    await attempt(`${w}×${h}: no sideways overflow`, async () => {
      await page.size(w, h)
      await new Promise((r) => setTimeout(r, 500))
      const sw = await page.js('document.documentElement.scrollWidth')
      await page.shot(name)
      if (sw > w + 1) throw new Error(`scrollWidth ${sw} > ${w}`)
      return `scrollWidth ${sw}`
    })
  }

  await attempt('the simple view is the default: no versions, log or raw tabs; Experte brings them back and is kept', async () => {
    await page.js(`localStorage.removeItem('hermes.plugin.hermes-orchestrator.view')`)
    await page.size(1920, 1080)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    await page.waitFor(`document.querySelector('[data-backend-state="ok"]')`, 10000)
    const look = () => page.js(`(() => ({
      tabs: [...document.querySelectorAll('[role="tab"]')].map((b) => b.textContent.trim().replace(/ \\(.*$/, '')),
      version: document.body.innerText.includes('pane v'),
      poll: /poll \\d+ ?s/.test(document.body.innerText),
      activity: [...document.querySelectorAll('span')].some((s) => s.textContent.trim().toLowerCase() === 'aktivität'),
      dry: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Probelauf'),
      backendBadge: document.body.innerText.includes('Backend erreichbar'),
      view: document.querySelector('[data-view-toggle]')?.dataset.viewToggle,
    }))()`)
    const simple = await look()
    if (simple.view !== 'simple') throw new Error(`view ${simple.view}`)
    if (simple.tabs.includes('Board & Import') || simple.tabs.includes('Sitzungen')) throw new Error(`tabs: ${simple.tabs.join(', ')}`)
    if (simple.version || simple.poll || simple.activity || simple.dry || simple.backendBadge) throw new Error(`still shown: ${JSON.stringify(simple)}`)
    const issues = page.takeIssues()
    if (issues.length) throw new Error(issues.join(' | '))
    await page.shot('studio-simple-de.png')
    await page.click(`[...document.querySelectorAll('[data-view-toggle] button, [data-view-toggle] [role="radio"]')].find((b) => b.textContent.trim() === 'Experte')`)
    await page.waitFor(`document.querySelector('[data-view-toggle]')?.dataset.viewToggle === 'expert'`)
    const expert = await look()
    if (!expert.tabs.includes('Board & Import') || !expert.version || !expert.activity || !expert.dry) throw new Error(`expert: ${JSON.stringify(expert)}`)
    await page.goto(studio)
    await page.waitFor(hasText('Verifizierter Fortschritt'))
    const kept = await look()
    if (kept.view !== 'expert') throw new Error('the choice did not survive a reload')
    return `simple: ${simple.tabs.length} tabs (${simple.tabs.join(', ')}), no versions/log/dry run; expert: ${expert.tabs.length} tabs; kept after reload`
  })

  await attempt('English, light theme renders', async () => {
    await page.size(1920, 1080)
    await page.goto(`${base}/?locale=en&theme=light`)
    await page.waitFor(hasText('Verified progress'))
    await page.shot('studio-1920-light-en.png')
    const issues = page.takeIssues()
    if (issues.length) throw new Error(issues.join(' | '))
  })

  await attempt('no bot has the backend: the choice says so and shows the setup lines for one of them', async () => {
    await page.goto(`${base}/?locale=de&theme=dark&view=settings&notInstalled=1`)
    await page.waitFor(hasText('Noch in keinem Bot eingerichtet'), 15000)
    if (!(await page.js(`${combobox('Orchestrator-Bot')}.disabled`))) throw new Error('the dropdown offers a bot without the backend')
    await page.waitFor(`!!document.querySelector('[data-choice-setup]')`, 5000)
    const lines = await page.js(`document.querySelector('[data-choice-setup] pre').textContent`)
    if (!lines.includes('./install.sh --profile default')) throw new Error(`setup lines: ${lines}`)
    await pickOption('Bot zum Einrichten', 'alpha')
    await page.waitFor(`document.querySelector('[data-choice-setup] pre').textContent.includes('./install.sh --profile alpha')`, 5000)
    await page.shot('choice-none-ready-de.png')
    return 'dropdown off; "Noch in keinem Bot eingerichtet"; the setup lines follow the bot picked for setting up'
  })
  await attempt('a profile without the backend: one notice, no controls', async () => {
    await page.goto(`${base}/?locale=de&notInstalled=1&profile=code`)
    await page.waitFor(hasText('nicht eingerichtet'))
    const buttons = await page.js(`[...document.querySelectorAll('button')].map((b) => b.textContent.trim())`)
    if (buttons.some((b) => /Pausieren|Abschließen|senden/.test(b))) throw new Error(`controls shown: ${buttons.join(', ')}`)
    await page.shot('not-installed-de.png')
    return `buttons: ${buttons.join(', ')}`
  })
}

// --- main ---------------------------------------------------------------------------------------------------
const binary = findChromium()
if (!binary) {
  console.log('SKIP  no chromium found (set HARNESS_CHROMIUM) — the harness did not run')
  process.exit(process.env.CI ? 1 : 0)
}
mkdirSync(out, { recursive: true })
await buildHarness()
const port = 8700 + Math.floor(Math.random() * 200)
const { child: server, ready } = await startServer(port)
const browser = await startChromium(binary)
const page = new Page(browser.wsUrl)
let failed = true
try {
  await page.open()
  await scenario(page, `http://127.0.0.1:${port}`, ready.seeded)
  failed = results.some((r) => !r.ok)
} catch (error) {
  console.log(`FAIL  harness aborted: ${error instanceof Error ? error.stack : error}`)
} finally {
  page.ws.close()
  const exited = new Promise((r) => browser.child.once('exit', r))
  browser.child.kill()
  server.kill()
  await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))])
  rmSync(browser.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
const passed = results.filter((r) => r.ok).length
console.log(`\n${failed ? 'FAILED' : 'OK'}: ${passed}/${results.length} checks · screenshots in ${out}`)
process.exit(failed ? 1 : 0)
