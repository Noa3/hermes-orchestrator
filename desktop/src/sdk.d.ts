/**
 * Ambient declaration for `@hermes/plugin-sdk`.
 *
 * The real package is not installed in this workspace; at runtime the host rewrites this exact
 * specifier to a shim that re-exports the live SDK namespace (verified:
 * /opt/hermes-agent/apps/desktop/src/sdk/runtime.ts:61-70 — `sdkImportMap`). This file declares
 * ONLY the members our pane uses, and every member carries a `// verified:` comment pointing at
 * the host source line that proves it exists. Anything not listed here must not be used: if it is
 * not declared, TypeScript refuses it, which is the point.
 *
 * `react` and `react/jsx-runtime` are NOT declared here at all: they are installed as dev-only
 * type packages pinned to the host's exact React (`"react": "19.3.0"` → `@types/react 19.3.0`,
 * /opt/hermes-agent/apps/desktop/package.json:149), so JSX and hook types are checked against
 * React's real declarations instead of a hand-written subset that would quietly accept code the
 * host cannot render. At RUNTIME no React ships in our bundle either way — esbuild keeps all four
 * legal specifiers external (src/sdk/runtime.ts:61-70 rewrites them to shims over the app's own
 * singletons; a second React instance would break hooks).
 */

declare module '@hermes/plugin-sdk' {
  import type { ComponentProps, CSSProperties, ReactNode } from 'react'
  import type { JSX } from 'react/jsx-runtime'

  /** Window geometry + responsive posture, as `host.state.viewport` reports it.
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/viewport.ts:9 (interface ViewportRect) */
  export interface ViewportRect {
    width: number
    height: number
    narrow: boolean
  }

  /** A nanostores-style readable atom — what every `host.state.*` member is. The host's own
   *  helper types them this way and the SDK header documents `.get()` / subscribe as the
   *  non-React read path.
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:135 (readonlyAtom returns ReadableAtom<T>)
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:16 (header: "nanostore atoms; `.get()` or subscribe; `useValue` in React") */
  export interface ReadableAtom<T> {
    get(): T
    subscribe(listener: (value: T) => void): () => void
  }

  /** `PluginProfileRoute`, verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/profile-request.ts:7-16 */
  export interface ProfileRoute {
    connectionId: string
    mode: 'local' | 'remote'
    primary?: true
    profile: string
    targetProfile: string
  }

  /** Payload of a `routes` contribution's `data`.
   *  verified: /opt/hermes-agent/apps/desktop/src/app/routes.ts:111 (interface RouteContribution, field `path: string`) */
  export interface RouteContribution {
    path: string
  }

  /** Payload of a `sidebar.nav` contribution's `data`.
   *  verified: /opt/hermes-agent/apps/desktop/src/app/routes.ts:151 (interface SidebarNavContribution) */
  export interface SidebarNavContribution {
    codicon: string
    label: string
    path: string
  }

  /** One registered contribution. Required `id` + `area`; a UI contribution carries `render`,
   *  a data contribution carries `data`. This is the shape after the host namespaces `id`
   *  (scope() at src/contrib/plugin.ts:380) — from `ctx.register*` we pass our bare id.
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/types.ts:25-53 (interface Contribution)
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/types.ts:25 (PluginContribution = Omit<Contribution,'source'|'id'> & { id }) */
  export interface PluginContribution {
    id: string
    area: string
    title?: string
    order?: number
    when?: () => boolean
    enabled?: boolean
    render?: () => ReactNode
    data?: unknown
  }

  /** Options accepted by `ctx.rest`. Exactly the host's interface, minus nothing we add.
   *  verified: /opt/hermes-agent/apps/desktop/src/api/plugins.ts:45-52 (interface PluginRestOptions) */
  export interface PluginRestOptions {
    method?: string
    body?: unknown
    /** Single-file multipart upload — unused by this plugin, declared so the type is honest. */
    upload?: { filename: string; contentType?: string; bytes: ArrayBuffer }
    timeoutMs?: number
  }

  /** The `register(ctx)` context. Declared here with ONLY the members we call; the host object
   *  has more (19 members, src/contrib/plugin.ts:388-406) which we deliberately do not use.
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:119 (`register(c): () => void`)
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:121 (`registerMany(cs): () => void`) */
  export interface PluginContext {
    /** Namespaced provenance tag, `'plugin:<id>'`.
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:117 (readonly source) */
    readonly source: string
    register(contribution: PluginContribution): () => void
    registerMany(contributions: PluginContribution[]): () => void
    /** REST into THIS plugin's own namespace: `path` is relative to
     *  `/api/plugins/<pluginId>`, so `rest('/status')` hits `/api/plugins/hermes-orchestrator/status`
     *  and a plugin can never address another namespace or a core route. Profile-aware.
     *  Resolves to the PARSED body (`Promise<T>`), so a non-2xx answer arrives as a thrown error.
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:396 (`rest:` wiring),
     *  /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:154 (`rest: <T>(path, opts?) => Promise<T>`),
     *  /opt/hermes-agent/apps/desktop/src/api/plugins.ts:73-89 (`pluginRest` returns `hermesApi<T>(…)`,
     *  namespace scoping + `..` guard at :57-68) */
    rest<T = unknown>(path: string, opts?: PluginRestOptions): Promise<T>
    /** Push from the gateway stream this app is already reading. `type` is a plain string, so a name
     *  that no listener knows about is a silent no-op — never invent one. `'*'` matches everything.
     *  The listener gets the WHOLE envelope (body under `.payload`), and a listener can never affect
     *  app flow (fan-out happens after plugins hear it, exceptions are caught per listener).
     *  Returns a disposer; the host also tracks it when called during `register()`.
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:135 (`onEvent: (type, listener) => () => void`)
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:394 (`onEvent: (type, listener) => track(onGatewayEvent(type, listener))`)
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/events.ts:55 (wildcard `'*'` fan-out)
     *  verified: /opt/hermes-agent/apps/desktop/src/app/contrib/wiring.tsx:935-939 (plugin fan-out point) */
    onEvent(type: string, listener: (event: GatewayEnvelope) => void): () => void
    /** Inbound-only push from THIS plugin's own server websocket: `path` is relative to
     *  `/api/plugins/<pluginId>` and may carry a query string. The return value is a bare disposer with
     *  NO members — there is no `send`, no `close`, no state — and there is no open/error callback, so
     *  liveness can only be inferred from frames actually arriving. With no gateway it fails SILENTLY
     *  (no bridge or an OAuth remote returns without dialing; a refused dial stops after 5 tries).
     *  Consequence for this pane: it cannot replace cursor polling, and our backend mounts no
     *  `@router.websocket`, so we do not call it.
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:159 (`socket: (path, onMessage) => () => void`)
     *  verified: /opt/hermes-agent/apps/desktop/src/api/plugins.ts:145, :284-288 (disposer has no members)
     *  verified: /opt/hermes-agent/apps/desktop/src/api/plugins.ts:232 (onMessage receives parsed JSON)
     *  verified: /opt/hermes-agent/apps/desktop/src/api/plugins.ts:183-186, :117-119, :92 (silent / null / stopped-after-5) */
    socket(path: string, onMessage: (data: unknown) => void): () => void
    /** Scoped i18n for THIS plugin. Register the locale bundles once in `register()`; every component
     *  then translates with `usePluginI18n(id)`, which resolves against the language the user chose for
     *  Hermes Desktop. Registration is not selection — it only makes the strings available.
     *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:65-84 (interface PluginI18n),
     *  :181-188 (`createPluginI18n`: register / onLocaleChange / registerAppLocale / t),
     *  /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1700-1730 (`ctx.i18n` in the public export list) */
    i18n: PluginI18n
    /** Namespaced JSON persistence, app-wide (keys live under `hermes.plugin.<id>.`; plugins cannot read each
     *  other's). Holds the orchestrator-bot choice, which is one choice for the whole app, not one per bot.
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/contrib/plugin.ts:55-61 (`PluginStorage`),
     *  :191-192 (`storage: PluginStorage`), :412 (`storage: createPluginStorage(pluginId)`) */
    readonly storage?: PluginStorage
    /** A page of this plugin under Settings ▸ Plugins. Returns a disposer.
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/contrib/plugin.ts:127 (signature), :400 (wiring),
     *  ~/.hermes/hermes-agent/apps/desktop/src/contrib/settings-pages.ts:47-60 (`PluginSettingsPage`) */
    registerSettingsPage?(page: PluginSettingsPage): () => void
    /** A cleanup the host runs when the plugin unloads or is disabled — for timers and subscriptions that are
     *  not contributions. verified: ~/.hermes/hermes-agent/apps/desktop/src/contrib/plugin.ts:128-131, :401 */
    onDispose?(fn: () => void): void
    /** The curated OS door. `notify` is a native notification attributed to this plugin: shown only while the
     *  person is away from Hermes, throttled per plugin, gated by Settings ▸ Notifications ▸ Plugin
     *  notifications; `activate` is where a click lands (a hash path such as `/hermes-orchestrator`).
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/contrib/plugin.ts:63-75, :407;
     *  ~/.hermes/hermes-agent/apps/desktop/src/store/native-notifications.ts:409-424 */
    readonly os?: {
      notify(input: { title: string; body?: string; silent?: boolean; activate?: string }): void
    }
  }

  export interface PluginStorage {
    get<T>(key: string, fallback: T): T
    set(key: string, value: unknown): void
    remove(key: string): void
  }

  export interface PluginSettingsPage {
    /** Unique within the plugin (namespaced to `<pluginId>:<id>` on register). */
    id: string
    /** Rail label and breadcrumb. */
    title: string
    /** Codicon name for the rail; a plug when omitted. */
    icon?: string
    order?: number
    render: () => ReactNode
  }

  /** Hash-route path to Settings ▸ Plugins (▸ entry (▸ sub-page)), e.g. `/settings?tab=plugins&plugin=<id>`.
   *  verified: ~/.hermes/hermes-agent/apps/desktop/src/contrib/settings-pages.ts:327-330,
   *  ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:1700-1701 (public export) */
  export function pluginSettingsHref(plugin?: string, page?: string): string

  /** What `onEvent` hands a listener: the gateway envelope, not the body.
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/events.ts:11 (`GatewayEventListener = (event: GatewayEvent) => void`)
   *  verified: /opt/hermes-agent/apps/shared/src/gateway-events.ts:57-83 (envelope fields) */
  export interface GatewayEnvelope {
    readonly type: string
    readonly session_id?: string
    readonly profile?: string
    readonly connectionId?: string
    /** True when the frame was replayed from the buffer rather than observed live. */
    readonly replayed?: boolean
    readonly payload?: unknown
  }

  /** The default export the host expects from `plugin.js`: `{ id, register }` at minimum.
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/runtime-loader.ts:436
   *            (`throw new Error(\`${origin} has no valid default HermesPlugin export\`)` — the guard above it)
   *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:195 (HermesPlugin descriptor) */
  export interface HermesPlugin {
    id: string
    name?: string
    description?: string
    defaultEnabled?: boolean
    capabilities?: readonly string[]
    register(ctx: PluginContext): void | (() => void)
  }

  /** The area constant strings we contribute to. Re-exported by the SDK barrel from src/app/routes.ts.
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1591-1592 (ROUTES_AREA, SIDEBAR_NAV_AREA re-export)
   *  verified: /opt/hermes-agent/apps/desktop/src/app/routes.ts:108 (`export const ROUTES_AREA = 'routes'`)
   *  verified: /opt/hermes-agent/apps/desktop/src/app/routes.ts:148 (`export const SIDEBAR_NAV_AREA = 'sidebar.nav'`) */
  export const ROUTES_AREA: string
  export const SIDEBAR_NAV_AREA: string

  /** Subscribe a React component to a `host.state` atom (nanostores' useStore, re-exported).
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1978 (`export { useStore as useValue } from '@nanostores/react'`) */
  export function useValue<T>(atom: ReadableAtom<T>): T

  /** The host door. Declared with ONLY the `state` members this pane reads; each is a readonly
   *  nanostore atom, so it is reactive through `useValue`.
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:559 (`export const host = {`)
   *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:560 (`state: {`) */
  export const host: {
    state: {
      /** Runtime id of the active chat session (null on a fresh draft).
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:562 */
      activeSessionId: ReadableAtom<null | string>
      /** True while the focused chat is working after a send.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:571 */
      busy: ReadableAtom<boolean>
      /** Registry source that owns the active gateway, when source-scoped.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:575 */
      connectionId: ReadableAtom<null | string>
      /** Active workspace cwd ('' when detached).
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:577 */
      cwd: ReadableAtom<string>
      /** Runtime id of the FOCUSED chat session.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:581 */
      focusedSessionId: ReadableAtom<null | string>
      /** Owner profile of the focused chat.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:588 */
      focusedSessionProfile: ReadableAtom<string>
      /** Connection-qualified owner of the focused chat — the owner `ctx.rest` sends our reads to
       *  (apps/desktop/src/api/plugins.ts `pluginRequestScope`). Optional: older desktops lack it.
       *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:524-526,
       *  store/focused-agent.ts:36-39 (`FocusedAgentOwner { connectionId: string; profile: string }`) */
      focusedSessionOwner?: ReadableAtom<{ connectionId: string; profile: string } | null>
      /** The profile the window's gateway socket — and so `host.request` — is homed on. "One backend serves
       *  every agent, so this does not follow the chat on screen." Optional: older desktops lack it.
       *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:551-554 */
      gatewayProfile?: ReadableAtom<string>
      /** Gateway socket state: 'idle' | 'connecting' | 'open' | …. Not turn-busy.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:599 */
      gateway: ReadableAtom<string>
      /** Current main model slug.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:601 */
      model: ReadableAtom<string>
      /** "The agent the plugin is being used for: the focused chat's owner, a draft's agent, else the
       *  window's own agent" — the profile our reads go to. NOT the gateway profile (see `gatewayProfile`).
       *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:548-550 */
      profile: ReadableAtom<string>
      /** Window geometry ({ width, height, narrow }).
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:608 */
      viewport: ReadableAtom<ViewportRect>
    }
    /** Gateway JSON-RPC — the same door the app itself uses. Lazy: it resolves the live socket per
     *  call, and THROWS `'Hermes gateway unavailable'` before the first socket opens, so every call
     *  site here catches and turns it into a visible gap instead of a silent empty table.
     *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1461 (`request: async <T>(method, params = {}, timeoutMs?)`)
     *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1463-1467 (throw before first socket) */
    request<T = unknown>(method: string, params?: Record<string, unknown>, timeoutMs?: number): Promise<T>
    /** Open a stored session the way the app's own surfaces do (navigation, not a profile switch by
     *  default). Used for "Open session" on a project whose planning agent may be waiting for the person.
     *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:767 (`openSession: async (storedSessionId,
     *  options = {})`), :211-226 (interface PluginOpenSessionOptions; all fields optional) */
    openSession(storedSessionId: string, options?: {
      awaitHydration?: boolean
      forceResume?: boolean
      /** The profile that owns the session, so its RPCs reach that profile's backend.
       *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:244-245, :783-785 */
      profile?: null | string
    }): Promise<void>
    /** Gateway JSON-RPC on a named profile's route instead of the window's gateway socket. Optional: older
     *  desktops lack it, and `scope.ts` refuses rather than fall back to `request`.
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:1272-1278 (`requestProfile`),
     *  sdk/profile-request.ts:24-77 (`requestPluginProfile`: descriptor, or a bare name for a sole local source) */
    requestProfile?<T = unknown>(route: ProfileRoute | string, method: string, params?: Record<string, unknown>,
      timeoutMs?: number): Promise<T>
    /** Credential-free route descriptors, identity (connectionId, profile).
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:1254, sdk/profile-request.ts:117-139 */
    profileRoutes?(connectionId?: string): Promise<ProfileRoute[]>
    /** Navigate the app router (a hash route such as a plugin page's path).
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:578-590 (`navigate`) */
    navigate?(path: string): void
    /** Hold a route's socket open across a session-scoped sequence; returns a once-only release.
     *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:1296-1315 (`retainProfile`, #93602) */
    retainProfile?(route: ProfileRoute | string): Promise<() => void>
    /** Scoped i18n. Register this plugin's locale bundles ONCE in `register()`; the pane then translates
     *  with `usePluginI18n(id)`, which resolves against the language the user chose for Hermes Desktop —
     *  so the pane follows the app and needs no language control of its own. Registration is not
     *  selection: it only makes the strings available for the locales the app can select.
     *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1415 (`i18n: i18nHost`),
     *  /opt/hermes-agent/apps/desktop/src/sdk/index.ts:1700-1730 (the `ctx.i18n` door and its exports),
     *  /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:65-84 (interface PluginI18n),
     *  :181-188 (`createPluginI18n`: register/onLocaleChange/registerAppLocale/t),
     *  :396 (`rest`-style ctx wiring lives in contrib/plugin.ts; this member is namespaced the same way) */
    i18n: PluginI18n
  }

  /** One locale's messages: flat dotted keys (`'pane.title'`) or nested objects. This pane uses flat
   *  keys, so a key is greppable in both the source and the bundle.
   *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:43-45 (interface PluginMessages) */
  export interface PluginMessages {
    [key: string]: PluginMessages | string | ((...args: unknown[]) => string)
  }

  /** Locale → messages. A bundle for a locale the app cannot select is simply never resolved.
   *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:50-52 (type PluginLocaleBundles) */
  export type PluginLocaleBundles = Partial<Record<string, PluginMessages>> & {
    [locale: string]: PluginMessages | undefined
  }

  /** Resolve a key for this plugin; falls back to English, then the raw key.
   *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:54-56, :169-177 (`translatePlugin`) */
  export type PluginTranslate = (key: string, ...args: unknown[]) => string

  export interface PluginI18n {
    /** Merge this plugin's locale bundles. Returns a disposer; the host also drops them on unload.
     *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:66-69, :183 */
    register(bundles: PluginLocaleBundles, wording?: { redesign?: PluginLocaleBundles }): () => void
    /** Non-reactive translator against the app's ACTIVE locale — for labels a hook cannot reach.
     *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:70-72, :186 */
    t: PluginTranslate
    /** Observe locale changes (not the initial registration), for rebuilding static labels.
     *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:73-75, :184 */
    onLocaleChange(listener: () => void): () => void
    /** Add a language for the WHOLE app. Registering never changes the active language.
     *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:76-83, :185 */
    registerAppLocale(id: string, registration: unknown): () => void
  }

  /** Reactive translator for React UI: re-renders on a locale switch and on a late bundle registration.
   *  This is what binds the pane to the user's Hermes language instead of a control of our own.
   *  verified: /opt/hermes-agent/apps/desktop/src/i18n/plugin-i18n.ts:190-207 (`usePluginI18n`) */
  export function usePluginI18n(pluginId: string): PluginTranslate

  // ── The host's own UI components ─────────────────────────────────────────────────────────────
  // The pane draws its controls with these instead of hand-styled HTML, so it looks and behaves like
  // the rest of Hermes Desktop: same shapes, focus rings, disabled states, and every colour from the
  // active theme (light/dark, theme switch, live accent override). Props are declared only as far as
  // the pane uses them. Paths are the running build's source (apps/desktop at 3158e0779a).

  type HostButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'chip' | 'ghost' | 'link' | 'text'
  type HostButtonSize = 'default' | 'xs' | 'sm' | 'lg' | 'inline' | 'icon' | 'icon-xs' | 'icon-sm'

  /** verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:1609; components/ui/button.tsx:17-61
   *  (variants), :86 (`function Button`) */
  export function Button(
    props: ComponentProps<'button'> & { variant?: HostButtonVariant; size?: HostButtonSize; asChild?: boolean },
  ): JSX.Element

  /** The host's dropdown menu (Radix underneath). verified: sdk/index.ts:1646-1652;
   *  components/ui/dropdown-menu.tsx:179 (Root), :187 (Trigger), :465 (Content), :553 (Item: `variant`
   *  'default' | 'destructive', Radix `onSelect`), :661 (Separator) */
  export function DropdownMenu(props: { children?: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void }): JSX.Element
  export function DropdownMenuTrigger(props: { children?: ReactNode; asChild?: boolean }): JSX.Element
  export function DropdownMenuContent(props: { children?: ReactNode; align?: 'start' | 'center' | 'end'; className?: string }): JSX.Element
  export function DropdownMenuItem(props: {
    children?: ReactNode
    onSelect?: (event: Event) => void
    disabled?: boolean
    variant?: 'default' | 'destructive'
    title?: string
  }): JSX.Element
  export function DropdownMenuSeparator(props: Record<string, never>): JSX.Element

  /** The app's one confirmation window — the same one Hermes asks through before a guarded model switch
   *  ("Switch anyway" / "Keep current model"): a title, a sentence, Cancel beside the action; Esc, the
   *  backdrop and Cancel all decline, and a destructive confirm opens with focus on Cancel (portal shell).
   *  verified: ~/.hermes/hermes-agent/apps/desktop/src/sdk/index.ts:1617 (`export { ConfirmDialog }`);
   *  components/ui/confirm-dialog.tsx:18-36 (props), :49 (`export function ConfirmDialog`);
   *  lib/guarded-model-switch.ts (the model-switch confirm routes through it) */
  export function ConfirmDialog(props: {
    open: boolean
    onClose: () => void
    /** Does the work; throwing keeps the dialog open with the error shown. */
    onConfirm: () => Promise<void> | void
    title: ReactNode
    description?: ReactNode
    children?: ReactNode
    confirmLabel?: string
    busyLabel?: string
    doneLabel?: string
    cancelLabel?: string
    destructive?: boolean
    /** Close as soon as onConfirm resolves. */
    dismissOnConfirm?: boolean
  }): JSX.Element

  /** verified: sdk/index.ts:1608; components/ui/badge.tsx:13-26 (variants), :37 (`export function Badge`) */
  export function Badge(
    props: ComponentProps<'span'> & {
      variant?: 'default' | 'muted' | 'success' | 'warn' | 'destructive' | 'outline' | 'solid'
      size?: 'default' | 'xs'
      asChild?: boolean
    },
  ): JSX.Element

  /** Radix checkbox. verified: sdk/index.ts:1610; components/ui/checkbox.tsx:10 (`function Checkbox`, props
   *  of CheckboxPrimitive.Root) */
  export function Checkbox(props: {
    checked?: boolean | 'indeterminate'
    onCheckedChange?: (checked: boolean | 'indeterminate') => void
    disabled?: boolean
    id?: string
    'aria-label'?: string
    style?: CSSProperties
  }): JSX.Element

  type HostControlSize = 'xs' | 'sm' | 'default' | 'lg'

  /** verified: sdk/index.ts:1657; components/ui/input.tsx:9-19; components/ui/control.ts:14-19 (sizes) */
  export function Input(
    props: Omit<ComponentProps<'input'>, 'size' | 'prefix'> & { size?: HostControlSize; containerClassName?: string },
  ): JSX.Element

  /** verified: sdk/index.ts:1689; components/ui/textarea.tsx:7 */
  export function Textarea(props: ComponentProps<'textarea'> & { size?: HostControlSize }): JSX.Element

  /** One-row toggle for small mutually exclusive choices (the host's own filters use it).
   *  verified: sdk/index.ts:1675; components/ui/segmented-control.tsx:6-29 */
  export function SegmentedControl<T extends string>(props: {
    options: ReadonlyArray<{ id: T; label: ReactNode }>
    value: T
    onChange: (id: T) => void
    disabled?: boolean
    sizing?: 'equal' | 'content'
    className?: string
  }): JSX.Element

  /** Radix tabs (arrow-key navigation, roving focus). verified: sdk/index.ts:1688; components/ui/tabs.tsx:6-35 */
  export function Tabs(props: {
    value: string
    onValueChange: (value: string) => void
    children: ReactNode
    style?: CSSProperties
  }): JSX.Element
  export function TabsList(props: { children: ReactNode; style?: CSSProperties; 'aria-label'?: string }): JSX.Element
  export function TabsTrigger(props: { value: string; children: ReactNode; style?: CSSProperties; disabled?: boolean }): JSX.Element

  /** The host's dropdown (Radix Select): the trigger is a `combobox` in the app's input chrome, the list opens in
   *  the app's menu surface with a check on the chosen item. An item's `value` must not be the empty string.
   *  verified: sdk/index.ts:1676-1684; components/ui/select.tsx:17 (Root), :21-44 (Trigger, `size` from
   *  control.ts:14-19), :46 (Value), :50-95 (Content, portalled), :105-137 (Item, `hint`) */
  export function Select(props: {
    value?: string
    onValueChange?: (value: string) => void
    disabled?: boolean
    open?: boolean
    onOpenChange?: (open: boolean) => void
    children?: ReactNode
  }): JSX.Element
  export function SelectTrigger(props: {
    children?: ReactNode
    size?: HostControlSize
    style?: CSSProperties
    id?: string
    title?: string
    'aria-label'?: string
  }): JSX.Element
  export function SelectValue(props: { children?: ReactNode; placeholder?: ReactNode }): JSX.Element
  export function SelectContent(props: { children?: ReactNode; align?: 'start' | 'center' | 'end' }): JSX.Element
  export function SelectItem(props: { value: string; children?: ReactNode; disabled?: boolean; hint?: ReactNode }): JSX.Element

  /** Radix switch, the app's one on/off control. verified: sdk/index.ts:1687; components/ui/switch.tsx:37-49 */
  export function Switch(props: {
    checked?: boolean
    onCheckedChange?: (checked: boolean) => void
    disabled?: boolean
    size?: 'default' | 'xs'
    id?: string
    'aria-label'?: string
  }): JSX.Element

  /** THE settings row of core Settings: title and description, the control beside them on a wide pane and under
   *  them on a narrow one (a container query on the row itself), `below` under the description.
   *  verified: sdk/index.ts:1554-1558 ("Use them for preference rows in plugin panes"); app/settings/primitives.tsx:153-212 */
  export function ListRow(props: {
    title: ReactNode
    description?: ReactNode
    hint?: ReactNode
    action?: ReactNode
    below?: ReactNode
    id?: string
    wide?: boolean
  }): JSX.Element
}
