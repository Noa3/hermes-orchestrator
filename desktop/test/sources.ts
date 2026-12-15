/**
 * The pane's own source files, for the tests that audit them statically (buttons, colours, translation keys).
 * Found by walking `src/`, not by a list: when the page was one file a list of two names was enough, and a list
 * silently stops covering a module the moment code moves into a new one. Locales, the SDK declaration and the
 * theme module (the one place colours are allowed) are left out by the callers that need it.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

// The bundled tests run from desktop/dist/tests/, so `src` is two levels up from there.
const SRC = fileURLToPath(new URL('../../src/', import.meta.url))

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

/** Every `.ts`/`.tsx` under `src/` as `{ file, text }`, `file` relative to `src/`, minus `locales/` and `sdk.d.ts`. */
export function paneSources(): Array<{ file: string; text: string }> {
  return walk(SRC)
    .filter((path) => /\.tsx?$/.test(path))
    .map((path) => ({ file: relative(SRC, path).split('\\').join('/'), path }))
    .filter(({ file }) => !file.startsWith('locales/') && file !== 'sdk.d.ts')
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(({ file, path }) => ({ file, text: readFileSync(path, 'utf8') }))
}
