import assert from 'node:assert/strict'
import test from 'node:test'

import { paneSources } from './sources'

import { interpolate, LOCALES, messageKeys, missingKeys, pluginLocaleBundles, translate } from '../src/i18n'

// The pane has no language control of its own: it hands these bundles to Hermes Desktop once and the
// host resolves them against the language the user chose in Settings. What stays testable without a host
// is the part that would otherwise rot silently — completeness, placeholder parity, and the fallbacks
// the host applies (English, then the raw key).

// Every language Hermes Desktop bundles (apps/desktop/src/i18n/catalog.ts `TRANSLATIONS`), checked against the
// host's own list so a language the app gains is noticed here instead of silently falling back to English.
const HOST_LOCALES = ['en', 'zh', 'zh-hant', 'ja', 'ar', 'ru', 'fr', 'de', 'es']

test('the pane speaks every language Hermes Desktop bundles', () => {
  assert.deepEqual([...LOCALES].sort(), [...HOST_LOCALES].sort())
})

test('a code span stays what it is in every language: commands and tool names are not translated', () => {
  const spans = (text: string): string => (text.match(/`[^`]+`/g) ?? []).sort().join(' | ')
  for (const key of messageKeys()) {
    for (const locale of LOCALES) {
      assert.equal(spans(translate(locale, key)), spans(translate('en', key)), `${locale}:${key} changed a code span`)
    }
  }
})

test('every locale translates every key', () => {
  for (const locale of LOCALES) {
    assert.deepEqual(missingKeys(locale), [], `missing translations in ${locale}`)
  }
})

test('a translation keeps the placeholders of its English source', () => {
  const placeholders = (text: string): string => (text.match(/\{(\w+)\}/g) ?? []).sort().join(',')
  for (const key of messageKeys()) {
    const en = placeholders(translate('en', key))
    for (const locale of LOCALES) {
      if (locale === 'en') continue
      assert.equal(placeholders(translate(locale, key)), en,
        `${locale}:${key} uses different placeholders than en:${key}`)
    }
  }
})

test('the bundle carries every locale and nothing empty', () => {
  const bundles = pluginLocaleBundles()
  assert.deepEqual(Object.keys(bundles).sort(), [...HOST_LOCALES].sort())
  assert.ok(messageKeys().length > 100, 'the register should hold the whole pane, not a sample')

  const leaves = (tree: Record<string, unknown>, prefix = ''): Array<[string, unknown]> =>
    Object.entries(tree).flatMap(([key, value]) =>
      value && typeof value === 'object'
        ? leaves(value as Record<string, unknown>, prefix === '' ? key : `${prefix}.${key}`)
        : [[prefix === '' ? key : `${prefix}.${key}`, value] as [string, unknown]],
    )

  for (const locale of LOCALES) {
    const table = bundles[locale]
    assert.ok(table, `${locale} bundle missing`)
    for (const [key, value] of leaves(table)) {
      assert.equal(typeof value, 'string', `${locale}:${key} must be a string`)
      assert.notEqual(value, '', `${locale}:${key} must not be empty`)
    }
    assert.equal(leaves(table).length, messageKeys().length, `${locale} leaf count must match the register`)
  }
})

test('the register no longer contains a language control key', () => {
  // The switcher is gone on purpose: one place to choose a language (Hermes) is the whole point.
  assert.equal(messageKeys().includes('pane.language'), false)
})

test('an unknown key falls back to the key itself, never to an empty button', () => {
  assert.equal(translate('de', 'no.such.key'), 'no.such.key')
})

test('an unknown locale falls back to English, which is the host fallback too', () => {
  assert.equal(translate('fr' as unknown as 'en', 'pane.title'), 'Hermes Visual Orchestrator')
})

test('interpolate fills known placeholders and leaves unknown ones visible', () => {
  assert.equal(interpolate('Needs Attention ({count})', { count: 3 }), 'Needs Attention (3)')
  assert.equal(interpolate('Needs Attention ({count})'), 'Needs Attention ({count})')
  assert.equal(interpolate('{a} of {b}', { a: 1 }), '1 of {b}')
})

test('placeholders are filled through translate as well', () => {
  assert.equal(translate('en', 'tab.attention', { count: 3 }), 'Needs Attention (3)')
})

/** The host's own lookup (`i18n/runtime.ts:18-20`): it splits the key on '.' and walks the bundle as a
 *  tree. It does NOT look up a flat object by the literal dotted key. */
function hostResolve(bundle: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>(
    (current, part) =>
      current && typeof current === 'object'
        ? (current as Record<string, unknown>)[part]
        : undefined,
    bundle,
  )
}

test('the registered bundles resolve through the host\'s dotted path walk', () => {
  const bundles = pluginLocaleBundles()
  for (const locale of LOCALES) {
    const tree = bundles[locale]
    assert.ok(tree, `${locale} bundle missing`)
    for (const key of messageKeys()) {
      assert.equal(hostResolve(tree, key), translate(locale, key),
        `${locale}:${key} is not reachable by the host's resolvePath`)
    }
  }
})

// Every module of the pane, found by walking src/ (test/sources.ts), minus the register itself.
const paneSource = (): string => paneSources()
  .filter(({ file }) => file !== 'i18n.ts')
  .map(({ text }) => text)
  .join('\n')

test('every key the pane asks for exists, so no raw key ever reaches the screen', () => {
  const known = new Set(messageKeys())
  const literal = [...paneSource().matchAll(/\bt\(\s*'([A-Za-z0-9_.]+)'/g)].map((m) => m[1] as string)
  assert.ok(literal.length > 200, 'the scan should find the pane’s keys, not a handful')
  // Keys built from a value at runtime, expanded over the values the pane actually passes.
  const families = [
    ...['comment', 'link', 'review', 'unblock'].flatMap((k) => [`handoff.kind.${k}`, `handoff.blurb.${k}`, `handoff.do.${k}`]),
    // The project menu's actions: the button names the action, the window names the project.
    ...['archive', 'restore', 'delete', 'rename', 'link', 'duplicate'].map((k) => `project.${k}`),
    ...['archive', 'restore', 'delete'].map((k) => `project.confirm.${k}`),
    'pause.effect.pause', 'pause.effect.resume',
    'handoff.ack.comment', 'handoff.ack.unblock',
    ...['open', 'resolved', 'dismissed', 'all'].map((f) => `attention.filter.${f}`),
    ...['working', 'waiting', 'idle', 'closed'].map((s) => `agent.${s}`),
    ...['paused', 'no_board', 'policy', 'nothing_to_create'].map((c) => `dry.blocker.${c}`),
    ...['unassigned', 'unknown_assignee', 'paused', 'no_board', 'agent_may_start', 'no_spend_cap']
      .map((c) => `dry.risk.${c}`),
    ...['join', 'gate', 'parallel_cap', 'one_assignee'].map((k) => `dry.bottleneck.${k}`),
    ...['error', 'warning', 'info'].map((s) => `dry.severity.${s}`),
  ]
  const missing = [...new Set([...literal, ...families])].filter((key) => !known.has(key)).sort()
  assert.deepEqual(missing, [], 'keys used by the pane but absent from the register')
})
