/** One profile for every door the pane uses.
 *
 *  Hermes Desktop hands a plugin two doors that can point at DIFFERENT profiles:
 *
 *  * `ctx.rest` — our reads — goes to the backend of "the agent the plugin is used for": the owner of the
 *    focused chat (apps/desktop/src/api/plugins.ts `pluginRequestScope`, `$focusedAgentOwner`).
 *  * `host.request` — the gateway JSON-RPC door — goes to the window's gateway socket, whose profile
 *    "does not follow the chat on screen" (apps/desktop/src/sdk/index.ts, `host.state.gatewayProfile`).
 *
 *  With a chat of profile `code` focused in a window homed on `default`, the pane read `code` and wrote
 *  `default`: a project created here landed in another profile's database, and the planning agent was
 *  started in yet another profile than the one whose board it would plan for. This module makes every
 *  host call follow the same owner the reads follow. Where that owner is not the gateway's profile, the
 *  call goes through `host.requestProfile` on that profile's route; a desktop without that door refuses
 *  the call — nothing is ever sent to the gateway's profile in its place.
 *
 *  Kept free of SDK imports (the host is injected), like `planRun.ts`, so `desktop/test/scope.test.ts`
 *  can say which door each call took without a running desktop.
 */

/** The host's credential-free route descriptor (apps/desktop/src/sdk/profile-request.ts `PluginProfileRoute`). */
export type ProfileRoute = {
  connectionId: string
  mode: 'local' | 'remote'
  primary?: true
  /** Desktop profile used to select the connection route. */
  profile: string
  /** Backend Hermes profile served by that route. */
  targetProfile: string
}

export type Owner = { connectionId: string | null; profile: string }

export type Request = <T = unknown>(method: string, params: Record<string, unknown>, timeoutMs?: number) => Promise<T>

/** What this module needs from `host`, so a test can stand in for it. The optional members are feature-
 *  detected: they exist in the Desktop this was written against, not necessarily in every one. */
export interface ScopeHost {
  /** `host.state.focusedSessionOwner` — the owner `ctx.rest` uses. */
  owner(): Owner | null
  /** `host.state.profile` — the same owner's profile, for desktops without the owner atom. */
  focusedProfile(): string
  /** `host.state.gatewayProfile` — the profile `host.request` reaches. */
  gatewayProfile(): string
  /** `host.state.connectionId` — the registry source of the gateway socket (null on the local pool). */
  connectionId(): string | null
  /** The orchestrator bot chosen in Settings (`orchestrator.ts`), or null: follow the focused chat. */
  chosen?(): string | null
  request: Request
  requestProfile?: <T = unknown>(route: ProfileRoute | string, method: string, params: Record<string, unknown>,
    timeoutMs?: number) => Promise<T>
  profileRoutes?: (connectionId?: string) => Promise<ProfileRoute[]>
  retainProfile?: (route: ProfileRoute | string) => Promise<() => void>
}

export type Acting = Owner & {
  /** True when the gateway socket already IS this profile, so `host.request` is the right door. */
  viaGateway: boolean
  /** True when this profile was chosen as the orchestrator, false when it only follows the focused chat. */
  chosen: boolean
}

/** The host's own normalisation for a profile key: the empty name is the launch profile, case is folded. */
function key(profile: string | null | undefined): string {
  const trimmed = (profile ?? '').trim().toLowerCase()
  return trimmed === '' ? 'default' : trimmed
}

/** The profile every call of this pane acts on: the chosen orchestrator when there is one — whichever bot's
 *  chat is focused — else the owner of the focused chat, which is where `ctx.rest` would read. */
export function actingProfile(h: ScopeHost): Acting {
  const chosen = (h.chosen?.() ?? '').trim()
  if (chosen) {
    // A profile belongs to one gateway: the chosen orchestrator is addressed on the window's own connection.
    const connectionId = h.connectionId()
    return { profile: chosen, connectionId, viaGateway: key(chosen) === key(h.gatewayProfile()), chosen: true }
  }
  const owner = h.owner()
  const profile = (owner?.profile ?? '').trim() || h.focusedProfile().trim() || 'default'
  const connectionId = owner?.connectionId ?? h.connectionId()
  const gatewayConnection = h.connectionId()
  const sameConnection = !connectionId || !gatewayConnection || connectionId === gatewayConnection
  return { profile, connectionId, viaGateway: key(profile) === key(h.gatewayProfile()) && sameConnection, chosen: false }
}

async function routeFor(h: ScopeHost, acting: Acting): Promise<ProfileRoute | string> {
  if (h.profileRoutes) {
    // A failing inventory is a reason to try the bare name, never a reason to fall back to the gateway.
    const routes = await h.profileRoutes(acting.connectionId ?? undefined).catch((): ProfileRoute[] => [])
    const hit = routes.find((r) => key(r.profile) === key(acting.profile)
      && (!acting.connectionId || r.connectionId === acting.connectionId))
    if (hit) return hit
  }
  // The host accepts a bare profile name only where it is unambiguous (a sole local source) and says so
  // itself otherwise — an error the person sees, not a silent write elsewhere.
  return acting.profile
}

function refuse(acting: Acting, gateway: string): never {
  throw new Error(`This Hermes Desktop cannot address profile "${acting.profile}" from a plugin (no `
    + `host.requestProfile), and its default door reaches profile "${gateway}" instead — nothing was sent, `
    + `so nothing landed in the wrong profile. Focus a chat of profile "${gateway}" to use the orchestrator there.`)
}

/** One host call on the acting profile. */
export async function scopedRequest<T = unknown>(h: ScopeHost, method: string, params: Record<string, unknown>,
  timeoutMs?: number): Promise<T> {
  const acting = actingProfile(h)
  if (acting.viaGateway) return h.request<T>(method, params, timeoutMs)
  if (!h.requestProfile) refuse(acting, h.gatewayProfile())
  const route = await routeFor(h, acting)
  return h.requestProfile<T>(route, method, params, timeoutMs)
}

/** Several host calls that belong together on the acting profile — `session.create` then `prompt.submit`.
 *  On a secondary profile each `requestProfile` is its own lease, and the gateway reaps a session whose
 *  socket closed between two calls (sdk/index.ts `retainProfile`, #93602), so the route is held open from
 *  the first call to the last and released however the sequence ends. */
export async function scopedSequence<T>(h: ScopeHost, run: (request: Request) => Promise<T>): Promise<T> {
  const acting = actingProfile(h)
  if (acting.viaGateway) return run(h.request)
  if (!h.requestProfile) refuse(acting, h.gatewayProfile())
  const route = await routeFor(h, acting)
  const requestProfile = h.requestProfile
  const release = h.retainProfile ? await h.retainProfile(route) : null
  try {
    return await run(<R = unknown>(method: string, params: Record<string, unknown>, timeoutMs?: number) =>
      requestProfile<R>(route, method, params, timeoutMs))
  } finally {
    release?.()
  }
}
