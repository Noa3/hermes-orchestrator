// Runs every desktop/test/*.test.ts: bundle each with esbuild for Node, then hand them all to `node --test`.
//
// Discovery is by file name on purpose. The tests were run one by one by hand and CI ran none of them, so
// a new test file was only as good as someone remembering it; now adding `foo.test.ts` is enough.
// Bundling (rather than a TS loader) matches how the pane itself is built and needs no extra dependency.
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const testDir = join(here, 'test')
const outDir = join(here, 'dist', 'tests')

const sources = readdirSync(testDir).filter((name) => name.endsWith('.test.ts')).sort()
if (sources.length === 0) {
  console.error(`no *.test.ts under ${testDir}`)
  process.exit(1)
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

const outputs = []
for (const name of sources) {
  const outfile = join(outDir, name.replace(/\.ts$/, '.mjs'))
  await build({
    entryPoints: [join(testDir, name)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    logLevel: 'warning',
  })
  outputs.push(outfile)
}

console.log(`running ${outputs.length} test file(s): ${sources.join(', ')}`)
const run = spawnSync(process.execPath, ['--test', ...outputs], { stdio: 'inherit' })
process.exit(run.status ?? 1)
