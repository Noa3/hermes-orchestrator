import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { C, FONT, RADIUS, soft } from '../src/theme'
import { paneSources } from './sources'

// The bundled test runs from desktop/dist/tests/, so the sources are two levels up.
const src = (name: string): string => readFileSync(new URL(`../../src/${name}`, import.meta.url), 'utf8')

const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/

/** Lines that hold a literal colour, minus comments (prose may talk about "#41766" or "rgba"). */
function literalColours(text: string): string[] {
  return text
    .split('\n')
    .map((line, i) => ({ line: line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, ''), n: i + 1 }))
    .filter(({ line }) => !/^\s*\*/.test(line) && COLOUR_LITERAL.test(line))
    .map(({ line, n }) => `${n}: ${line.trim()}`)
}

test('the pane draws no literal colour outside theme.ts, so every colour follows the Hermes theme', () => {
  const sources = paneSources().filter(({ file }) => file !== 'theme.ts')
  assert.ok(sources.length > 10, 'the scan must reach every module, not a list of two')
  for (const { file, text } of sources) {
    assert.deepEqual(literalColours(text), [], `${file} holds a literal colour; take it from theme.ts`)
  }
})

test('every token reads a host theme variable first, with a fallback for an older host', () => {
  for (const [name, value] of Object.entries({ ...C, ...FONT, ...RADIUS })) {
    assert.match(value, /^var\(--[a-z-]+, .+\)$/, `${name} must be var(--host-token, fallback)`)
  }
})

test('soft fills mix a theme colour, never a fixed one', () => {
  assert.equal(soft(C.green, 10), `color-mix(in srgb, ${C.green} 10%, transparent)`)
})
