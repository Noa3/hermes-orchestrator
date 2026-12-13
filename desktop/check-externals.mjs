#!/usr/bin/env node
/**
 * Packaging gate: what may still be an `import` once the bundle exists.
 *
 * Two checks, because they catch different mistakes and only one of them can be exact:
 *
 * 1. THE BUNDLE, exactly. `npm run build` writes `dist/externals.json` straight from the esbuild
 *    metafile, which is the build's own record of which specifiers stayed unbundled. Assert those are
 *    all host-provided. This is the authoritative list; the runtime loader refuses everything else
 *    ("runtime plugins may only import @hermes/plugin-sdk and react",
 *    /opt/hermes-agent/apps/desktop/src/contrib/runtime-loader.ts:403-408, check at :352-369, map at
 *    src/sdk/runtime.ts:61-70).
 *
 *    A regex over the bundle text is NOT an acceptable substitute, and this repo has the failure on
 *    record: JSX text like `{"live since "}` compiles to `jsxs(Fragment,{children:["live since ", x]})`,
 *    and a `from\s*"([^"]+)"` scan happily reports `,\n  ` as an "illegal specifier". A check that
 *    fails on prose is a check that gets deleted, so the bundle is verified from the metafile instead.
 *
 * 2. THE SOURCE, where a regex IS safe. Hand-written `import` specifiers are matched against
 *    `hermes.legalSpecifiers` in package.json, so a new dependency cannot be added by typing one —
 *    it has to appear in that list, and that list is the thing ARCHITECTURE.md § 8 argues about.
 *
 * Exits non-zero with the offending values printed. No network, no install, no opinions.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const legal = new Set(pkg?.hermes?.legalSpecifiers ?? [])

const fail = []

if (legal.size === 0) fail.push('package.json has no hermes.legalSpecifiers — the gate has no rules')

// --- 1. the bundle's recorded externals ---------------------------------------------------------
const reportPath = join(root, 'dist', 'externals.json')
let report
try {
  report = JSON.parse(readFileSync(reportPath, 'utf8'))
} catch (error) {
  fail.push(`cannot read ${reportPath} — run \`npm run build\` first (${error.message})`)
}

if (report) {
  if (!Array.isArray(report.externals)) fail.push('externals.json has no `externals` array')
  else {
    const bad = report.externals.filter((s) => !legal.has(s))
    if (bad.length > 0) fail.push(`bundle imports specifiers the host will not resolve: ${bad.join(', ')}`)
    if (report.externals.length === 0) fail.push('bundle records zero externals — react/jsx-runtime must stay external')
  }
  const bundlePath = resolve(root, report.outfile ?? 'dist/plugin.js')
  let bytes = 0
  try {
    bytes = statSync(bundlePath).size
  } catch {
    fail.push(`the bundle the report names (${report.outfile}) does not exist`)
  }
  if (bytes === 0) fail.push('bundle is empty')
  console.log(`bundle: ${report.outfile} (${bytes} bytes) externals: ${report.externals?.join(', ') || '(none)'}`)
}

// --- 2. the source's import specifiers -----------------------------------------------------------
const IMPORT_RE = /(?:^|\n)\s*(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/g
const SIDE_EFFECT_RE = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g

function sources(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) sources(full, acc)
    else if (/\.tsx?$/.test(name)) acc.push(full)
  }
  return acc
}

const found = new Set()
for (const file of sources(join(root, 'src'))) {
  const text = readFileSync(file, 'utf8')
  for (const re of [IMPORT_RE, SIDE_EFFECT_RE]) {
    for (const match of text.matchAll(re)) {
      const spec = match[1]
      found.add(spec)
      if (spec.startsWith('.') || spec.startsWith('/')) continue
      if (!legal.has(spec)) {
        fail.push(`${file.slice(root.length + 1)} imports "${spec}", which is not a host-provided specifier`)
      }
    }
  }
}
console.log(`source specifiers: ${[...found].sort().join(', ')}`)

if (fail.length > 0) {
  console.error('\ncheck-externals FAILED:')
  for (const line of fail) console.error(`  - ${line}`)
  process.exit(1)
}
console.log('check-externals ok')
