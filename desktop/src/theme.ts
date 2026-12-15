/** The pane's colours, surfaces and type — all of them Hermes Desktop's own theme variables.
 *
 *  Why one module: the host paints these variables on `:root` from the active theme and repaints them on
 *  every switch (light/dark, a different theme, the live accent override — `themes/context.tsx`
 *  `applyTheme`). A literal colour cannot follow any of that, so the pane takes every colour from here,
 *  and `desktop/test/theme.test.ts` fails if a literal colour appears anywhere else in the pane.
 *
 *  The names are the ones the host's own surfaces use (`--ui-*` in the redesign layer, `--dt-*` for the
 *  shadcn tokens behind them; apps/desktop/src/styles.css). Each has a neutral fallback, so an older host
 *  that lacks a variable still renders readably instead of invisibly — the fallbacks are the only literal
 *  colours allowed in the pane.
 */

const v = (name: string, fallback: string): string => `var(${name}, ${fallback})`

export const C = {
  /** Text, strongest to faintest. */
  text: v('--ui-text-primary', 'currentColor'),
  textSecondary: v('--ui-text-secondary', 'currentColor'),
  textMuted: v('--ui-text-tertiary', 'rgba(128,128,128,0.95)'),
  textFaint: v('--ui-text-quaternary', 'rgba(128,128,128,0.75)'),

  /** Surfaces. */
  card: v('--ui-bg-card', 'transparent'),
  /** The window's own background — opaque, for a panel shown fullscreen (the browser's backdrop is black). */
  window: v('--ui-bg-chrome', 'Canvas'),
  elevated: v('--ui-bg-elevated', 'transparent'),
  input: v('--ui-bg-input', 'transparent'),
  subtle: v('--ui-bg-tertiary', 'rgba(128,128,128,0.08)'),
  hover: v('--chrome-action-hover', 'rgba(128,128,128,0.12)'),

  /** Lines, strongest to faintest. */
  stroke: v('--ui-stroke-secondary', 'rgba(128,128,128,0.35)'),
  strokeFaint: v('--ui-stroke-tertiary', 'rgba(128,128,128,0.2)'),
  strokeStrong: v('--ui-stroke-primary', 'rgba(128,128,128,0.6)'),

  /** The theme's accent, and the app's semantic colours (re-tinted per theme; dark has its own set). */
  primary: v('--dt-primary', '#0053fd'),
  ring: v('--dt-ring', 'rgba(0,83,253,0.5)'),
  destructive: v('--dt-destructive', '#cf2d56'),
  green: v('--ui-success', v('--ui-green', '#1f8a65')),
  yellow: v('--ui-yellow', '#c08532'),
  orange: v('--ui-orange', '#db704b'),
  red: v('--ui-red', '#cf2d56'),
  blue: v('--ui-blue', '#0053fd'),
  cyan: v('--ui-cyan', '#4c7f8c'),
  purple: v('--ui-purple', '#7c5cff'),
} as const

export const FONT = {
  sans: v('--dt-font-sans', 'inherit'),
  mono: v('--dt-font-mono', 'ui-monospace, SFMono-Regular, Menlo, monospace'),
} as const

export const RADIUS = {
  sm: v('--radius-sm', '4px'),
  md: v('--radius-md', '6px'),
  lg: v('--radius-lg', '8px'),
} as const

/** A translucent fill of a theme colour, the way the host draws its soft badges (`bg-primary/10`). */
export function soft(color: string, percent = 12): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`
}
