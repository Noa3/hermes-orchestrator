/** The pane's building blocks: the styles, cards, badges, rows, confirmations and the outcome views every feature uses.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import {
  Badge as HostBadge, Button, ConfirmDialog, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea,
} from '@hermes/plugin-sdk'
import { createContext, useContext, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { type BoardCounts } from '../studio'
import { C, FONT, RADIUS } from '../theme'
import { type Finding } from '../api'
import { VERB } from '../constants'
import { type Load, type MutationOutcome, useT } from '../hooks/pane'

/** The separator every list row and card section uses: the theme's faint stroke. */
export const LINE = `1px solid ${C.strokeFaint}`

/** Layout only. Every colour, type face and radius comes from theme.ts (Hermes' own theme variables), and
 *  controls are the host's components, so the pane follows the app's theme, light/dark mode and accent. */
export const S = {
  page: { padding: '1rem 1.25rem 2rem', fontSize: 13, lineHeight: 1.5, color: C.text } as const,
  head: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' } as const,
  title: { fontSize: 17, fontWeight: 600, color: C.text } as const,
  version: { fontFamily: FONT.mono, fontSize: 12, color: C.textMuted } as const,
  note: { margin: '0.6rem 0 1rem', color: C.textSecondary, maxWidth: '78ch' } as const,
  cols: { display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) minmax(260px, 340px)', gap: '1rem', alignItems: 'start' } as const,
  colsNarrow: { gridTemplateColumns: '1fr' } as const,
  card: {
    border: `1px solid ${C.stroke}`, borderRadius: RADIUS.lg, overflow: 'hidden', marginBottom: '0.9rem',
    background: C.card,
  } as const,
  cardHead: {
    display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center',
    padding: '0.4rem 0.65rem', borderBottom: LINE, color: C.textMuted,
    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em',
  } as const,
  cardBody: { padding: '0.5rem 0.65rem' } as const,
  rows: { display: 'grid' } as const,
  row: { display: 'grid', gridTemplateColumns: 'minmax(110px, 34%) 1fr', gap: '0.6rem', padding: '0.28rem 0.65rem' } as const,
  rowAlt: { borderTop: LINE } as const,
  label: { color: C.textMuted } as const,
  mono: { fontFamily: FONT.mono, wordBreak: 'break-word' } as const,
  pick: {
    // Longhands, not the `font` shorthand: pickOn changes the weight, and React warns when a longhand is added to or
    // removed from beside a shorthand on rerender (seen when the plan's selection moved).
    display: 'block', width: '100%', textAlign: 'left', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit',
    lineHeight: 'inherit', cursor: 'pointer', color: C.text,
    padding: '0.35rem 0.65rem', border: 'none', background: 'transparent',
  } as const,
  pickOn: { fontWeight: 600, background: C.subtle, boxShadow: `inset 2px 0 0 ${C.primary}` } as const,
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } as const,
  th: { textAlign: 'left', fontWeight: 600, color: C.textMuted, padding: '0.25rem 0.4rem', fontSize: 11 } as const,
  td: { padding: '0.25rem 0.4rem', borderTop: LINE, verticalAlign: 'top' } as const,
  gaps: { margin: 0, paddingLeft: '1.1rem', color: C.textSecondary } as const,
  empty: { padding: '0.6rem', color: C.textMuted } as const,
  subhead: {
    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: C.textMuted,
  } as const,
  chip: {
    display: 'inline-block', fontFamily: FONT.mono, fontSize: 11, padding: '0 0.3rem', background: C.subtle,
    border: `1px solid ${C.stroke}`, borderRadius: RADIUS.sm, marginRight: '0.25rem',
  } as const,
} as const

export type Tone = 'live' | 'stale' | 'error' | 'plain' | 'accent'

/** The host's own badge, so a status reads exactly like a status anywhere else in Hermes. */
export const BADGE_VARIANT = { live: 'success', stale: 'warn', error: 'destructive', plain: 'muted', accent: 'default' } as const

export function Badge({ tone, title, children }: { tone: Tone; title?: string; children: React.ReactNode }): JSX.Element {
  return <HostBadge variant={BADGE_VARIANT[tone]} title={title}>{children}</HostBadge>
}

export function Row({ label, value, alt }: { label: string; value: string; alt?: boolean }): JSX.Element {
  return (
    <div style={{ ...S.row, ...(alt ? S.rowAlt : undefined) }}>
      <span style={S.label}>{label}</span>
      <span style={S.mono}>{value}</span>
    </div>
  )
}

/** Set by a studio slot: the first card inside fills the slot and scrolls its own body, so its header stays
 *  in view. Cards nested inside that card are ordinary again. */
/** The expert view (Settings of this pane, kept app-wide): versions, the event log, revision hashes, the board's
 *  raw tabs and the JSON editor. Off by default — a person planning work needs none of it, and every one of those
 *  reads stays one switch away. Only what is SHOWN changes; nothing a write sends or checks depends on it. */
export const ExpertView = createContext(false)
export function useExpert(): boolean {
  return useContext(ExpertView)
}

export const FillSlot = createContext(false)

export function Card({ title, right, children, flexBody = false }: {
  title: string
  right?: JSX.Element
  children: React.ReactNode
  /** In a filled slot: lay the body out as a column, so one child (the canvas) can take the remaining height. */
  flexBody?: boolean
}): JSX.Element {
  const fill = useContext(FillSlot)
  if (!fill) {
    return (
      <div style={S.card}>
        <div style={S.cardHead}>
          <span>{title}</span>
          {right}
        </div>
        {children}
      </div>
    )
  }
  return (
    <div style={{ ...S.card, marginBottom: 0, display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={S.cardHead}>
        <span>{title}</span>
        {right}
      </div>
      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', ...(flexBody ? { display: 'flex', flexDirection: 'column' } : {}) }}>
        <FillSlot.Provider value={false}>{children}</FillSlot.Provider>
      </div>
    </div>
  )
}

/** One studio panel slot: takes `grow` shares of its column's height and hands it to the card inside. */
export function Slot({ grow, children }: { grow: number; children: React.ReactNode }): JSX.Element {
  return (
    <div style={{ flex: `${grow} 1 0`, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <FillSlot.Provider value>{children}</FillSlot.Provider>
    </div>
  )
}

export function ReadState<T>({ read, label }: { read: Load<T>; label: string }): JSX.Element | null {
  const t = useT()
  if (read.loading && read.data === null) return <div style={S.empty}>{t('read.reading', { label })}</div>
  if (read.error !== null && read.data === null) {
    return (
      <div style={S.empty}>
        <div>{t('read.failed', { label, error: read.error })}</div>
        {read.gaps.length > 0 && (
          <ul style={S.gaps}>
            {read.gaps.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        )}
      </div>
    )
  }
  return null
}

/** The canvas badge: what the board says about this workflow's own cards (`studio.boardCounts`). */
export function boardBadge(read: BoardCounts, loaded: boolean, t: (key: string, vars?: Record<string, string | number>) => string): { tone: Tone; text: string } {
  if (read.bound === 0) return { tone: 'plain', text: t('graph.noBoundTasks') }
  if (!loaded || read.unread) return { tone: 'plain', text: t('graph.boardUnknown') }
  if (read.missing > 0) return { tone: 'stale', text: t('graph.boardMissing', { missing: read.missing, bound: read.bound }) }
  const c = read.counts
  const done = c.done ?? 0
  const risky = (c.blocked ?? 0) + (c.failed ?? 0)
  return {
    tone: risky > 0 ? 'stale' : done === read.found ? 'live' : 'plain',
    text: t('graph.boardCards', { done, total: read.found, running: c.running ?? 0, blocked: risky }),
  }
}

export function Gaps({ gaps, cap = 6 }: { gaps: string[]; cap?: number }): JSX.Element | null {
  const t = useT()
  if (gaps.length === 0) return null
  const shown = gaps.slice(0, cap)
  return (
    <div style={{ ...S.cardBody, borderTop: LINE }}>
      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
        {t('gaps.title')}
      </div>
      <ul style={S.gaps}>
        {shown.map((g, i) => (
          <li key={i}>{g}</li>
        ))}
        {gaps.length > shown.length && <li>{t('gaps.more', { count: gaps.length - shown.length })}</li>}
      </ul>
    </div>
  )
}

export function Findings({ findings }: { findings: Finding[] }): JSX.Element | null {
  const t = useT()
  if (findings.length === 0) return null
  return (
    <table style={S.table}>
      <thead>
        <tr>
          <th style={S.th}>{t('col.rule')}</th>
          <th style={S.th}>{t('col.node')}</th>
          <th style={S.th}>{t('col.finding')}</th>
        </tr>
      </thead>
      <tbody>
        {findings.map((f, i) => (
          <tr key={i}>
            <td style={{ ...S.td, ...S.mono }}>{f.rule}</td>
            <td style={{ ...S.td, ...S.mono }}>{f.node_id ?? '—'}</td>
            <td style={S.td}>{f.message}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Pulls the task ids a verb actually wrote out of `result.effect`.
 *
 *  Every id shown on this page comes from here — nothing is composed from what we sent. The backend's
 *  effect carries its own shape per verb (`created[].task_id` for create_tasks, actions.py:841-843;
 *  `target_task` for a handoff, actions.py:1057; `task_id`/`comment_id` for a reply, actions.py:1200-1201),
 *  so a person can see WHICH real task was written rather than trusting the pane's arithmetic. */
/** A value out of a `Record<string, unknown>` backend row, rendered as text or as an honest dash. The
 *  created/skipped rows are typed loosely because their keys differ per verb (actions.py:841 vs :744), so
 *  this keeps the table from printing "[object Object]" and from pretending a key exists. */
export function cellText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

export function effectTaskIds(effect: Record<string, unknown> | undefined): string[] {
  if (!effect) return []
  const out = new Set<string>()
  const single = ['target_task', 'task_id'] as const
  for (const key of single) {
    const v = effect[key]
    if (typeof v === 'string' && v !== '') out.add(v)
  }
  const created = effect.created
  if (Array.isArray(created)) {
    for (const row of created) {
      if (row && typeof row === 'object') {
        const t = (row as Record<string, unknown>).task_id
        if (typeof t === 'string' && t !== '') out.add(t)
      }
    }
  }
  return [...out]
}

/** The reply a mutation left behind. Refused and accepted answers are rendered with the same honesty
 *  treatment as a read: `reason` verbatim, `gaps[]` through `Gaps`, `policy.requires[]` verbatim.
 *
 *  There is deliberately no rephrasing here. § 10 puts the decision server-side and I5 makes "no data" a
 *  value, so the engine's sentence IS the UI text; a generic "something went wrong" would hide the one
 *  string that says what to do next (a missing confirm, a paused workflow, an unbound task).
 *
 *  `onDismiss` exists because an answer REPLACES the control that produced it, and a refusal that leaves no
 *  way back is a dead end: after a person resumes the workflow or picks an assignee, the same node has to be
 *  offerable again without hunting for another node to select. Dismissing forgets only the answer we already
 *  displayed — it does not retry, re-confirm or undo anything, so it cannot misreport what the backend did. */
export function MutationOutcomeView({
  outcome,
  onDismiss,
}: {
  outcome: MutationOutcome
  onDismiss?: () => void
}): JSX.Element | null {
  const t = useT()
  // A successful answer opens folded: its sentence and the ids it wrote, the engine's full report (policy,
  // requirements, Kanban writes, gaps) one click away. A refusal opens unfolded — there the report is what to
  // do next. Folding hides nothing that is not one click away, and rewords nothing.
  const [open, setOpen] = useState(false)
  if (outcome.phase === 'idle') return null
  if (outcome.phase === 'running') {
    // Unknown-outcome state (§ 15): the request is out there and we refuse to imply anything about it.
    return <div style={S.empty}>{t('call.sent', { label: outcome.label ?? t('call.theRequest') })}</div>
  }
  if (outcome.transportError !== null) {
    return (
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Row label={t('row.transport')} value={outcome.transportError} />
        <div style={{ ...S.empty, padding: '0.3rem 0 0' }}>
          {t('call.noReply', { handoff: VERB.handoff, create: VERB.createTasks })}
        </div>
      </div>
    )
  }
  const r = outcome.result
  if (r === null) return null
  const ids = effectTaskIds(r.effect)
  const requires = r.policy?.requires ?? []
  const breached = r.policy?.limits_breached ?? []
  const dismissButton = onDismiss && (
    <Button variant="outline" size="sm" type="button" onClick={onDismiss}>
      {t('call.dismiss')}
    </Button>
  )
  if (r.ok && !open) {
    return (
      <div style={{ borderTop: LINE }} data-outcome="folded">
        <div style={{ ...S.cardBody, display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
          <Badge tone="live">{t('call.written')}</Badge>
          <span title={r.reason} style={{ flex: 1, minWidth: 0, overflow: 'hidden', display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.4 }}>{r.reason}</span>
        </div>
        <div style={{ ...S.cardBody, paddingTop: 0, display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {ids.length > 0 && <span style={{ ...S.mono, color: C.textMuted }}>{ids.join(', ')}</span>}
          <Button variant="ghost" size="sm" type="button" aria-expanded={false} onClick={() => setOpen(true)}>
            {t('call.details')}
          </Button>
          {dismissButton}
        </div>
      </div>
    )
  }
  return (
    <div style={{ borderTop: LINE }} data-outcome="open">
      <Row label={r.ok ? t('call.written') : t('call.refused')} value={r.reason} />
      {r.policy && (
        <Row
          label={t('row.policy')}
          alt
          value={t('call.modePolicy', {
            action: r.policy.action,
            verdict: r.policy.allowed ? t('call.allowed') : t('call.notAllowed'),
            reason: r.policy.reason,
          })}
        />
      )}
      {requires.length > 0 && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>{t('call.notSatisfied')}</div>
          {/* Verbatim requirement names, same list idiom as `Gaps` — they are greppable in policy.py. */}
          <ul style={{ ...S.gaps, ...S.cardBody, paddingTop: 0 }}>
            {requires.map((req, i) => (
              <li key={i} style={S.mono}>
                {req}
              </li>
            ))}
          </ul>
        </>
      )}
      {breached.length > 0 && (
        <ul style={{ ...S.gaps, ...S.cardBody }}>
          {breached.map((b, i) => (
            <li key={i} style={S.mono}>
              {t('call.limitBreached', { limit: b })}
            </li>
          ))}
        </ul>
      )}
      {ids.length > 0 && <Row label={t('row.tasks')} alt value={ids.join(', ')} />}
      {r.effect?.kanban_writes !== undefined && (
        <Row label={t('row.kanban')} alt value={String(r.effect.kanban_writes)} />
      )}
      {Array.isArray(r.created) && r.created.length > 0 && (
        <table style={{ ...S.table, marginTop: '0.3rem' }}>
          <thead>
            <tr>
              <th style={S.th}>{t('col.node')}</th>
              <th style={S.th}>{t('col.taskCreated')}</th>
              <th style={S.th}>{t('col.assignee')}</th>
              <th style={S.th}>{t('col.status')}</th>
            </tr>
          </thead>
          <tbody>
            {r.created.map((c, i) => (
              <tr key={i}>
                <td style={{ ...S.td, ...S.mono }}>{cellText(c.node_id)}</td>
                <td style={{ ...S.td, ...S.mono }}>{cellText(c.task_id)}</td>
                <td style={S.td}>{cellText(c.assignee)}</td>
                <td style={S.td}>{cellText(c.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {Array.isArray(r.skipped) && r.skipped.length > 0 && (
        <>
          <div style={{ ...S.cardBody, paddingBottom: 0 }}>{t('call.notCreated')}</div>
          <ul style={{ ...S.gaps, ...S.cardBody, paddingTop: 0 }}>
            {r.skipped.map((s, i) => (
              <li key={i}>
                <span style={S.mono}>{cellText(s.node_id)}</span> — {cellText(s.reason)}
              </li>
            ))}
          </ul>
        </>
      )}
      <Gaps gaps={r.gaps} />
      {(onDismiss || r.ok) && (
        <div style={{ ...S.cardBody, display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {r.ok && (
            <Button variant="ghost" size="sm" type="button" aria-expanded onClick={() => setOpen(false)}>
              {t('call.lessDetails')}
            </Button>
          )}
          {dismissButton}
          {onDismiss && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('call.dismissNote')}</span>}
        </div>
      )}
    </div>
  )
}

/** One action that writes, and the window that asks first.
 *
 *  The button says in plain words what happens ("Delete", "Plan & build"). A click opens the host's own
 *  ConfirmDialog — the window Hermes asks through before a guarded model switch — with the sentence that states
 *  the effect, and Cancel beside the action. Only the dialog's confirm calls `onClick`, and that call is what
 *  becomes `confirmed: true` on the wire, so this component still owns the whole claim the backend's
 *  `explicit_user_confirmation` / `user_understands_board_keeps_running` requirements rest on
 *  (backend/orchestrator/policy.py): there is no other path that sends `confirmed`. Esc, the backdrop and Cancel
 *  all decline and send nothing. A destructive action (delete, the emergency stop) gets the destructive confirm,
 *  which the host opens with focus on Cancel, so a stray Enter never destroys.
 *  The caller supplies the effect sentence; this component never writes one itself. */
export function ConfirmControl({
  disabled,
  busy,
  buttonLabel,
  onClick,
  children,
  title,
  destructive = false,
  openNow = false,
  onCancel,
}: {
  /** Why the action cannot be offered at all right now (no target, no assignee option…). Shown verbatim. */
  disabled: string | null
  busy: boolean
  /** The action in plain words: the button's label and the dialog's confirm. */
  buttonLabel: string
  onClick: () => void
  /** The effect, as a statement ("This deletes …"); the dialog's body. */
  children: ReactNode
  /** The dialog's question; "{action}?" when omitted. */
  title?: string
  destructive?: boolean
  /** Open the window right away: for an action the person already chose in a menu ("Delete") and that needs
   *  no further input, the window IS the next step. */
  openNow?: boolean
  /** The person declined (Cancel, Esc, the backdrop): nothing was sent. */
  onCancel?: () => void
}): JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(openNow && disabled === null)
  const blocked = disabled !== null
  return (
    <div data-confirm-control style={{ ...S.cardBody, borderTop: LINE }}>
      {blocked && <div style={{ ...S.empty, padding: '0 0 0.4rem' }}>{disabled}</div>}
      <Button type="button" variant={destructive ? 'outline' : 'default'} size="sm" aria-haspopup="dialog"
        disabled={blocked || busy} onClick={() => setOpen(true)}>
        {busy ? t('confirm.sending') : buttonLabel}
      </Button>
      <ConfirmWindow open={open} onClose={() => setOpen(false)} onCancel={onCancel} onConfirm={onClick}
        destructive={destructive} title={title} confirmLabel={buttonLabel}>
        {children}
      </ConfirmWindow>
    </div>
  )
}

/** The window alone, for a choice the person already made somewhere else — a dropdown, a switch — where the
 *  window is the next step and no button of ours precedes it. Same contract as ConfirmControl: only the confirm
 *  calls `onConfirm` (that call is what sends `confirmed: true`); Cancel, Esc and the backdrop call `onCancel`. */
export function ConfirmWindow({
  open,
  onClose,
  onConfirm,
  onCancel,
  confirmLabel,
  title,
  destructive = false,
  children,
}: {
  open: boolean
  /** The window closed, either way; the caller drops its open state here. */
  onClose: () => void
  onConfirm: () => void
  onCancel?: () => void
  confirmLabel: string
  /** The question; "{action}?" when omitted. */
  title?: string
  destructive?: boolean
  /** The effect, as a statement. One string becomes the window's description. */
  children: ReactNode
}): JSX.Element {
  const t = useT()
  // The host closes the window after a confirm as well; only a close without one is a decline.
  const confirmedRef = useRef(false)
  const sentence = typeof children === 'string'
  return (
    <ConfirmDialog
      open={open}
      onClose={() => {
        onClose()
        if (!confirmedRef.current) onCancel?.()
        confirmedRef.current = false
      }}
      onConfirm={() => {
        confirmedRef.current = true
        onConfirm()
      }}
      dismissOnConfirm
      destructive={destructive}
      title={title ?? t('confirm.title', { action: confirmLabel })}
      description={sentence ? children : undefined}
      confirmLabel={confirmLabel}
      cancelLabel={t('confirm.cancel')}
    >
      {sentence ? null : children}
    </ConfirmDialog>
  )
}

/** Radix rejects an item whose value is the empty string; the pane uses "" for "none / all / current". */
const NONE = '\u2063none'

export type PickOption = { value: string; label: string; disabled?: boolean; hint?: string }

/** The host's dropdown (the one core Settings uses), in place of a browser `<select>`: the app's font and input
 *  chrome on the trigger, the app's menu surface for the list. `label` names it for screen readers and tests
 *  (`getByRole('combobox', { name })`); an empty-string value is allowed and mapped inside. */
export function Pick({
  label,
  value,
  options,
  onChange,
  disabled = false,
  placeholder,
  width,
  style,
}: {
  label: string
  value: string
  options: ReadonlyArray<PickOption>
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  /** The trigger's width; it fills its container when omitted. */
  width?: CSSProperties['width']
  style?: CSSProperties
}): JSX.Element {
  const wire = (v: string): string => (v === '' ? NONE : v)
  const chosen = options.find((o) => o.value === value)
  return (
    <Select value={chosen ? wire(value) : undefined} disabled={disabled}
      onValueChange={(next) => { const v = next === NONE ? '' : next; if (v !== value) onChange(v) }}>
      <SelectTrigger size="sm" aria-label={label} title={chosen?.label}
        style={{ width: width ?? '100%', maxWidth: '100%', ...style }}>
        <SelectValue placeholder={placeholder}>{chosen?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={wire(o.value)} disabled={o.disabled} hint={o.hint}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Small labelled text field in the pane's idiom. `value`/`onChange` only — the value stays in the
 *  calling control so a refusal leaves what the person typed exactly where it was typed. */
export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  multiline?: boolean
}): JSX.Element {
  return (
    <label style={{ display: 'grid', gap: '0.2rem', marginTop: '0.45rem' }}>
      <span style={S.label}>{label}</span>
      {multiline ? (
        <Textarea size="sm" rows={3} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input size="sm" type="text" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}

// ----------------------------------------------------------------------------------------------
// Panes
// ----------------------------------------------------------------------------------------------

/** A recorded time in the desktop's local clock (HH:MM:SS), like every other time in the pane; the raw value
 *  when it cannot be read. */
export function localTime(ts: string): string {
  const at = new Date(ts)
  return Number.isNaN(at.getTime()) ? ts : at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export const STATUS_TONE: Record<string, Tone> = {
  running: 'accent', paused: 'stale', completed: 'live', abandoned: 'plain', draft: 'plain',
}
