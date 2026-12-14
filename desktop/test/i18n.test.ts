import assert from 'node:assert/strict'
import test from 'node:test'

import { interpolate, messageKeys, missingKeys, pluginLocaleBundles, translate } from '../src/i18n'

// The pane has no language control of its own: it hands these bundles to Hermes Desktop once and the
// host resolves them against the language the user chose in Settings. What stays testable without a host
// is the part that would otherwise rot silently — completeness, placeholder parity, and the fallbacks
// the host applies (English, then the raw key).

const LOCALES = ['en', 'de'] as const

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

test('the bundle carries both locales and nothing empty', () => {
  const bundles = pluginLocaleBundles()
  assert.deepEqual(Object.keys(bundles).sort(), ['de', 'en'])
  assert.ok(messageKeys().length > 100, 'the register should hold the whole pane, not a sample')
  for (const locale of LOCALES) {
    const table = bundles[locale]
    assert.ok(table, `${locale} bundle missing`)
    for (const [key, value] of Object.entries(table)) {
      assert.equal(typeof value, 'string', `${locale}:${key} must be a string`)
      assert.notEqual(value, '', `${locale}:${key} must not be empty`)
    }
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
