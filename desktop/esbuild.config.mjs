#!/usr/bin/env node
/**
 * Build script — compiles src/index.tsx into the desktop half of the unified
 * Hermes plugin package: `desktop/dist/plugin.js`.
 *
 * The host copies this folder's `plugin.js` into `<hermes home>/desktop-plugins/<package>/`
 * (electron/desktop-plugin-install.ts:230-241 — `findDesktopEntry`, with the search order
 * `DESKTOP_SOURCE_DIRS = ['.', 'desktop']` at electron/desktop-plugins-root.ts:288, so a root
 * `plugin.js` would win over `desktop/plugin.js`; we ship exactly one entry file). We build into
 * `dist/` deliberately: install-time generation (tools/gen_manifest.py) stages the final
 * `plugin.js` at the folder root this script does not write to.
 *
 * Every non-obvious option below is cited against /opt/hermes-agent/apps/desktop.
 */
import { build } from 'esbuild'
import { rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)))

/**
 * The EXACT legal import specifiers. The runtime loader refuses every other specifier up front
 * ("runtime plugins may only import @hermes/plugin-sdk and react",
 * src/contrib/runtime-loader.ts:403-408; the check itself is `unsupportedImports` at :352).
 * The map it checks against contains exactly these four keys
 * (src/sdk/runtime.ts:61-70 — `sdkImportMap`). Nothing else may stay external.
 */
const EXTERNALS = ['@hermes/plugin-sdk', 'react', 'react/jsx-runtime', 'react/jsx-dev-runtime']

rmSync(join(root, 'dist'), { recursive: true, force: true })

const result = await build({
  entryPoints: [join(root, 'src', 'index.tsx')],
  outfile: join(root, 'dist', 'plugin.js'),

  // ESM, not IIFE: the loader evaluates the file as a real ES module via
  // `import(blobUrl)` of a `text/javascript` blob (src/contrib/runtime-loader.ts:410-417), and it
  // requires a DEFAULT export that carries `{ id, register }` (:429-432). An IIFE bundle would be
  // parsed as an ESM with no exports and fail "has no valid default HermesPlugin export".
  format: 'esm',

  // Everything except the four host-provided specifiers is bundled into this one file: relative
  // imports are refused at load time ("a relative path cannot resolve against the blob: base",
  // src/contrib/runtime-loader.ts:345-351), so dependencies have no choice but to travel inside.
  bundle: true,
  external: EXTERNALS,

  // Automatic JSX runtime. The host ships `react/jsx-runtime` and `react/jsx-dev-runtime` as
  // app-singleton shims (src/sdk/runtime.ts:64-65), so the classic transform's need for a global
  // React is neither required nor wanted; esbuild rewrites JSX to imports of the allowed
  // `react/jsx-runtime`. Matches the shipped precedent build (kanban-gantt scripts/build.mjs,
  // `jsx: 'automatic'`) and the host's own tsconfig `"jsx": "react-jsx"` (tsconfig.json:18).
  jsx: 'automatic',

  // es2022 — same floor as the shipped precedent bundle and safely below the Electron renderer's
  // engine; the loader performs no transpilation of its own, it only rewrites specifiers.
  target: 'es2022',
  charset: 'utf8',

  // So this report can state which imports stayed unbundled (see console output below).
  metafile: true,

  logLevel: 'info',
})

// --- Load-contract self-check ---------------------------------------------------------------
// The loader scans the SOURCE TEXT for import specifiers with a regex over code ranges and refuses
// anything outside the four-key map (src/contrib/runtime-loader.ts:84 — `importSpecifierRe` also
// catches dynamic `import('…')`; :352-369 — `unsupportedImports`). Assert the artifact matches.
// NOTE on the metafile shape: an EXTERNAL import appears in `outputs[…].imports` with
// `kind: "import-statement"` and `external: true` (esbuild 0.28.2, observed); `kind: "external"`
// marks a path given to `externalEntries`, which never happens here — so filter on `external`.
const imports = result.metafile?.outputs['dist/plugin.js']?.imports ?? []
const unbundled = [...new Set(imports.filter(i => i.external).map(i => i.path))].sort()
const illegal = unbundled.filter(spec => !EXTERNALS.includes(spec))

if (illegal.length > 0) {
  throw new Error(`bundle contains illegal external specifiers: ${illegal.join(', ')}`)
}

console.log(`[build] dist/plugin.js externals: ${unbundled.join(', ') || '(none)'}`)
