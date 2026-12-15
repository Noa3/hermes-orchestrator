/**
 * The registry of every sentence this pane says, in the languages it ships (one module per locale under `locales/`) — as a bundle for Hermes
 * Desktop, not as a control of our own.
 *
 * The pane follows the language the user chose for Hermes Desktop. It does that the way the host
 * intends: this module produces the locale bundles, `register(ctx)` hands them over once via
 * `ctx.i18n.register(...)`, and every component translates through `usePluginI18n(id)`, which resolves
 * against the app's ACTIVE locale and re-renders when the user switches language in Settings. There is
 * therefore no language selector in this pane and no stored preference: two places to choose a language
 * is one place too many.
 *
 * The rules this file keeps:
 *
 *   • English is the source of truth, and it is the fallback the HOST applies too (then the raw key).
 *     `missingKeys()` is asserted empty by the test suite — a silently untranslated button is a bug.
 *   • Placeholders are `{name}` and substituted by `interpolate()`, our own function, because the host's
 *     translator only formats positional `{0}` arguments for function-valued entries. No string
 *     concatenation at the call site: word order differs between languages.
 *   • Nothing here decides behaviour. Keys describe what already happened (a status the backend
 *     returned, a refusal it wrote); the pane never substitutes its own optimistic wording for the
 *     engine's. Backend sentences that arrive as DATA (`reason`, `gaps[]`, `policy.requires[]`) are
 *     rendered verbatim and are deliberately NOT keyed.
 *
 * Verified host surface (not assumed):
 *   apps/desktop/src/i18n/plugin-i18n.ts:43-52  PluginMessages / PluginLocaleBundles (flat dotted keys)
 *   apps/desktop/src/i18n/plugin-i18n.ts:65-84  PluginI18n.register / .t / .onLocaleChange
 *   apps/desktop/src/i18n/plugin-i18n.ts:190-207  usePluginI18n(pluginId) — reactive, app-locale
 *   apps/desktop/src/sdk/index.ts:1415, 1700-1730  the `ctx.i18n` door and its exports
 */




import { ar } from './locales/ar'
import { de } from './locales/de'
import { en } from './locales/en'
import { es } from './locales/es'
import { fr } from './locales/fr'
import { ja } from './locales/ja'
import { ru } from './locales/ru'
import type { Messages } from './locales/types'
import { zh } from './locales/zh'
import { zhHant } from './locales/zh-hant'

/** Every locale Hermes Desktop bundles (apps/desktop/src/i18n/catalog.ts `TRANSLATIONS`): the pane speaks the
 *  language the user chose for the app, whichever of them it is. */
export const LOCALES = ['en', 'zh', 'zh-hant', 'ja', 'ar', 'ru', 'fr', 'de', 'es'] as const
export type Locale = (typeof LOCALES)[number]

const MESSAGES: Record<Locale, Messages> = { en, zh, 'zh-hant': zhHant, ja, ar, ru, fr, de, es }

/** One locale's messages as the nested tree the host walks.
 *
 *  The host resolves a key by splitting on '.' and walking objects (`i18n/runtime.ts:18-20`) — it does
 *  NOT look up a flat object by the literal dotted key. Our register is flat because a flat key is
 *  greppable and `missingKeys()` stays trivial, so the tree is derived here, once, at registration.
 */
export type NestedMessages = { [key: string]: NestedMessages | string }

export function nestMessages(messages: Messages): NestedMessages {
  const root: NestedMessages = {}
  for (const [key, value] of Object.entries(messages)) {
    const parts = key.split('.')
    let node = root
    for (const part of parts.slice(0, -1)) {
      const next = node[part]
      if (next !== undefined && typeof next === 'object') {
        node = next
      } else {
        const child: NestedMessages = {}
        node[part] = child
        node = child
      }
    }
    const leaf = parts[parts.length - 1]
    if (leaf !== undefined) node[leaf] = value
  }
  return root
}

/** The bundles handed to Hermes Desktop once, from `register(ctx)`.
 *
 *  Registration is not selection: this only makes the strings available for the locales the app can
 *  select, and the host resolves them against whatever language the user chose in Settings. That is the
 *  whole point — one language switch in Hermes, none in this pane.
 *
 *  Nested, not flat: the host's lookup splits the key on '.' and walks a tree, so a flat map with literal
 *  dotted keys resolves to nothing and the pane falls back to printing raw keys.
 */
export function pluginLocaleBundles(): Record<Locale, NestedMessages> {
  return Object.fromEntries(LOCALES.map((locale) => [locale, nestMessages(MESSAGES[locale])])) as Record<Locale, NestedMessages>
}

/** Fill `{placeholders}` from `vars`.
 *
 *  Our own function rather than the host's argument formatting, which is positional (`{0}`, `{1}`) and
 *  only applies to function-valued entries. An unknown placeholder is left visible on purpose: a
 *  half-formed sentence is easier to report than a silently missing number.
 */
export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

/** Keys the given locale is missing — the test asserts these stay empty. */
export function missingKeys(locale: Locale): string[] {
  if (locale === 'en') return []
  return Object.keys(en).filter((key) => !(key in MESSAGES[locale]))
}

/** Every key this pane knows. Useful for the completeness test and for translators. */
export function messageKeys(): string[] {
  return Object.keys(en)
}

/** Pure translation, for the tests and for the fallback path where a host exposes no translator.
 *
 *  In the pane the host does the resolving (`usePluginI18n`), so that the text follows the app's active
 *  locale and re-renders when the user switches. This function answers the same question without React
 *  and without a host: English is the source of truth, and a key in neither table returns itself —
 *  greppable, visible, never an empty button.
 */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const table = MESSAGES[locale] ?? en
  return interpolate(table[key] ?? en[key] ?? key, vars)
}

export type Translate = (key: string, vars?: Record<string, string | number>) => string
