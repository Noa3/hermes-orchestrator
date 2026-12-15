/**
 * Hermes Visual Orchestrator — the Orchestrator page: reads plus four deliberate writes.
 *
 * What this page is, and nothing else: five panes over real reads.
 *   • Graph + live event log     ← GET /status, /workflows/{id}, /workflows/{id}/validate, /events?after=
 *   • Node inspector             ← the same detail payload + the projection rows (derived state, lease)
 *   • Agents                     ← GET /agents (host profiles + assignees observed on the board)
 *   • Board & import preview     ← GET /board (uri mode=ro) + what an import WOULD validate to
 *   • Needs Attention            ← GET /attention (+ a reply on the task that raised an item)
 *
 * It is no longer read-only, and the write surface is exactly four verbs — no more, no fewer:
 *   createTasks  → plugin.hermes-orchestrator.create_tasks
 *   handoff      → plugin.hermes-orchestrator.handoff          (comment | link | review | unblock)
 *   attentionReply → plugin.hermes-orchestrator.attention_reply
 *   setPause     → plugin.hermes-orchestrator.pause
 * They go over `host.request` (api.ts `send()`), NOT over HTTP: our backend deliberately mounts no POST
 * route at all, because a POST would be a second mutation surface behind authentication we do not
 * control and reachable without the click that `confirmed` stands for
 * (backend/orchestrator/api.py:12-17, backend/orchestrator/rpc.py:8-13; ARCHITECTURE.md § 16). The wire
 * names above are what the host serves those handlers under — bare method name, namespace forced by the
 * host (backend/orchestrator/rpc.py:143-144 → hermes_cli/plugin_rpc.py:18).
 *
 * What a write on this page guarantees, in code and not in prose:
 *   • Nothing is sent until a person confirms in Hermes' own confirmation window, whose sentence states the
 *     real effect. That confirm IS `confirmed: true`; Cancel, Esc and the backdrop send nothing (I5, § 10).
 *   • A refusal is DATA (`ok: false`), never an exception, so `reason`, `gaps[]` and `policy.requires[]`
 *     are rendered verbatim — the same way `Gaps` renders a backend gap. The UI has no sentence of its
 *     own to substitute for the engine's (§ 10: authorisation is decided server-side).
 *   • After any settled verb the affected read is re-fetched and the next render shows what it now says.
 *     No status is painted locally as if it had happened; the page still has no optimistic state at all.
 *   • Pause/resume says out loud that Hermes' dispatcher keeps running (§ 9). There is still no dispatch,
 *     no nudge, no edit of a definition and no apply of a revision here — § 17 "not built" applies to
 *     those unchanged. A button that implied more than the verb does would be worse than no button.
 *
 * Where the data comes from (all verified in /opt/hermes-agent/apps/desktop, cited in sdk.d.ts):
 *   `ctx.rest` — the plugin-namespaced REST door (src/contrib/plugin.ts:154,396 → src/api/plugins.ts:73).
 *   `host.state.*` — nanostores atoms read with `useValue` (src/sdk/index.ts:559-608, :1978).
 *   `host.request` — gateway JSON-RPC for the host's own session tables (src/sdk/index.ts:1461);
 *   it throws before the first socket opens, which we surface as a gap rather than an empty table.
 *   `ctx.onEvent` — ONE subscription, `sessions.changed`, which is a roster-refetch signal and is
 *   used as exactly that (tui_gateway/contracts/events.py:948).
 *   Graph and event updates here are POLLED from our own append-only log by cursor. That is the
 *   default channel by design (§ 13: "poll is the default; push is an earned upgrade per variant"),
 *   and the header badge states which channel is actually feeding the view rather than implying a
 *   socket. There is no `kanban.*` gateway event, and `ctx.socket` needs a server websocket we do not
 *   ship — so polling is not a placeholder waiting for push, it is the channel that exists.
 *
 * Module contract: default export `{ id, register }` (src/contrib/runtime-loader.ts:436);
 * `register(ctx)` IS activation, and the teardown it returns/stores is disposer-based
 * (src/contrib/plugin.ts:119-121) — which is why every subscription and timer below is disposed.
 */
/* Module map — the page is split by what a person works with, not by technique:
 *   constants.ts            verb labels, storage keys, poll intervals
 *   components/kit.tsx      styles, cards, badges, rows, confirmations, outcome views
 *   hooks/pane.tsx          translator, ordered reads (hooks/latest.ts), mutations, event log, worker trails
 *   features/projects.tsx   project bar, project status, plan & build, first steps
 *   features/workflow.tsx   canvas, list, revisions, replay, create form, templates, dry run
 *   features/plan.tsx       metrics, project plan, order
 *   features/inspector.tsx  node inspector and its controls
 *   features/agents.tsx     agents, board & import, host sessions, a worker's run
 *   features/attention.tsx  Needs Attention, replies, retries, notifications
 *   features/settings.tsx   settings, diagnostics, orchestrator choice
 *   app/studio.tsx          the page: header, studio layout, tabs, emergency stop
 * This file only registers the plugin. */
import { ROUTES_AREA, SIDEBAR_NAV_AREA, type HermesPlugin } from '@hermes/plugin-sdk'
import { pluginLocaleBundles } from './i18n'
import { SESSIONS_CHANGED, sessionPulse } from './host-sessions'
import { bindChoiceStorage } from './api'
import { OrchestratorPage } from './app/studio'
import { LOCAL_PLUGIN_ID, PAGE_PATH } from './constants'
import { startAttentionWatch } from './features/attention'
import { OrchestratorChoiceCard } from './features/settings'

const plugin: HermesPlugin = {
  id: LOCAL_PLUGIN_ID,
  name: 'Orchestrator',
  description: 'Visual multi-agent orchestration layer above the Hermes Kanban board.',
  register(ctx) {
    // Locale bundles, handed over once. Registration is not selection: the host resolves these against
    // the language the user chose for Hermes Desktop, and every component reads through
    // `usePluginI18n(PLUGIN_ID)`. Guarded because an older host may not expose the door — the pane then
    // renders English, which is the host's own fallback, instead of failing to load.
    if (ctx.i18n && typeof ctx.i18n.register === 'function') {
      ctx.i18n.register(pluginLocaleBundles())
    }
    // Which bot is the orchestrator: one choice for the app, kept in this plugin's own storage, and offered
    // where people look for it — Settings ▸ Plugins ▸ Orchestrator (and the pane's Settings tab).
    bindChoiceStorage(ctx.storage)
    if (typeof ctx.registerSettingsPage === 'function') {
      ctx.registerSettingsPage({ id: 'orchestrator', title: 'Orchestrator', icon: 'organization', order: 10,
        render: () => <div style={{ padding: '0.25rem 0' }}><OrchestratorChoiceCard /></div> })
    }
    // `routes` + `sidebar.nav`: a real page with a real navigation entry — both contributions do
    // something (the row navigates to the route; the route renders the page). Areas verified:
    // src/app/routes.ts:108 (ROUTES_AREA), :148 (SIDEBAR_NAV_AREA); data shapes :111, :151.
    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        title: 'Orchestrator',
        data: { path: PAGE_PATH },
        render: () => <OrchestratorPage ctx={ctx} />,
      },
      {
        id: 'nav',
        area: SIDEBAR_NAV_AREA,
        order: 71,
        // `organization` is a codicon name the host's own UI renders, so the glyph exists in the
        // shipped icon font; we ship no icon and refuse to guess an unverified glyph name.
        data: { codicon: 'organization', label: 'Orchestrator', path: PAGE_PATH },
      },
    ])

    // The one push subscription in this pane, and the only gateway event name we use. It wakes the
    // two HOST session reads (host-sessions.ts), nothing else. Why the graph keeps polling: no
    // `kanban.*` event exists anywhere in the gateway contract (checked in
    // tui_gateway/contracts/events.py — 69 `event(...)` registrations — and
    // apps/shared/src/gateway-contract.generated.ts:7809-7972), and `ctx.socket` is inbound-only
    // (contrib/plugin.ts:159 → api/plugins.ts:284-288) and would need a `@router.websocket` in our
    // backend, which we deliberately do not mount. The host tracks this disposer because it is
    // created inside `register()` (contrib/plugin.ts:394, runtime-loader.ts:500-516).
    ctx.onEvent(SESSIONS_CHANGED, () => sessionPulse.notify())
    startAttentionWatch(ctx)
  },
}

export default plugin
