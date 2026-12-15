/** The top of the node inspector, like Noa3's mockup (1.0.0 R5): the step and its state with how long the attempt has
 *  run, the assignment with *why this bot*, what the step is for and how it is checked, the worker's live activity with
 *  times, and the two actions a person takes from here — open the worker's live session, or send it an instruction
 *  (a comment on its card, through the same confirmed `handoff` door as every hand-over).
 *
 *  Everything shown is read: the plan's own text, the recorded choice, the settings' role line, the board's run and
 *  the worker's tool names from its session store. Nothing is summarised by a model or filled in. */
import { Button, host, Textarea } from '@hermes/plugin-sdk'
import { useState } from 'react'
import type { JSX } from 'react/jsx-runtime'
import type { Api, GraphNode, VerificationItem } from '../api'
import { Badge, ConfirmControl, LINE, MutationOutcomeView, S } from '../components/kit'
import { VERB } from '../constants'
import { useMutation, useT, useWorkerTrail } from '../hooks/pane'
import { clockTime, elapsedSeconds, shortDuration, whyLines, type WhyAgent } from '../stepview'
import { C } from '../theme'

const HEAD: React.CSSProperties = { fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em',
  color: C.textMuted, marginTop: '0.6rem', marginBottom: '0.2rem' }

export function StepSummary({ api, workflowId, node, item, why, stateWord, reload }: {
  api: Api
  workflowId: string
  node: GraphNode
  /** The board's view of this step's card (verification item), when it has one. */
  item: VerificationItem | null
  why: WhyAgent | null
  /** The step's state in words, as the canvas says it. */
  stateWord: string
  reload: () => void
}): JSX.Element {
  const t = useT()
  const run = item?.run ?? null
  const taskId = item?.kanban_task_id ?? null
  const { steps, error: trailError, live } = useWorkerTrail(api, run, taskId, null)
  const [instructing, setInstructing] = useState(false)
  const [text, setText] = useState('')
  const [ack, setAck] = useState(false)
  const send = useMutation()
  const [openError, setOpenError] = useState<string | null>(null)
  // How long the current attempt has run (or ran): the board's own epoch seconds, on the backend's clock.
  const started = run?.started_at ? new Date(run.started_at * 1000).toISOString() : item?.started_at ?? null
  const ended = run?.ended_at ? new Date(run.ended_at * 1000).toISOString()
    : run?.read_at_epoch && run.status === 'running' ? new Date(run.read_at_epoch * 1000).toISOString() : item?.completed_at ?? null
  const seconds = elapsedSeconds(started, ended)
  const who = why?.assignee ?? node.assignee ?? null
  const acceptance = node.acceptance ?? []
  return (
    <div data-step-summary style={{ ...S.cardBody, borderBottom: LINE }}>
      <div style={{ fontSize: 16, fontWeight: 700 }}>{node.title ?? node.id}</div>
      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.2rem', fontSize: 13 }}>
        <span style={{ color: run?.status === 'running' ? C.blue : C.textMuted }}>● {stateWord}</span>
        {seconds !== null && <span style={{ color: C.textMuted }}>· {shortDuration(seconds)}</span>}
        {run && run.attempt > 1 && <Badge tone="stale">{t('step.attempt', { n: run.attempt })}</Badge>}
      </div>

      <div style={HEAD}>{t('step.assignment')}</div>
      <div data-why-agent style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
        <span>{t('step.agent', { agent: who ?? '—' })}</span>
        {run?.profile && run.profile !== who && <span style={{ color: C.textMuted }}>{t('step.ranAs', { profile: run.profile })}</span>}
        <span style={{ ...HEAD, marginTop: '0.35rem' }}>{t('step.why')}</span>
        {whyLines(why).map((line, i) => (
          <span key={i} style={{ color: line.key === 'why.notAllowed' ? C.orange : C.text, whiteSpace: 'normal' }}>{t(line.key, line.vars)}</span>
        ))}
      </div>

      {(node.summary || acceptance.length > 0 || node.expected_result) && (
        <>
          <div style={HEAD}>{t('step.purpose')}</div>
          {node.summary && <div style={{ fontSize: 13, whiteSpace: 'normal' }}>{node.summary}</div>}
          {acceptance.length > 0 && (
            <ul data-acceptance style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem', fontSize: 13 }}>
              {acceptance.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          )}
          {node.expected_result && <div style={{ fontSize: 12, color: C.textMuted, marginTop: '0.2rem' }}>{t('step.result', { result: node.expected_result })}</div>}
        </>
      )}

      <div style={HEAD}>{t('step.activity')}</div>
      <div data-live-activity style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: 13 }}>
        {live && steps.length > 0 ? [...steps].reverse().slice(0, 5).map((s, i) => (
          <div key={i} style={{ display: 'flex', gap: '0.4rem' }}>
            <span style={{ ...S.mono, color: C.blue, minWidth: '2.8rem' }}>{clockTime(s.at) || '··:··'}</span>
            <span style={{ ...S.mono }}>{s.running ? t('step.callNow', { name: s.name }) : s.name}</span>
          </div>
        )) : (
          <span style={{ color: C.textMuted, whiteSpace: 'normal' }}>
            {live && trailError ? t('worker.trail.unreadable', { error: trailError })
              : run ? t('step.noLiveCalls', { status: run.status }) : taskId ? t('step.noRunYet') : t('step.noCard')}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.7rem' }}>
        <Button variant="secondary" size="sm" type="button" disabled={!run?.session_id}
          title={run?.session_id ? t('worker.openHint', { profile: run.profile ?? '—' }) : t('step.openNoSession')}
          onClick={() => {
            if (!run?.session_id) return
            setOpenError(null)
            host.openSession(run.session_id, run.profile ? { profile: run.profile } : {})
              .catch((error: unknown) => setOpenError(error instanceof Error ? error.message : String(error)))
          }}>{t('step.openLive')}</Button>
        {openError && <span style={{ ...S.mono, color: C.textMuted, fontSize: 12 }}>{t('agent.openFailed', { error: openError })}</span>}
        <Button variant={instructing ? 'secondary' : 'outline'} size="sm" type="button" disabled={!taskId}
          title={taskId ? t('step.instructHint') : t('step.instructNoCard')}
          onClick={() => { setInstructing(!instructing); setAck(false); send.reset() }}>{t('step.instruct')}</Button>
      </div>
      {instructing && taskId && (
        <div data-instruct style={{ marginTop: '0.5rem' }}>
          {send.outcome.phase === 'settled' ? (
            <MutationOutcomeView outcome={send.outcome} onDismiss={() => { send.reset(); setInstructing(false); setText('') }} />
          ) : (
            <>
              <Textarea value={text} rows={3} placeholder={t('step.instructPlaceholder')} aria-label={t('step.instruct')}
                onChange={(e: { target: { value: string } }) => setText(e.target.value)} />
              <ConfirmControl ack={ack} onAck={setAck} busy={send.outcome.phase === 'running'}
                disabled={text.trim() === '' ? t('step.instructEmpty') : null}
                buttonLabel={t('send.verb', { verb: VERB.handoff })}
                onClick={() => {
                  void send.run(() => api.mutate.handoff({ workflowId, kind: 'comment', nodeId: node.id, taskId,
                    body: text.trim(), confirmed: true }), VERB.handoff).then(() => { setAck(false); reload() })
                }}>
                {t('step.instructAck', { task: taskId, agent: who ?? '—' })}
              </ConfirmControl>
            </>
          )}
        </div>
      )}
    </div>
  )
}
