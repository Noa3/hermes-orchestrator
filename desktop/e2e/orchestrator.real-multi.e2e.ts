/**
 * Several REAL agents on one plan, in the real Hermes Desktop (roadmap § 6: a medium project with specialised agents,
 * parallel tasks, a task with several dependencies, a review by a different bot). Besides `default` (the
 * orchestrator) two bots exist — `writer` and `checker`, cloned from default so they run the same model — and
 * Settings ▸ "What each bot is for" says what each does. One "Plan & build" click in Autonomous; from there no
 * click. Proven from the stored plan, the board and the workers' own session records: two writing steps with no
 * dependency between them and a check that waits on both; the writing went to `writer`, the check to `checker`, and
 * both bots really ran a session; every card closed; both files carry the line asked for.
 *
 * Opt-in, like the other real-model specs (it needs a model and takes minutes):
 *   ORCH_E2E_REAL_MODEL_URL=http://127.0.0.1:<port>/v1 ORCH_E2E_REAL_MODEL=<model> \
 *     npm --prefix desktop run e2e -- --grep real-multi
 * Use a local or otherwise free endpoint; the sandbox sends no API key.
 *
 * What it does not prove: that another model would plan the same way (the plan it got is logged), or how the check
 * reaches the work — it gets the writers' reports from Hermes ("Parent task results"), and in the first run it also
 * read both files in the writers' workspaces itself (od -c) before it accepted.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { confirmAndSend, createRig, expect, openOrchestrator, shot, test, workerWrites } from './rig.ts'

const URL = process.env.ORCH_E2E_REAL_MODEL_URL ?? ''
const MODEL = process.env.ORCH_E2E_REAL_MODEL ?? ''
const CONTEXT = Number(process.env.ORCH_E2E_REAL_MODEL_CONTEXT ?? '') || undefined
const REPO = process.env.ORCH_E2E_REPO as string
const BOTS = ['writer', 'checker']

test.describe.configure({ mode: 'serial' })

let rig: Awaited<ReturnType<typeof createRig>> | null = null

test.beforeAll(async () => {
  if (URL && MODEL) {
    rig = await createRig({ kind: 'real', baseUrl: URL, model: MODEL, contextLength: CONTEXT }, { dispatchIntervalSeconds: 10 })
  }
})

test.afterAll(async () => {
  await rig?.teardown()
})

/** The newest stored plan of the orchestrator's database, read with sqlite3 directly (read-only). */
function storedPlan(hermesHome: string): { nodes: Array<{ id: string; type: string; title: string; assignee?: string }>;
  edges: Array<{ source: string; target: string }> } | null {
  const db = path.join(hermesHome, 'plugin-data', 'hermes-orchestrator', 'data.db')
  if (!fs.existsSync(db)) return null
  const out = execFileSync('python3', ['-c', [
    'import sqlite3, sys',
    'c = sqlite3.connect("file:" + sys.argv[1] + "?mode=ro", uri=True)',
    'r = c.execute("SELECT graph FROM workflow_revision ORDER BY created_at DESC, revision DESC LIMIT 1").fetchone()',
    'print(r[0] if r else "null")',
  ].join('\n'), db], { encoding: 'utf8' })
  return JSON.parse(out)
}

/** How many messages a bot's own session store holds: a bot that never ran a session has none. */
function sessionMessages(hermesHome: string, bot: string): number {
  const db = path.join(hermesHome, 'profiles', bot, 'state.db')
  if (!fs.existsSync(db)) return 0
  return Number(execFileSync('python3', ['-c', [
    'import sqlite3, sys',
    'c = sqlite3.connect("file:" + sys.argv[1] + "?mode=ro", uri=True)',
    'print(c.execute("SELECT COUNT(*) FROM messages").fetchone()[0])',
  ].join('\n'), db], { encoding: 'utf8' }).trim())
}

test('real-multi: two writing steps in parallel and a check by another bot, planned and run by real agents — in the real app', async () => {
  test.skip(!URL || !MODEL, 'set ORCH_E2E_REAL_MODEL_URL and ORCH_E2E_REAL_MODEL to run this')
  test.setTimeout(60 * 60_000)
  const r = rig!
  const page = () => r.page()
  const started = Date.now()

  await test.step('two more bots, install, Autonomous, and what each bot is for', async () => {
    for (const bot of BOTS) r.hermes(['profile', 'create', bot, '--clone', '--no-alias'])
    execFileSync('bash', [path.join(REPO, 'install.sh')], { env: r.cliEnv, cwd: REPO, encoding: 'utf8' })
    await r.launch()
    await openOrchestrator(page())
    await page().getByRole('tab', { name: 'Settings' }).click()
    const autonomy = page().locator('div').filter({ has: page().locator('strong', { hasText: /^Autonomy for new plans$/ }) }).last()
    await autonomy.getByRole('button', { name: 'Change' }).click()
    await page().getByLabel('Autonomy for new plans', { exact: true }).selectOption('autonomous')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(page().getByText(/now: Autonomous/).filter({ visible: true }).first()).toBeVisible()
    const roles = page().locator('div').filter({ has: page().locator('strong', { hasText: /^What each bot is for$/ }) }).last()
    await roles.getByRole('button', { name: 'Change' }).click()
    await page().getByLabel('What each bot is for', { exact: true }).fill(
      'writer: writes files; does every writing step\nchecker: checks what writer reported; never writes files\n'
      + 'default: plans only, takes no step')
    await confirmAndSend(page(), /^(Save|Reset)$/)
    await expect(page().getByText(/checker: checks what writer reported/).filter({ visible: true }).first()).toBeVisible()
    await shot(page(), 'real-multi-01-roles')
  })

  await test.step('a project with a description, then one "Plan & build" click — the last click', async () => {
    await page().getByRole('tab', { name: 'Projects' }).click()
    await page().getByRole('button', { name: 'New project' }).click()
    await page().getByLabel('Name').first().fill('Real multi-agent notes')
    await page().getByLabel(/What should be built/).fill(
      'Two small files, written independently, then checked. Step 1: the agent "writer" writes A.md in its working '
      + 'directory with exactly one line: alpha. Step 2: the agent "writer" writes B.md in its working directory with '
      + 'exactly one line: beta. Steps 1 and 2 do not depend on each other. Step 3 waits on both: the agent "checker" '
      + 'reads what the two writing steps reported and accepts only if A.md holds exactly alpha and B.md exactly beta. '
      + 'Three task nodes and one terminal node; nothing else.')
    await confirmAndSend(page(), /^(Create project|Create and plan)$/)
    // Startup plugin discovery must be quiet before an agent turn (see orchestrator.autonomous.e2e.ts).
    const log = path.join(r.sandbox.hermesHome, 'logs', 'agent.log')
    const runs = (): number => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').match(/Plugin discovery complete/g)?.length ?? 0 : 0)
    let last = -1
    let quietSince = Date.now()
    for (const until = Date.now() + 120_000; Date.now() < until;) {
      const now = runs()
      if (now !== last) { last = now; quietSince = Date.now() }
      if (now > 0 && Date.now() - quietSince >= 8_000) break
      await page().waitForTimeout(1_000)
    }
    await page().getByRole('button', { name: 'Plan & build' }).first().click()
    await confirmAndSend(page(), /^Plan & build$/)
    await expect(page().getByText(/The brief went to session/).filter({ visible: true }).first()).toBeVisible({ timeout: 120_000 })
    await shot(page(), 'real-multi-02-handed-over')
  })

  await test.step('no further click: the plan is started, writer and checker do their steps, every card closes', async () => {
    const seen: string[] = []
    const deadline = Date.now() + 45 * 60_000
    let state = ''
    while (Date.now() < deadline) {
      const cards = r.boardCards()
      state = cards.map((c) => `${c.id}:${c.assignee}:${c.status}`).join(',')
      if (!seen.includes(state)) {
        seen.push(state)
        console.log(`board (${Math.round((Date.now() - started) / 1000)} s): ${state || '(no card yet)'}`)
      }
      if (cards.length >= 3 && cards.every((c) => c.status === 'done' || c.status === 'review')) break
      if (cards.some((c) => c.status === 'blocked')) {
        console.log(`a card is blocked: ${state}`)
      }
      await page().waitForTimeout(10_000)
    }
    const plan = storedPlan(r.sandbox.hermesHome)
    console.log(`stored plan: ${JSON.stringify(plan)}`)
    const cards = r.boardCards()
    expect(cards.length, `the plan was not started as three cards: ${state}`).toBeGreaterThanOrEqual(3)
    expect(cards.every((c) => c.status === 'done' || c.status === 'review'), `not every card closed: ${state}`).toBe(true)
    const who = new Set(cards.map((c) => c.assignee))
    expect(who.has('writer') && who.has('checker'), `the work did not go to both bots: ${state}`).toBe(true)
    for (const bot of BOTS) {
      const n = sessionMessages(r.sandbox.hermesHome, bot)
      console.log(`${bot}: ${n} message(s) in its own session store`)
      expect(n, `${bot} never ran a session of its own`).toBeGreaterThan(0)
    }

    // The shape asked for: two task steps with no path between them, and one step that waits on both.
    const tasks = (plan?.nodes ?? []).filter((n) => n.type !== 'terminal' && n.type !== 'parallel' && n.type !== 'merge'
      && n.type !== 'barrier' && n.type !== 'branch' && n.type !== 'split' && n.type !== 'dependency')
    const parents = (id: string): string[] => (plan?.edges ?? []).filter((e) => e.target === id).map((e) => e.source)
    const joins = tasks.filter((n) => parents(n.id).filter((p) => tasks.some((t) => t.id === p)).length >= 2)
    expect(tasks.length, 'three steps were asked for').toBeGreaterThanOrEqual(3)
    expect(joins.length, `no step waits on two others: ${JSON.stringify(plan?.edges)}`).toBeGreaterThanOrEqual(1)

    for (const [file, line] of [['A.md', 'alpha'], ['B.md', 'beta']]) {
      const writes = workerWrites(r.sandbox.root, file)
      for (const w of writes) console.log(`${file}: ${w.path} (${w.where}): ${JSON.stringify(w.content)}`)
      expect(writes.some((w) => w.verified && w.content.trim() === line), `${file} with the line "${line}": ${JSON.stringify(writes)}`).toBe(true)
      expect(writes.every((w) => w.where === 'disk' || w.where.includes(`${path.sep}profiles${path.sep}writer${path.sep}`)),
        `${file} was written by a bot other than writer: ${JSON.stringify(writes)}`).toBe(true)
    }
    console.log(`real-multi took ${Math.round((Date.now() - started) / 1000)} s`)
    await page().getByRole('tab', { name: 'Workflow' }).click()
    await page().locator('[data-head-reload]').click()
    await shot(page(), 'real-multi-03-done')
  })
})
