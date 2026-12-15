/** The workflow: the canvas, the list, revisions and replay, the create form, templates and the dry run.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, SegmentedControl } from '@hermes/plugin-sdk'
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { GraphCanvas, stateColor, type CanvasRoot, type GraphDirection } from '../graph'
import { parseGraphText } from '../payloads'
import { zoomStep, type CanvasZoom } from '../zoom'
import { replayFrames, replayStates, withBoardRuns, type ReplayEvent } from '../replay'
import { boardTimes, formatDuration, planRows as listRows, stateCounts, type StepTimes } from '../listview'
import { boardCounts } from '../studio'
import { C } from '../theme'
import { acting, type Api, type DetailPayload, type DryRunPayload, type StatusPayload, type ValidateReport } from '../api'
import { Badge, Card, ConfirmControl, Field, FillSlot, Findings, Gaps, LINE, MutationOutcomeView, ReadState, S, boardBadge, localTime, useExpert } from '../components/kit'
import { LOG_WINDOW, REPLAY_MAX, VERB } from '../constants'
import { type Load, nodeActivity, toCanvasGraph, toCanvasProjection, useEventLog, useMutation, useResource, useRunningSteps, useT } from '../hooks/pane'

/** The plan template the form starts with: the smallest graph `validate.py` accepts — one task and one
 *  terminal — so the first press cannot fail on a schema detail the person could not have known. It is a
 *  starting point, not a limit: the field is free text and any valid plan can be pasted over it. */
export const GRAPH_TEMPLATE = `{
  "nodes": [
    {"id": "n1", "type": "task", "title": "Do the thing"},
    {"id": "end", "type": "terminal", "title": "Done"}
  ],
  "edges": [{"source": "n1", "target": "end"}]
}`

/** Store a plan — the first of the four doors, and the one that makes the others reachable.
 *
 *  What this control does and does not do, because a person reading the button has to know:
 *
 *  * it writes **our** rows (a workflow and a content-hashed revision). No Kanban task is created, no
 *    agent starts, no repository is touched — `create_tasks` is a separate door with its own confirm;
 *  * the JSON is parsed here, before anything is sent, so a half-typed document produces a sentence in
 *    the form instead of a refusal round-trip. `parseGraphText` never throws: invalid JSON is a normal
 *    state of a form being filled in, not a crash;
 *  * afterwards the outcome is rendered from the backend's own answer — a refusal keeps its reason
 *    verbatim, and on any settled answer the caller re-reads `/status` so the list above shows what the
 *    database now says rather than what we hoped.
 */
/** The confirmation for deleting one of your own templates. */
export function DeleteTemplate({ name, busy, onDelete, onCancel }: {
  name: string
  busy: boolean
  onDelete: () => void
  onCancel: () => void
}): JSX.Element {
  const t = useT()
  // "Delete this template" was the click: the window asks at once (Cancel / Delete), like Hermes' own.
  return (
    <ConfirmControl disabled={null} busy={busy} destructive openNow onCancel={onCancel}
      title={t('template.confirmDelete', { name })} buttonLabel={t('confirm.delete')} onClick={onDelete}>
      {t('template.ack.delete', { name })}
    </ConfirmControl>
  )
}

/** Save the selected plan's current graph as a template file. */
export function SaveTemplateControl({ api, workflow }: { api: Api; workflow: { workflow_id: string; title?: string | null; key?: string | null } | null }): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [name, setName] = useState(workflow?.title || workflow?.key || '')
  const [description, setDescription] = useState('')
  if (!workflow) return <div style={S.empty}>{t('action.needsWorkflow')}</div>
  if (mutation.outcome.phase === 'settled') return <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset() }} />
  return (
    <>
      <div style={{ color: C.textMuted, marginBottom: '0.3rem' }}>{t('template.saveWhat')}</div>
      <Field label={t('template.name')} value={name} onChange={(v) => { setName(v) }} />
      <Field label={t('template.description')} value={description} onChange={setDescription} />
      <ConfirmControl busy={mutation.outcome.phase === 'running'}
        disabled={name.trim() === '' ? t('template.nameRequired') : null}
        buttonLabel={t('template.saveDo')}
        onClick={() => { void mutation.run(() => api.mutate.templateSave({ workflowId: workflow.workflow_id, name, description }), `${VERB.templateSave} ${name.trim()}`) }}>
        {t('template.ack.save', { name: name.trim() })}
      </ConfirmControl>
    </>
  )
}

export function CreateWorkflowForm({ api, onReload, onClose }: {
  api: Api
  onReload: () => void
  onClose: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [key, setKey] = useState('')
  const [title, setTitle] = useState('')
  const [text, setText] = useState(GRAPH_TEMPLATE)
  const [error, setError] = useState<string | null>(null)
  // Templates fill this form; nothing is stored until it is sent.
  const [templates, reloadTemplates] = useResource(() => api.templates(), [])
  const [picked, setPicked] = useState('')
  // Key and title follow the chosen template until the person types either one.
  const [ownKey, setOwnKey] = useState(false)
  const [ownTitle, setOwnTitle] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const removal = useMutation()
  const chosen = (templates.data?.templates ?? []).find((tpl) => tpl.id === picked) ?? null

  const busy = mutation.outcome.phase === 'running'
  const settled = mutation.outcome.phase === 'settled'
  const trimmedKey = key.trim()

  return (
    <div style={S.cardBody}>
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
        <span>{t('template.pick')}</span>
        <select className="desktop-input-chrome" aria-label={t('template.pick')} style={S.select} value={picked}
          onChange={(e) => {
            const tpl = (templates.data?.templates ?? []).find((x) => x.id === e.target.value) ?? null
            setPicked(e.target.value)
            setDeleting(false)
            removal.reset()
            if (tpl) {
              setText(JSON.stringify(tpl.graph, null, 2))
              if (!ownTitle) setTitle(tpl.name)
              if (!ownKey) setKey(tpl.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
            }
          }}>
          <option value="">{t('template.none')}</option>
          {(templates.data?.templates ?? []).map((tpl) => (
            <option key={tpl.id} value={tpl.id}>{tpl.builtin ? t('template.builtin', { name: tpl.name }) : tpl.name}</option>
          ))}
        </select>
        {chosen && !chosen.builtin && (
          <Button variant="ghost" size="xs" type="button" onClick={() => { setDeleting(!deleting); removal.reset() }}>
            {t('template.delete')}
          </Button>
        )}
      </label>
      {chosen && <div style={{ color: C.textMuted, fontSize: 12, marginBottom: '0.3rem' }}>{chosen.description || t('template.noDescription')}</div>}
      {deleting && chosen && !chosen.builtin && (
        removal.outcome.phase === 'settled'
          ? <MutationOutcomeView outcome={removal.outcome} onDismiss={() => { removal.reset(); setDeleting(false); setPicked(''); reloadTemplates() }} />
          : <DeleteTemplate name={chosen.name} busy={removal.outcome.phase === 'running'} onCancel={() => setDeleting(false)}
              onDelete={() => { void removal.run(() => api.mutate.templateDelete({ templateId: chosen.id }), `${VERB.templateDelete} ${chosen.id}`) }} />
      )}
      <Field label={t('create.key')} value={key} onChange={(v) => { setKey(v); setOwnKey(true) }} placeholder="release-notes-bot" />
      <Field label={t('create.title')} value={title} onChange={(v) => { setTitle(v); setOwnTitle(true) }} placeholder={t('define.titlePlaceholder')} />
      <Field label={t('create.graph')} value={text} onChange={setText} multiline />
      {error !== null && <div style={S.empty}>{t('create.invalid', { error })}</div>}
      {settled ? (
        <>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
          <Button variant="outline" size="sm" type="button" onClick={onClose}>{t('create.close')}</Button>
        </>
      ) : (
        <ConfirmControl
          disabled={trimmedKey === '' ? t('create.noKey') : null}
          busy={busy}
          buttonLabel={t('create.send')}
          onClick={() => {
            const parsed = parseGraphText(text)
            if (!parsed.ok) {
              setError(parsed.error)
              return
            }
            setError(null)
            void mutation
              .run(
                () => api.mutate.defineWorkflow({
                  key: trimmedKey,
                  title: title.trim() || undefined,
                  graph: parsed.graph,
                }),
                `${VERB.defineWorkflow} ${trimmedKey}`,
              )
              .then(() => {
                // A re-read is harmless after a refusal and necessary after a success, so it always runs:
                // the list above must show the database, never the click.
                onReload()
              })
          }}
        >
          {t('create.ack')}
        </ConfirmControl>
      )}
    </div>
  )
}

/** Codes the dry run reports that the pane can phrase itself; anything else is shown as the backend said
 *  it (a validator rule's own sentence is data, not wording this pane owns). */
export const DRY_BLOCKERS = ['paused', 'no_board', 'policy', 'nothing_to_create', 'cards_at_once'] as const

export const DRY_RISKS = ['unassigned', 'unknown_assignee', 'paused', 'no_board', 'agent_may_start', 'no_spend_cap'] as const

export const DRY_BOTTLENECKS = ['join', 'gate', 'parallel_cap', 'one_assignee'] as const

export const DRY_SEVERITY_TONE = { error: 'error', warning: 'stale', info: 'plain' } as const

/** "What would happen?" for the selected plan — the backend's dry run (backend/orchestrator/dryrun.py).
 *
 *  It is a read: nothing is created, no audit row is written and no model is called, so it needs no confirmation window.
 *  It is asked for rather than polled, because each run reads the agent list and the board. The answer
 *  belongs to the workflow it was asked about: switching workflows clears it, and a reply that arrives
 *  after the switch is dropped instead of being shown under the wrong plan.
 */
export function DryRunCard({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element | null {
  const t = useT()
  type State =
    | { phase: 'idle' }
    | { phase: 'loading' }
    | { phase: 'done'; data: DryRunPayload }
    | { phase: 'failed'; error: string }
  const [state, setState] = useState<State>({ phase: 'idle' })
  const asked = useRef<string | null>(workflowId)
  useEffect(() => {
    asked.current = workflowId
    setState({ phase: 'idle' })
  }, [workflowId])
  if (workflowId === null) return null

  const go = (): void => {
    const id = workflowId
    setState({ phase: 'loading' })
    api.dryRun(id).then(
      (data) => {
        if (asked.current !== id) return
        setState(data.ok ? { phase: 'done', data } : { phase: 'failed', error: data.error ?? '—' })
      },
      (error: unknown) => {
        if (asked.current !== id) return
        setState({ phase: 'failed', error: error instanceof Error ? error.message : String(error) })
      },
    )
  }

  const data = state.phase === 'done' ? state.data : null
  const title = (id: string): string => data?.tasks.find((r) => r.node_id === id)?.title || id
  const names = (ids: string[]): string => ids.map(title).join(', ')
  const blocker = (code: string): string =>
    (DRY_BLOCKERS as readonly string[]).includes(code) ? t(`dry.blocker.${code}`) : t('dry.blocker.validator', { code })

  return (
    <Card
      title={t('dry.title')}
      right={data
        ? <Badge tone={data.start.possible ? 'live' : 'stale'}>{data.start.possible ? t('dry.possible') : t('dry.blocked')}</Badge>
        : undefined}
    >
      {data === null && <div style={S.cardBody}>{t('dry.intro')}</div>}
      {state.phase === 'failed' && <div style={S.empty}>{t('dry.failed', { error: state.error })}</div>}
      {data && (
        <>
          {!data.start.possible && (
            <ul style={{ ...S.gaps, ...S.cardBody, paddingLeft: '1.8rem' }}>
              {data.start.blocked_by.map((code) => <li key={code}>{blocker(code)}</li>)}
            </ul>
          )}
          <div style={S.cardBody}>
            {t('dry.summary', {
              create: data.resources.would_create,
              skipped: data.resources.skipped_unassigned,
              steps: data.resources.sequential_steps,
              parallel: data.resources.max_parallel,
              attempts: data.resources.worst_case_attempts,
            })}
          </div>
          {data.resources.held_by_limit > 0 && (
            <div style={S.cardBody} data-dry-held>
              {t('dry.held', {
                count: data.resources.held_by_limit,
                cap: data.resources.cards_at_once ?? '—',
                nodes: names(data.tasks.filter((r) => r.held_by_limit).map((r) => r.node_id)),
              })}
            </div>
          )}

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.wavesHead')}</div>
            <ol style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
              {data.waves.map((w) => (
                <li key={w.wave}>
                  {names(w.node_ids)}
                  {w.width > w.runs_at_once && (
                    <span style={{ color: C.textMuted }}>{t('dry.waveCapped', { width: w.width, atOnce: w.runs_at_once })}</span>
                  )}
                </li>
              ))}
            </ol>
            {data.critical_path.length > 1 && (
              <div style={{ marginTop: '0.3rem', color: C.textSecondary }}>
                {t('dry.criticalPath', { path: data.critical_path.map(title).join(' → ') })}
              </div>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.agentsHead')}</div>
            {data.agents.length === 0 ? (
              <div style={{ color: C.textMuted }}>{t('dry.noAgents')}</div>
            ) : (
              <table style={{ ...S.table, marginTop: '0.25rem' }}>
                <thead>
                  <tr>
                    <th style={S.th}>{t('col.agent')}</th>
                    <th style={S.th}>{t('dry.col.tasks')}</th>
                    <th style={S.th}>{t('col.model')}</th>
                    <th style={S.th}>{t('dry.col.provider')}</th>
                    <th style={S.th}>{t('dry.col.known')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.agents.map((a) => (
                    <tr key={a.name}>
                      <td style={S.td}>{a.name}</td>
                      <td style={S.td}>{names(a.node_ids)}</td>
                      <td style={{ ...S.td, ...S.mono }}>{a.model ?? '—'}</td>
                      <td style={S.td}>{a.provider ?? '—'}</td>
                      <td style={S.td}>{a.known === null ? t('value.unknown') : a.known ? t('value.yes') : t('value.no')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.permissionsHead')}</div>
            <div>
              {data.permissions.you.click_suffices
                ? t('dry.you.click', { mode: data.permissions.mode })
                : t('dry.you.owed', { owed: data.permissions.you.still_owed_after_click.join(', ') || data.permissions.you.reason })}
            </div>
            <div>
              {data.permissions.agent.may_start_on_its_own
                ? t('dry.agent.may', { mode: data.permissions.mode })
                : t('dry.agent.mayNot', { mode: data.permissions.mode })}
            </div>
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.bottlenecksHead')}</div>
            {data.bottlenecks.length === 0 ? (
              <div style={{ color: C.textMuted }}>{t('dry.noBottlenecks')}</div>
            ) : (
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                {data.bottlenecks.map((b, i) => (
                  <li key={i}>
                    {(DRY_BOTTLENECKS as readonly string[]).includes(b.kind)
                      ? t(`dry.bottleneck.${b.kind}`, { nodes: names(b.node_ids), count: b.count ?? 0, of: b.of ?? 0, name: b.name ?? '—' })
                      : b.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={S.subhead}>{t('dry.risksHead')}</div>
            {data.risks.length === 0 ? (
              <div style={{ color: C.textMuted }}>{t('dry.noRisks')}</div>
            ) : (
              <ul style={{ listStyle: 'none', margin: '0.25rem 0 0', padding: 0, display: 'grid', gap: '0.3rem' }}>
                {data.risks.map((r, i) => (
                  <li key={i} style={{ display: 'flex', gap: '0.45rem', alignItems: 'baseline' }}>
                    <Badge tone={DRY_SEVERITY_TONE[r.severity]}>{t(`dry.severity.${r.severity}`)}</Badge>
                    <span>
                      {(DRY_RISKS as readonly string[]).includes(r.code)
                        ? t(`dry.risk.${r.code}`, { nodes: names(r.node_ids), mode: data.permissions.mode })
                        : `${r.code}: ${r.message}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ ...S.cardBody, borderTop: LINE, color: C.textMuted }}>
            {t('dry.spend')}
            {data.resources.declared_budget_usd !== null && <> {t('dry.budget', { usd: data.resources.declared_budget_usd })}</>}
          </div>
          <Gaps gaps={data.honesty.gaps} />
        </>
      )}
      <div style={{ ...S.cardBody, borderTop: LINE, display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Button variant="outline" size="sm" type="button" disabled={state.phase === 'loading'} onClick={go}>
          {state.phase === 'loading' ? t('dry.loading') : data ? t('dry.rerun') : t('dry.run')}
        </Button>
        <span style={{ color: C.textMuted, fontSize: 12 }}>{t('dry.noWrites')}</span>
      </div>
    </Card>
  )
}

/** The plan as a table: one row per node in the order the work flows; a click selects the node like on the canvas. */
export function PlanList({ rows, times, selectedId, onSelectNode, fill }: {
  rows: ReturnType<typeof listRows>
  /** When each step ran, from the board; null during a replay (the list then shows the replayed states). */
  times: Record<string, StepTimes> | null
  selectedId: string | null
  onSelectNode: (id: string) => void
  fill: boolean
}): JSX.Element {
  const t = useT()
  const counts = stateCounts(rows)
  const cell: CSSProperties = { padding: '0.35rem 0.5rem', borderTop: LINE, textAlign: 'left', verticalAlign: 'top' }
  return (
    <div data-plan-list style={fill ? { flex: '1 1 auto', minHeight: 0, overflow: 'auto' } : { overflowX: 'auto' }}>
      <div style={{ color: C.textMuted, fontSize: 12, marginBottom: '0.4rem' }} title={t('view.timesBasis')}>
        {Object.entries(counts).map(([state, n]) => t('view.count', { n, state: state === 'not started' ? t('view.notStarted') : state })).join(' · ') || t('view.noWork')}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ color: C.textMuted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.step')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.kind')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.bot')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.state')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.card')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.started')}</th>
            <th style={{ ...cell, borderTop: 'none' }}>{t('view.col.duration')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-row={row.id} aria-selected={row.id === selectedId} tabIndex={0}
              onClick={() => onSelectNode(row.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectNode(row.id) } }}
              style={{ cursor: 'pointer', background: row.id === selectedId ? C.subtle : undefined, color: row.control ? C.textMuted : undefined }}>
              <td style={cell}><span style={{ fontWeight: row.control ? 400 : 600 }}>{row.title}</span>
                <span style={{ ...S.mono, fontSize: 11, color: C.textMuted }}> · {row.id}</span></td>
              <td style={{ ...cell, ...S.mono, fontSize: 12 }}>{row.type}</td>
              <td style={cell}>{row.control ? '—' : row.assignee ?? t('view.unassigned')}</td>
              <td style={cell}>
                {row.control ? '—' : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: stateColor(row.state), display: 'inline-block' }} />
                    {row.state ?? t('view.notStarted')}
                  </span>
                )}
              </td>
              <td style={{ ...cell, ...S.mono, fontSize: 12 }}>{row.card ?? '—'}</td>
              <td style={{ ...cell, fontSize: 12 }} title={times?.[row.id]?.started ?? undefined}>
                {times?.[row.id]?.started ? new Date(times[row.id]!.started!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
              </td>
              <td style={{ ...cell, fontSize: 12 }}>
                {times?.[row.id]?.finished
                  ? formatDuration(times[row.id]!.seconds)
                  : times?.[row.id] && row.state === 'running' ? t('view.stillRunning') : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export async function readPlanLog(api: Api, workflowId: string): Promise<ReplayEvent[]> {
  const out: ReplayEvent[] = []
  let after = 0
  for (;;) {
    const page = await api.events({ workflowId, after, limit: 500 })
    out.push(...page.events.map((e) => ({ id: e.id, ts: e.ts, type: e.type, node_id: e.node_id,
      kanban_task_id: e.kanban_task_id, payload: e.payload })))
    if (!page.has_more || page.events.length === 0 || out.length >= REPLAY_MAX) return out
    after = page.next_cursor
  }
}

/** The plan's revisions, newest first: why each was stored, what it changed, and which existing cards it touches
 *  (a revision never alters a card that was already made). A read, opened from the canvas's revision button. */
export function RevisionsPanel({ api, workflowId, head, onClose }: { api: Api; workflowId: string; head: number; onClose: () => void }): JSX.Element {
  const t = useT()
  const [read] = useResource(() => api.revisions(workflowId), [workflowId, head], [workflowId])
  const rows = read.data?.revisions ?? []
  const names = (list: Array<{ id: string; title: string }>): string => list.map((n) => n.title || n.id).join(', ')
  return (
    <div data-revisions style={{ ...S.cardBody, borderBottom: LINE, maxHeight: 280, overflowY: 'auto', flex: '0 0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.3rem' }}>
        <strong style={{ flex: 1 }}>{t('revisions.title', { total: read.data?.total ?? '…' })}</strong>
        <Button variant="ghost" size="xs" type="button" onClick={onClose}>{t('project.importClose')}</Button>
      </div>
      {read.data === null && <ReadState read={read} label={t('revisions.title', { total: '…' })} />}
      {rows.map((r) => {
        const c = r.change
        const parts = [
          c.added.length > 0 ? t('revisions.added', { count: c.added.length, names: names(c.added) }) : '',
          c.removed.length > 0 ? t('revisions.removed', { count: c.removed.length, names: names(c.removed) }) : '',
          ...c.changed.map((n) => t('revisions.changed', { name: n.title || n.id, fields: n.fields.join(', ') })),
          c.edges_added + c.edges_removed > 0 ? t('revisions.edges', { added: c.edges_added, removed: c.edges_removed }) : '',
        ].filter(Boolean)
        return (
          <div key={r.revision} data-revision={r.revision} style={{ padding: '0.35rem 0', borderTop: LINE }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <Badge tone={r.revision === head ? 'accent' : 'plain'}>{t('revisions.rev', { n: r.revision })}</Badge>
              <span style={{ ...S.mono, fontSize: 11, color: C.textMuted }}>
                {r.created_at.slice(0, 16).replace('T', ' ')} · {r.created_by} · {r.nodes} {t('revisions.nodes')}
              </span>
            </div>
            {r.reason && <div style={{ marginTop: '0.15rem', whiteSpace: 'pre-wrap' }}>{r.reason}</div>}
            <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.1rem' }}>
              {r.revision === rows[rows.length - 1]?.revision && rows.length === (read.data?.total ?? 0)
                ? t('revisions.first') : parts.length > 0 ? parts.join(' · ') : t('revisions.same')}
            </div>
            {r.impact.length > 0 && (
              <div style={{ color: C.yellow, fontSize: 12, marginTop: '0.1rem' }}>
                {t('revisions.impact', { list: r.impact.map((i) => `${i.node_id} → ${i.task_id}`).join(', ') })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function CanvasCard({ api, status, workflowId, detail, reloadDetail, report, reloadReport, nodeId, onSelectNode,
  direction = 'down', onDirection }: {
  direction?: GraphDirection
  onDirection?: (next: GraphDirection) => void
  api: Api
  status: Load<StatusPayload>
  workflowId: string | null
  detail: Load<DetailPayload>
  reloadDetail: () => void
  report: Load<ValidateReport>
  reloadReport: () => void
  nodeId: string | null
  onSelectNode: (id: string) => void
}): JSX.Element {
  const t = useT()
  const expert = useExpert()
  // The orchestrator as the plan's first node: the bot that plans and steers it, and the plan's state as a whole —
  // the derived lifecycle from /status, never a word of our own (1.0.0 R4).
  const lifecycle = status.data?.workflows.find((w) => w.workflow_id === workflowId)?.lifecycle ?? null
  const canvasRoot: CanvasRoot | null = workflowId ? {
    title: acting().profile || t('canvas.root.unknown'),
    subtitle: t('canvas.root.subtitle', { state: lifecycle ? t(`lifecycle.${lifecycle.state}`) : '—' }),
    tone: lifecycle?.state === 'running' ? 'live' : lifecycle?.state === 'failed' ? 'error'
      : lifecycle?.state === 'blocked' || lifecycle?.state === 'waiting' ? 'stale' : 'plain',
    live: lifecycle?.state === 'running',
  } : null
  const workflows = status.data?.workflows ?? []
  const current = workflows.find((w) => w.workflow_id === workflowId) ?? null
  const runningSteps = useRunningSteps(api, detail.data?.verification?.items ?? [], detail.data?.board ?? null)
  // The board badge reads `kanban_now`, which is our read of the tasks bound to this workflow. When
  // that read came back with gaps we say "unknown" rather than showing a confident zero.
  // The read always carries an informational note ("state is a read, not a subscription"), so a note alone
  // is not a failure: only a read that returned none of our cards while reporting gaps is "unknown".
  const now = status.data?.kanban_now
  const read = boardCounts((current?.bindings ?? []).map((b) => b.kanban_task_id), now?.tasks,
    (now?.gaps.length ?? 0) > 0)
  const board = boardBadge(read, now !== undefined, t)
  // How large the plan is drawn: "fit" by default (the column, between a readable floor and a cap), or a step
  // the person chose. − / + step from the scale actually drawn, which the canvas reports back.
  const [zoom, setZoom] = useState<CanvasZoom>('fit')
  const [drawnScale, setDrawnScale] = useState(1)
  const hasGraph = (detail.data?.head_graph?.nodes.length ?? 0) > 0
  // Fullscreen: this panel alone fills the screen (the browser's Fullscreen API; Esc leaves it too).
  const inSlot = useContext(FillSlot)
  const fsRef = useRef<HTMLDivElement | null>(null)
  const [full, setFull] = useState(false)
  const [fsError, setFsError] = useState<string | null>(null)
  useEffect(() => {
    const changed = (): void => setFull(document.fullscreenElement !== null && document.fullscreenElement === fsRef.current)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled === true
  const fillMode = inSlot || full
  const [showRevisions, setShowRevisions] = useState(false)
  const headRevision = current?.head?.revision ?? 0
  // The plan as a graph or as a list: the same nodes, states and cards; the list reads well with a screen reader.
  const [view, setView] = useState<'graph' | 'list'>('graph')
  // Replay: the node states as the event log saw them, stepped through with a scrubber. A read, never a re-run.
  const [replaying, setReplaying] = useState(false)
  const [replayLog, setReplayLog] = useState<{ events: ReplayEvent[]; error: string | null; boardGap: string | null } | null>(null)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const cardToNode = useMemo(() => Object.fromEntries((detail.data?.bindings ?? []).map((b) => [b.kanban_task_id, b.node_id])),
    [detail.data?.bindings])
  const frames = useMemo(() => (replayLog ? replayFrames(replayLog.events, cardToNode) : []), [replayLog, cardToNode])
  // Times per step for the list, from the board's own records in the detail read (no extra read).
  const times = useMemo(() => boardTimes(detail.data?.verification?.items ?? []), [detail.data?.verification?.items])
  useEffect(() => {
    if (!replaying || workflowId === null) return undefined
    let alive = true
    setReplayLog(null)
    // Our log and the board's attempts: in real use the dispatcher moves cards where our hooks never see them,
    // so the board's record is most of the history. A board that cannot be read leaves the log alone, and says so.
    Promise.all([
      readPlanLog(api, workflowId),
      api.runs(workflowId).then((r) => ({ runs: r.runs, gap: r.gaps[0] ?? null }),
        (error: unknown) => ({ runs: [], gap: error instanceof Error ? error.message : String(error) })),
    ])
      .then(([events, board]) => {
        if (!alive) return
        setReplayLog({ events: withBoardRuns(events, board.runs), error: null, boardGap: board.gap })
        setStep(Number.MAX_SAFE_INTEGER)
      })
      .catch((error: unknown) => { if (alive) setReplayLog({ events: [], error: error instanceof Error ? error.message : String(error), boardGap: null }) })
    return () => { alive = false }
  }, [replaying, workflowId, api])
  const at = frames.length === 0 ? -1 : Math.min(step, frames.length - 1)
  const atFirst = at <= 0
  const atLast = at >= frames.length - 1
  useEffect(() => {
    if (!playing) return undefined
    if (atLast) { setPlaying(false); return undefined }
    const timer = setTimeout(() => setStep(at + 1), 800)
    return () => clearTimeout(timer)
  }, [playing, at, atLast])
  const replayProjection = replaying && replayLog && at >= 0
    ? Object.entries(replayStates(replayLog.events, cardToNode, frames[at]!.id)).map(([node_id, derived_state]) => ({ node_id, derived_state }))
    : null

  return (
    <div ref={fsRef} style={full
      ? { height: '100%', background: C.window, padding: '0.75rem', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }
      : inSlot ? { height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' } : undefined}>
    <FillSlot.Provider value={fillMode}>
    <Card
      flexBody={fillMode}
      title={t('graph.graph')}
      right={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
          {hasGraph && (
            <span role="group" aria-label={t('view.group')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
              <Button variant={view === 'graph' ? 'outline' : 'ghost'} size="xs" type="button" aria-pressed={view === 'graph'}
                onClick={() => setView('graph')}>{t('view.graph')}</Button>
              <Button variant={view === 'list' ? 'outline' : 'ghost'} size="xs" type="button" aria-pressed={view === 'list'}
                onClick={() => setView('list')}>{t('view.list')}</Button>
            </span>
          )}
          {hasGraph && view === 'graph' && onDirection && (
            <Button variant="ghost" size="xs" type="button" aria-label={t(direction === 'down' ? 'direction.toRight' : 'direction.toDown')}
              title={t(direction === 'down' ? 'direction.toRight' : 'direction.toDown')}
              onClick={() => onDirection(direction === 'down' ? 'right' : 'down')}>
              {t('direction.label', { arrow: direction === 'down' ? '↓' : '→' })}
            </Button>
          )}
          {hasGraph && view === 'graph' && (
            <span role="group" aria-label={t('zoom.group')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}>
              <Button variant="ghost" size="xs" type="button" aria-label={t('zoom.out')} title={t('zoom.out')}
                onClick={() => setZoom(zoomStep(drawnScale, -1))}>−</Button>
              <Button variant={zoom === 'fit' ? 'outline' : 'ghost'} size="xs" type="button" title={t('zoom.fitHint')}
                aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>
                {t('zoom.fit')} · {Math.round(drawnScale * 100)} %
              </Button>
              <Button variant="ghost" size="xs" type="button" aria-label={t('zoom.in')} title={t('zoom.in')}
                onClick={() => setZoom(zoomStep(drawnScale, 1))}>+</Button>
              <Button variant={full ? 'outline' : 'ghost'} size="xs" type="button" disabled={!canFullscreen}
                aria-pressed={full}
                title={canFullscreen ? t(full ? 'zoom.fullscreenExitHint' : 'zoom.fullscreenHint') : t('zoom.fullscreenUnavailable')}
                onClick={() => {
                  setFsError(null)
                  const done = full ? document.exitFullscreen() : fsRef.current?.requestFullscreen()
                  void done?.catch((error: unknown) => setFsError(error instanceof Error ? error.message : String(error)))
                }}>
                {t(full ? 'zoom.fullscreenExit' : 'zoom.fullscreen')}
              </Button>
              <Button variant={replaying ? 'outline' : 'ghost'} size="xs" type="button" aria-pressed={replaying}
                title={t('replay.hint')} onClick={() => { setPlaying(false); setReplaying(!replaying) }}>
                {t(replaying ? 'replay.stop' : 'replay.start')}
              </Button>
            </span>
          )}
          <Badge tone={board.tone}>{board.text}</Badge>{' '}
          {workflowId !== null && headRevision > 0 ? (
            <Button variant={showRevisions ? 'outline' : 'ghost'} size="xs" type="button" aria-expanded={showRevisions}
              title={t('revisions.hint')} onClick={() => setShowRevisions(!showRevisions)}>
              {t('revisions.button', { n: headRevision })}
            </Button>
          ) : <Badge tone="plain">rev {headRevision}</Badge>}
        </span>
      }
    >
      {fsError && <div style={S.empty}>{t('zoom.fullscreenFailed', { error: fsError })}</div>}
      {replaying && (
        <div data-replay style={{ ...S.cardBody, borderBottom: LINE, flex: '0 0 auto' }}>
          {replayLog === null ? <div style={S.empty}>{t('replay.loading')}</div>
            : replayLog.error ? <div style={S.empty}>{t('replay.failed', { error: replayLog.error })}</div>
              : frames.length === 0 ? <div style={S.empty}>{t('replay.empty')}</div> : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <Button variant="ghost" size="xs" type="button" aria-label={t('replay.back')} disabled={atFirst}
                      onClick={() => { setPlaying(false); setStep(Math.max(0, at - 1)) }}>◀</Button>
                    <Button variant="outline" size="xs" type="button"
                      onClick={() => { if (!playing && atLast) setStep(0); setPlaying(!playing) }}>
                      {t(playing ? 'replay.pause' : 'replay.play')}
                    </Button>
                    <Button variant="ghost" size="xs" type="button" aria-label={t('replay.forward')} disabled={atLast}
                      onClick={() => { setPlaying(false); setStep(Math.min(frames.length - 1, at + 1)) }}>▶</Button>
                    <input type="range" className="desktop-input-chrome" aria-label={t('replay.scrubber')}
                      min={0} max={frames.length - 1} value={at} style={{ flex: '1 1 12rem', minWidth: 120 }}
                      onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)) }} />
                  </div>
                  <div data-replay-step style={{ ...S.mono, fontSize: 12, marginTop: '0.3rem' }}>
                    {t('replay.step', { n: at + 1, of: frames.length, time: localTime(frames[at]!.ts),
                      type: frames[at]!.type, node: frames[at]!.node, state: frames[at]!.state })}
                  </div>
                  <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.15rem' }}>{t('replay.note')}</div>
                  {replayLog.boardGap && (
                    <div style={{ color: C.yellow, fontSize: 12, marginTop: '0.15rem' }}>{t('replay.boardGap', { gap: replayLog.boardGap })}</div>
                  )}
                </>
              )}
        </div>
      )}
      {showRevisions && workflowId !== null && (
        <RevisionsPanel api={api} workflowId={workflowId} head={headRevision} onClose={() => setShowRevisions(false)} />
      )}
      <div style={fillMode
        ? { ...S.cardBody, padding: '1rem', flex: '1 1 auto', minHeight: 240, display: 'flex', flexDirection: 'column' }
        : { ...S.cardBody, overflowX: 'auto', padding: '1rem' }}>
        {view === 'list' && hasGraph ? (
          <PlanList rows={listRows(detail.data!.head_graph!, replayProjection ?? (detail.data?.projection ?? []),
            detail.data?.bindings ?? [])} times={replaying ? null : times} selectedId={nodeId} onSelectNode={onSelectNode} fill={fillMode} />
        ) : (
        <GraphCanvas
          fill={fillMode}
          direction={direction}
          root={replayProjection ? null : canvasRoot}
          graph={toCanvasGraph(detail.data?.head_graph ?? null)}
          projection={replayProjection ?? toCanvasProjection(detail.data?.projection ?? [])}
          activity={replayProjection ? {} : nodeActivity(detail.data?.verification?.items ?? [], t, runningSteps)}
          zoom={zoom}
          onScale={setDrawnScale}
          selectedId={nodeId}
          onSelectNode={onSelectNode}
          t={t}
          emptyReason={
            workflowId === null
              ? t('graph.noWorkflow')
              : detail.error
                ? t('graph.notReadable', { error: detail.error })
                : t('graph.noNodes')
          }
        />
        )}
      </div>
      {expert && detail.data && (
        <div style={{ ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }}>
          {t('canvas.meta', {
            board: detail.data.board ?? t('value.notBound'),
            bindings: detail.data.bindings.length,
            hash: (detail.data.head_content_hash ?? '—').slice(0, 12),
          })}
        </div>
      )}
      {report.data && (report.data.errors?.length ?? 0) + (report.data.warnings?.length ?? 0) > 0 && (
        <div style={S.cardBody}>
          <div style={S.subhead}>{t('graph.validationHead')}</div>
          <Findings findings={[...(report.data.errors ?? []), ...(report.data.warnings ?? [])]} />
        </div>
      )}
      {workflowId !== null && <ReadState read={detail} label={t('readState.workflowDetail')} />}
      <Gaps gaps={detail.data?.projection.length === 0 ? [t('graph.gapNoProjection')] : []} />
      {/* The header's Reload reads the same again; the expert view keeps the revision-only re-read beside the hash. */}
      {expert && (
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <Button variant="outline" size="sm" type="button" disabled={workflowId === null}
            title={workflowId === null ? t('action.needsWorkflow') : undefined}
            onClick={() => { reloadDetail(); reloadReport() }}>
            {t('graph.rereadRevision')}
          </Button>
        </div>
      )}
    </Card>
    </FillSlot.Provider>
    </div>
  )
}

/** What happened, newest first: our own append-only event log, as a compact list. Selecting a node narrows
 *  it to that node, so the activity next to the inspector is about the same thing the inspector shows. */
export function ActivityCard({ log, nodeId }: { log: ReturnType<typeof useEventLog>; nodeId: string | null }): JSX.Element {
  const t = useT()
  const [onlySelected, setOnlySelected] = useState(false)
  const shown = [...log.events]
    .filter((e) => !onlySelected || nodeId === null || e.node_id === nodeId)
    .reverse()
  return (
    <Card
      title={t('panel.activity')}
      right={
        <span style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
          <Badge tone={log.tone}>{log.detail}</Badge>
          <Button type="button" variant="ghost" size="xs" onClick={() => log.setPaused(!log.paused)}
            title={log.paused ? t('log.resumeHint') : t('log.pauseHint')}>
            {log.paused ? t('log.resume') : t('log.pause')}
          </Button>
        </span>
      }
    >
      <div style={{ ...S.cardBody, paddingBottom: 0 }}>
        <SegmentedControl
          options={[{ id: 'all', label: t('activity.all') }, { id: 'node', label: t('activity.selected') }]}
          value={onlySelected ? 'node' : 'all'}
          onChange={(id: string) => setOnlySelected(id === 'node')}
          sizing="content"
        />
      </div>
      {shown.length === 0 ? (
        <div style={S.empty}>{t('log.empty', { cursor: log.cursor })}</div>
      ) : (
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          {shown.map((e) => (
            <div key={e.id} style={{ padding: '0.35rem 0.65rem', borderTop: LINE }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span style={{ ...S.mono, fontSize: 12 }}>{e.type}</span>
                <span style={{ ...S.mono, fontSize: 11, color: C.textMuted }}>#{e.id}</span>
              </div>
              <div style={{ fontSize: 12, color: C.textMuted }}>
                {[e.node_id, e.kanban_task_id].filter(Boolean).join(' · ') || '—'} · {e.source} ·{' '}
                <span style={S.mono}>{e.ts.replace('T', ' ').replace('+00:00', 'Z')}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }}>
        {t('log.window', { shown: log.events.length, window: LOG_WINDOW })}
      </div>
    </Card>
  )
}
