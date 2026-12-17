/** Settings: the settings pane, diagnostics, and the orchestrator choice.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, host, Input, ListRow, Switch } from '@hermes/plugin-sdk'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { choiceLists, choosableProfiles, probeFromAnswer, probeFromError, type ProfileProbe, requestStartFlow } from '../orchestrator'
import { allowedAfter, botRows, roleChanges, rolesText } from '../bots'
import { sameSetting, type SettingValue } from '../studio'
import { C } from '../theme'
import { RPC, orchestratorChoice, type Api, type SettingRow, pluginStorage } from '../api'
import {
  Badge, Card, ConfirmControl, ConfirmWindow, Field, Gaps, LINE, MutationOutcomeView, Pick, ReadState, S, useExpert,
} from '../components/kit'
import { LOCAL_PLUGIN_ID, PAGE_PATH, VERB, VIEW_KEY } from '../constants'
import { useMutation, useResource, useT } from '../hooks/pane'

/** Settings ▸ Diagnostics: a redacted support bundle as a file, and the last problems in plain sight. A read. */
export function DiagnosticsCard({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.diagnostics(), [])
  const [saved, setSaved] = useState<string | null>(null)
  // A copy of the database on request: a confirmed click, then the card reads its backups again.
  const [backingUp, setBackingUp] = useState(false)
  const backup = useMutation()
  const data = read.data
  const save = (): void => {
    if (!data) return
    const file = `orchestrator-diagnostics.${data.generated_at.slice(0, 19).replace(/[:T]/g, '-')}.json`
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = file
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    setSaved(file)
  }
  const problems = data?.recent_problems ?? []
  const summary = data?.probe_summary ?? null
  return (
    <Card title={t('diag.title')} right={
      <span style={{ display: 'inline-flex', gap: '0.4rem' }}>
        <Button variant="ghost" size="sm" type="button" onClick={() => { setSaved(null); reload() }}>{t('pane.reload')}</Button>
        <Button variant="outline" size="sm" type="button" disabled={!data} title={data ? t('diag.saveHint') : t('diag.loading')}
          onClick={save}>{t('diag.save')}</Button>
        <Button variant={backingUp ? 'secondary' : 'outline'} size="sm" type="button" title={t('backup.hint')}
          onClick={() => { setBackingUp(!backingUp); backup.reset() }}>{t('backup.button')}</Button>
      </span>
    }>
      {data === null ? <ReadState read={read} label={t('diag.title')} /> : (
        <div data-diagnostics style={S.cardBody}>
          <div style={{ color: C.textMuted }}>{t('diag.what')}</div>
          <div style={{ marginTop: '0.35rem' }}>
            {t('diag.versions', { plugin: String(data.versions.plugin ?? '?'), schema: String(data.versions.schema ?? '?'),
              hermes: String(data.versions.hermes ?? '?') })}
            {' · '}
            {t('diag.size', { mb: data.data.database_bytes === null ? '?' : (data.data.database_bytes / 1_048_576).toFixed(1),
              dir: data.data.directory })}
            {summary && <>{' · '}{t('diag.probes', { ok: summary.ok ?? 0, other: (summary.degraded ?? 0) + (summary.missing ?? 0) + (summary.unknown ?? 0) })}</>}
          </div>
          <div style={{ marginTop: '0.35rem' }}>
            {(data.data.migration_backups ?? []).length === 0
              ? t('diag.noBackups')
              : t('diag.backups', { count: (data.data.migration_backups ?? []).length,
                newest: (data.data.migration_backups ?? [])[(data.data.migration_backups ?? []).length - 1]!.file })}
          </div>
          <div style={{ marginTop: '0.35rem' }}>
            {problems.length === 0 ? t('diag.noProblems') : t('diag.problems', { count: problems.length })}
          </div>
          {problems.slice(0, 5).map((p) => (
            <div key={p.event} style={{ ...S.mono, fontSize: 11, color: C.textMuted, marginTop: '0.15rem' }}>
              {p.at.slice(0, 19).replace('T', ' ')} · {p.type} · {p.reason}
            </div>
          ))}
          {saved && <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.35rem' }}>{t('diag.saved', { file: saved })}</div>}
          {backingUp && (
            <div data-backup style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: LINE }}>
              {backup.outcome.phase === 'settled'
                ? <MutationOutcomeView outcome={backup.outcome} onDismiss={() => { backup.reset(); setBackingUp(false) }} />
                : (
                  <ConfirmControl disabled={null} busy={backup.outcome.phase === 'running'} openNow
                    onCancel={() => setBackingUp(false)} buttonLabel={t('backup.button')}
                    onClick={() => { void backup.run(() => api.mutate.backupNow(), VERB.backupNow).then(() => reload()) }}>
                    {t('backup.ack', { dir: data.data.directory })}
                  </ConfirmControl>
                )}
            </div>
          )}
          <div style={{ color: C.textMuted, fontSize: 12, marginTop: '0.35rem' }}>{t('diag.note')}</div>
        </div>
      )}
    </Card>
  )
}

/** The orchestrator's settings, scoped globally or to one project, in the rows of Hermes' own Settings.
 *
 *  Each setting is one host `ListRow`: its name and what it does, and the control beside them — the host's
 *  dropdown for a choice, its switch for on/off, *Change* for a value that is typed. Picking a value IS the
 *  request: the confirmation window opens at once ("Change “Autonomy for new plans”?", both ends of the change),
 *  and only its confirm sends the literal `true`; Cancel leaves the control on the value in force, because the
 *  control always shows the stored value and is re-read after a write rather than painted from the pick — the
 *  server validates against its declared spec and may refuse. Where a value comes from (built-in default, all
 *  projects, this project) is said beside the name whenever it is not the default. */
export function SettingsPane({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const expert = useExpert()
  const [scope, setScope] = useState<string | null>(null)
  const [projects] = useResource(() => api.projects(), [])
  const [read, reload] = useResource(() => api.settings({ projectId: scope }), [scope], [scope])
  const mutation = useMutation()
  // The row the last write was for: its outcome shows under that row.
  const [target, setTarget] = useState<string | null>(null)
  // A change waiting in the confirmation window: a picked or typed value, or a reset. The bots table brings its own
  // question and sentence (a switch or a set of roles is not "from A to B" of one value).
  const [asking, setAsking] = useState<
    { key: string; value: SettingValue; title?: string; ack?: string } | { key: string; reset: true } | null
  >(null)
  // The one typed row open for editing, and what is typed into it.
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<SettingValue>('')
  // The bots Hermes has (the same read as the Agents tab): profiles it can start, not names seen on the board.
  const [agentsRead] = useResource(() => api.agents(), [])
  const hermesBots = (agentsRead.data?.agents ?? []).filter((a) => a.known_profile !== false)
  // Role fields the person touched in the bots table, by bot name; untouched fields show the stored role.
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    setEditing(null)
    setAsking(null)
    setTarget(null)
    setRoleDrafts({})
    mutation.reset()
  }, [scope])

  const outcome = mutation.outcome
  const stored = outcome.phase === 'settled' && outcome.transportError === null && outcome.result?.ok === true
  // A stored value closes its editor; a refusal keeps what was typed where it was typed.
  useEffect(() => {
    if (stored && target !== null && editing === target) setEditing(null)
    if (stored && target === 'agent_roles') setRoleDrafts({})
  }, [stored, target])

  const projectRows = projects.data?.projects ?? []
  const scopeName = scope === null
    ? t('settings.scope.global')
    : t('settings.scope.project', { name: projectRows.find((p) => p.project_id === scope)?.name ?? scope })
  const show = (row: SettingRow, v: SettingValue): string =>
    Array.isArray(v)
      ? (v.length === 0 ? t('settings.agents.all') : v.join(', '))
      : row.kind === 'bool'
      ? (v ? t('settings.on') : t('settings.off'))
      : row.kind === 'choice'
        ? t(`settings.choice.${String(v)}`)
        : String(v) === '' ? t('settings.empty') : String(v)
  const sourceLabel = (s: SettingRow['source']): string => t(`settings.source.${s}`)
  const ownSource: SettingRow['source'] = scope === null ? 'global' : 'project'
  const busy = outcome.phase === 'running'
  const rows = read.data?.settings ?? []
  const fallbackOf = (row: SettingRow): string => (scope === null ? show(row, row.default) : t('settings.source.global'))

  const save = (row: SettingRow, change: { value: SettingValue } | { reset: true }): void => {
    setTarget(row.key)
    void mutation
      .run(
        () => api.mutate.setSetting('reset' in change
          ? { key: row.key, projectId: scope, reset: true }
          : { key: row.key, projectId: scope, value: change.value }),
        `${VERB.settingsSet} ${row.key}`,
      )
      .then(() => { reload() })
  }
  const ask = (next: typeof asking): void => {
    mutation.reset()
    setTarget(null)
    setAsking(next)
  }

  const outcomeFor = (keys: readonly string[]): JSX.Element | null => {
    if (target === null || !keys.includes(target) || outcome.phase === 'idle') return null
    if (stored && !expert) return <div role="status" style={{ marginTop: '0.35rem', fontSize: 12, color: C.textMuted }}>{t('settings.saved')}</div>
    if (outcome.phase !== 'settled') return null
    return (
      <div style={{ marginTop: '0.4rem' }}>
        <MutationOutcomeView outcome={outcome} onDismiss={() => { mutation.reset(); setTarget(null) }} />
      </div>
    )
  }

  /** Hermes' bots, one row each: a switch for "may get work" (`allowed_agents`) and a line for what it is for
   *  (`agent_roles`). A switch asks at once; the lines are saved together, in one window that lists the changes. */
  const botsSection = (allowedRow: SettingRow, rolesRow: SettingRow): JSX.Element => {
    const allowed = Array.isArray(allowedRow.value) ? allowedRow.value : []
    const known = hermesBots.map((b) => b.name)
    const table = botRows(hermesBots, allowed, String(rolesRow.value ?? ''))
    const isDefault = new Set(hermesBots.filter((b) => b.is_default === true).map((b) => b.name))
    const changes = roleChanges(table, roleDrafts)
    const nextRoles = rolesText(table.map((r) => ({ name: r.name, role: r.name in roleDrafts ? roleDrafts[r.name]! : r.role })))
    const tooLong = nextRoles.length > rolesRow.max_len
    const askSwitch = (name: string, on: boolean): void => {
      const next = allowedAfter(allowed, name, on, known)
      if (next === null) return
      ask({
        key: 'allowed_agents', value: next,
        title: t(on ? 'settings.bots.ask.on' : 'settings.bots.ask.off', { name }),
        ack: t(on ? 'settings.bots.ack.on' : 'settings.bots.ack.off', { name, scope: scopeName }),
      })
    }
    const askRoles = (): void => {
      const list = changes.map((c) => (c.to === ''
        ? t('settings.bots.change.clear', { name: c.name })
        : t('settings.bots.change.set', { name: c.name, role: c.to }))).join('; ')
      ask({ key: 'agent_roles', value: nextRoles, title: t('settings.bots.ask.roles'),
        ack: t('settings.bots.ack.roles', { scope: scopeName, changes: list }) })
    }
    const sources = [allowedRow, rolesRow].filter((r) => expert || r.source !== 'default')
    return (
      <div key="bots" data-setting-row="bots" style={{ padding: '0 0.65rem', borderTop: LINE }}>
        <ListRow
          wide
          title={t('settings.bots.title')}
          description={t('settings.bots.summary')}
          below={
            <div style={{ marginTop: '0.6rem' }}>
              {table.length === 0 && agentsRead.data !== null && (
                <div style={{ color: C.textMuted, fontSize: 12 }}>{t('settings.agents.noneRead')}</div>
              )}
              <div role="list" aria-label={t('settings.bots.title')} style={{ display: 'grid', gap: '0.15rem' }}>
                {table.map((row) => {
                  const last = row.on && allowedAfter(allowed, row.name, false, known) === null
                  const value = row.name in roleDrafts ? roleDrafts[row.name]! : row.role
                  return (
                    <div key={row.name} role="listitem" data-bot={row.name}
                      style={{ display: 'grid', gridTemplateColumns: 'auto minmax(7rem, 14rem) minmax(10rem, 1fr)',
                        gap: '0.75rem', alignItems: 'center', padding: '0.3rem 0', opacity: row.on ? 1 : 0.65 }}>
                      <span title={last ? t('settings.bots.lastOn') : undefined} style={{ display: 'inline-flex' }}>
                        <Switch aria-label={t('settings.agents.one', { name: row.name })} checked={row.on}
                          disabled={busy || known.length === 0 || last}
                          onCheckedChange={(on) => askSwitch(row.name, on)} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {row.name}
                          {isDefault.has(row.name) && <span style={{ color: C.textMuted, fontWeight: 400 }}> {t('settings.bots.isDefault')}</span>}
                        </div>
                        {row.description && (
                          <div title={row.description} style={{ color: C.textMuted, fontSize: 11, overflow: 'hidden',
                            textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.description}</div>
                        )}
                        {!row.known && <div style={{ color: C.textMuted, fontSize: 11 }}>{t('settings.agents.unknown')}</div>}
                      </div>
                      <Input size="sm" aria-label={t('settings.bots.roleLabel', { name: row.name })}
                        placeholder={t('settings.bots.rolePlaceholder')} value={value} disabled={busy}
                        onChange={(e) => { const v = e.currentTarget.value; setRoleDrafts((d) => ({ ...d, [row.name]: v })) }} />
                    </div>
                  )
                })}
              </div>
              {(changes.length > 0 || tooLong) && (
                <div data-confirm-control style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  <Button variant="default" size="sm" type="button" aria-haspopup="dialog" disabled={busy || tooLong || changes.length === 0}
                    onClick={askRoles}>
                    {busy && target === 'agent_roles' ? t('confirm.sending') : t('settings.send')}
                  </Button>
                  <Button variant="ghost" size="sm" type="button" disabled={busy} onClick={() => setRoleDrafts({})}>
                    {t('confirm.cancel')}
                  </Button>
                  {tooLong && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('settings.tooLong', { max: rolesRow.max_len })}</span>}
                </div>
              )}
              {sources.map((r) => (
                <div key={r.key} style={{ marginTop: '0.35rem', fontSize: 12, color: C.textMuted, display: 'flex', gap: '0.5rem',
                  alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <span>{t('settings.bots.source', { label: t(`settings.key.${r.key}.label`), source: sourceLabel(r.source) })}</span>
                  {r.source === ownSource && (
                    <Button variant="text" size="inline" type="button" disabled={busy} onClick={() => ask({ key: r.key, reset: true })}>
                      {t('settings.reset', { fallback: fallbackOf(r) })}
                    </Button>
                  )}
                </div>
              ))}
              {outcomeFor(['allowed_agents', 'agent_roles'])}
            </div>
          }
        />
      </div>
    )
  }
  const allowedRow = rows.find((r) => r.key === 'allowed_agents')
  const rolesRow = rows.find((r) => r.key === 'agent_roles')

  const askedRow = asking === null ? undefined : rows.find((r) => r.key === asking.key)
  const askedLabel = askedRow ? t(`settings.key.${askedRow.key}.label`) : ''

  return (
    <Card title={t('settings.title')} right={expert ? <Badge tone="plain">{scopeName}</Badge> : undefined}>
      <div data-settings style={S.cardBody}>{t('settings.intro')}</div>
      <div style={{ padding: '0 0.65rem', borderTop: LINE }}>
        <ListRow
          title={t('settings.scope.label')}
          action={
            <Pick label={t('settings.scope.label')} value={scope ?? ''} disabled={busy}
              options={[{ value: '', label: t('settings.scope.global') },
                ...projectRows.map((p) => ({ value: p.project_id, label: t('settings.scope.project', { name: p.name }) }))]}
              onChange={(v) => setScope(v === '' ? null : v)} />
          }
        />
      </div>
      {read.data === null && <ReadState read={read} label={t('settings.title')} />}
      {rows.map((row) => {
        // Who may get work and what each bot is for are one table, at the place of the first of the two.
        if (row.key === 'allowed_agents' && rolesRow) return botsSection(row, rolesRow)
        if (row.key === 'agent_roles' && allowedRow) return null
        const label = t(`settings.key.${row.key}.label`)
        const typed = row.kind !== 'choice' && row.kind !== 'bool'
        const open = editing === row.key
        const tooLong = (row.kind === 'text' || row.kind === 'roles') && typeof draft === 'string' && draft.length > row.max_len
        const blocked = !open ? null : tooLong ? t('settings.tooLong', { max: row.max_len })
          : sameSetting(draft, row.value) ? t('settings.unchanged') : null
        const mine = target === row.key && outcome.phase !== 'idle'
        const control = row.kind === 'choice'
          ? (
            <Pick label={label} value={String(row.value)} disabled={busy}
              options={row.choices.map((c) => ({ value: c, label: t(`settings.choice.${c}`) }))}
              onChange={(v) => ask({ key: row.key, value: v })} />
          )
          : row.kind === 'bool'
            ? (
              <Switch aria-label={label} checked={row.value === true} disabled={busy}
                onCheckedChange={(on) => ask({ key: row.key, value: on })} />
            )
            : open ? undefined : (
              <Button variant="outline" size="sm" type="button" disabled={busy}
                onClick={() => {
                  mutation.reset()
                  setTarget(null)
                  setDraft(Array.isArray(row.value) ? [...row.value] : row.value)
                  setEditing(row.key)
                }}>
                {t('settings.change')}
              </Button>
            )
        return (
          <div key={row.key} data-setting-row={row.key} style={{ padding: '0 0.65rem', borderTop: LINE }}>
            <ListRow
              title={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  {label}
                  {(expert || row.source !== 'default') && (
                    <Badge tone={row.source === 'default' ? 'plain' : 'accent'}>{sourceLabel(row.source)}</Badge>
                  )}
                </span>
              }
              description={t(`settings.key.${row.key}.summary`)}
              action={control}
              below={
                <>
                  {typed && !open && (
                    <div style={{ marginTop: '0.35rem', fontSize: 12, color: C.textSecondary, whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
                      overflow: 'hidden' }}>
                      {t('settings.now', { value: show(row, row.value) })}
                    </div>
                  )}
                  {open && (
                    <div style={{ marginTop: '0.45rem', display: 'grid', gap: '0.35rem' }}>
                      {row.kind === 'hours' && (
                        <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v.trim()) }} placeholder="22:00-07:00" />
                      )}
                      {(row.kind === 'text' || row.kind === 'roles') && (
                        <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v) }} multiline />
                      )}
                      <div data-confirm-control style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <Button variant="default" size="sm" type="button" aria-haspopup="dialog" disabled={busy || blocked !== null}
                          onClick={() => ask({ key: row.key, value: draft })}>
                          {busy && mine ? t('confirm.sending') : t('settings.send')}
                        </Button>
                        <Button variant="ghost" size="sm" type="button" disabled={busy}
                          onClick={() => { setEditing(null); if (mine) mutation.reset() }}>
                          {t('confirm.cancel')}
                        </Button>
                        {blocked !== null && <span style={{ color: C.textMuted, fontSize: 12 }}>{blocked}</span>}
                      </div>
                    </div>
                  )}
                  {row.source === ownSource && !open && (
                    <div style={{ marginTop: '0.35rem' }}>
                      <Button variant="text" size="inline" type="button" disabled={busy}
                        onClick={() => ask({ key: row.key, reset: true })}>
                        {t('settings.reset', { fallback: fallbackOf(row) })}
                      </Button>
                    </div>
                  )}
                  {outcomeFor([row.key])}
                </>
              }
            />
          </div>
        )
      })}
      <ConfirmWindow
        open={asking !== null && askedRow !== undefined}
        onClose={() => setAsking(null)}
        onConfirm={() => { if (asking !== null && askedRow !== undefined) save(askedRow, asking) }}
        confirmLabel={asking !== null && 'reset' in asking ? t('settings.resetDo') : t('settings.send')}
        title={asking !== null && 'reset' in asking
          ? t('settings.ask.resetTitle', { label: askedLabel })
          : asking?.title ?? t('settings.ask.title', { label: askedLabel })}
      >
        {asking === null || askedRow === undefined
          ? ''
          : 'reset' in asking
            ? t('settings.ack.reset', { label: askedLabel, scope: scopeName, fallback: fallbackOf(askedRow) })
            : asking.ack ?? t('settings.ack.set', { label: askedLabel, scope: scopeName, from: show(askedRow, askedRow.value), to: show(askedRow, asking.value) })}
      </ConfirmWindow>
      {read.data && <Gaps gaps={read.data.honesty.gaps} />}
    </Card>
  )
}

/** The two lines that set the orchestrator up in one profile, for the standard profile layout. */
export function setupLines(profile: string): string {
  const name = profile.trim() || 'default'
  return `./install.sh --profile ${name}\nhermes --profile ${name} plugins enable ${LOCAL_PLUGIN_ID}`
}

export function NotSetUpHere({ profile, chosen, onChoose }: { profile: string; chosen: boolean; onChoose: () => void }): JSX.Element {
  const t = useT()
  return (
    <div role="status" style={{ ...S.card, marginTop: '0.75rem' }}>
      <div style={S.cardHead}>{chosen ? t('notHere.chosenTitle', { profile }) : t('notHere.title', { profile })}</div>
      <div style={S.cardBody}>
        <p style={{ margin: '0 0 0.6rem' }}>{chosen ? t('notHere.chosenBody', { profile }) : t('notHere.body', { profile })}</p>
        <p style={{ margin: '0 0 0.3rem' }}>{t('notHere.install', { profile })}</p>
        <pre style={{ ...S.mono, margin: '0 0 0.6rem', whiteSpace: 'pre-wrap' }}>{setupLines(profile)}</pre>
        <p style={{ margin: '0 0 0.4rem' }}>{chosen ? t('notHere.chooseOther') : t('notHere.choose')}</p>
        <Button variant="outline" size="sm" type="button" onClick={onChoose}>{t('choice.open')}</Button>
      </div>
    </div>
  )
}

/** Which bot is the orchestrator: shown under Settings ▸ Plugins ▸ Orchestrator and in the pane's own Settings
 *  tab. Every bot is probed once, on open and on request — the shared read `/health` through that bot's own
 *  route — and the dropdown offers only the bots where the backend really answers (there is meant to be one
 *  orchestrator); the others are one quiet link away, with the two lines that set it up in them. Moving the choice
 *  from one bot to another asks in the window first, because the projects stay where they are. Choosing writes
 *  nothing to any bot: it is this app's preference (`ctx.storage`). */
export function OrchestratorChoiceCard(): JSX.Element {
  const t = useT()
  const chosen = useSyncExternalStore(orchestratorChoice.subscribe, orchestratorChoice.get)
  const [rows, setRows] = useState<Array<{ profile: string; probe: ProfileProbe | null }> | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let live = true
    setFailure(null)
    const profileRoutes = host.profileRoutes
    const requestProfile = host.requestProfile
    if (typeof profileRoutes !== 'function' || typeof requestProfile !== 'function') {
      setFailure(t('choice.noRoutes'))
      return undefined
    }
    void (async () => {
      const routes = await profileRoutes()
      const names = choosableProfiles(routes)
      if (!live) return
      setRows(names.map((profile) => ({ profile, probe: null })))
      await Promise.all(names.map(async (profile) => {
        const norm = profile.toLowerCase()
        const route = routes.find((r) => (r.profile.trim() || 'default').toLowerCase() === norm && r.mode === 'local')
          ?? routes.find((r) => (r.profile.trim() || 'default').toLowerCase() === norm)
        let probe: ProfileProbe
        try {
          probe = probeFromAnswer(await requestProfile(route ?? profile, RPC.read, { path: '/health' }, 6000))
        } catch (error) {
          probe = probeFromError(error)
        }
        if (live) setRows((current) => current?.map((row) => (row.profile === profile ? { ...row, probe } : row)) ?? null)
      }))
    })().catch((error: unknown) => {
      if (live) setFailure(error instanceof Error ? error.message : String(error))
    })
    return () => { live = false }
  }, [round])

  const lists = choiceLists(rows ?? [], chosen)
  // Inside the page the view switch decides; on Hermes' own settings page, the switch the person left the page in.
  const expert = useExpert() || pluginStorage()?.get<unknown>(VIEW_KEY, 'simple') === 'expert'
  // Switching from one orchestrator to another waits in the window: the projects stay in the first one.
  const [asking, setAsking] = useState<string | null>(null)
  const [settingUp, setSettingUp] = useState<string | null>(null)
  const noneReady = rows !== null && lists.checking === 0 && lists.ready.length === 0
  const setupOpen = settingUp !== null || noneReady
  const setupFor = lists.setup.find((r) => r.profile === settingUp) ?? (noneReady ? lists.setup[0] : undefined)

  const use = (profile: string): void => {
    orchestratorChoice.set(profile)
    // Continue where the choice leads: the tab, on Projects, with "New project" open in this bot.
    requestStartFlow(pluginStorage(), profile)
    host.navigate?.(PAGE_PATH)
  }
  const options = [
    ...lists.ready.map((r) => ({
      value: r.profile,
      label: r.profile,
      hint: r.probe === null ? t('choice.checking')
        : r.probe.state === 'ready' ? t('choice.ready', { version: r.probe.version })
          : r.probe.state === 'missing' ? t('choice.missing') : t('choice.error'),
    })),
    // Back to following the chat in focus is the expert's way out: the orchestrator is meant to be one bot.
    ...(expert && chosen !== null ? [{ value: '', label: t('choice.clear') }] : []),
  ]

  return (
    <Card
      title={t('choice.title')}
      right={<Button variant="ghost" size="xs" type="button" onClick={() => setRound((r) => r + 1)}>{t('choice.recheck')}</Button>}
    >
      <div style={S.cardBody}>
        <p style={{ margin: 0 }}>{t('choice.intro')}</p>
      </div>
      {failure !== null && <div style={S.empty}>{failure}</div>}
      <div data-orchestrator-choice style={{ padding: '0 0.65rem', borderTop: LINE }}>
        <ListRow
          title={t('choice.row')}
          description={chosen ? t('choice.currentIs', { profile: chosen }) : t('choice.none')}
          action={
            <Pick label={t('choice.title')} value={chosen ?? ''} placeholder={t('choice.placeholder')}
              disabled={failure !== null || options.length === 0} options={options}
              onChange={(v) => {
                if (v === '') { orchestratorChoice.set(null); return }
                if (chosen === null) use(v)
                else setAsking(v)
              }} />
          }
          below={
            <>
              {lists.checking > 0 && failure === null && (
                <div style={{ marginTop: '0.35rem', fontSize: 12, color: C.textMuted }}>{t('choice.checking')}</div>
              )}
              {noneReady && <div style={{ marginTop: '0.35rem', fontSize: 12, color: C.textMuted }}>{t('choice.noneReady')}</div>}
              {lists.setup.length > 0 && !noneReady && (
                <div style={{ marginTop: '0.35rem' }}>
                  <Button variant="text" size="inline" type="button" aria-expanded={setupOpen}
                    onClick={() => setSettingUp(setupOpen ? null : lists.setup[0]!.profile)}>
                    {t('choice.setupOther')}
                  </Button>
                </div>
              )}
              {setupOpen && setupFor && (
                <div data-choice-setup style={{ marginTop: '0.5rem', display: 'grid', gap: '0.35rem' }}>
                  <Pick label={t('choice.setupPick')} value={setupFor.profile} width="min(100%, 18rem)"
                    options={lists.setup.map((r) => ({ value: r.profile, label: r.profile,
                      hint: r.probe?.state === 'missing' ? t('choice.missing') : t('choice.error') }))}
                    onChange={setSettingUp} />
                  {setupFor.probe?.state === 'error' && (
                    <div style={{ color: C.textMuted, fontSize: 12 }}>{setupFor.probe.detail}</div>
                  )}
                  <div style={{ color: C.textMuted, fontSize: 12 }}>{t('choice.installIn', { profile: setupFor.profile })}</div>
                  <pre style={{ ...S.mono, margin: 0, whiteSpace: 'pre-wrap', fontSize: 12 }}>{setupLines(setupFor.profile)}</pre>
                </div>
              )}
            </>
          }
        />
      </div>
      <ConfirmWindow
        open={asking !== null}
        onClose={() => setAsking(null)}
        onConfirm={() => { if (asking !== null) use(asking) }}
        confirmLabel={t('choice.use')}
        title={t('choice.ask.title', { profile: asking ?? '' })}
      >
        {t('choice.ask.body', { from: chosen ?? '', to: asking ?? '' })}
      </ConfirmWindow>
    </Card>
  )
}
