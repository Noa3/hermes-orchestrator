/** Needs Attention: the list, a reply, a retry, and the desktop notifications watcher.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, SegmentedControl, type PluginContext } from '@hermes/plugin-sdk'
import { useEffect, useState } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { interpolate, translate } from '../i18n'
import { decide, deliver, inQuietHours, markKey, nextDelaySeconds } from '../notify'
import { C } from '../theme'
import { makeApi, acting, type Api, type AttentionItem, type WorkerQuestion } from '../api'
import { Badge, Card, ConfirmControl, Field, Gaps, LINE, MutationOutcomeView, ReadState, Row, S, cellText } from '../components/kit'
import { AdvisorCard } from './advisor'
import { PAGE_PATH, PAUSE_SCOPE_FALLBACK, VERB } from '../constants'
import { useMutation, useResource, useT } from '../hooks/pane'

/** The four states this filter offers. `open`, `resolved` and `dismissed` are the backend's own
 *  `ATTENTION_STATES`; `all` is accepted by the read and means "no state clause"
 *  (backend/orchestrator/views.py:284-290). Anything else would make the backend add a gap and quietly
 *  fall back to open, so nothing here sends one. */
export const ATTENTION_FILTERS = ['open', 'resolved', 'dismissed', 'all'] as const

export type AttentionFilter = (typeof ATTENTION_FILTERS)[number]

/** One item's reply box. It exists only when the backend said this item can be answered — see
 *  `AttentionItem.replyable`, which is a fresh read of the task and its `session_id`
 *  (backend/orchestrator/views.py:341-347), not a property of the item row. */
/** Try a parked step again (REQUIREMENTS 38.16): offered only where it can work — an open failed-attempt item
 *  whose card the board shows blocked right now (Hermes' failure breaker parked it). A confirmed click runs
 *  `kanban_unblock` through the backend, which counts it as a recovery and resolves this item. */
export function RetryStep({ api, item, onSettled }: { api: Api; item: AttentionItem; onSettled: () => void }): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  return (
    <div data-retry-step style={{ borderTop: LINE }}>
      <div style={{ ...S.cardBody, paddingBottom: 0, color: C.textMuted }}>{t('retry.what', { task: item.kanban_task_id ?? '—' })}</div>
      {mutation.outcome.phase === 'settled'
        ? <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAck(false); onSettled() }} />
        : (
          <ConfirmControl ack={ack} onAck={setAck} disabled={null} busy={mutation.outcome.phase === 'running'}
            buttonLabel={t('send.verb', { verb: VERB.retryStep })}
            onClick={() => {
              void mutation.run(() => api.mutate.retryStep({ workflowId: item.workflow_id!, nodeId: item.node_id! }),
                `${VERB.retryStep} ${item.node_id}`)
            }}>
            {t('retry.ack', { node: item.node_id ?? '—', task: item.kanban_task_id ?? '—' })}
          </ConfirmControl>
        )}
    </div>
  )
}

/** A worker asking a person right now (M102-13): its card is blocked as `needs_input` on the board. The answer goes to
 *  the card as a comment and the card continues — one confirmed click, recorded as a Needs Attention item. */
export function QuestionCard({ api, question, onSettled }: {
  api: Api
  question: WorkerQuestion
  onSettled: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [text, setText] = useState('')
  const [ack, setAck] = useState(false)
  return (
    <div data-worker-question={question.kanban_task_id}>
    <Card title={t('question.title', { step: question.step_title })}
      right={<Badge tone="stale">{question.kanban_task_id}</Badge>}>
      <div style={S.rows}>
        <Row label={t('row.workflow')} value={question.workflow_title ?? question.workflow_id} alt />
        <Row label={t('row.question')} value={question.question ?? t('question.onCard', { task: question.kanban_task_id })} alt />
        <Row label={t('row.created')} value={question.asked_at ?? '—'} alt />
      </div>
      <div style={{ borderTop: LINE }}>
        {mutation.outcome.phase === 'settled' ? (
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setAck(false); onSettled() }} />
        ) : (
          <>
            <div style={{ ...S.cardBody, paddingBottom: 0 }}>
              <Field label={t('question.answerLabel', { task: question.kanban_task_id })} value={text} onChange={setText} multiline />
            </div>
            <ConfirmControl
              ack={ack}
              onAck={setAck}
              busy={mutation.outcome.phase === 'running'}
              disabled={text.trim() === '' ? t('attention.replyEmpty') : null}
              buttonLabel={t('send.verb', { verb: VERB.attentionReply })}
              onClick={() => {
                void mutation.run(
                  () => api.mutate.answerQuestion({ workflowId: question.workflow_id, nodeId: question.node_id, text: text.trim() }),
                  `${VERB.attentionReply} ${question.node_id}`,
                )
              }}
            >
              {t('question.ack', { task: question.kanban_task_id, agent: question.assignee ?? '—' })}
            </ConfirmControl>
          </>
        )}
      </div>
    </Card>
    </div>
  )
}

export function AttentionReply({ api, item, onSettled }: {
  api: Api
  item: AttentionItem
  onSettled: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [text, setText] = useState('')
  const [ack, setAck] = useState(false)

  // Drop what was typed only when the reply belongs to a DIFFERENT item. A re-read that moved this same
  // item's state (resolved by another door) must not wipe a refusal this pane just rendered: the outcome is
  // evidence about the send we performed, and it stays until the person moves on or presses Re-read.
  useEffect(() => {
    setText('')
    setAck(false)
    mutation.reset()
  }, [item.id])

  const busy = mutation.outcome.phase === 'running'
  return (
    <div style={{ borderTop: LINE }}>
      {mutation.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
      )}
      {mutation.outcome.phase !== 'settled' && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>
            <Field
              label={t('attention.replyLabel', { id: item.id, task: item.kanban_task_id ?? '—' })}
              value={text}
              onChange={setText}
              multiline
            />
          </div>
          <ConfirmControl
            ack={ack}
            onAck={setAck}
            busy={busy}
            disabled={text.trim() === '' ? t('attention.replyEmpty') : null}
            buttonLabel={t('send.verb', { verb: VERB.attentionReply })}
            onClick={() => {
              void mutation
                .run(
                  () => api.mutate.attentionReply({ attentionId: item.id, text: text.trim() }),
                  `${VERB.attentionReply} #${item.id}`,
                )
                // The list is the truth about whether this item is now resolved; re-read it.
                .then(() => {
                  setAck(false)
                  onSettled()
                })
            }}
          >
            {item.task_now?.status === 'blocked' && item.task_now?.block_kind === 'needs_input'
              ? t('attention.replyAckContinue', { task: item.kanban_task_id ?? '—', id: item.id })
              : t('attention.replyAck', { task: item.kanban_task_id ?? '—', id: item.id })}
          </ConfirmControl>
        </>
      )}
    </div>
  )
}

/** § 12 Needs Attention centre: what is stuck, what was observed, what has been tried, and — only where a
 *  task can actually receive it — an answer that goes back to the work.
 *
 *  Two facts decide whether a reply box appears, and both are reads: the item's Kanban task must still be
 *  on the board, and that task must carry a `session_id` (views.py:341-347). Where either is false the pane
 *  shows the backend's own reason instead of a box, because an answer that posts into nowhere is worse than
 *  none (§ 12). */
export function AttentionView({ api, workflowId }: { api: Api; workflowId: string | null }): JSX.Element {
  const t = useT()
  const [stateFilter, setStateFilter] = useState<AttentionFilter>('open')
  // Filtered by the displayed workflow so this pane cannot answer an item beside a graph of another one.
  const [attention, reload] = useResource(
    () => api.attention({ state: stateFilter, limit: 60, ...(workflowId === null ? {} : { workflowId }) }),
    [stateFilter, workflowId],
    [stateFilter, workflowId],
  )
  const payload = attention.data
  const totals = payload?.totals ?? null

  return (
    <>
      <AdvisorCard api={api} workflowId={workflowId} onChecked={reload} />
      <Card
        title={t('attention.title')}
        right={
          <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
            {totals !== null && (
              <Badge tone={(totals.open ?? 0) > 0 ? 'stale' : 'plain'}>
                {t('attention.totals', {
                  open: totals.open ?? 0,
                  resolved: totals.resolved ?? 0,
                  dismissed: totals.dismissed ?? 0,
                })}
              </Badge>
            )}
            {(totals?.questions ?? 0) > 0 && (
              <Badge tone="stale">{t('attention.questionsBadge', { count: totals?.questions ?? 0 })}</Badge>
            )}
            <Badge tone="plain">{payload?.read_at ?? t('attention.readUnknown')}</Badge>
            <Button variant="outline" size="sm" type="button" onClick={reload}>
              {t('attention.reread')}
            </Button>
          </span>
        }
      >
        <div style={{ ...S.cardBody, maxWidth: '100%', overflowX: 'auto' }}>
          {/* Counts come from `totals`, never from the length of a page: the page is capped at 60. */}
          <SegmentedControl
            sizing="content"
            value={stateFilter}
            onChange={setStateFilter}
            options={ATTENTION_FILTERS.map((f) => ({
              id: f,
              label: `${t(`attention.filter.${f}`)}${f !== 'all' && totals !== null ? ` (${totals[f] ?? 0})` : ''}`,
            }))}
          />
        </div>
        <ReadState read={attention} label={t('readState.attention')} />
        {payload?.controls.note && (
          <div style={{ ...S.empty, borderTop: LINE }}>
            {payload.controls.note}
          </div>
        )}
      </Card>

      {(payload?.questions ?? []).map((q) => (
        <QuestionCard key={`question:${q.kanban_task_id}`} api={api} question={q} onSettled={reload} />
      ))}

      {(payload?.items ?? []).map((item) => (
        <Card
          key={item.id}
          title={`#${item.id} · ${item.cause_class}`}
          right={<Badge tone={item.state === 'open' ? 'stale' : 'plain'}>{item.state}</Badge>}
        >
          <div style={S.rows}>
            <Row
              label={t('row.workflow')}
              value={t('attention.workflowValue', {
                title: item.workflow_title ?? item.workflow_id ?? '—',
                board: item.workflow_board ?? '—',
                status: item.workflow_status ?? '—',
              })}
              alt
            />
            <Row label={t('row.nodeTask')} value={`${item.node_id ?? '—'} / ${item.kanban_task_id ?? '—'}`} alt />
            <Row label={t('row.problem')} value={item.problem} alt />
            <Row label={t('row.observedCause')} value={item.observed_cause || t('value.nothingObserved')} alt />
            <Row label={t('row.tried')} value={item.tried.length === 0 ? t('value.nothingRecorded') : item.tried.join(' · ')} alt />
            <Row label={t('row.options')} value={item.options.length === 0 ? t('value.noneOffered') : item.options.join(' · ')} alt />
            <Row label={t('row.recommendation')} value={item.recommendation || '—'} alt />
            <Row label={t('row.waiting')} value={(item.waiting_steps ?? []).length === 0 ? t('value.noStepWaits')
              : (item.waiting_steps ?? []).map((s) => s.title).join(' · ')} alt />
            <Row label={t('row.afterAnswer')} value={t(`after.${item.after_answer ?? 'decide'}`)} alt />
            <Row label={t('row.modeContext')} value={item.mode_context || '—'} alt />
            <Row label={t('row.created')} value={item.created_at} alt />
            {/* `task_now` is a raw Kanban task row (Record<string, unknown>), so every field goes through
                cellText: an unexpected shape renders as text instead of crashing React. */}
            {item.task_now !== null && (
              <Row
                label={t('row.taskNow')}
                value={t('attention.taskNowValue', {
                  status: cellText(item.task_now.status),
                  session: cellText(item.task_now.session_id),
                })}
                alt
              />
            )}
          </div>

          {item.state === 'open' && item.cause_class === 'failed_attempt' && item.workflow_id && item.node_id
            && item.task_now?.status === 'blocked' && <RetryStep api={api} item={item} onSettled={reload} />}
          {/* The three reply-availability cases, each with the backend's own words. */}
          {item.task_missing ? (
            <div style={{ ...S.empty, borderTop: LINE }}>
              {t('attention.taskGone', { note: item.routing_note })}
            </div>
          ) : !item.replyable ? (
            <div style={{ ...S.empty, borderTop: LINE }}>
              {t('attention.noReplyBox', { note: item.routing_note })}
            </div>
          ) : item.state !== 'open' ? (
            <div style={{ ...S.empty, borderTop: LINE }}>
              {t('attention.notOpen', { state: item.state })}
            </div>
          ) : (
            <AttentionReply api={api} item={item} onSettled={reload} />
          )}
        </Card>
      ))}

      {payload !== null && payload.items.length === 0 && (payload.questions ?? []).length === 0 && (
        <div style={S.empty}>
          {t(stateFilter === 'all' ? 'attention.none' : 'attention.noneFiltered', {
            filter: stateFilter,
            workflow: workflowId ?? t('attention.anyWorkflow'),
          })}
        </div>
      )}

      {payload !== null && (
        <Card title={t('attention.limits')}>
          <Gaps gaps={payload.gaps} cap={12} />
          {payload.gaps.length === 0 && <div style={S.empty}>{t('gaps.none')}</div>}
          <Row label={t('row.pauseMeans')} value={payload.controls.paused_means ?? PAUSE_SCOPE_FALLBACK} alt />
          <Row label={t('row.replyDoor')} value={(payload.items[0]?.reply_door ?? []).join(' · ') || '—'} alt />
        </Card>
      )}
    </>
  )
}

/** Tell the person when the orchestrator needs them (`notify.ts`): one read of the open Needs Attention items a
 *  minute — on the orchestrator bot, through the same door as every read — and a native notification for the
 *  items that are new since the last one. Backs off when the read fails (no backend there), stops with the plugin.
 *  The host shows these only while the person is away from Hermes and lets them switch plugin notifications off. */
export function startAttentionWatch(ctx: PluginContext): void {
  const notify = ctx.os?.notify
  const storage = ctx.storage
  if (typeof notify !== 'function' || !storage) return
  const api = makeApi(ctx)
  const tr = (key: string, vars?: Record<string, string | number>): string => {
    const hostT = ctx.i18n?.t
    return typeof hostT === 'function' ? interpolate(hostT(key), vars) : translate('en', key, vars)
  }
  let failures = 0
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  // Quiet hours (Settings): read only when there is something new to announce, and kept for ten minutes, so an
  // idle tab reads nothing more than before.
  let quiet: { window: string; readAt: number } | null = null
  const quietWindow = async (): Promise<string> => {
    if (quiet && Date.now() - quiet.readAt < scaled(600_000)) return quiet.window
    try {
      const read = await api.settings({ projectId: null })
      const value = read.settings.find((s) => s.key === 'quiet_hours')?.value
      quiet = { window: typeof value === 'string' ? value : '', readAt: Date.now() }
    } catch {
      quiet = { window: '', readAt: Date.now() }  // unreadable: notify as before rather than stay silent
    }
    return quiet.window
  }
  // The browser harness runs this clock faster (`?watch=fast`); the app never sets it.
  const scaled = (ms: number): number => {
    const scale = (globalThis as { __orchestratorTimeScale?: unknown }).__orchestratorTimeScale
    return typeof scale === 'number' && scale > 0 ? ms * scale : ms
  }
  const tick = async (): Promise<void> => {
    try {
      const key = markKey(acting().profile)
      const page = await api.attention({ state: 'open', limit: 20 })
      const stored = storage.get<unknown>(key, null)
      const mark = typeof stored === 'number' ? stored : null
      const decision = decide(page.items, mark)
      // Workers asking a person (M102-13) have no item id yet: remembered by card and moment instead.
      const questions = page.questions ?? []
      const questionMark = `${key}:questions`
      const seenRaw = storage.get<unknown>(questionMark, [])
      const seen = new Set(Array.isArray(seenRaw) ? seenRaw.map(String) : [])
      const questionKeys = questions.map((q) => `${q.kanban_task_id}:${q.asked_at ?? ''}:${q.block_recurrences ?? ''}`)
      const freshQuestions = questions.filter((_q, i) => !seen.has(questionKeys[i]!))
      const hush = (decision.fresh.length > 0 || freshQuestions.length > 0) && inQuietHours(await quietWindow(), new Date())
      const out = deliver(decision, mark, hush)
      storage.set(key, out.mark)
      if (!hush) storage.set(questionMark, questionKeys.slice(0, 50))
      const first = out.announce[0]
      const asking = hush ? undefined : freshQuestions[0]
      if (asking && !first) {
        const what = `${asking.workflow_title ? `${asking.workflow_title}: ` : ''}${asking.step_title}: ${asking.question ?? tr('notify.questionOnCard')}`
        notify({ title: tr('notify.question'), body: what.length > 160 ? `${what.slice(0, 159)}…` : what, activate: PAGE_PATH })
      } else if (first) {
        const where = first.workflow_title ? `${first.workflow_title}: ` : ''
        const what = `${where}${first.problem}`
        const count = out.announce.length + (hush ? 0 : freshQuestions.length)
        notify({
          title: count === 1 ? tr('notify.one') : tr('notify.many', { count }),
          body: what.length > 160 ? `${what.slice(0, 159)}…` : what,
          activate: PAGE_PATH,
        })
      }
      failures = 0
    } catch {
      failures += 1
    }
    if (!stopped) timer = setTimeout(() => { void tick() }, scaled(nextDelaySeconds(failures) * 1000))
  }
  // The first read waits a little: the app is starting, and nothing about an old question is urgent.
  timer = setTimeout(() => { void tick() }, scaled(20_000))
  ctx.onDispose?.(() => {
    stopped = true
    if (timer !== null) clearTimeout(timer)
  })
}
