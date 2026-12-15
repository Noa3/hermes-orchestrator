/** The node inspector and its controls: policy, pause, complete, create, hand off, assign.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, host, Input, SegmentedControl } from '@hermes/plugin-sdk'
import { useEffect, useMemo, useState } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { type Translate } from '../i18n'
import { PLUGIN_ID, type AgentsPayload, type Api, type BindingRow, type DetailPayload, type EventRow, type GraphEdge, type GraphNode, type WorkflowSummary } from '../api'
import { Badge, Card, ConfirmControl, Field, LINE, MutationOutcomeView, ReadState, Row, S } from '../components/kit'
import { HANDOFF_KINDS, type HandoffKind, POLICY_MODES, TASK_NODE_TYPES, VERB } from '../constants'
import { WorkerRunRow } from '../features/agents'
import { StepSummary } from './step'
import { type Load, useMutation, useResource, useT } from '../hooks/pane'

export function Inspector({ api, workflowId, nodeId, onSelectNode, reloadStatus, events, detail, reloadDetail }: {
  api: Api
  workflowId: string | null
  /** The page's read of this workflow — the same one the canvas, plan and order draw from. The inspector once
   *  kept its own copy, which "Reload" never refreshed: in the real app it said "ready" next to a graph, a
   *  plan and a board badge that all said "done". */
  detail: Load<DetailPayload>
  reloadDetail: () => void
  nodeId: string | null
  onSelectNode: (id: string) => void
  /** The page's /status reload. A write changes bindings and possibly the workflow status, both of which
   *  the header badges read from /status, so a settled verb re-reads the detail AND that. */
  reloadStatus: () => void
  /** The page's event log for this workflow (`/events` rows). The detail payload carries only counts. */
  events: readonly EventRow[]
}): JSX.Element {
  const t = useT()
  const reload = reloadDetail
  // The assignee picker's options come from this read only. It is a second resource on purpose: /agents is
  // the payload that already answers "who can be assigned here" (host profiles + board history), and
  // inventing names in the pane would let a mutation carry an assignee nothing has ever observed.
  const [agents] = useResource(() => api.agents(), [])
  const d = detail.data
  const select = (id: string | null): void => {
    if (id !== null) onSelectNode(id)
  }

  if (d === null) {
    // Without a workflow there is nothing to read, so nothing has failed: say what to do instead.
    return (
      <Card title={t('inspector.title')}>
        {workflowId !== null && <ReadState read={detail} label={t('readState.inspector')} />}
        {(workflowId === null || detail.error === null) && <div style={S.empty}>{t('inspector.selectWorkflow')}</div>}
      </Card>
    )
  }

  const nodes = d.head_graph?.nodes ?? []
  const node = nodes.find((n) => n.id === nodeId) ?? null
  const projection = d.projection.find((p) => p.node_id === nodeId) ?? null
  const binding = d.bindings.find((b) => b.node_id === nodeId) ?? null
  const related = [...events].reverse().filter((e) => e.node_id === nodeId).slice(0, 8)

  return (
    <Card
      title={t('inspector.title')}
      right={<Badge tone="plain">{t('inspector.nodes', { count: nodes.length })}</Badge>}
    >
      <div style={S.cardBody}>
        <label>
          node{' '}
          <select className="desktop-input-chrome"
            value={nodeId ?? ''}
            onChange={(e) => select(e.target.value === '' ? null : e.target.value)}
            style={S.select}
          >
            <option value="">{t('option.select')}</option>
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>{n.title ?? n.id}</option>
            ))}
          </select>
        </label>
      </div>
      {node && workflowId !== null && TASK_NODE_TYPES.includes(node.type as never) && (
        <StepSummary api={api} workflowId={workflowId} node={node}
          item={d.verification?.items.find((v) => v.node_id === node.id) ?? null}
          why={d.why_agent?.[node.id] ?? null}
          stateWord={projection?.derived_state ? t(`node.state.${projection.derived_state}`) : t('node.state.not_started')}
          reload={reload} />
      )}
      {/* The worker's run as the board records it — attempt, outcome, heartbeat, its session — stays in view: it is
          what a person looks at most, not a technical detail. */}
      {node && binding && (
        <div style={S.rows}>
          <WorkerRunRow api={api} run={d.verification?.items.find((v) => v.node_id === node.id)?.run ?? null}
            taskId={String(binding.kanban_task_id)} board={binding.board ? String(binding.board) : null} />
        </div>
      )}
      {node && (
        <details style={{ borderBottom: LINE }}>
          <summary style={{ ...S.cardBody, cursor: 'pointer', fontSize: 12, color: 'inherit', opacity: 0.75 }}>{t('step.details')}</summary>
        <div style={S.rows}>
          <Row label={t('row.id')} value={node.id} alt />
          <Row label={t('row.type')} value={node.type} alt />
          <Row label={t('row.assignee')} value={node.assignee ?? '—'} alt />
          <Row label={t('row.retries')} value={node.max_automatic_retries === undefined ? t('value.policyDefault') : String(node.max_automatic_retries)} alt />
          <Row label={t('row.prompt')} value={node.prompt ? `${node.prompt.slice(0, 240)}${node.prompt.length > 240 ? '…' : ''}` : '—'} alt />
          <Row label={t('row.boundTask')} value={binding ? `${String(binding.kanban_task_id)}${binding.board ? ` @ ${String(binding.board)}` : ''}` : t('value.noBinding')} alt />
          <Row label={t('row.derivedState')} value={projection?.derived_state ?? t('value.neverObserved')} alt />
          <Row label={t('row.kanbanStatus')} value={projection?.kanban_status ?? '—'} alt />
          <Row label={t('row.lease')} value={projection?.lease_state ?? '—'} alt />
          <Row label={t('row.basis')} value={projection?.basis ?? '—'} alt />
          <Row label={t('row.seenAt')} value={projection?.seen_at ?? '—'} alt />
        </div>
        </details>
      )}
      {node && workflowId !== null && (
        <NodeControls
          api={api}
          workflowId={workflowId}
          node={node}
          binding={binding}
          agents={agents.data}
          revision={d.head_revision}
          edges={d.head_graph?.edges ?? []}
          bindings={d.bindings}
          reloadDetail={reload}
          reloadStatus={reloadStatus}
        />
      )}
      {node && related.length > 0 && (
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
            {t('inspector.relatedEvents')}
          </div>
          <ul style={S.gaps}>
            {related.map((e) => (
              <li key={e.id} style={S.mono}>
                #{e.id} {e.type}
              </li>
            ))}
          </ul>
        </div>
      )}
      {node === null && (
        <div style={S.empty}>
          {t('inspector.nothingSelected')}
        </div>
      )}
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <Button variant="outline" size="sm" type="button" onClick={reload}>
          {t('inspector.reread')}
        </Button>
      </div>
    </Card>
  )
}

/** Change a workflow's autonomy mode — the door that unlocks every other one.
 *
 *  Before this control existed every workflow was Manual with the default limits, forever: a plan with
 *  more parallel cards than Manual allows could be authored and never started, and the only way out was
 *  editing SQLite by hand (REQUIREMENTS.md finding A13). `actions.set_policy` now exists; this is the
 *  button that reaches it.
 *
 *  Two rules, both visible in the code rather than promised in prose:
 *
 *  * the mode shown is `workflow.policy.mode` from the re-read `/status`, never the value that was
 *    selected. The backend can refuse — an unconfirmed request, an unknown mode, a workflow that moved —
 *    and in every one of those cases the stored mode did not move, so painting the selection would lie;
 *  * the acknowledgement sentence names both ends ("from X to Y"), because `confirmed: true` is the
 *    evidence `explicit_user_confirmation` rests on and a person has to know what they are widening.
 */
export function PolicyControl({ api, workflow, reloadStatus }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)
  const current = workflow?.policy.mode ?? null
  const [mode, setMode] = useState<string>(current ?? 'manual')
  // The limits a person may set (1.0.0 R10), with their bounds as the server enforces them (`GET /policy` → settable).
  const [table] = useResource(() => api.policy(), [])
  const settable = table.data?.settable ?? []
  const stored = workflow?.policy.limits ?? {}
  const [edits, setEdits] = useState<Record<string, string>>({})

  // A different workflow, or a re-read that moved the mode, invalidates both the tick and the outcome:
  // an acknowledgement belongs to one target, and an outcome to the state it described.
  useEffect(() => {
    setAck(false)
    setMode(current ?? 'manual')
    setEdits({})
    mutation.reset()
  }, [workflow?.workflow_id, current, JSON.stringify(stored)])

  if (workflow === null) {
    return (
      <Badge tone="plain">{t('policy.noWorkflow')}</Badge>
    )
  }

  const busy = mutation.outcome.phase === 'running'
  // What changes: only the limits whose field differs from the stored value, as whole numbers within bounds.
  const changed: Record<string, number> = {}
  const invalid: string[] = []
  for (const spec of settable) {
    const raw = edits[spec.key]
    if (raw === undefined || raw.trim() === String(stored[spec.key] ?? spec.default)) continue
    const value = Number(raw)
    if (!/^\d+$/.test(raw.trim()) || value < spec.min || value > spec.max) invalid.push(spec.key)
    else changed[spec.key] = value
  }
  const unchanged = current !== null && mode === current && Object.keys(changed).length === 0
  const limitText = Object.entries(changed).map(([k, v]) => `${t(`limit.${k}.label`)} ${String(stored[k] ?? '—')} → ${v}`).join(', ')

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <Badge tone="plain">{t('policy.current', { mode: current ?? 'unknown' })}</Badge>
      <span style={{ display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
        <select className="desktop-input-chrome"
          aria-label={t('policy.title')}
          style={S.select}
          value={mode}
          disabled={busy}
          onChange={(e) => {
            setMode(e.target.value)
            setAck(false)
            mutation.reset()
          }}
        >
          {POLICY_MODES.map((m) => (
            <option key={m} value={m}>{t(`policy.mode.${m}`)}</option>
          ))}
        </select>
      </span>
      {settable.length > 0 && (
        <div data-limits style={{ display: 'grid', gridTemplateColumns: 'minmax(12rem, auto) 6rem', gap: '0.3rem 0.6rem',
          alignItems: 'center', marginTop: '0.3rem', maxWidth: 520 }}>
          {settable.map((spec) => (
            <label key={spec.key} style={{ display: 'contents' }}>
              <span style={{ fontSize: 13 }} title={t(`limit.${spec.key}.hint`)}>{t(`limit.${spec.key}.label`)}</span>
              <Input type="number" min={spec.min} max={spec.max} step={1} disabled={busy}
                aria-label={t(`limit.${spec.key}.label`)} data-limit={spec.key}
                aria-invalid={invalid.includes(spec.key) || undefined}
                value={edits[spec.key] ?? String(stored[spec.key] ?? spec.default)}
                onChange={(e: { target: { value: string } }) => {
                  setEdits({ ...edits, [spec.key]: e.target.value })
                  setAck(false)
                  mutation.reset()
                }} />
            </label>
          ))}
        </div>
      )}
      {mutation.outcome.phase === 'settled' && (
        <div style={{ ...S.card, maxWidth: 620, marginBottom: 0 }}>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
        </div>
      )}
      {mutation.outcome.phase !== 'settled' && (
        <ConfirmControl
          ack={ack}
          onAck={setAck}
          disabled={invalid.length > 0 ? t('policy.limitInvalid', { limits: invalid.map((k) => t(`limit.${k}.label`)).join(', ') })
            : unchanged ? t('policy.noChange') : null}
          busy={busy}
          buttonLabel={t('policy.send', { mode })}
          onClick={() => {
            void mutation
              .run(
                () => api.mutate.setPolicy({ workflowId: workflow.workflow_id, mode,
                  ...(Object.keys(changed).length > 0 ? { limits: changed } : {}) }),
                `${VERB.setPolicy} for ${workflow.workflow_id}`,
              )
              // Re-read first, render second: the badge above must show what /status says now.
              .then(() => {
                setAck(false)
                reloadStatus()
              })
          }}
        >
          {t('policy.ack', { plugin: PLUGIN_ID, from: current ?? 'unknown', to: mode })}
          {limitText && <> {t('policy.ackLimits', { limits: limitText })}</>}
        </ConfirmControl>
      )}
    </span>
  )
}

/** Finish a workflow — the verb the goal names ("abschließen") and the pane did not have.
 *
 *  Two honesty rules are structural here:
 *
 *  * the status shown is the re-read `/status` value, never "completed" because it was clicked: the
 *    backend can refuse, and then nothing moved;
 *  * the acknowledgement says Kanban stays the truth. Completing writes our status column and reports
 *    every bound card the last board read still shows unfinished as a gap — it does not claim the work
 *    is done, and the pane must not look as if it does.
 */
export function CompleteControl({ api, workflow, reloadStatus }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)

  useEffect(() => {
    setAck(false)
    mutation.reset()
  }, [workflow?.workflow_id])

  if (workflow === null) {
    return <Badge tone="plain">{t('complete.noWorkflow')}</Badge>
  }

  const busy = mutation.outcome.phase === 'running'
  const alreadyDone = workflow.status === 'completed'

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <Badge tone={workflow.status === 'completed' ? 'live' : 'plain'}>
        {t('complete.status', { status: workflow.status ?? 'unknown' })}
      </Badge>
      {mutation.outcome.phase === 'settled' ? (
        <div style={{ ...S.card, maxWidth: 620, marginBottom: 0 }}>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
        </div>
      ) : (
        <ConfirmControl
          ack={ack}
          onAck={setAck}
          disabled={alreadyDone ? t('complete.alreadyDone') : null}
          busy={busy}
          buttonLabel={t('complete.send')}
          onClick={() => {
            void mutation
              .run(
                () => api.mutate.completeWorkflow({ workflowId: workflow.workflow_id }),
                `${VERB.workflowComplete} ${workflow.workflow_id}`,
              )
              .then(() => {
                setAck(false)
                reloadStatus()
              })
          }}
        >
          {t('complete.ack', { name: workflow.title ?? workflow.workflow_id })}
        </ConfirmControl>
      )}
    </span>
  )
}

/** Pause / resume THIS PLUGIN's control plane for one workflow.
 *
 *  The scope sentence sits above the tick, not below the button: `confirmed` is the evidence the policy
 *  requires a person to have understood the scope (backend/orchestrator/policy.py:321-329 →
 *  `user_understands_board_keeps_running`), so it has to be readable before the tick, and it comes from
 *  the backend's own `attention.controls.paused_means` whenever that read is available. The button says
 *  "our next step", never "the board": pausing writes our workflow row and nothing else — there is no
 *  Kanban call in this verb at all (backend/orchestrator/actions.py:1234-1240).
 *
 *  What the badge shows afterwards is `workflow.status` from the re-read, not the value that was clicked.
 *  The backend can answer `ok:false` for honest reasons — already paused, not paused, or a refusal — and
 *  in every one of those cases the status did not move, so painting the clicked value would be false
 *  (backend/orchestrator/actions.py:1225-1232). */
export function PauseControl({ api, workflow, reloadStatus, pausedMeans, intent }: {
  api: Api
  workflow: WorkflowSummary | null
  reloadStatus: () => void
  pausedMeans: string
  /** Chosen by the header button that opened this panel, and fixed for its lifetime: the panel's own write
   *  moves the status, and a panel that re-derived its intent from the status would turn into the opposite
   *  form the moment it succeeded, wiping the outcome the person is about to read (seen in the harness). */
  intent: 'pause' | 'resume'
}): JSX.Element {
  const t = useT()
  const mutation = useMutation()
  const [ack, setAck] = useState(false)

  const status = workflow?.status ?? null
  const isPaused = status === 'paused'
  const wantPaused = intent === 'pause'

  // Selecting another workflow invalidates both the tick and an outcome that no longer describes this row.
  useEffect(() => {
    setAck(false)
    mutation.reset()
  }, [workflow?.workflow_id])

  if (workflow === null) {
    return (
      <Badge tone="plain" title={t('control.noWorkflow')}>{t('control.pauseNoWorkflow')}</Badge>
    )
  }

  const busy = mutation.outcome.phase === 'running'
  const effect = wantPaused
    ? `I understand this stops ${PLUGIN_ID} from creating or changing Kanban work for “${workflow.title ?? workflow.workflow_id}”. It does NOT stop Hermes’ dispatcher: tasks that are already ready keep being dispatched by the host.`
    : `I understand this lets ${PLUGIN_ID} create and change Kanban work for “${workflow.title ?? workflow.workflow_id}” again. The status goes back to running (or validated if no revision exists); we do not guess what the status was before the pause — Kanban is the truth about the work.`

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.3rem' }}>
      <Badge tone={isPaused ? 'stale' : 'plain'}>{t('control.statusReread', { status: status ?? 'unknown' })}</Badge>
      {mutation.outcome.phase === 'settled' && (
        <div style={{ ...S.card, maxWidth: 620, marginBottom: 0 }}>
          <MutationOutcomeView outcome={mutation.outcome} onDismiss={mutation.reset} />
        </div>
      )}
      {mutation.outcome.phase !== 'settled' && (
        <>
          <p style={{ ...S.note, margin: 0, fontSize: 12 }}>{pausedMeans}</p>
          <ConfirmControl
            ack={ack}
            onAck={setAck}
            disabled={wantPaused === isPaused
              ? t(wantPaused ? 'control.alreadyPaused' : 'control.alreadyRunning')
              : null}
            busy={busy}
            buttonLabel={t('send.verb', { verb: `${VERB.pause} (paused: ${wantPaused ? 'true' : 'false'})` })}
            onClick={() => {
              void mutation
                .run(
                  () => api.mutate.setPause({ workflowId: workflow.workflow_id, paused: wantPaused, confirmed: true }),
                  `${VERB.pause} for ${workflow.workflow_id}`,
                )
                // Re-read first, render second: the badge above must show what /status now says.
                .then(() => {
                  setAck(false)
                  reloadStatus()
                })
            }}
          >
            {effect}
          </ConfirmControl>
        </>
      )}
    </span>
  )
}

/** Why `create_tasks` cannot be offered for this node right now, in the backend's own terms.
 *
 *  These mirror the skips the executor itself performs (backend/orchestrator/actions.py:735-747): a node
 *  that is not a task node is never materialised, an already-bound one is refused as "nothing to create"
 *  (:662-671), and a node with no assignee in the pick AND none in its definition is skipped because
 *  Kanban never dispatches an unassigned task. Offering a send that the backend would only skip would be
 *  a fake control, so each case disables the button and says which precondition is missing. */
export function createBlocked(
  t: Translate,
  nodeType: string,
  taskId: string | null,
  optionCount: number,
  agentsUnloaded: boolean,
): string | null {
  if (!(TASK_NODE_TYPES as readonly string[]).includes(nodeType)) {
    return t('task.notTaskNode', { type: nodeType })
  }
  if (taskId !== null) {
    return t('task.alreadyBound', { task: taskId })
  }
  if (optionCount === 0) {
    return agentsUnloaded ? t('task.agentsLoading') : t('task.noAgents')
  }
  return null
}

/** The two write controls for the selected node: make its Kanban task, and hand work over to it.
 *
 *  Both are offered only where the backend can resolve a target: `create_tasks` needs an UNBOUND task
 *  node (backend/orchestrator/actions.py:662-671 refuses an already-bound one), and every handoff kind
 *  needs a task that is BOUND to this workflow — an unbound task belongs to whoever created it and the
 *  refusal is structural, whatever the autonomy mode says (actions.py:958-963). So the disabled reason
 *  shown here is the real precondition, not a decoration. */
export function NodeControls({ api, workflowId, revision, node, binding, agents, edges, bindings, reloadDetail, reloadStatus }: {
  api: Api
  workflowId: string
  /** Head revision the edges came from, shown so the parent list can be traced to a stored revision. */
  revision: number
  node: GraphNode
  binding: BindingRow | null
  agents: AgentsPayload | null
  /** Edges of the stored head revision — a dependency the definition actually records, not one inferred
   *  here (model.py:98-99 stores them; views.py:159 returns that doc). */
  edges: GraphEdge[]
  /** All bindings of this workflow, so a parent's task id can be shown instead of guessed. */
  bindings: BindingRow[]
  reloadDetail: () => void
  reloadStatus: () => void
}): JSX.Element {
  const t = useT()
  const create = useMutation()
  const handoff = useMutation()
  const assign = useMutation()
  const [assignee, setAssignee] = useState('')
  const [createAck, setCreateAck] = useState(false)
  const [assignAck, setAssignAck] = useState(false)
  const [kind, setKind] = useState<HandoffKind>('comment')
  const [body, setBody] = useState('')
  const [summary, setSummary] = useState('')
  const [reviewer, setReviewer] = useState('')
  const [handoffAck, setHandoffAck] = useState(false)
  /** The parent task chosen for a `link`, always a value read from the revision's own edges. */
  const [parentId, setParentId] = useState('')

  const taskId = binding ? String(binding.kanban_task_id) : null
  const isTaskNode = (TASK_NODE_TYPES as readonly string[]).includes(node.type)

  // Assignee options are the ones the reads actually reported — never a name typed into this pane.
  // `agents.profiles` is the host's profile list and `observed_assignees` the board's own task history
  // (api.ts:297-305); both feed the backend's assignee probe (validate.probe_assignees, actions.py:691).
  const options = useMemo(() => {
    if (!agents) return []
    const names = new Set<string>()
    // `profiles` is the host profile read wrapped with its source and gaps (api.ts:178), so the rows live
    // one level down; reading them here means an assignee name on the wire always came from a real read.
    for (const p of agents.profiles.agents) if (p.name !== '') names.add(p.name)
    for (const a of agents.observed_assignees) if (a !== '') names.add(a)
    return [...names].sort()
  }, [agents])

  // Parent candidates for a `link`: incoming edges of this node in the stored revision, narrowed to the
  // ones whose task is bound to THIS workflow — because the backend refuses to link against an unbound
  // task whatever the mode says (actions.py:944-963). An edge with no binding is listed as such rather
  // than dropped silently: "bind or create that parent first" is information, silence is not.
  const parentOptions = useMemo(() => {
    const boundByNode = new Map(bindings.map((b) => [String(b.node_id), String(b.kanban_task_id)]))
    return edges
      .filter((e) => e.target === node.id)
      .map((e) => ({ nodeId: e.source, taskId: boundByNode.get(e.source) ?? null }))
  }, [edges, bindings, node.id])

  const linkableParents = parentOptions.filter((o) => o.taskId !== null)

  // Reset the whole form when the selection moves: an acknowledgement belongs to one target, and text
  // typed for task A must not be sendable against task B.
  // Reset on node change only — deliberately NOT on `taskId`. When our own create binds the node, the
  // re-read moves `taskId` from null to a task id; that is the result we are reporting, so wiping the
  // outcome at that moment would hide the proof that the write worked.
  useEffect(() => {
    setAssignee('')
    setCreateAck(false)
    setAssignAck(false)
    create.reset()
    assign.reset()
  }, [node.id])

  useEffect(() => {
    setHandoffAck(false)
    setBody('')
    setSummary('')
    setReviewer('')
    setParentId('')
    handoff.reset()
  }, [node.id, taskId, kind])

  const handoffBlocked: string | null = !isTaskNode
    ? t('handoff.controlNode', { type: node.type })
    : taskId === null
      ? t('handoff.noTask')
      : kind === 'comment' && body.trim() === ''
        ? t('handoff.emptyComment')
        : kind === 'review' && summary.trim() === ''
          ? t('handoff.noSummary')
          : kind === 'link' && linkableParents.length === 0
            ? t('handoff.noParent')
            : kind === 'link' && parentId === ''
              ? t('handoff.pickParent')
              : null

  return (
    <div style={{ borderTop: LINE }}>
      {/* --- verb 1: create the Kanban task for this node ------------------------------------- */}
      <div style={{ ...S.cardBody, borderBottom: LINE }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          {t('write.title', { verb: VERB.createTasks })}
        </div>
        <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>
          {t('task.createBlurb', { workflow: workflowId })}
        </div>
        <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
          <span style={S.label}>{agents ? t('task.assigneeFromList') : t('task.assigneeLoading')}</span>
          <select className="desktop-input-chrome"
            value={assignee}
            disabled={options.length === 0}
            onChange={(e) => {
              setAssignee(e.target.value)
              // The sentence below names the assignee, so a new pick is a different action and has to be
              // ticked again.
              setCreateAck(false)
            }}
            style={S.select}
          >
            {options.length === 0 ? (
              <option value="">{t('option.noAssignee')}</option>
            ) : (
              <>
                {/* No "keep the definition's assignee" option: `user_choice` is satisfied by the pick itself
                    (policy.py:351-353), so leaving it empty would send a create the Manual policy refuses. */}
                <option value="">{t('option.selectAssignee')}</option>
                {options.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </>
            )}
          </select>
        </label>
      </div>
      {create.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={create.outcome} onDismiss={create.reset} />
      )}
      {create.outcome.phase !== 'settled' && (
        <ConfirmControl
          ack={createAck}
          onAck={setCreateAck}
          busy={create.outcome.phase === 'running'}
          disabled={
            createBlocked(t, node.type, taskId, options.length, agents === null) ??
            (assignee === '' ? t('task.pickAssignee') : null)
          }
          buttonLabel={t('send.verb', { verb: VERB.createTasks })}
          onClick={() => {
            void create
              .run(
                () =>
                  api.mutate.createTasks({
                    workflowId,
                    nodeIds: [node.id],
                    ...(assignee === '' ? {} : { assignees: { [node.id]: assignee } }),
                    confirmed: true,
                  }),
                `${VERB.createTasks} for ${node.id}`,
              )
              .then(() => {
                setCreateAck(false)
                reloadDetail()
                reloadStatus()
              })
          }}
        >
          {t('task.createAck', { node: node.title ?? node.id, assignee })}
        </ConfirmControl>
      )}

      {/* --- verb: assign_agent ------------------------------------------------------------------
          `assign_agent` was a door with no button: the RPC existed, `create_tasks` honoured a pick,
          and the pane offered nothing to make one (finding A11). The select above is shared with
          `create_tasks` on purpose — both must send a name this pane actually read, never a typed one.
          The control disables itself for the three cases the backend would refuse, and says which:
          a bound node (Hermes has no re-assign), no options read, or no change. */}
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          {t('assign.title')}
        </div>
        {assign.outcome.phase === 'settled' ? (
          <MutationOutcomeView outcome={assign.outcome} onDismiss={assign.reset} />
        ) : (
          <ConfirmControl
            ack={assignAck}
            onAck={setAssignAck}
            busy={assign.outcome.phase === 'running'}
            disabled={
              taskId !== null
                ? t('assign.bound')
                : options.length === 0
                  ? t('assign.noOptions')
                  : assignee === ''
                    ? t('assign.pick')
                    : assignee === (node.assignee ?? '')
                      ? t('assign.same')
                      : null
            }
            buttonLabel={t('assign.send')}
            onClick={() => {
              void assign
                .run(
                  () => api.mutate.assignAgent({ workflowId, nodeId: node.id, assignee, expectedRevision: revision }),
                  `${VERB.assignAgent} for ${node.id}`,
                )
                .then(() => {
                  setAssignAck(false)
                  reloadDetail()
                  reloadStatus()
                })
            }}
          >
            {t('assign.ack', { agent: assignee, node: node.title ?? node.id })}
          </ConfirmControl>
        )}
      </div>

      {/* --- verb 2: handoff -------------------------------------------------------------------- */}
      <div style={{ ...S.cardBody, borderTop: LINE }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.65 }}>
          {t('write.title', { verb: VERB.handoff })}
        </div>
        <div style={{ marginTop: '0.35rem', maxWidth: '100%', overflowX: 'auto' }}>
          <SegmentedControl
            sizing="content"
            value={kind}
            onChange={setKind}
            options={HANDOFF_KINDS.map((k) => ({ id: k, label: t(`handoff.kind.${k}`) }))}
          />
        </div>
        <div style={{ ...S.empty, padding: '0.35rem 0 0' }}>{handoffBlurb(t, kind)}</div>
        {taskId !== null && <Row label={t('row.targetTask')} value={taskId} />}
        {kind === 'comment' && (
          <Field label={t('handoff.bodyLabel')} value={body} onChange={setBody} multiline />
        )}
        {kind === 'review' && (
          <>
            <Field label={t('handoff.summaryLabel')} value={summary} onChange={setSummary} multiline />
            <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
              <span style={S.label}>{t('handoff.reviewerLabel')}</span>
              <select className="desktop-input-chrome"
                value={reviewer}
                disabled={options.length === 0}
                onChange={(e) => setReviewer(e.target.value)}
                style={S.select}
              >
                {options.length === 0 ? (
                  <option value="">{t('option.noReviewer')}</option>
                ) : (
                  <>
                    <option value="">{t('option.leaveOwner')}</option>
                    {options.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </>
                )}
              </select>
            </label>
          </>
        )}
        {kind === 'link' && (
          <label style={{ display: 'grid', gap: '0.15rem', marginTop: '0.4rem' }}>
            <span style={S.label}>{t('handoff.parentLabel', { revision })}</span>
            <select className="desktop-input-chrome"
              value={parentId}
              disabled={linkableParents.length === 0}
              onChange={(e) => setParentId(e.target.value)}
              style={S.select}
            >
              {linkableParents.length === 0 ? (
                <option value="">{t('option.noBoundParent')}</option>
              ) : (
                <>
                <option value="">{t('option.selectParent')}</option>
                  {linkableParents.map((o) => (
                    <option key={o.nodeId} value={o.taskId ?? ''}>
                      {`${o.taskId} ← ${o.nodeId}`}
                    </option>
                  ))}
                </>
              )}
            </select>
            {parentOptions.length > 0 && linkableParents.length === 0 && (
              <span style={{ ...S.empty, padding: 0 }}>
                {t('handoff.unboundParents', { nodes: parentOptions.map((o) => o.nodeId).join(', ') })}
              </span>
            )}
          </label>
        )}
      </div>
      {handoff.outcome.phase === 'settled' && (
        <MutationOutcomeView outcome={handoff.outcome} onDismiss={handoff.reset} />
      )}
      {handoff.outcome.phase !== 'settled' && (
        <ConfirmControl
          ack={handoffAck}
          onAck={setHandoffAck}
          busy={handoff.outcome.phase === 'running'}
          disabled={handoffBlocked}
          buttonLabel={t('send.verb', { verb: `${VERB.handoff} (${kind})` })}
          onClick={() => {
            void handoff
              .run(
                () =>
                  api.mutate.handoff({
                    workflowId,
                    kind,
                    nodeId: node.id,
                    ...(kind === 'comment' ? { body: body.trim() } : {}),
                    ...(kind === 'review'
                      ? { summary: summary.trim(), ...(reviewer === '' ? {} : { reviewer }) }
                      : {}),
                    // For `link` the backend resolves BOTH ends on its own (actions.py:943-951): the child
                    // is this node's bound task, the parent is the task id read from the revision's edge —
                    // never a name typed here.
                    ...(kind === 'link' ? { childTaskId: taskId ?? undefined, parentTaskId: parentId } : {}),
                    confirmed: true,
                  }),
                `${VERB.handoff} ${kind} on ${node.id}`,
              )
              .then(() => {
                setHandoffAck(false)
                reloadDetail()
                reloadStatus()
              })
          }}
        >
          {handoffAckSentence(t, kind, taskId, node, reviewer, parentId)}
        </ConfirmControl>
      )}
    </div>
  )
}

/** One honest sentence per kind about what the write does. These describe the tool the backend calls —
 *  `kanban_comment` / `kanban_link` / `kanban_request_review` / `kanban_unblock`
 *  (backend/orchestrator/actions.py:987-1001) — and nothing more, because there is no fifth kind. */
export function handoffBlurb(t: Translate, kind: HandoffKind): string {
  return t(`handoff.blurb.${kind}`)
}

export function handoffAckSentence(
  t: Translate,
  kind: HandoffKind,
  taskId: string | null,
  node: GraphNode,
  reviewer: string,
  parentTaskId: string,
): string {
  const target = taskId ?? t('handoff.targetFallback', { node: node.id })
  if (kind === 'link') return t('handoff.ack.link', { parent: parentTaskId, target })
  if (kind === 'review') {
    return reviewer === ''
      ? t('handoff.ack.review', { target })
      : t('handoff.ack.reviewTo', { target, reviewer })
  }
  return t(`handoff.ack.${kind}`, { target })
}
