/** The advisor: when it last looked, what it found and did, the recovery budget it spent, a confirmed "check now",
 *  and the scheduled check — off until a person turns it on.
 *
 *  Until this card, the advisor's sweep had no handle: `advisor_run` existed as an RPC that nothing pressed, and the
 *  scheduled job only read the status. So nothing ever looked, and nothing was ever recovered. Every write here is a
 *  confirmed click whose sentence states the effect; what the sweep did comes back as data and is shown as such. */
import { Button } from '@hermes/plugin-sdk'
import { useState } from 'react'
import type { JSX } from 'react/jsx-runtime'
import type { AdvisorPayload, AdvisorRecovery, Api, MutationResult } from '../api'
import { Badge, Card, ConfirmControl, LINE, MutationOutcomeView, ReadState, S } from '../components/kit'
import { VERB } from '../constants'
import { useMutation, useResource, useT } from '../hooks/pane'
import { C } from '../theme'

/** The recoveries a sweep reports, from its answer (`effect.recoveries`); nothing when it reported none. */
export function sweepRecoveries(result: MutationResult | null): AdvisorRecovery[] {
  const list = (result?.effect as { recoveries?: unknown } | undefined)?.recoveries
  return Array.isArray(list) ? (list as AdvisorRecovery[]) : []
}

export function AdvisorCard({ api, workflowId, onChecked }: {
  api: Api
  workflowId: string | null
  /** Called after a check settled, so the Needs Attention list beside it reads again. */
  onChecked?: () => void
}): JSX.Element {
  const t = useT()
  const [read, reload] = useResource<AdvisorPayload>(() => api.advisor({ workflowId }), [workflowId], [workflowId])
  const [open, setOpen] = useState<'run' | 'job' | null>(null)
  const [ack, setAck] = useState(false)
  const run = useMutation()
  const job = useMutation()
  const data = read.data
  const last = data?.last_sweep ?? null
  const budget = workflowId ? data?.recovery_budget?.[workflowId] ?? null : null
  const door = data?.cron_door ?? null
  const toggle = (next: 'run' | 'job'): void => {
    setOpen(open === next ? null : next)
    setAck(false)
    run.reset()
    job.reset()
  }
  const recoveries = run.outcome.phase === 'settled' ? sweepRecoveries(run.outcome.result) : []
  return (
    <Card title={t('advisor.title')} right={
      <span style={{ display: 'inline-flex', gap: '0.4rem' }}>
        <Button variant="ghost" size="sm" type="button" onClick={reload}>{t('pane.reload')}</Button>
        <Button variant={open === 'run' ? 'secondary' : 'outline'} size="sm" type="button" title={t('advisor.runHint')}
          onClick={() => toggle('run')}>{t('advisor.run')}</Button>
        <Button variant={open === 'job' ? 'secondary' : 'ghost'} size="sm" type="button" title={t('advisor.job.hint')}
          onClick={() => toggle('job')}>{t('advisor.job.button')}</Button>
      </span>
    }>
      {data === null ? <ReadState read={read} label={t('advisor.title')} /> : (
        <div data-advisor style={S.cardBody}>
          <div style={{ color: C.textMuted }}>{t('advisor.what')}</div>
          <div style={{ marginTop: '0.35rem' }} data-advisor-last>
            {last === null ? t('advisor.never') : t('advisor.last', {
              time: String(last.ts ?? '').slice(0, 19).replace('T', ' '),
              trigger: t(last.trigger === 'cron' ? 'advisor.trigger.cron' : 'advisor.trigger.person'),
              findings: last.summary?.findings ?? 0,
              opened: last.summary?.items_opened ?? 0,
              performed: last.summary?.recoveries_performed ?? 0,
              held: last.summary?.recoveries_held ?? 0,
            })}
          </div>
          {budget && (
            <div style={{ marginTop: '0.35rem' }}>
              <Badge tone={budget.used >= budget.workflow_cap ? 'stale' : 'plain'}>
                {t('advisor.budget', { used: budget.used, cap: budget.workflow_cap, mode: budget.mode ?? '—' })}
              </Badge>
            </div>
          )}
          {open === 'run' && (
            <div data-advisor-run style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: LINE }}>
              {run.outcome.phase === 'settled' ? (
                <>
                  <MutationOutcomeView outcome={run.outcome} onDismiss={() => toggle('run')} />
                  {recoveries.map((r) => (
                    <div key={`${r.workflow_id}:${r.node_id}`} data-advisor-recovery={r.performed ? 'performed' : 'held'}
                      style={{ ...S.mono, fontSize: 12, marginTop: '0.2rem', whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                      {t(r.performed ? 'advisor.recovered' : 'advisor.held', { node: r.node_id, reason: r.reason })}
                    </div>
                  ))}
                </>
              ) : (
                <ConfirmControl ack={ack} onAck={setAck} disabled={null} busy={run.outcome.phase === 'running'}
                  buttonLabel={t('send.verb', { verb: VERB.advisorRun })}
                  onClick={() => {
                    void run.run(() => api.mutate.advisorRun({ workflowId }), VERB.advisorRun).then(() => {
                      setAck(false)
                      reload()
                      onChecked?.()
                    })
                  }}>
                  {t(workflowId ? 'advisor.runAck' : 'advisor.runAckAll')}
                </ConfirmControl>
              )}
            </div>
          )}
          {open === 'job' && (
            <div data-advisor-job style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: LINE }}>
              <div style={{ color: C.textMuted, marginBottom: '0.35rem' }}>
                {t('advisor.job.what', { name: data.job?.name ?? '—', schedule: data.job?.schedule ?? '—' })}
              </div>
              {job.outcome.phase === 'settled' ? (
                <MutationOutcomeView outcome={job.outcome} onDismiss={() => toggle('job')} />
              ) : (
                <ConfirmControl ack={ack} onAck={setAck} busy={job.outcome.phase === 'running'}
                  disabled={door && door.available === false ? t('advisor.job.unavailable', { detail: door.detail || '—' }) : null}
                  buttonLabel={t('send.verb', { verb: VERB.advisorJob })}
                  onClick={() => {
                    void job.run(() => api.mutate.advisorJobEnable(), VERB.advisorJob).then(() => {
                      setAck(false)
                      reload()
                    })
                  }}>
                  {t('advisor.job.ack', { name: data.job?.name ?? '—', schedule: data.job?.schedule ?? '—' })}
                </ConfirmControl>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
