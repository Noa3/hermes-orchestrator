/** Agents and sessions: the agents pane, the board and import preview, host sessions, a worker's run.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, host, useValue } from '@hermes/plugin-sdk'
import { useState, useSyncExternalStore } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { workerLine, type RunNow } from '../worker'
import { C } from '../theme'
import { fetchActiveSessions, fetchStoredSessions, sessionPulse, type LiveSession, type StoredSession } from '../host-sessions'
import { scopedHost, type Api, type EventRow } from '../api'
import { Badge, Card, ConfirmControl, Findings, Gaps, LINE, MutationOutcomeView, ReadState, Row, S } from '../components/kit'
import { VERB } from '../constants'
import { useMutation, useResource, useT, useWorkerTrail } from '../hooks/pane'

export function WorkerRunRow({ api, run, taskId, board }: {
  api: Api; run: RunNow | null; taskId: string | null; board: string | null
}): JSX.Element | null {
  const t = useT()
  const [openError, setOpenError] = useState<string | null>(null)
  const { steps, error: trailError, live } = useWorkerTrail(api, run, taskId, board)
  const line = workerLine(run)
  if (!line || !run) return null
  // The host's badge does not wrap, which is right for a state word: so the state is the badge and the
  // sentence beside it wraps inside the inspector's column instead of running past its edge.
  const kind = line.key.slice('worker.'.length)
  return (
    <div style={{ ...S.row, ...S.rowAlt, alignItems: 'flex-start' }}>
      <span style={S.label}>{t('row.worker')}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
          <Badge tone={line.tone}>{t(`worker.badge.${kind}`)}</Badge>
          <span style={{ ...S.mono, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{t(line.key, line.vars)}</span>
        </div>
        {run.session_id && (
          <div>
            <Button variant="outline" size="xs" type="button"
              title={t('worker.openHint', { profile: run.profile ?? '—' })}
              onClick={() => {
                setOpenError(null)
                host.openSession(run.session_id as string, run.profile ? { profile: run.profile } : {})
                  .catch((error: unknown) => setOpenError(error instanceof Error ? error.message : String(error)))
              }}>
              {t('worker.open')}
            </Button>
          </div>
        )}
        {live && (
          <div data-worker-trail style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', fontSize: 12 }}
            title={t('worker.trail.basis')}>
            {steps.length > 0 ? (
              <>
                {steps.filter((s) => s.running).slice(-1).map((s, i) => (
                  <span key={`now-${i}`} style={S.mono}>{t('worker.trail.now', { name: s.name })}</span>
                ))}
                {steps.some((s) => !s.running) && (
                  <span style={{ ...S.mono, color: C.textMuted, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                    {t('worker.trail.recent', { list: steps.filter((s) => !s.running).slice(-3).reverse()
                      .map((s) => `${s.name} ✓`).join(' · ') })}
                  </span>
                )}
              </>
            ) : trailError !== null ? (
              <span style={{ color: C.textMuted, whiteSpace: 'normal' }}>{t('worker.trail.unreadable', { error: trailError })}</span>
            ) : (
              <span style={{ color: C.textMuted }}>{t('worker.trail.none')}</span>
            )}
          </div>
        )}
        {openError && <span style={{ ...S.mono, color: C.textMuted, whiteSpace: 'normal' }}>{t('agent.openFailed', { error: openError })}</span>}
      </div>
    </div>
  )
}

export function AgentsPane({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.agents(), [])
  const data = read.data
  return (
    <Card title={t('agents.title')} right={<Badge tone={data ? (data.ok ? 'live' : 'stale') : 'plain'}>{data ? t('agents.count', { count: data.agents.length }) : t('badge.pending')}</Badge>}>
      {data === null && <ReadState read={read} label={t('readState.agentRegistry')} />}
      {data !== null && (
        <>
          <div style={S.cardBody}>
            {data.channel_note}{' '}
            {t('agents.sources', {
              source: data.profiles.source,
              distributed: data.run_elsewhere.run_elsewhere === 'present'
                ? t('agents.runElsewherePresent')
                : data.run_elsewhere.fallback,
            })}
          </div>
          {data.agents.length === 0 ? (
            <div style={S.empty}>{t('agents.noneRead')}</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>{t('col.agent')}</th>
                  <th style={S.th}>{t('col.profile')}</th>
                  <th style={S.th}>{t('col.onBoard')}</th>
                  <th style={S.th}>{t('col.gateway')}</th>
                  <th style={S.th}>{t('col.model')}</th>
                  <th style={S.th}>{t('col.skills')}</th>
                </tr>
              </thead>
              <tbody>
                {data.agents.map((a) => (
                  <tr key={a.name}>
                    <td style={S.td}>
                      {a.display_name ?? a.name}
                      {a.is_default === true && <span style={{ ...S.chip, marginLeft: '0.3rem' }}>{t('agents.default')}</span>}
                    </td>
                    <td style={S.td}>{a.known_profile ? t('value.yes') : t('value.no')}</td>
                    <td style={S.td}>{a.observed_on_board ? t('agents.seenOnTasks') : t('agents.neverAssigned')}</td>
                    <td style={S.td}>
                      {a.gateway_running === null
                        ? t('value.unknown')
                        : a.gateway_running ? t('agents.gatewayRunning') : t('agents.gatewayStopped')}
                    </td>
                    <td style={{ ...S.td, ...S.mono }}>{a.model ?? '—'}</td>
                    <td style={S.td}>{a.skill_count ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Gaps gaps={data.gaps} />
          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <Button variant="outline" size="sm" type="button" onClick={reload}>
              {t('agents.rereadRegistry')}
            </Button>
          </div>
        </>
      )}
    </Card>
  )
}

export function BoardPane({ api, reloadStatus }: { api: Api; reloadStatus: () => void }): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const [read, reload] = useResource(() => api.board({ limit: 50, preview: true }), [])
  const [board, setBoard] = useState<string | null>(null)
  const [scoped, setScoped] = useResource(() => api.board({ board: board ?? undefined, limit: 50, preview: true }), [board], [board])
  const data = scoped.data ?? read.data

  return (
    <Card
      title={t('board.title')}
      right={<Badge tone={data ? (data.ok ? 'live' : 'stale') : 'plain'}>{data ? t('board.returned', { returned: data.returned, total: data.total }) : t('badge.pending')}</Badge>}
    >
      {data === null && <ReadState read={read} label={t('readState.board')} />}
      {data !== null && (
        <>
          <div style={S.cardBody}>
            {data.boards.length > 0 && (
              <label style={{ marginRight: '0.75rem' }}>
                {t('row.board')}{' '}
                <select className="desktop-input-chrome"
                  value={board ?? ''}
                  onChange={(e) => setBoard(e.target.value === '' ? null : e.target.value)}
                  style={S.select}
                >
                  <option value="">{t('option.current')}</option>
                  {data.boards.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            )}
            <Button variant="outline" size="sm" type="button" onClick={() => { reload(); setScoped() }}>
              {t('board.reread')}
            </Button>{' '}
            <span style={{ opacity: 0.8 }}>
              {Object.entries(data.status_counts).map(([k, v]) => `${k} ${v}`).join(' · ') || t('board.noTasks')} · {t('board.readAt', { at: data.read_at.replace('T', ' ') })}
            </span>
          </div>
          {data.tasks.length === 0 ? (
            <div style={S.empty}>{t('board.noRows')}</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>{t('col.task')}</th>
                  <th style={S.th}>{t('col.status')}</th>
                  <th style={S.th}>{t('col.assignee')}</th>
                  <th style={S.th}>{t('col.lease')}</th>
                  <th style={S.th}>{t('col.fails')}</th>
                </tr>
              </thead>
              <tbody>
                {data.tasks.map((task) => (
                  <tr key={task.id}>
                    <td style={S.td}>
                      <div>{task.title ?? t('value.untitled')}</div>
                      <div style={{ ...S.mono, color: C.textMuted }}>{task.id}</div>
                    </td>
                    <td style={S.td}>{task.status ?? '—'}</td>
                    <td style={S.td}>{task.assignee ?? '—'}</td>
                    <td style={S.td}>{task.lease.state}</td>
                    <td style={S.td}>{task.consecutive_failures ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data.import_preview && (
            <div style={{ ...S.cardBody, borderTop: LINE }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
                {t('board.importPreviewTitle')}
              </div>
              <div style={{ margin: '0.3rem 0' }}>
                {data.import_preview.note}
              </div>
              <div style={{ marginBottom: '0.4rem' }}>
                <Badge tone="plain">{t('board.previewNodes', { count: data.import_preview.nodes.length })}</Badge>{' '}
                <Badge tone={data.import_preview.validation.errors.length > 0 ? 'stale' : 'live'}>
                  {t('board.previewFindings', {
                    errors: data.import_preview.validation.errors.length,
                    warnings: data.import_preview.validation.warnings.length,
                  })}
                </Badge>
              </div>
              <Findings findings={data.import_preview.validation.errors} />
            </div>
          )}
          {/* Adopting the board is a write, so it asks first and says what it will not touch. The button
              is disabled while the preview reports validator errors: storing a plan that cannot start is
              a refusal the backend would only repeat, and offering a press that always fails is the fake
              control this project refuses to ship. */}
          {data.import_preview && (
            <div style={{ ...S.cardBody, borderTop: LINE }}>
              {mutation.outcome.phase === 'settled' ? (
                <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
              ) : (
                <ConfirmControl
                  ack={ack}
                  onAck={setAck}
                  disabled={data.import_preview.validation.errors.length > 0 ? t('import.blocked') : null}
                  busy={mutation.outcome.phase === 'running'}
                  buttonLabel={t('import.send')}
                  onClick={() => {
                    void mutation
                      .run(
                        () => api.mutate.importBoard({ board: board ?? undefined }),
                        `${VERB.importBoard} ${board ?? 'current'}`,
                      )
                      .then(() => {
                        setAck(false)
                        // Re-read the board and the status: the new workflow must appear from the
                        // database, never from the click.
                        reload()
                        setScoped()
                        reloadStatus()
                      })
                  }}
                >
                  {t('import.ack')}
                </ConfirmControl>
              )}
            </div>
          )}
          <Gaps gaps={data.gaps} />
          <div style={{ ...S.cardBody, borderTop: LINE, opacity: 0.8 }}>{data.writes}</div>
        </>
      )}
    </Card>
  )
}

/** Live + stored sessions, read from the HOST (not from our backend), refreshed by the one gateway
 *  event we can name. `sessions.changed` carries no usable diff, so the honest reaction is a re-read —
 *  host-sessions.ts holds the payload citation. */
export function HostSessionsCards(): JSX.Element {
  const t = useT()
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot)
  const focusedSessionId = useValue(host.state.focusedSessionId)
  const gateway = useValue(host.state.gateway)
  const [live, reloadLive] = useResource(() => fetchActiveSessions(scopedHost), [pulse])
  const [stored, reloadStored] = useResource(() => fetchStoredSessions(scopedHost), [pulse])
  const refetch = (): void => {
    reloadLive()
    reloadStored()
  }

  const mark = (id: string): string => (id === focusedSessionId ? ` ${t('sessions.focusedMark')}` : '')
  // `useResource` folds the payload's `gaps` (and any `honesty.gaps`) into `load.gaps`, so a failed
  // host read shows the host's own reason instead of an empty table pretending there are no sessions.
  const liveRows = live.data?.rows ?? []
  const storedRows = stored.data?.rows ?? []
  const notIdle = liveRows.filter((r) => r.status !== 'idle' && r.status !== 'starting')
  const gaps = live.gaps.concat(stored.gaps)
  const failed = [live.error === null ? null : `session.active_list: ${live.error}`,
                  stored.error === null ? null : `session.list: ${stored.error}`].filter(Boolean)

  return (
    <>
      <Card
        title={t('sessions.live')}
        right={
          <span>
            <Badge tone={notIdle.length > 0 ? 'live' : 'plain'}>{t('sessions.notIdle', { count: notIdle.length })}</Badge>{' '}
            <Badge tone={pulse > 0 ? 'live' : 'plain'}>{t('sessions.push', { count: pulse })}</Badge>
          </span>
        }
      >
        {failed.length > 0 && <div style={S.empty}>{failed.join(' ')}</div>}
        {live.data?.ok !== true && failed.length === 0 && (
          <div style={S.empty}>{t('host.callFailed', { gateway })}</div>
        )}
        {live.data?.ok === true && liveRows.length === 0 && (
          <div style={S.empty}>
            {t('sessions.noneLive', { gateway })}
          </div>
        )}
        {live.data?.ok === true && liveRows.length > 0 && (
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>{t('col.session')}</th>
                <th style={S.th}>{t('col.status')}</th>
                <th style={S.th}>{t('col.model')}</th>
                <th style={S.th}>{t('col.messages')}</th>
                <th style={S.th}>{t('col.lastActive')}</th>
              </tr>
            </thead>
            <tbody>
              {liveRows.map((r: LiveSession) => (
                <tr key={r.session_key ?? r.id}>
                  <td style={{ ...S.td, ...S.mono }}>{r.id}{r.current ? ` ${t('sessions.thisMark')}` : mark(r.id)}</td>
                  <td style={S.td}>{r.status}</td>
                  <td style={S.td}>{r.model ?? '—'}</td>
                  <td style={S.td}>{r.message_count ?? '—'}</td>
                  <td style={{ ...S.td, ...S.mono }}>{String(r.last_active ?? '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title={t('sessions.stored')} right={<Badge tone="plain">{t('sessions.rows', { count: storedRows.length })}</Badge>}>
        {stored.data?.ok !== true && failed.length === 0 && <div style={S.empty}>{t('host.callFailed', { gateway })}</div>}
        {stored.data?.ok === true && storedRows.length === 0 && <div style={S.empty}>{t('host.noStoredSessions')}</div>}
        {stored.data?.ok === true && storedRows.length > 0 && (
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>{t('col.title')}</th>
                <th style={S.th}>{t('col.session')}</th>
                <th style={S.th}>{t('col.source')}</th>
                <th style={S.th}>{t('col.messages')}</th>
                <th style={S.th}>{t('col.started')}</th>
              </tr>
            </thead>
            <tbody>
              {storedRows.map((r: StoredSession) => (
                <tr key={r.id}>
                  <td style={S.td}>{r.title || t('value.untitled')}</td>
                  <td style={{ ...S.td, ...S.mono }}>{r.id}{mark(r.id)}</td>
                  <td style={S.td}>{r.source ?? '—'}</td>
                  <td style={S.td}>{r.message_count ?? '—'}</td>
                  <td style={{ ...S.td, ...S.mono }}>{String(r.started_at ?? '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {gaps.length > 0 && <div style={{ ...S.empty, borderTop: LINE }}>{gaps.join(' ')}</div>}
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <Button variant="outline" size="sm" type="button" onClick={refetch}>
            {t('sessions.rereadHost')}
          </Button>
        </div>
      </Card>
    </>
  )
}

export function SessionPane({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element {
  const t = useT()
  // Read-only session view built ONLY from data we can actually name: our own event rows carry
  // session_id/profile/host when the host reported them, and the focused session comes from a host
  // atom. Nothing here opens, resumes or creates a session.
  const focusedSessionId = useValue(host.state.focusedSessionId)
  const focusedSessionProfile = useValue(host.state.focusedSessionProfile)
  const activeSessionId = useValue(host.state.activeSessionId)
  const gateway = useValue(host.state.gateway)
  const busy = useValue(host.state.busy)
  const [read, reload] = useResource(
    () => (workflowId ? api.events({ workflowId, limit: 50 }) : api.events({ limit: 50 })),
    [workflowId],
    [workflowId],
  )
  const rows = (read.data?.events ?? []).filter((e) => e.session_id !== null)
  const bySession = new Map<string, EventRow[]>()
  for (const e of rows) {
    const key = e.session_id ?? 'unknown'
    bySession.set(key, [...(bySession.get(key) ?? []), e])
  }

  return (
    <Card title={t('sessions.seen')} right={<Badge tone="plain">{t('sessions.ids', { count: bySession.size })}</Badge>}>
      <div style={S.rows}>
        <Row label={t('row.focusedSession')} value={focusedSessionId ?? t('value.noneFocused')} />
        <Row label={t('row.focusedProfile')} value={focusedSessionProfile || '—'} alt />
        <Row label={t('row.activeSession')} value={activeSessionId ?? t('value.freshDraft')} alt />
        <Row label={t('row.gatewaySocket')} value={gateway} alt />
        <Row label={t('row.busy')} value={busy ? t('value.yes') : t('value.no')} alt />
      </div>
      {rows.length === 0 ? (
        <div style={S.empty}>
          {t('sessions.noIds')}
        </div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>{t('col.session')}</th>
              <th style={S.th}>{t('col.profile')}</th>
              <th style={S.th}>{t('col.host')}</th>
              <th style={S.th}>{t('col.events')}</th>
              <th style={S.th}>{t('col.last')}</th>
            </tr>
          </thead>
          <tbody>
            {[...bySession.entries()].map(([session, list]) => (
              <tr key={session}>
                <td style={{ ...S.td, ...S.mono }}>{session}</td>
                <td style={S.td}>{list[list.length - 1]?.profile ?? '—'}</td>
                <td style={S.td}>{list[list.length - 1]?.host ?? '—'}</td>
                <td style={S.td}>{list.length}</td>
                <td style={{ ...S.td, ...S.mono }}>{list[list.length - 1]?.ts.replace('T', ' ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {read.error !== null && <div style={S.empty}>{t('sessions.logFailed', { error: read.error })}</div>}
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Button variant="outline" size="sm" type="button" onClick={reload}>
          {t('sessions.rereadLog')}
        </Button>
      </div>
    </Card>
  )
}

// ----------------------------------------------------------------------------------------------
// Page shell
// ----------------------------------------------------------------------------------------------

/** The fixed host-state panel. Hooks must be called unconditionally and in the same order, so the
 *  atoms are read here — one call each — rather than through a generic helper.
 *  verified: src/sdk/index.ts:1978 (`export { useStore as useValue } from '@nanostores/react'`). */
export function HostStateCard({ viewport }: { viewport: { width: number; height: number; narrow: boolean } }): JSX.Element {
  const t = useT()
  const profile = useValue(host.state.profile)
  const model = useValue(host.state.model)
  const cwd = useValue(host.state.cwd)
  return (
    <Card title={t('host.title')}>
      <div style={S.rows}>
        <Row label={t('row.profile')} value={profile || '—'} />
        <Row label={t('row.model')} value={model || '—'} alt />
        <Row label={t('row.cwd')} value={cwd || t('value.detached')} alt />
        <Row label={t('row.viewport')} value={`${viewport.width}×${viewport.height}${viewport.narrow ? ` · ${t('value.narrow')}` : ''}`} alt />
      </div>
    </Card>
  )
}
