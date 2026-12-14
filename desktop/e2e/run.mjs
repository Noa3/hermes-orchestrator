#!/usr/bin/env node
// The desktop E2E: the REAL Hermes Desktop (Electron + `hermes serve`) in a sandbox, with this plugin installed the
// way a user installs it, clicked through by Playwright. No window is shown (Chromium's ozone "headless" platform);
// no real model is called (Hermes' own scripted mock provider); nothing outside the sandbox is read or written.
//
//   npm --prefix desktop run e2e                       # Hermes checkout at ~/.hermes/hermes-agent
//   HERMES_AGENT_ROOT=/path/to/hermes-agent npm --prefix desktop run e2e
//
// Needs, in that checkout: apps/desktop/dist (the built app) and apps/desktop/node_modules (Playwright, Electron).
// Screenshots: desktop/e2e/out/*.png
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '..', '..')
const agent = resolve(process.env.HERMES_AGENT_ROOT ?? join(homedir(), '.hermes', 'hermes-agent'))
const desktop = join(agent, 'apps', 'desktop')

const need = [
  [join(desktop, 'dist', 'electron-main.mjs'), 'the built desktop app (cd apps/desktop && pnpm run build)'],
  [join(desktop, 'node_modules', '@playwright', 'test'), "the desktop app's dev dependencies (pnpm install)"],
  [join(desktop, 'e2e', 'fixtures.ts'), "Hermes' own E2E fixtures"],
]
const missing = need.filter(([path]) => !existsSync(path))
if (missing.length) {
  console.log(`SKIP  the desktop E2E did not run — missing in ${agent}:`)
  for (const [path, what] of missing) console.log(`      ${what}: ${path}`)
  process.exit(process.env.CI ? 1 : 0)
}

if (!existsSync(join(repo, 'desktop', 'dist', 'plugin.js'))) {
  const built = spawnSync('npm', ['--prefix', join(repo, 'desktop'), 'run', 'build'], { stdio: 'inherit' })
  if (built.status !== 0) process.exit(built.status ?? 1)
}
mkdirSync(join(here, 'out'), { recursive: true })

// The app runs a source checkout with the interpreter `HERMES_DESKTOP_PYTHON` names (electron/source-python.ts);
// a normal install keeps its venv outside the checkout, so name the Python that can import this Hermes.
let python = process.env.HERMES_DESKTOP_PYTHON
if (!python) {
  const probe = spawnSync('python3', ['-c', 'import sys, hermes_cli; print(sys.executable)'], { encoding: 'utf8' })
  python = probe.status === 0 ? probe.stdout.trim() : undefined
}
if (!python) {
  console.log('SKIP  no Python that imports hermes_cli on PATH — set HERMES_DESKTOP_PYTHON')
  process.exit(process.env.CI ? 1 : 0)
}

const run = spawnSync(join(desktop, 'node_modules', '.bin', 'playwright'),
  // Anything after `--` goes to Playwright (e.g. `npm run e2e -- --grep real-model`).
  ['test', '--config', join(here, 'playwright.config.mjs'), ...process.argv.slice(2)],
  {
    stdio: 'inherit',
    cwd: here,
    env: { ...process.env, ORCH_E2E_HERMES_DESKTOP: desktop, ORCH_E2E_REPO: repo, ORCH_E2E_OUT: join(here, 'out'),
      HERMES_DESKTOP_PYTHON: python },
  })
process.exit(run.status ?? 1)
