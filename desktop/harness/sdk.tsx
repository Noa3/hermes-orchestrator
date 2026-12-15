/** A stand-in for `@hermes/plugin-sdk`, for the browser harness only — never shipped.
 *
 *  The shipped `dist/plugin.js` imports `@hermes/plugin-sdk`, `react` and `react/jsx-runtime` as bare names;
 *  Hermes Desktop resolves them through an import map. The harness page maps them here instead, so the real
 *  bundle runs unchanged. Every export the pane uses exists (the build fails otherwise), with the props
 *  `src/sdk.d.ts` declares. The components are plain elements with the host's *behaviour* (a Radix checkbox is
 *  a button with `role="checkbox"`, tabs switch, a disabled button is disabled) and an approximation of its
 *  looks through the same `--ui-*` / `--dt-*` variables; they are not Hermes' components, and a screenshot of
 *  the harness is a layout check, not proof of the final pixels.
 *
 *  Every host call is recorded in `window.__harness.calls`, so a test can say which door a click took.
 */
import {
  Children,
  cloneElement,
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { JSX } from 'react/jsx-runtime'

type Call = { door: string; method: string; params: Record<string, unknown>; route?: unknown }

type HarnessState = {
  calls: Call[]
  bundles: Record<string, unknown> | null
  locale: string
}

declare global {
  interface Window {
    __harness: HarnessState
  }
}

const query = new URLSearchParams(window.location.search)
window.__harness = window.__harness ?? { calls: [], bundles: null, locale: query.get('locale') ?? 'en' }
export const harness = window.__harness

// --- atoms (nanostores' shape: get + subscribe; `listen` does not fire immediately) ----------------------------
type Atom<T> = { get(): T; set(next: T): void; subscribe(l: (v: T) => void): () => void; listen(l: (v: T) => void): () => void }

function atom<T>(initial: T): Atom<T> {
  let value = initial
  const listeners = new Set<(v: T) => void>()
  return {
    get: () => value,
    set(next) {
      value = next
      listeners.forEach((l) => l(next))
    },
    subscribe(l) {
      listeners.add(l)
      l(value)
      return () => listeners.delete(l)
    },
    listen(l) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
}

export function useValue<T>(a: Atom<T>): T {
  return useSyncExternalStore((cb) => a.listen(() => cb()), a.get, a.get)
}

const actingProfile = query.get('profile') ?? 'alpha'

/** `?notInstalled=1`: no backend of ours in any profile — every plugin method answers like the host does for a
 *  method nobody registered (tui_gateway/contracts/registry.py:74). */
const notInstalled = query.get('notInstalled') === '1'

async function rpc(door: string, method: string, params: Record<string, unknown> = {}, route?: unknown): Promise<unknown> {
  harness.calls.push({ door, method, params, ...(route === undefined ? {} : { route }) })
  if (notInstalled && method.startsWith('plugin.hermes-orchestrator.')) {
    throw new Error(`unknown method: ${method} — not available on this Hermes backend`)
  }
  const answer = await fetch('/rpc', { method: 'POST', body: JSON.stringify({ method, params }) })
  if (!answer.ok) throw new Error(`rpc ${method}: HTTP ${answer.status}`)
  const body = (await answer.json()) as { result: unknown }
  return body.result
}

const routes = [
  { connectionId: 'local', mode: 'local', primary: true, profile: 'default', targetProfile: 'default' },
  { connectionId: 'local', mode: 'local', profile: actingProfile, targetProfile: actingProfile },
]

export const host = {
  state: {
    activeSessionId: atom<string | null>(null),
    busy: atom(false),
    connectionId: atom<string | null>('local'),
    cwd: atom(''),
    focusedSessionId: atom<string | null>(null),
    focusedSessionProfile: atom(actingProfile),
    focusedSessionOwner: atom<{ connectionId: string; profile: string } | null>({ connectionId: 'local', profile: actingProfile }),
    // The window's gateway socket is homed on another profile, as in the live setup: writes must take
    // requestProfile to reach the profile the reads come from.
    gatewayProfile: atom(query.get('gateway') ?? 'default'),
    gateway: atom('open'),
    model: atom('harness-model'),
    profile: atom(actingProfile),
    viewport: atom({ width: window.innerWidth, height: window.innerHeight, narrow: window.innerWidth < 900 }),
  },
  request: (method: string, params?: Record<string, unknown>) => rpc('gateway', method, params),
  requestProfile: (route: unknown, method: string, params?: Record<string, unknown>) => rpc('profile', method, params, route),
  profileRoutes: async () => routes,
  // The app router: recorded, so a check can see where a click sent the person (the page is already open).
  navigate: (path: string) => { harness.calls.push({ door: 'router', method: 'navigate', params: { path } }) },
  retainProfile: async (route: unknown) => {
    harness.calls.push({ door: 'retain', method: 'retainProfile', params: {}, route })
    return () => harness.calls.push({ door: 'release', method: 'retainProfile', params: {}, route })
  },
  openSession: async (id: string, options?: Record<string, unknown>) => {
    harness.calls.push({ door: 'openSession', method: 'openSession', params: { id, ...(options ?? {}) } })
  },
}

window.addEventListener('resize', () => {
  host.state.viewport.set({ width: window.innerWidth, height: window.innerHeight, narrow: window.innerWidth < 900 })
})

export const ROUTES_AREA = 'routes'
export const SIDEBAR_NAV_AREA = 'sidebar.nav'

/** The host's settings deep link (contrib/settings-pages.ts:327-330): a hash-route path. */
export function pluginSettingsHref(plugin?: string, page?: string): string {
  const params = new URLSearchParams({ tab: 'plugins' })
  if (plugin) params.set('plugin', plugin)
  if (plugin && page) params.set('ppage', page)
  return `/settings?${params}`
}

// --- i18n: the host's dotted path walk over the registered bundle ---------------------------------------------
function resolvePath(tree: unknown, key: string): string | undefined {
  let node: unknown = tree
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
      node = (node as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return typeof node === 'string' ? node : undefined
}

/** What the host's `ctx.i18n.t` does: the active locale's string, else English, else the key. */
export function harnessTranslate(key: string): string {
  const bundles = harness.bundles ?? {}
  return resolvePath(bundles[harness.locale], key) ?? resolvePath(bundles.en, key) ?? key
}

export function usePluginI18n(_pluginId: string): (key: string) => string {
  return useMemo(() => (key: string) => {
    const bundles = harness.bundles ?? {}
    return resolvePath(bundles[harness.locale], key) ?? resolvePath(bundles.en, key) ?? key
  }, [])
}

// --- components ----------------------------------------------------------------------------------------------
const v = (name: string, fallback: string): string => `var(${name}, ${fallback})`

const BUTTON: Record<string, CSSProperties> = {
  default: { background: v('--dt-primary', '#2f6bff'), color: '#fff', border: '1px solid transparent' },
  outline: { background: 'transparent', color: v('--ui-text-primary', '#ddd'), border: `1px solid ${v('--ui-stroke-secondary', '#444')}` },
  secondary: { background: v('--ui-bg-tertiary', '#2a2b30'), color: v('--ui-text-primary', '#ddd'), border: '1px solid transparent' },
  ghost: { background: 'transparent', color: v('--ui-text-secondary', '#bbb'), border: '1px solid transparent' },
  destructive: { background: v('--dt-destructive', '#cf2d56'), color: '#fff', border: '1px solid transparent' },
}
const SIZE: Record<string, CSSProperties> = {
  default: { padding: '5px 12px', fontSize: 13 },
  sm: { padding: '3px 10px', fontSize: 12 },
  xs: { padding: '1px 7px', fontSize: 11 },
}

/** Stand-ins for the host's dropdown menu: the trigger toggles, the content renders in place while open
 *  (the host portals it), an item runs `onSelect` and closes — enough for checks to open it and pick. */
const MenuOpen = createContext<{ open: boolean; set: (open: boolean) => void; anchor: { current: HTMLSpanElement | null } }>(
  { open: false, set: () => undefined, anchor: { current: null } })

export function DropdownMenu({ children }: { children?: ReactNode }): JSX.Element {
  const [open, set] = useState(false)
  const anchor = useRef<HTMLSpanElement | null>(null)
  return <MenuOpen.Provider value={{ open, set, anchor }}><span ref={anchor} style={{ display: 'inline-block' }}>{children}</span></MenuOpen.Provider>
}

export function DropdownMenuTrigger({ children }: { children?: ReactNode; asChild?: boolean }): JSX.Element {
  const menu = useContext(MenuOpen)
  const child = Children.only(children) as ReactElement<{ onClick?: () => void }>
  return cloneElement(child, { onClick: () => menu.set(!menu.open), 'aria-haspopup': 'menu', 'aria-expanded': menu.open } as never)
}

export function DropdownMenuContent({ children }: { children?: ReactNode; align?: string }): JSX.Element | null {
  const menu = useContext(MenuOpen)
  if (!menu.open) return null
  // Portalled to the body like the host's Radix content, so a card's overflow cannot clip it.
  const box = menu.anchor.current?.getBoundingClientRect()
  return createPortal(
    <div role="menu" style={{ position: 'fixed', left: box ? Math.max(8, box.right - 180) : 8, top: box ? box.bottom + 4 : 8,
      zIndex: 1000, minWidth: 180, padding: 4,
      background: v('--ui-bg-secondary', '#1f2024'), border: `1px solid ${v('--ui-stroke-secondary', '#444')}`, borderRadius: 6 }}>
      {children}
    </div>,
    document.body,
  )
}

export function DropdownMenuItem({ children, onSelect, disabled, variant = 'default', title }: {
  children?: ReactNode; onSelect?: (event: Event) => void; disabled?: boolean; variant?: string; title?: string
}): JSX.Element {
  const menu = useContext(MenuOpen)
  return (
    <button type="button" role="menuitem" disabled={disabled} title={title} data-variant={variant}
      onClick={() => { onSelect?.(new Event('select')); menu.set(false) }}
      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '4px 8px', font: 'inherit', fontSize: 12,
        background: 'transparent', border: 0, borderRadius: 4, cursor: 'pointer',
        color: variant === 'destructive' ? v('--ui-red', '#e75e78') : 'inherit' }}>
      {children}
    </button>
  )
}

export function DropdownMenuSeparator(): JSX.Element {
  return <div role="separator" style={{ height: 1, margin: '4px 0', background: v('--ui-stroke-secondary', '#444') }} />
}

/** Stand-in for the host's ConfirmDialog (components/ui/confirm-dialog.tsx): a modal portalled to the body with
 *  the title, the sentence, Cancel beside the action; Esc, the backdrop and Cancel decline; Enter confirms; with
 *  `dismissOnConfirm` it closes as soon as `onConfirm` returned. Same roles as Radix (`dialog`, aria-modal), so a
 *  check finds it the way a person sees it. */
export function ConfirmDialog({ open, onClose, onConfirm, title, description, children, confirmLabel = 'Confirm',
  cancelLabel = 'Cancel', destructive = false, dismissOnConfirm = false }: {
  open: boolean; onClose: () => void; onConfirm: () => Promise<void> | void; title: ReactNode; description?: ReactNode
  children?: ReactNode; confirmLabel?: string; busyLabel?: string; doneLabel?: string; cancelLabel?: string
  destructive?: boolean; dismissOnConfirm?: boolean
}): JSX.Element | null {
  const [busy, setBusy] = useState(false)
  if (!open) return null
  const run = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      await onConfirm()
      onClose()
    } finally {
      setBusy(false)
    }
  }
  void dismissOnConfirm
  return createPortal(
    <div data-harness-backdrop onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.45)', display: 'flex',
        alignItems: 'center', justifyContent: 'center' }}>
      <div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !busy) { e.preventDefault(); onClose() }
          if (e.key === 'Enter' && !busy) { e.preventDefault(); void run() }
        }}
        style={{ width: 'min(28rem, calc(100vw - 2rem))', padding: '1rem 1.1rem', borderRadius: 8,
          background: v('--ui-bg-elevated', '#1f2024'), color: v('--ui-text-primary', '#ddd'),
          border: `1px solid ${v('--ui-stroke-secondary', '#444')}`, boxShadow: '0 12px 40px rgba(0,0,0,0.45)' }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{title}</h2>
        {description ? <p style={{ margin: '0.5rem 0 0', fontSize: 13, whiteSpace: 'pre-line',
          color: v('--ui-text-secondary', '#bbb') }}>{description}</p> : null}
        {children}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>{cancelLabel}</Button>
          <Button type="button" variant={destructive ? 'destructive' : 'default'} disabled={busy} autoFocus
            onClick={() => { void run() }}>{confirmLabel}</Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function Button({ variant = 'default', size = 'default', style, asChild: _asChild, ...rest }:
  ComponentProps<'button'> & { variant?: string; size?: string; asChild?: boolean }): JSX.Element {
  return (
    <button
      data-variant={variant}
      {...rest}
      style={{ borderRadius: 6, cursor: rest.disabled ? 'not-allowed' : 'pointer', opacity: rest.disabled ? 0.5 : 1,
        font: 'inherit', fontWeight: 500, lineHeight: 1.4, ...BUTTON[variant], ...SIZE[size], ...style }}
    />
  )
}

const BADGE: Record<string, CSSProperties> = {
  success: { color: v('--ui-green', '#55a583'), background: 'color-mix(in srgb, var(--ui-green, #55a583) 14%, transparent)' },
  warn: { color: v('--ui-yellow', '#c08532'), background: 'color-mix(in srgb, var(--ui-yellow, #c08532) 14%, transparent)' },
  destructive: { color: v('--ui-red', '#e75e78'), background: 'color-mix(in srgb, var(--ui-red, #e75e78) 14%, transparent)' },
  muted: { color: v('--ui-text-secondary', '#bbb'), background: v('--ui-bg-tertiary', '#2a2b30') },
  default: { color: v('--dt-primary', '#6f9bff'), background: 'color-mix(in srgb, var(--dt-primary, #2f6bff) 16%, transparent)' },
  outline: { color: v('--ui-text-secondary', '#bbb'), border: `1px solid ${v('--ui-stroke-secondary', '#444')}` },
  solid: { color: '#fff', background: v('--dt-primary', '#2f6bff') },
}

export function Badge({ variant = 'default', size: _size, style, ...rest }:
  ComponentProps<'span'> & { variant?: string; size?: string }): JSX.Element {
  return (
    <span data-badge={variant} {...rest}
      style={{ display: 'inline-block', padding: '1px 7px', borderRadius: 4, fontSize: 12, fontWeight: 500,
        lineHeight: 1.5, whiteSpace: 'nowrap', ...BADGE[variant], ...style }} />
  )
}

export function Checkbox({ checked, onCheckedChange, disabled, ...rest }: {
  checked?: boolean | 'indeterminate'
  onCheckedChange?: (checked: boolean | 'indeterminate') => void
  disabled?: boolean
  id?: string
  'aria-label'?: string
}): JSX.Element {
  return (
    <button type="button" role="checkbox" aria-checked={checked === true} disabled={disabled} {...rest}
      onClick={() => onCheckedChange?.(!(checked === true))}
      style={{ width: 15, height: 15, borderRadius: 3, padding: 0, flex: '0 0 auto', cursor: 'pointer',
        border: `1px solid ${v('--ui-stroke-primary', '#666')}`,
        background: checked === true ? v('--dt-primary', '#2f6bff') : 'transparent', color: '#fff', fontSize: 10 }}>
      {checked === true ? '✓' : ''}
    </button>
  )
}

export function Input({ size: _size, containerClassName: _c, className, ...rest }:
  Omit<ComponentProps<'input'>, 'size'> & { size?: string; containerClassName?: string }): JSX.Element {
  return <input className={['desktop-input-chrome', className].filter(Boolean).join(' ')} {...rest}
    style={{ padding: '5px 9px', borderRadius: 3, borderWidth: 1, borderStyle: 'solid', font: 'inherit', fontSize: 12,
      width: '100%', boxSizing: 'border-box', color: v('--ui-text-primary', '#ddd'), ...rest.style }} />
}

export function Textarea({ size: _size, className, ...rest }: ComponentProps<'textarea'> & { size?: string }): JSX.Element {
  return <textarea className={['desktop-input-chrome', className].filter(Boolean).join(' ')} {...rest}
    style={{ padding: '5px 9px', borderRadius: 3, borderWidth: 1, borderStyle: 'solid', font: 'inherit', fontSize: 12,
      width: '100%', boxSizing: 'border-box', color: v('--ui-text-primary', '#ddd'), ...rest.style }} />
}

export function SegmentedControl<T extends string>({ options, value, onChange }: {
  options: ReadonlyArray<{ id: T; label: ReactNode }>
  value: T
  onChange: (id: T) => void
  sizing?: string
  className?: string
}): JSX.Element {
  return (
    <div role="radiogroup" style={{ display: 'inline-flex', gap: 2, padding: 2, borderRadius: 6,
      background: v('--ui-bg-tertiary', '#2a2b30') }}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}
          style={{ border: 0, borderRadius: 4, padding: '2px 9px', font: 'inherit', fontSize: 12, cursor: 'pointer',
            background: o.id === value ? v('--ui-bg-elevated', '#33343a') : 'transparent',
            color: o.id === value ? v('--ui-text-primary', '#eee') : v('--ui-text-secondary', '#aaa') }}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const TabsContext = createContext<{ value: string; set: (v: string) => void }>({ value: '', set: () => undefined })

export function Tabs({ value, onValueChange, children, style }: {
  value: string; onValueChange: (value: string) => void; children: ReactNode; style?: CSSProperties
}): JSX.Element {
  return <TabsContext.Provider value={{ value, set: onValueChange }}><div style={style}>{children}</div></TabsContext.Provider>
}

export function TabsList({ children, style, ...rest }: { children: ReactNode; style?: CSSProperties; 'aria-label'?: string }): JSX.Element {
  return <div role="tablist" {...rest} style={{ display: 'flex', gap: 2, padding: 3, borderRadius: 8,
    background: v('--ui-bg-secondary', '#202126'), ...style }}>{children}</div>
}

export function TabsTrigger({ value, children, style, disabled }: {
  value: string; children: ReactNode; style?: CSSProperties; disabled?: boolean
}): JSX.Element {
  const tabs = useContext(TabsContext)
  const on = tabs.value === value
  return (
    <button type="button" role="tab" aria-selected={on} disabled={disabled} onClick={() => tabs.set(value)}
      style={{ border: 0, borderRadius: 6, padding: '4px 12px', font: 'inherit', fontSize: 13, cursor: 'pointer',
        fontWeight: on ? 600 : 500, background: on ? v('--ui-bg-elevated', '#33343a') : 'transparent',
        color: on ? v('--ui-text-primary', '#eee') : v('--ui-text-secondary', '#aaa'), ...style }}>
      {children}
    </button>
  )
}
