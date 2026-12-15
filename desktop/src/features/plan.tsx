/** The project plan beside the canvas: metrics, the plan and the order the dependencies allow.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button } from '@hermes/plugin-sdk'
import { type JSX } from 'react/jsx-runtime'
import { metrics, planRows, type Bucket, type PlanRow, type StudioGraph, type StudioProjection } from '../studio'
import { PHASE_MARK, phaseGroups, type PhaseGraph } from '../phases'
import { C } from '../theme'
import { Badge, Card, LINE, S, type Tone } from '../components/kit'
import { useT } from '../hooks/pane'

export const BUCKET_TONE: Record<Bucket, Tone> = {
  done: 'live', active: 'accent', waiting: 'plain', stuck: 'stale', not_started: 'plain',
}

/** One headline number with its basis underneath — the basis is part of the number. */
export function Metric({ label, value, detail, bar }: {
  label: string
  value: string
  detail: string
  /** 0-100 for a progress bar; omitted for numbers that are not a share. */
  bar?: number | null
}): JSX.Element {
  return (
    <div style={{ ...S.card, marginBottom: 0, padding: '0.55rem 0.75rem', minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
        <span style={{ fontSize: 12, color: C.textMuted }}>{label}</span>
        <span style={{ fontSize: 20, fontWeight: 600, color: C.text, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      </div>
      {bar !== undefined && (
        <div style={{ height: 4, borderRadius: 2, background: C.subtle, margin: '0.35rem 0 0.25rem' }}>
          <div style={{ width: `${Math.max(0, Math.min(100, bar ?? 0))}%`, height: '100%', borderRadius: 2,
            background: C.green }} />
        </div>
      )}
      <div style={{ fontSize: 11, color: C.textMuted }}>{detail}</div>
    </div>
  )
}

/** The four headline numbers. Every one comes from the plan and a fresh board read; the time left is said
 *  to be unknown because Hermes reports no run times, and nothing here estimates one. */
export function MetricCards({ graph, projection, narrow }: {
  graph: StudioGraph | null
  projection: readonly StudioProjection[]
  narrow: boolean
}): JSX.Element {
  const t = useT()
  const m = metrics(graph, projection)
  return (
    <div style={{ display: 'grid', gap: '0.6rem', margin: '0.75rem 0',
      gridTemplateColumns: narrow ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))' }}>
      <Metric
        label={t('metric.progress.label')}
        value={m.percent === null ? '—' : `${m.percent} %`}
        bar={m.percent}
        detail={m.percent === null ? t('metric.progress.none') : t('metric.progress.basis')}
      />
      <Metric
        label={t('metric.tasks.label')}
        value={`${m.done} / ${m.planned}`}
        detail={t('metric.tasks.detail', { active: m.active, waiting: m.waiting, stuck: m.stuck })}
      />
      <Metric label={t('metric.workers.label')} value={String(m.active)} detail={t('metric.workers.detail')} />
      <Metric label={t('metric.eta.label')} value={t('metric.eta.value')} detail={t('metric.eta.detail')} />
    </div>
  )
}

const MARK_COLOR: Record<Bucket, string> = {
  done: C.green, active: C.blue, waiting: C.textMuted, stuck: C.orange, not_started: C.textFaint,
}

/** The project plan as phases (1.0.0 R3, the mockup's right column): the revision, how many steps are done with a
 *  bar, then each phase numbered with its mark and count, and its steps beneath (1.1, 1.2 …). A plan without phases
 *  is one numbered list. Selecting a step selects the node, so the inspector, the canvas and the activity follow. */
export function PlanPanel({ graph, projection, nodeId, onSelectNode, revision }: {
  graph: PhaseGraph | null
  projection: readonly StudioProjection[]
  nodeId: string | null
  onSelectNode: (id: string) => void
  /** The head revision the plan is read from, said above the list. */
  revision?: number | null
}): JSX.Element {
  const t = useT()
  const groups = phaseGroups(graph, projection)
  const m = metrics(graph, projection)
  const share = m.planned ? (m.done * 100) / m.planned : 0
  return (
    <Card title={t('panel.plan.title')} right={<Badge tone="plain">{t('panel.plan.count', { done: m.done, planned: m.planned })}</Badge>}>
      {groups.length === 0 ? (
        <div style={S.empty}>{t('panel.plan.empty')}</div>
      ) : (
        <div data-plan-phases style={{ maxHeight: 420, overflowY: 'auto', padding: '0.4rem 0.65rem 0.55rem' }}>
          <div style={{ fontSize: 12, color: C.textMuted }}>
            {t('panel.plan.revision', { rev: revision ?? '—', done: m.done, total: m.planned })}
          </div>
          <div style={{ height: 6, borderRadius: 3, background: C.subtle, margin: '0.35rem 0 0.5rem' }} aria-hidden>
            <div style={{ width: `${share}%`, height: '100%', borderRadius: 3, background: C.green }} />
          </div>
          {groups.map((group) => (
            <div key={group.name ?? '\u0000none'} data-phase={group.name ?? ''} style={{ marginBottom: '0.3rem' }}>
              {group.name !== null && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'baseline',
                  color: MARK_COLOR[group.mark], fontWeight: 600, fontSize: 13, padding: '0.15rem 0' }}
                  title={t(`bucket.${group.mark}`)}>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span aria-hidden style={{ marginRight: '0.35rem' }}>{PHASE_MARK[group.mark]}</span>
                    {group.number}. {group.name}
                  </span>
                  <span style={{ ...S.mono, fontSize: 11, color: C.textMuted, flexShrink: 0 }}>{group.done}/{group.total}</span>
                </div>
              )}
              {group.name === null && groups.length > 1 && (
                <div style={{ color: C.textMuted, fontWeight: 600, fontSize: 13, padding: '0.15rem 0' }}>{t('panel.plan.unphased')}</div>
              )}
              {group.rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onSelectNode(row.id)}
                  title={t(`bucket.${row.bucket}`)}
                  style={{ ...S.pick, ...(row.id === nodeId ? S.pickOn : undefined), display: 'flex', gap: '0.4rem',
                    alignItems: 'baseline', marginLeft: group.name !== null ? '0.75rem' : undefined,
                    width: group.name !== null ? 'calc(100% - 0.75rem)' : undefined }}
                >
                  <span aria-hidden style={{ color: MARK_COLOR[row.bucket], width: '0.9rem', flexShrink: 0 }}>{PHASE_MARK[row.bucket]}</span>
                  <span style={{ ...S.mono, fontSize: 11, color: C.textMuted, flexShrink: 0 }}>{row.number}</span>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    color: row.bucket === 'not_started' ? C.textMuted : C.text }}>
                    {row.title}
                    {row.assignee && <span style={{ color: C.textMuted }}> · {row.assignee}</span>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

/** Which work can run together and what waits for what — the order the dependencies allow. Deliberately
 *  not a Gantt chart: a time axis needs run times, and Hermes reports none. */
export function OrderPanel({ graph, projection, nodeId, onSelectNode }: {
  graph: StudioGraph | null
  projection: readonly StudioProjection[]
  nodeId: string | null
  onSelectNode: (id: string) => void
}): JSX.Element {
  const t = useT()
  const rows = planRows(graph, projection)
  const byWave = new Map<number, PlanRow[]>()
  for (const row of rows) byWave.set(row.wave, [...(byWave.get(row.wave) ?? []), row])
  return (
    <Card title={t('panel.order.title')}>
      <div style={{ ...S.cardBody, color: C.textMuted, fontSize: 12 }}>{t('panel.order.note')}</div>
      {[...byWave.entries()].map(([wave, items]) => (
        <div key={wave} style={{ padding: '0.35rem 0.65rem', borderTop: LINE }}>
          <div style={S.subhead}>{t('panel.order.wave', { n: wave })}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.25rem' }}>
            {items.map((row) => (
              <Button
                key={row.id}
                type="button"
                size="xs"
                variant={row.id === nodeId ? 'secondary' : 'outline'}
                onClick={() => onSelectNode(row.id)}
                title={t(`bucket.${row.bucket}`)}
              >
                <span aria-hidden style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4,
                  marginRight: 5, background: row.bucket === 'done' ? C.green : row.bucket === 'active' ? C.blue
                    : row.bucket === 'stuck' ? C.orange : C.textFaint }} />
                {row.title}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </Card>
  )
}
