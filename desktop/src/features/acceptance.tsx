/** The end of a plan (1.0.0 R9; A17, HP.15): a person's verdict on the result, and the closing report.
 *
 *  The verdict is a human statement — *accepted*, or *changes needed* with a note — recorded with a confirmed click and
 *  shown as what it is, never as a check this plugin ran. The closing report is built from records only (the plan,
 *  the cards, the board's own times, the recoveries, what stays open, the verdict); the workers' own output is not
 *  read — the report points at the cards for it. */
import { Button, SegmentedControl, Textarea } from '@hermes/plugin-sdk'
import { useEffect, useState } from 'react'
import type { JSX } from 'react/jsx-runtime'
import type { Api, ClosingReport, Verdict } from '../api'
import { Badge, ConfirmControl, LINE, MutationOutcomeView, ReadState, S } from '../components/kit'
import { VERB } from '../constants'
import { useMutation, useResource, useT } from '../hooks/pane'
import { formatDuration } from '../listview'
import { C } from '../theme'

export function AcceptanceControl({ api, workflowId, verdict, onRecorded }: {
  api: Api
  workflowId: string
  /** The latest verdict (detail read), or null. */
  verdict: Verdict | null
  onRecorded: () => void
}): JSX.Element {
  const t = useT()
  const [choice, setChoice] = useState<'accepted' | 'changes_needed'>('accepted')
  const [note, setNote] = useState('')
  const [ack, setAck] = useState(false)
  const send = useMutation()
  useEffect(() => { setAck(false); send.reset(); setNote('') }, [workflowId])
  return (
    <div data-acceptance-control style={{ ...S.card, maxWidth: 620, marginBottom: 0, padding: '0.6rem 0.75rem' }}>
      <div style={{ fontWeight: 600, marginBottom: '0.3rem' }}>{t('verdict.title')}</div>
      <div data-verdict-now style={{ fontSize: 13, color: C.textMuted, marginBottom: '0.45rem', whiteSpace: 'normal' }}>
        {verdict === null ? t('verdict.none') : t(verdict.verdict === 'accepted' ? 'verdict.nowAccepted' : 'verdict.nowChanges', {
          who: verdict.decided_by, rev: verdict.revision, at: verdict.decided_at.slice(0, 16).replace('T', ' '), note: verdict.note || '—' })}
      </div>
      {send.outcome.phase === 'settled' ? (
        <MutationOutcomeView outcome={send.outcome} onDismiss={() => { send.reset(); setNote('') }} />
      ) : (
        <>
          <SegmentedControl<'accepted' | 'changes_needed'> sizing="content" value={choice}
            onChange={(id) => { setChoice(id); setAck(false) }}
            options={[{ id: 'accepted', label: t('verdict.accept') }, { id: 'changes_needed', label: t('verdict.changes') }]} />
          {choice === 'changes_needed' && (
            <div style={{ marginTop: '0.4rem' }}>
              <Textarea value={note} rows={3} placeholder={t('verdict.notePlaceholder')} aria-label={t('verdict.note')}
                onChange={(e: { target: { value: string } }) => setNote(e.target.value)} />
            </div>
          )}
          <div style={{ marginTop: '0.4rem' }}>
            <ConfirmControl ack={ack} onAck={setAck} busy={send.outcome.phase === 'running'}
              disabled={choice === 'changes_needed' && note.trim() === '' ? t('verdict.needNote') : null}
              buttonLabel={t('send.verb', { verb: VERB.recordVerdict })}
              onClick={() => {
                void send.run(() => api.mutate.recordVerdict({ workflowId, verdict: choice, note: note.trim() }), VERB.recordVerdict)
                  .then(() => { setAck(false); onRecorded() })
              }}>
              {t(choice === 'accepted' ? 'verdict.ackAccept' : 'verdict.ackChanges')}
            </ConfirmControl>
          </div>
        </>
      )}
    </div>
  )
}

export function ClosingReportView({ api, workflowId, refreshKey }: { api: Api; workflowId: string; refreshKey: unknown }): JSX.Element {
  const t = useT()
  const [read, reload] = useResource<ClosingReport>(() => api.report(workflowId), [workflowId, refreshKey], [workflowId])
  const r = read.data
  if (r === null) return <ReadState read={read} label={t('report.title')} />
  return (
    <div data-closing-report style={{ ...S.card, maxWidth: 760, marginBottom: 0, padding: '0.6rem 0.75rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
        <span style={{ fontWeight: 600 }}>{t('report.title')}</span>
        <Button variant="ghost" size="xs" type="button" onClick={reload}>{t('pane.reload')}</Button>
      </div>
      {r.project?.goal && <div style={{ fontSize: 13, marginTop: '0.25rem' }}>{t('report.goal', { goal: r.project.goal })}</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', margin: '0.4rem 0' }}>
        <Badge tone={r.done === r.total && r.total > 0 ? 'live' : 'stale'}>{t('report.done', { done: r.done, total: r.total })}</Badge>
        <Badge tone="plain">{t('report.recoveries', { count: r.recoveries })}</Badge>
        <Badge tone={r.open_items > 0 ? 'stale' : 'plain'}>{t('report.open', { count: r.open_items })}</Badge>
        <Badge tone={r.verdict?.verdict === 'accepted' ? 'live' : r.verdict ? 'stale' : 'plain'}>
          {r.verdict === null ? t('report.noVerdict') : t(r.verdict.verdict === 'accepted' ? 'report.accepted' : 'report.changes')}
        </Badge>
      </div>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={S.th}>{t('report.step')}</th><th style={S.th}>{t('report.bot')}</th><th style={S.th}>{t('report.state')}</th>
            <th style={S.th}>{t('report.took')}</th><th style={S.th}>{t('report.card')}</th>
          </tr>
        </thead>
        <tbody>
          {r.steps.map((s) => (
            <tr key={s.node_id}>
              <td style={S.td}>
                {s.title}
                {s.acceptance.length > 0 && <div style={{ fontSize: 11, color: C.textMuted }}>{s.acceptance.join(' · ')}</div>}
              </td>
              <td style={S.td}>{s.assignee ?? '—'}</td>
              <td style={S.td}>{s.state ? t(`node.state.${s.state}`) : t('node.state.not_started')}</td>
              <td style={S.td}>{s.started_at && s.completed_at
                ? formatDuration((Date.parse(s.completed_at) - Date.parse(s.started_at)) / 1000) : '—'}</td>
              <td style={{ ...S.td, ...S.mono }}>{s.kanban_task_id ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.verdict?.note && <div style={{ fontSize: 13, marginTop: '0.4rem', paddingTop: '0.4rem', borderTop: LINE }}>
        {t('report.note', { note: r.verdict.note })}</div>}
      <div style={{ fontSize: 11, color: C.textMuted, marginTop: '0.4rem' }}>{t('report.basis')}</div>
    </div>
  )
}
