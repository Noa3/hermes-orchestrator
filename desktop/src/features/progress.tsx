/** The mockup's lower right column (1.0.0 R6): the timeline of what actually ran, and the next action.
 *
 *  Both read only what the page already has — the plan, the board's start and end times per step
 *  (`verification[]`), the open Needs Attention items, the derived lifecycle. The timeline draws measured time and
 *  marks *now*; there is no forecast. The next action points at the one thing to do, and a click goes there. */
import { Button } from '@hermes/plugin-sdk'
import type { JSX } from 'react/jsx-runtime'
import type { Api, AttentionItem, DetailPayload } from '../api'
import { Badge, Card, S } from '../components/kit'
import { useResource, useT } from '../hooks/pane'
import { boardTimes } from '../listview'
import { phaseGroups, type PhaseGraph } from '../phases'
import { type StudioProjection } from '../studio'
import { C } from '../theme'
import { nextActions, readySteps, timelineBars, type NextAction } from '../timeline'

export function ProgressCard({ api, workflowId, detail, lifecycle, onSelectNode, onOpenAttention }: {
  api: Api
  workflowId: string | null
  detail: DetailPayload | null
  lifecycle: string | null
  onSelectNode: (id: string) => void
  onOpenAttention: () => void
}): JSX.Element {
  const t = useT()
  const [open] = useResource(
    () => (workflowId ? api.attention({ state: 'open', limit: 5, workflowId }) : Promise.resolve(null)),
    [workflowId, detail?.events?.total ?? 0], [workflowId])
  const graph = (detail?.head_graph ?? null) as PhaseGraph | null
  const projection: StudioProjection[] = detail?.projection ?? []
  const groups = phaseGroups(graph, projection)
  const times = boardTimes(detail?.verification?.items ?? [])
  const timeline = timelineBars(groups.flatMap((g) => g.rows.map((r) => ({
    id: r.id, phase: g.name, started: times[r.id]?.started ?? null, finished: times[r.id]?.finished ?? null }))))
  const ready = readySteps(graph, projection)
  const rows = groups.flatMap((g) => g.rows).map((r) => ({ id: r.id, title: r.title,
    state: r.state === 'not_started' ? null : r.state,
    assignee: r.assignee ?? null, ready: ready.has(r.id) }))
  const items: AttentionItem[] = open.data?.items ?? []
  const actions = nextActions({ attention: items.map((i) => ({ id: i.id, node_id: i.node_id ?? null,
    cause_class: String(i.cause_class), problem: String(i.problem) })),
    questions: (open.data?.questions ?? []).map((q) => ({ node_id: q.node_id, step_title: q.step_title })), lifecycle, rows })
  const go = (a: NextAction): void => {
    if (a.attentionId !== undefined || a.openAttention) onOpenAttention()
    else if (a.nodeId) onSelectNode(a.nodeId)
  }
  return (
    <Card title={t('progress.title')} right={timeline.spanSeconds > 0
      ? <Badge tone="plain">{t('progress.span', { from: new Date(timeline.from!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })}</Badge>
      : undefined}>
      <div data-timeline style={{ padding: '0.4rem 0.65rem 0.2rem' }}>
        {timeline.spanSeconds === 0 ? (
          <div style={{ color: C.textMuted, fontSize: 12 }}>{t('progress.noTimes')}</div>
        ) : (
          <div style={{ position: 'relative' }}>
            {timeline.lanes.map((lane, i) => (
              <div key={lane.name ?? `lane-${i}`} data-lane={lane.name ?? ''}
                style={{ display: 'grid', gridTemplateColumns: '5.5rem 1fr', alignItems: 'center', gap: '0.4rem', height: 20 }}>
                <span style={{ fontSize: 12, color: C.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lane.name ?? t('panel.plan.unphased')}
                </span>
                <span style={{ position: 'relative', height: 8 }}>
                  {lane.start !== null && lane.end !== null && (
                    <span title={lane.open ? t('progress.open') : t('progress.closed')} style={{
                      position: 'absolute', left: `${lane.start * 100}%`, width: `${Math.max(1.5, (lane.end - lane.start) * 100)}%`,
                      top: 0, bottom: 0, borderRadius: 3, background: lane.open ? C.blue : C.green, opacity: lane.open ? 0.85 : 0.7 }} />
                  )}
                </span>
              </div>
            ))}
            {timeline.nowAt !== null && (
              <span aria-hidden title={t('progress.now')} style={{ position: 'absolute', top: 0, bottom: 0,
                left: `calc(5.9rem + (100% - 5.9rem) * ${timeline.nowAt})`, borderLeft: `1px dashed ${C.textMuted}` }} />
            )}
          </div>
        )}
      </div>
      <div data-next-action style={{ ...S.cardBody, paddingTop: '0.3rem' }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: C.textMuted,
          marginBottom: '0.25rem' }}>{t('progress.next')}</div>
        {actions.map((a, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.4rem', fontSize: 13,
            marginBottom: '0.2rem' }}>
            <span style={{ whiteSpace: 'normal', color: a.key === 'next.answer' ? C.orange : C.text }}>{t(a.key, a.vars)}</span>
            {(a.attentionId !== undefined || a.nodeId) && (
              <Button variant="ghost" size="xs" type="button" onClick={() => go(a)}>
                {a.attentionId !== undefined ? t('progress.toAttention') : t('progress.toStep')}
              </Button>
            )}
          </div>
        ))}
      </div>
    </Card>
  )
}
