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
  import type { ReactNode } from 'react'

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
     *  verified: /opt/hermes-agent/apps/desktop/src/contrib/plugin.ts:396 (`rest:` wiring),
     *  /opt/hermes-agent/apps/desktop/src/api/plugins.ts:73 (`pluginRest`, scoping comment :68-72) */
    rest<T = unknown>(path: string, opts?: { method?: string; body?: unknown }): Promise<T>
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
      /** Gateway socket state: 'idle' | 'connecting' | 'open' | …. Not turn-busy.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:599 */
      gateway: ReadableAtom<string>
      /** Current main model slug.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:601 */
      model: ReadableAtom<string>
      /** Active gateway profile key.
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:606 */
      profile: ReadableAtom<string>
      /** Window geometry ({ width, height, narrow }).
       *  verified: /opt/hermes-agent/apps/desktop/src/sdk/index.ts:608 */
      viewport: ReadableAtom<ViewportRect>
    }
  }
}
