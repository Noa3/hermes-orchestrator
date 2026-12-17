/** Projects: the project bar, a project's status and its plan & build control, the first-steps card.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Button, host, Input } from '@hermes/plugin-sdk'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { agentState, runPlanning, type PlanRunResult } from '../planRun'
import { matchesProject } from '../studio'
import { exportFileName, readExport, type ExportPreview } from '../transfer'
import { firstSteps, type FirstStep } from '../onboarding'
import { C } from '../theme'
import { fetchActiveSessions, sessionPulse } from '../host-sessions'
import { acting, inScopedSequence, orchestratorChoice, scopedHost, type Api, type MutationResult, type ProjectRow, type StatusPayload, type WorkflowSummary } from '../api'
import { Badge, Card, ConfirmControl, Field, LINE, MutationOutcomeView, Pick, S } from '../components/kit'
import { VERB } from '../constants'
import { type Load, useMutation, useResource, useT } from '../hooks/pane'

/** The filing system, with its five doors: create, archive, restore, delete — and the list itself.
 *
 *  Why this sits above the panes rather than inside one: a project is what a person manages, so it must
 *  be reachable from every tab. Archive comes before delete in the markup and in the advice, because
 *  archiving hides a project and deletes nothing.
 *
 *  Two rules, both structural:
 *
 *  * one armed verb at a time (`pending`), so an acknowledgement belongs to exactly one target — the same
 *    discipline `NodeControls` applies per node;
 *  * the delete sentence says the plans are kept, because that is the fear a person actually has when
 *    pressing it, and the backend's answer names them as `kept_workflows`.
 */
export type ProjectAction = 'archive' | 'restore' | 'delete' | 'rename' | 'link' | 'duplicate'

export function ProjectBar({ api, workflows, refreshKey, onOpenWorkflow, createAsk = 0 }: {
  api: Api
  workflows: WorkflowSummary[]
  /** Raised from outside to open "New project" (the orchestrator choice, the first-steps card). */
  createAsk?: number
  /** The event-log cursor: a new event (an agent stored a plan, a task moved) re-reads the projects. */
  refreshKey: number
  onOpenWorkflow: (workflowId: string) => void
}): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.projects({ includeArchived: true }), [refreshKey])
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot)
  const [live] = useResource(() => fetchActiveSessions(scopedHost), [pulse])
  /** Global settings, read for one decision: does creating a described project also start planning?
   *  The create sentence changes with it, so the click always says what it will set in motion. */
  const [globals] = useResource(() => api.settings(), [])
  const [autoResult, setAutoResult] = useState<PlanRunResult | 'running' | null>(null)
  const mutation = useMutation()
  const [creating, setCreating] = useState(createAsk > 0)
  useEffect(() => {
    if (createAsk > 0) setCreating(true)
  }, [createAsk])
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [pending, setPending] = useState<{ kind: ProjectAction; id: string; name: string; count: number } | null>(null)
  /** The name typed for a rename. Kept apart from the create form's `name` so switching between them
   *  cannot silently send one target's text to another. */
  const [renameTo, setRenameTo] = useState('')
  /** The plan chosen for a link, from the workflows the page already read — never a typed id. */
  const [linkWorkflow, setLinkWorkflow] = useState('')
  /** The list's search text: filters what is shown, never what is read or written. */
  const [query, setQuery] = useState('')
  /** A picked export file, read locally and checked before anything is sent (transfer.ts). */
  const [importing, setImporting] = useState<{ file: string; preview: ExportPreview } | null>(null)
  const [importName, setImportName] = useState('')
  const fileInput = useRef<HTMLInputElement | null>(null)
  /** What the last export of a project did: saved under a name, or why not. */
  const [exported, setExported] = useState<{ id: string; text: string } | null>(null)
  /** Open one project action's confirmation from a clean slate (the previous answer must not show in its place). */
  const open = (kind: ProjectAction, p: ProjectRow, nameDraft?: string): void => {
    mutation.reset()
    setImporting(null)
    if (nameDraft !== undefined) setRenameTo(nameDraft)
    setPending({ kind, id: p.project_id, name: p.name, count: p.workflow_count })
  }
  const exportProject = async (p: ProjectRow): Promise<void> => {
    try {
      const doc = await api.projectExport(p.project_id)
      if (!doc.ok) throw new Error(String(doc.error ?? 'the backend refused the export'))
      const { ok: _ok, ...content } = doc
      const file = exportFileName(p.name, new Date().toISOString())
      const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = file
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setExported({ id: p.project_id, text: t('project.exported', { file }) })
    } catch (error) {
      setExported({ id: p.project_id, text: t('project.exportFailed', { error: error instanceof Error ? error.message : String(error) }) })
    }
  }

  const allRows = read.data?.projects ?? []
  const rows = allRows.filter((p) => matchesProject(p, query))
  const busy = mutation.outcome.phase === 'running'
  const settled = mutation.outcome.phase === 'settled'
  const trimmed = name.trim()
  const autoPlan = goal.trim() !== ''
    && globals.data?.settings.find((s) => s.key === 'auto_plan_on_create')?.value === true

  const afterWrite = (): void => {
    setPending(null)
    reload()
  }

  return (
    <Card
      title={t('project.title')}
      right={
        <span style={{ display: 'inline-flex', gap: '0.4rem' }}>
          <input ref={fileInput} type="file" accept=".json,application/json" style={{ display: 'none' }}
            aria-label={t('project.importPick')}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              void file.text().then((text) => {
                const preview = readExport(text)
                setImporting({ file: file.name, preview })
                setImportName(preview.ok ? preview.name : '')
                mutation.reset()
              })
            }} />
          <Button variant="outline" size="sm" type="button" title={t('project.importPick')}
            onClick={() => fileInput.current?.click()}>{t('project.import')}</Button>
          <Button variant="outline" size="sm"
            type="button"
            onClick={() => {
              setCreating(!creating)
              setPending(null)
              mutation.reset()
            }}
          >
            {creating ? t('project.close') : t('project.new')}
          </Button>
        </span>
      }
    >
      {importing !== null && (
        <div data-import-panel style={S.cardBody}>
          {!importing.preview.ok ? (
            <div style={{ color: C.textMuted }}>{t('project.importInvalid', { reason: importing.preview.reason })}</div>
          ) : settled ? (
            <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setImporting(null); afterWrite() }} />
          ) : (
            <>
              <div>{t('project.importPreview', { plans: importing.preview.plans, revisions: importing.preview.revisions, file: importing.file })}</div>
              {/* The rule the backend enforces whatever the file says, in the person's language. */}
              <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.2rem' }}>{t('project.importLeavesOut')}</div>
              <Field label={t('project.name')} value={importName} onChange={setImportName} />
              <ConfirmControl
                disabled={importName.trim() === '' ? t('project.nameRequired') : null}
                busy={busy}
                buttonLabel={t('project.importDo')}
                onClick={() => {
                  const preview = importing.preview
                  if (!preview.ok) return
                  void mutation
                    .run(() => api.mutate.projectImport({ document: preview.document, name: importName.trim() }),
                      `${VERB.projectImport} ${importing.file}`)
                    .then(() => reload())
                }}
              >
                {importing.preview.ok
                  ? t('project.ack.import', { to: importName.trim(), plans: importing.preview.plans })
                  : ''}
              </ConfirmControl>
            </>
          )}
          <div style={{ marginTop: '0.4rem' }}>
            <Button variant="ghost" size="sm" type="button" onClick={() => { setImporting(null); mutation.reset() }}>
              {t('project.importClose')}
            </Button>
          </div>
        </div>
      )}
      {creating && (
        <div style={S.cardBody}>
          <Field label={t('project.name')} value={name} onChange={setName} placeholder={t('project.namePlaceholder')} />
          <Field label={t('project.goal')} value={goal} onChange={setGoal}
            placeholder={t('project.goalPlaceholder')} multiline />
          {settled ? (
            <>
              <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAutoResult(null); afterWrite() }} />
              {autoResult === 'running' && <div style={S.empty}>{t('plan.running')}</div>}
              {autoResult !== null && autoResult !== 'running' && (
                <div style={S.cardBody}>
                  {autoResult.ok
                    ? t('plan.ok', { session: autoResult.sessionId })
                    : t('plan.failed', { stage: autoResult.stage, error: autoResult.error })}
                </div>
              )}
            </>
          ) : (
            <ConfirmControl
              disabled={trimmed === '' ? t('project.nameRequired') : null}
              busy={busy}
              buttonLabel={autoPlan ? t('project.createAndPlanDo') : t('project.createDo')}
              onClick={() => {
                let created: MutationResult | null = null
                const planAfter = autoPlan
                void mutation
                  .run(
                    async () => {
                      created = await api.mutate.projectCreate({ name: trimmed, goal: goal.trim() || undefined })
                      return created
                    },
                    `${VERB.projectCreate} ${trimmed}`,
                  )
                  .then(async () => {
                    afterWrite()
                    const made: MutationResult | null = created
                    const projectId = made?.ok ? made.effect?.project_id : undefined
                    if (!planAfter || typeof projectId !== 'string') return
                    setAutoResult('running')
                    const out = await inScopedSequence((request) => runPlanning(projectId, {
                      startPlan: (id) => api.mutate.projectPlanStart({ projectId: id }),
                      recordPlan: (input) => api.mutate.projectPlanRecord(input),
                      hostRequest: request,
                    })).catch((error: unknown): PlanRunResult => ({
                      ok: false, stage: 'start', error: error instanceof Error ? error.message : String(error),
                    }))
                    setAutoResult(out)
                    reload()
                  })
              }}
            >
              {autoPlan ? t('project.ack.createAndPlan') : t('project.ack.create')}
            </ConfirmControl>
          )}
        </div>
      )}

      {allRows.length > 1 && (
        <div style={{ ...S.cardBody, display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 16rem', maxWidth: 420 }}>
            <Input size="sm" type="search" value={query} aria-label={t('project.search')}
              placeholder={t('project.searchPlaceholder')} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {query.trim() !== '' && (
            <span style={{ color: C.textMuted, fontSize: 13 }}>
              {t('project.searchCount', { shown: rows.length, total: allRows.length })}
            </span>
          )}
        </div>
      )}
      {allRows.length === 0 && !creating && <div style={S.empty}>{t('project.none')}</div>}
      {allRows.length > 0 && rows.length === 0 && (
        <div style={S.empty}>{t('project.searchNone', { query: query.trim() })}</div>
      )}

      {rows.map((p) => (
        <div key={p.project_id} style={{ ...S.cardBody, borderTop: LINE }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <strong>{p.name}</strong>
            <Badge tone="plain">{t('project.plans', { count: p.workflow_count })}</Badge>
            <Badge tone={p.status === 'archived' ? 'stale' : 'plain'}>{p.status}</Badge>
            <span style={{ ...S.mono, opacity: 0.6 }}>{p.project_id}</span>
            {/* One button for the less frequent actions: the card keeps its name, its state and Plan & build in
                view, and each action still opens its own confirmation underneath (export is a read). */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" type="button" aria-label={t('project.moreFor', { name: p.name })}>
                  {t('project.more')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem title={t('project.exportHint')} onSelect={() => { void exportProject(p) }}>
                  {t('project.export')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => open('duplicate', p, t('project.copyName', { name: p.name }))}>
                  {t('project.duplicate')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => open('rename', p, p.name)}>{t('project.rename')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { setLinkWorkflow(workflows[0]?.workflow_id ?? ''); open('link', p) }}>
                  {t('project.link')}
                </DropdownMenuItem>
                {p.status === 'archived' ? (
                  <DropdownMenuItem onSelect={() => open('restore', p)}>{t('project.restore')}</DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => open('archive', p)}>{t('project.archive')}</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => open('delete', p)}>{t('project.delete')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {exported !== null && exported.id === p.project_id && (
            <div data-exported style={{ color: C.textMuted, fontSize: 12, marginTop: '0.2rem' }}>{exported.text}</div>
          )}
          {p.goal && <div style={{ opacity: 0.85, marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>{p.goal}</div>}
          <ProjectStatus project={p} live={live.data?.ok ? live.data.rows : null} onOpenWorkflow={onOpenWorkflow} />
          <PlanControl api={api} project={p} onChanged={reload} />

          {pending !== null && pending.id === p.project_id && (
            <div style={{ marginTop: '0.4rem' }}>
              {settled ? (
                <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); afterWrite() }} />
              ) : (
                <>
                  {pending.kind === 'link' && (
                    workflows.length === 0 ? (
                      <div style={S.empty}>{t('project.noWorkflows')}</div>
                    ) : (
                      <div style={{ display: 'grid', gap: '0.25rem', marginBottom: '0.4rem' }}>
                        <span style={S.label}>{t('project.pickWorkflow')}</span>
                        <Pick label={t('project.pickWorkflow')} value={linkWorkflow} disabled={busy} width="min(100%, 24rem)"
                          options={workflows.map((w) => ({ value: w.workflow_id, label: w.title ?? w.key ?? w.workflow_id }))}
                          onChange={setLinkWorkflow} />
                      </div>
                    )
                  )}
                  {(pending.kind === 'rename' || pending.kind === 'duplicate') && (
                    <Field label={t('project.name')} value={renameTo} onChange={setRenameTo} />
                  )}
                  <ConfirmControl
                    disabled={
                      pending.kind === 'link' && workflows.length === 0
                        ? t('project.noWorkflows')
                        : pending.kind === 'link' && linkWorkflow === ''
                          ? t('project.pickWorkflow')
                          : (pending.kind === 'rename' || pending.kind === 'duplicate') && renameTo.trim() === ''
                            ? t('project.nameRequired')
                            : pending.kind === 'rename' && renameTo.trim() === pending.name
                              ? t('project.renameSame')
                              : null
                    }
                    busy={busy}
                    // Archive, restore and delete need nothing typed: the menu choice was the click, so the window
                    // asks at once ("Delete project …?" — Cancel / Delete), like Hermes' own confirmations.
                    openNow={pending.kind === 'archive' || pending.kind === 'restore' || pending.kind === 'delete'}
                    onCancel={() => setPending(null)}
                    destructive={pending.kind === 'delete'}
                    title={pending.kind === 'archive' || pending.kind === 'restore' || pending.kind === 'delete'
                      ? t(`project.confirm.${pending.kind}`, { name: pending.name }) : undefined}
                    buttonLabel={t(`project.${pending.kind}`)}
                    onClick={() => {
                      const target = pending
                      void mutation
                        .run(
                          () =>
                            target.kind === 'archive'
                              ? api.mutate.projectArchive({ projectId: target.id })
                              : target.kind === 'restore'
                                ? api.mutate.projectRestore({ projectId: target.id })
                                : target.kind === 'rename'
                                  ? api.mutate.projectRename({ projectId: target.id, name: renameTo.trim() })
                                  : target.kind === 'link'
                                    ? api.mutate.projectLink({ projectId: target.id, workflowId: linkWorkflow })
                                    : target.kind === 'duplicate'
                                      ? api.mutate.projectDuplicate({ projectId: target.id, name: renameTo.trim() })
                                      : api.mutate.projectDelete({ projectId: target.id }),
                          `${target.kind} ${target.id}`,
                        )
                        .then(afterWrite)
                    }}
                  >
                    {t(`project.ack.${pending.kind}`, {
                      name: pending.name,
                      project: pending.name,
                      count: pending.count,
                      to: renameTo.trim(),
                      plan: workflows.find((w) => w.workflow_id === linkWorkflow)?.title ?? linkWorkflow,
                    })}
                  </ConfirmControl>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </Card>
  )
}

/** The live picture of one project: how far its plans got, what its planning agent is doing, and a way
 *  to each. Every line is read from somewhere — the projection for progress, the host's live session list
 *  for the agent — and an unknown is said as unknown (a delivered brief whose session is not live reads
 *  "not live", never "done"). Re-renders on new events and on the host's `sessions.changed` push, so it
 *  stays current without a polling timer.
 */
export function ProjectStatus({ project, live, onOpenWorkflow }: {
  project: ProjectRow
  live: ReadonlyArray<{ id: string; status: string }> | null
  onOpenWorkflow: (workflowId: string) => void
}): JSX.Element {
  const t = useT()
  const [openError, setOpenError] = useState<string | null>(null)
  // An older backend (gateway not restarted after an update) sends neither field: say "unknown" rather than
  // crash or draw a 0 % bar. The header notice says why and what fixes it.
  const p = project.progress ?? null
  const run = project.latest_run ?? null
  const state = agentState(run, live)
  const session = run?.session_id ?? '—'
  const pct = p?.percent ?? 0

  return (
    <div style={{ marginTop: '0.35rem' }}>
      {p === null ? (
        <div style={{ opacity: 0.75 }}>{t('progress.unknown')}</div>
      ) : p.planned === 0 ? (
        <div style={{ opacity: 0.75 }}>{t('progress.none')}</div>
      ) : (
        <>
          <div
            role="progressbar"
            aria-label={t('progress.aria', { percent: pct })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            style={{ height: 6, borderRadius: 3, background: C.subtle, overflow: 'hidden', maxWidth: 420 }}
          >
            <div style={{ width: `${pct}%`, height: '100%', background: p.stuck > 0 ? C.yellow : C.primary }} />
          </div>
          <div style={{ opacity: 0.85, marginTop: '0.2rem' }}>
            {t('progress.line', { done: p.done, planned: p.planned, active: p.active, waiting: p.waiting,
              stuck: p.stuck, notStarted: p.not_started })}
          </div>
        </>
      )}
      {state !== 'none' && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          <Badge tone={state === 'failed' ? 'error' : state === 'waiting' ? 'stale' : state === 'working' ? 'live' : 'plain'}>
            {state === 'failed'
              ? t('agent.failed', { detail: run?.detail || '—' })
              : t(`agent.${state}`, { session })}
          </Badge>
          {run?.session_id && (
            <Button variant="outline" size="sm"
              type="button"
              onClick={() => {
                setOpenError(null)
                // The session lives in the acting profile; without the profile the host would open it
                // against the window's gateway profile, which never owned it.
                const where = acting()
                host.openSession(run.session_id as string, where.viaGateway ? {} : { profile: where.profile })
                  .catch((error: unknown) =>
                    setOpenError(error instanceof Error ? error.message : String(error)))
              }}
            >
              {t('agent.open')}
            </Button>
          )}
        </div>
      )}
      {openError && <div style={S.empty}>{t('agent.openFailed', { error: openError })}</div>}
      {p !== null && p.workflows.length > 0 && (
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          {p.workflows.map((w) => (
            <Button variant="outline" size="sm" key={w.workflow_id} type="button" onClick={() => onOpenWorkflow(w.workflow_id)}>
              {t('project.showPlan', { title: w.title ?? w.workflow_id, done: w.done, planned: w.planned })}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

/** "Plan & build" for one project: hand its description to a new Hermes agent session.
 *
 *  The click is the person's authorization to spend: it opens a real agent session on their configured
 *  model. So the sentence says that, and the button only exists when there is a description to plan from.
 *  What happens after the hand-over is the agent's work, visible where it happens — the session itself
 *  (questions land there) and the plan that appears under this project. The row also shows the latest
 *  recorded run, which survives a restart, so "is something already planning this?" is answerable.
 */
export function PlanControl({ api, project, onChanged }: {
  api: Api
  project: ProjectRow
  onChanged: () => void
}): JSX.Element | null {
  const t = useT()
  const [armed, setArmed] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'running'>('idle')
  const [result, setResult] = useState<PlanRunResult | null>(null)
  const description = (project.goal || project.description || '').trim()

  return (
    <div style={{ marginTop: '0.35rem' }}>
      {!armed && project.status === 'active' && (
        <Button variant="outline" size="sm"
          type="button"
          disabled={description === ''}
          title={description === '' ? t('plan.needsGoal') : undefined}
          onClick={() => { setArmed(true); setResult(null) }}
        >
          {t('plan.button')}
        </Button>
      )}
      {armed && (
        result !== null ? (
          <div style={{ ...S.card, marginBottom: 0 }}>
            <div style={S.cardBody}>
              {result.ok
                ? t('plan.ok', { session: result.sessionId })
                : t('plan.failed', { stage: result.stage, error: result.error })}
            </div>
            <div style={S.cardBody}>
              <Button variant="outline" size="sm" type="button" onClick={() => { setArmed(false); setResult(null) }}>
                {t('project.close')}
              </Button>
            </div>
          </div>
        ) : (
          <ConfirmControl
            busy={phase === 'running'}
            disabled={description === '' ? t('plan.needsGoal') : null}
            // "Plan & build" was the choice; the window asks at once, and declining puts the button back.
            openNow
            onCancel={() => setArmed(false)}
            buttonLabel={phase === 'running' ? t('plan.running') : t('plan.button')}
            onClick={() => {
              setPhase('running')
              void inScopedSequence((request) => runPlanning(project.project_id, {
                startPlan: (projectId) => api.mutate.projectPlanStart({ projectId }),
                recordPlan: (input) => api.mutate.projectPlanRecord(input),
                hostRequest: request,
              }))
                .then((out) => setResult(out))
                .catch((error: unknown) => setResult({
                  ok: false, stage: 'start', error: error instanceof Error ? error.message : String(error),
                }))
                .finally(() => {
                  setPhase('idle')
                  onChanged()
                })
            }}
          >
            {t('plan.ack', { name: project.name })}
          </ConfirmControl>
        )
      )}
    </div>
  )
}

/** The plan drawn: the head revision with each node's state as the board reports it, plus its validation. */
/** The Workflow tab with nothing to show: no project, or no project with a plan yet. Says which, and leads to the
 *  one step that fills it — instead of an old plan whose project is gone. Plans without a project are not
 *  hidden silently: the sentence says how many there are and where they are. */
export function NoPlanCard({ api, withoutProject, refreshKey, onGo }: {
  api: Api
  /** Plans the simple view leaves out because they belong to no project. */
  withoutProject: number
  refreshKey: unknown
  onGo: (next: 'projects' | 'new-project') => void
}): JSX.Element {
  const t = useT()
  const [projects] = useResource(() => api.projects({ includeArchived: true }), [refreshKey])
  const count = projects.data?.projects.length ?? null
  const none = count === 0
  return (
    <Card title={t(none ? 'noPlan.noProject.title' : 'noPlan.noPlan.title')}>
      <div data-no-plan={none ? 'no-project' : count === null ? 'reading' : 'no-plan'} style={S.cardBody}>
        <p style={{ margin: '0 0 0.6rem' }}>{t(none ? 'noPlan.noProject.body' : 'noPlan.noPlan.body')}</p>
        <Button variant="default" size="sm" type="button" onClick={() => onGo(none ? 'new-project' : 'projects')}>
          {t(none ? 'project.new' : 'first.plan.go')}
        </Button>
        {withoutProject > 0 && (
          <p style={{ margin: '0.6rem 0 0', fontSize: 12, color: C.textMuted }}>{t('noPlan.withoutProject', { count: withoutProject })}</p>
        )}
      </div>
    </Card>
  )
}

/** First steps, in the canvas's place while no plan is selected: what is in place, what is next, and a button
 *  where a click helps. Every state is read (status, agents, settings, projects); nothing is asked twice. */
export function FirstStepsCard({ api, status, onGo }: {
  api: Api
  status: Load<StatusPayload>
  onGo: (tab: 'projects' | 'settings' | 'new-project') => void
}): JSX.Element {
  const t = useT()
  const chosen = useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get)
  const [agents] = useResource(() => api.agents(), [])
  const [settings] = useResource(() => api.settings({ projectId: null }), [])
  const [projects] = useResource(() => api.projects(), [])
  const steps = firstSteps({
    backend: status.data?.ok ? 'ok' : 'missing',
    orchestratorChosen: chosen !== null,
    boards: agents.data?.boards.length ?? 0,
    agents: agents.data?.agents.length ?? 0,
    autonomySet: (settings.data?.settings.find((s) => s.key === 'default_autonomy')?.source ?? 'default') !== 'default',
    projects: projects.data?.projects.length ?? 0,
    // A plan for a project: one whose project was deleted does not count (it is not shown in the simple view either).
    workflows: (status.data?.workflows ?? []).filter((w) => w.project != null).length,
  })
  const done = steps.filter((s) => s.done).length
  const action = (step: FirstStep): JSX.Element | null => {
    if (step.done) return null
    if (step.key === 'bot' || step.key === 'autonomy') {
      return <Button variant="outline" size="xs" type="button" onClick={() => onGo('settings')}>{t(`first.${step.key}.go`)}</Button>
    }
    if (step.key === 'project' || step.key === 'plan') {
      return <Button variant="outline" size="xs" type="button" onClick={() => onGo(step.key === 'project' ? 'new-project' : 'projects')}>{t(`first.${step.key}.go`)}</Button>
    }
    return null
  }
  return (
    <Card title={t('first.title')} right={<Badge tone={done === steps.length ? 'live' : 'plain'}>{t('first.count', { done, of: steps.length })}</Badge>}>
      <div data-first-steps style={S.cardBody}>
        <div style={{ color: C.textMuted, marginBottom: '0.5rem' }}>{t(done === steps.length ? 'first.allDone' : 'first.intro')}</div>
        {steps.map((step) => (
          <div key={step.key} data-step={step.key} data-state={step.state}
            style={{ display: 'grid', gridTemplateColumns: '1.4rem 1fr auto', gap: '0.5rem', alignItems: 'start',
              padding: '0.4rem 0', borderTop: LINE }}>
            <span aria-hidden style={{ color: step.done ? C.green : step.next ? C.primary : C.textMuted, fontWeight: 600 }}>
              {step.done ? '✓' : step.state === 'unknown' ? '?' : step.next ? '→' : '○'}
            </span>
            <div>
              <div style={{ fontWeight: step.next ? 600 : 400 }}>
                {t(`first.${step.key}.title`)}
                {step.kind !== 'required' && <span style={{ color: C.textMuted, fontWeight: 400 }}> · {t(`first.kind.${step.kind}`)}</span>}
              </div>
              <div style={{ color: C.textMuted, fontSize: 12 }}>
                {t(`first.${step.key}.${step.done ? 'done' : step.state === 'unknown' ? 'unknown' : 'open'}`)}
              </div>
            </div>
            {action(step)}
          </div>
        ))}
      </div>
    </Card>
  )
}
