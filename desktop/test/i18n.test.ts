import assert from 'node:assert/strict'
import test from 'node:test'

import { LOCALES, messageKeys, missingKeys, translate } from '../src/i18n'

// A half-translated pane is worse than an English-only one: the person who chose German sees a screen
// that changes language mid-sentence. These two tests make that impossible to ship by accident, and they
// run in the same dependency-free way as the payload tests (esbuild bundles, node runs).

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

test('an unknown key falls back to the key itself, never to an empty button', () => {
  assert.equal(translate('de', 'no.such.key'), 'no.such.key')
})

test('placeholders are filled, and an unknown placeholder is left visible', () => {
  assert.equal(translate('en', 'tab.attention', { count: 3 }), 'Needs Attention (3)')
  assert.equal(translate('en', 'tab.attention', {}), 'Needs Attention ({count})')
})
