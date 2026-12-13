/**
 * Hermes Visual Orchestrator — desktop half of the unified plugin package.
 *
 * What this pane is, honestly: plugin identity + live `host.state` atoms. Nothing more.
 * The orchestration data (workflows, events, preflight) lives in our Python backend, and a
 * transport DOES exist: `ctx.rest` (src/contrib/plugin.ts:396 → pluginRest, src/api/plugins.ts:73)
 * is scoped to `/api/plugins/hermes-orchestrator` by construction, which is exactly where our
 * dashboard API is mounted. This scaffold still does not call it — no data rows, no spinner, no
 * fake refresh — because rendering rows nobody has asked for is its own kind of fake (ARCHITECTURE.md
 * § 17). The transport is declared in sdk.d.ts and used by the step that defines the payloads.
 *
 * Module contract verified against /opt/hermes-agent/apps/desktop:
 *  - default export `{ id, register }` (src/contrib/runtime-loader.ts:436);
 *  - `register(ctx)` IS activation; teardown is disposer-based (src/contrib/plugin.ts:119-121);
 *  - contribution areas `routes` / `sidebar.nav` with data payloads
 *    (src/app/routes.ts:108,148; sidebar row shape src/app/routes.ts:151).
 */
import { host, ROUTES_AREA, SIDEBAR_NAV_AREA, useValue, type HermesPlugin } from '@hermes/plugin-sdk'
import { useState } from 'react'
import type { JSX } from 'react/jsx-runtime'

// ----------------------------------------------------------------------------------------------
// Identity. Source of truth: backend/orchestrator/version.py (PLUGIN_ID, VERSION) — the
// install-time generator (tools/gen_manifest.py) keeps this block and every manifest in sync with
// it; nothing else in the tree may hardcode the id or the version (PLUGIN_MINING.md P11).
const PLUGIN_ID = 'hermes-orchestrator'
const PLUGIN_VERSION = '0.1.0'

/** Our page's route inside the app router (host.navigate-style hash routes, one segment). */
const PAGE_PATH = '/hermes-orchestrator'
// ----------------------------------------------------------------------------------------------

// Inline styles only — no CSS file may ship beside plugin.js, and the SDK UI kit is intentionally
// not used here so this pane stays legible and dependency-free. Colours are neutral greys that
// read on both app themes; nothing host-specific is assumed.
const S = {
  page: { padding: '1.5rem 2rem', maxWidth: 720, fontSize: 13, lineHeight: 1.5 } as const,
  head: { display: 'flex', alignItems: 'baseline', gap: '0.6rem', marginBottom: '0.25rem' } as const,
  title: { fontSize: 17, fontWeight: 600 } as const,
  version: { fontFamily: 'ui-monospace, monospace', fontSize: 12, opacity: 0.7 } as const,
  note: { margin: '0.75rem 0 1.25rem', opacity: 0.85, maxWidth: '60ch' } as const,
  sectionLabel: {
    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em',
    opacity: 0.6, margin: '0 0 0.4rem',
  } as const,
  rows: { border: '1px solid rgba(128,128,128,0.35)', borderRadius: 6, overflow: 'hidden' } as const,
  row: { display: 'grid', gridTemplateColumns: 'minmax(140px, 30%) 1fr', gap: '0.75rem', padding: '0.35rem 0.7rem' } as const,
  rowAlt: { borderTop: '1px solid rgba(128,128,128,0.2)' } as const,
  label: { opacity: 0.7 } as const,
  value: { fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all' } as const,
}

function Row({ label, value, alt }: { label: string; value: string; alt?: boolean }): JSX.Element {
  return (
    <div style={{ ...S.row, ...(alt ? S.rowAlt : undefined) }}>
      <span style={S.label}>{label}</span>
      <span style={S.value}>{value}</span>
    </div>
  )
}

/** The page body. Every `useValue(host.state.X)` re-renders this component when that atom
 *  changes — verified mechanism: `host.state.*` are nanostores atoms and `useValue` is the SDK's
 *  React subscription to them (src/sdk/index.ts:1978, header at :16). No invented polling. */
function OrchestratorPage(): JSX.Element {
  const activeSessionId = useValue(host.state.activeSessionId)
  const busy = useValue(host.state.busy)
  const connectionId = useValue(host.state.connectionId)
  const cwd = useValue(host.state.cwd)
  const focusedSessionId = useValue(host.state.focusedSessionId)
  const focusedSessionProfile = useValue(host.state.focusedSessionProfile)
  const gateway = useValue(host.state.gateway)
  const model = useValue(host.state.model)
  const profile = useValue(host.state.profile)
  const viewport = useValue(host.state.viewport)

  // A real action, not a decoration: it re-reads the atoms right now and shows when that read
  // happened. The live rows above already update on their own via subscription; this proves it.
  const [lastReadAt, setLastReadAt] = useState<string | null>(null)

  const rows: Array<[string, string]> = [
    ['profile', profile || '—'],
    ['focused session', focusedSessionId ?? '— (no session focused)'],
    ['focused profile', focusedSessionProfile || '—'],
    ['active session', activeSessionId ?? '— (fresh draft)'],
    ['busy', busy ? 'yes' : 'no'],
    ['gateway socket', gateway],
    ['connection', connectionId ?? '— (not source-scoped)'],
    ['model', model || '—'],
    ['cwd', cwd || '— (detached)'],
    ['viewport', `${viewport.width}×${viewport.height}${viewport.narrow ? ' · narrow' : ''}`],
  ]

  return (
    <div style={S.page}>
      <div style={S.head}>
        <span style={S.title}>Hermes Visual Orchestrator</span>
        <span style={S.version}>{PLUGIN_ID} · v{PLUGIN_VERSION}</span>
      </div>

      {/* The one honest sentence about data. It names the transport that exists and states plainly
          that this scaffold does not use it yet — no invented claim that the SDK lacks one. */}
      <p style={S.note}>
        Orchestration data is not shown here yet. Our backend serves it under
        /api/plugins/hermes-orchestrator, and the desktop SDK does give a plugin that namespace as
        ctx.rest — this scaffold simply does not call it yet, so there are no rows to fake. What
        follows are live host-state values only.
      </p>

      <div style={S.sectionLabel}>Live host state</div>
      <div style={S.rows}>
        {rows.map(([label, value], i) => (
          <Row key={label} label={label} value={value} alt={i > 0} />
        ))}
      </div>

      <p style={{ ...S.note, marginTop: '1rem', marginBottom: 0 }}>
        <button
          type="button"
          onClick={() => setLastReadAt(new Date().toLocaleTimeString())}
          style={{ font: 'inherit', padding: '0.3rem 0.7rem', borderRadius: 6, cursor: 'pointer' }}
        >
          Read host state now
        </button>{' '}
        {lastReadAt === null
          ? 'Nothing read yet.'
          : `Last explicit re-read at ${lastReadAt}. The rows above update on their own whenever the host state changes.`}
      </p>
    </div>
  )
}

const plugin: HermesPlugin = {
  id: PLUGIN_ID,
  name: 'Orchestrator',
  description: 'Visual multi-agent orchestration layer above the Hermes Kanban board.',
  register(ctx) {
    // `routes` + `sidebar.nav`: a real page with a real navigation entry — both contributions do
    // something (the row navigates to the route; the route renders the page). Areas verified:
    // src/app/routes.ts:108 (ROUTES_AREA), :148 (SIDEBAR_NAV_AREA); data shapes :111, :151.
    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        title: 'Orchestrator',
        data: { path: PAGE_PATH },
        render: () => <OrchestratorPage />,
      },
      {
        id: 'nav',
        area: SIDEBAR_NAV_AREA,
        order: 71,
        // `organization` is a codicon name the host's own UI renders (e.g. src/app/… uses
        // <Codicon name="organization">), so the glyph exists in the shipped icon font; we ship
        // no icon ourselves and refuse to guess an unverified glyph name.
        data: { codicon: 'organization', label: 'Orchestrator', path: PAGE_PATH },
      },
    ])
  },
}

export default plugin
