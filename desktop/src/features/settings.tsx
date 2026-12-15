/** Settings: the settings pane, diagnostics, and the orchestrator choice.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { Button, Checkbox, host } from '@hermes/plugin-sdk'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { type JSX } from 'react/jsx-runtime'
import { choosableProfiles, probeFromAnswer, probeFromError, type ProfileProbe, requestStartFlow } from '../orchestrator'
import { sameSetting, toggleAgent, type SettingValue } from '../studio'
import { C } from '../theme'
import { RPC, orchestratorChoice, type Api, type SettingRow, pluginStorage } from '../api'
import { Badge, Card, ConfirmControl, Field, Gaps, LINE, MutationOutcomeView, ReadState, S } from '../components/kit'
import { LOCAL_PLUGIN_ID, PAGE_PATH, VERB } from '../constants'
import { useMutation, useResource, useT } from '../hooks/pane'

/** The orchestrator's settings, scoped globally or to one project.
 *
 *  Every row shows the value in force *and where it came from* (built-in default, global value, or this
 *  project only), because "why does this project start tasks on its own?" must be answerable from the
 *  screen. Editing is the same discipline as every other write: one armed row at a time, a sentence that
 *  names both ends of the change, a literal `true`, and the stored value re-read afterwards rather than
 *  painted from the selection — the server validates against its declared spec and may refuse.
 */
/** Settings ▸ Diagnostics: a redacted support bundle as a file, and the last problems in plain sight. A read. */
export function DiagnosticsCard({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [read, reload] = useResource(() => api.diagnostics(), [])
  const [saved, setSaved] = useState<string | null>(null)
  // A copy of the database on request: a confirmed click, then the card reads its backups again.
  const [backingUp, setBackingUp] = useState(false)
  const [backupAck, setBackupAck] = useState(false)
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
          onClick={() => { setBackingUp(!backingUp); setBackupAck(false); backup.reset() }}>{t('backup.button')}</Button>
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
                ? <MutationOutcomeView outcome={backup.outcome} onDismiss={() => { backup.reset(); setBackingUp(false); setBackupAck(false) }} />
                : (
                  <ConfirmControl ack={backupAck} onAck={setBackupAck} disabled={null} busy={backup.outcome.phase === 'running'}
                    buttonLabel={t('send.verb', { verb: VERB.backupNow })}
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

export function SettingsPane({ api }: { api: Api }): JSX.Element {
  const t = useT()
  const [scope, setScope] = useState<string | null>(null)
  const [projects] = useResource(() => api.projects(), [])
  const [read, reload] = useResource(() => api.settings({ projectId: scope }), [scope], [scope])
  const mutation = useMutation()
  const [editing, setEditing] = useState<{ key: string; reset: boolean } | null>(null)
  const [draft, setDraft] = useState<SettingValue>('')
  const [ack, setAck] = useState(false)
  // The bots Hermes has, for the allowed-agents choice (the same read as the Agents tab).
  const [agentsRead] = useResource(() => api.agents(), [])
  const agentNames = (agentsRead.data?.agents ?? []).map((a) => a.name)

  useEffect(() => {
    setEditing(null)
    setAck(false)
    mutation.reset()
  }, [scope])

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
  const busy = mutation.outcome.phase === 'running'

  return (
    <Card title={t('settings.title')} right={<Badge tone="plain">{scopeName}</Badge>}>
      <div style={S.cardBody}>{t('settings.intro')}</div>
      <div style={S.cardBody}>
        <label style={S.version}>
          {t('settings.scope.label')}{' '}
          <select className="desktop-input-chrome"
            aria-label={t('settings.scope.label')}
            style={S.select}
            value={scope ?? ''}
            disabled={busy}
            onChange={(e) => setScope(e.target.value === '' ? null : e.target.value)}
          >
            <option value="">{t('settings.scope.global')}</option>
            {projectRows.map((p) => (
              <option key={p.project_id} value={p.project_id}>{t('settings.scope.project', { name: p.name })}</option>
            ))}
          </select>
        </label>
      </div>
      {read.data === null && <ReadState read={read} label={t('settings.title')} />}
      {read.data?.settings.map((row) => {
        const label = t(`settings.key.${row.key}.label`)
        const armed = editing?.key === row.key
        const fallback = scope === null ? row.default : undefined
        const tooLong = (row.kind === 'text' || row.kind === 'roles') && typeof draft === 'string' && draft.length > row.max_len
        return (
          <div key={row.key} style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <strong>{label}</strong>
              <Badge tone={row.source === 'default' ? 'plain' : 'accent'}>
                {t('settings.current', { value: show(row, row.value), source: sourceLabel(row.source) })}
              </Badge>
              <Button variant="outline" size="sm"
                type="button"
                disabled={busy}
                onClick={() => {
                  mutation.reset()
                  setAck(false)
                  setDraft(Array.isArray(row.value) ? [...row.value] : row.value)
                  setEditing({ key: row.key, reset: false })
                }}
              >
                {t('settings.change')}
              </Button>
              {row.source === ownSource && (
                <Button variant="outline" size="sm"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    mutation.reset()
                    setAck(false)
                    setEditing({ key: row.key, reset: true })
                  }}
                >
                  {t('settings.reset', { fallback: fallback === undefined ? t('settings.source.global') : show(row, fallback) })}
                </Button>
              )}
            </div>
            <div style={{ opacity: 0.8, marginTop: '0.25rem' }}>{t(`settings.key.${row.key}.summary`)}</div>

            {armed && (
              <div style={{ marginTop: '0.4rem' }}>
                {mutation.outcome.phase === 'settled' ? (
                  <MutationOutcomeView outcome={mutation.outcome} onDismiss={() => { mutation.reset(); setEditing(null) }} />
                ) : (
                  <>
                    {!editing.reset && row.kind === 'choice' && (
                      <select className="desktop-input-chrome" aria-label={label} style={S.select} value={String(draft)} disabled={busy}
                        onChange={(e) => { setDraft(e.target.value); setAck(false) }}>
                        {row.choices.map((c) => <option key={c} value={c}>{t(`settings.choice.${c}`)}</option>)}
                      </select>
                    )}
                    {!editing.reset && row.kind === 'bool' && (
                      <select className="desktop-input-chrome" aria-label={label} style={S.select} value={draft ? 'on' : 'off'} disabled={busy}
                        onChange={(e) => { setDraft(e.target.value === 'on'); setAck(false) }}>
                        <option value="on">{t('settings.on')}</option>
                        <option value="off">{t('settings.off')}</option>
                      </select>
                    )}
                    {!editing.reset && row.kind === 'agents' && Array.isArray(draft) && (
                      <div role="group" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', margin: '0.3rem 0' }}>
                        <div style={{ color: C.textMuted, fontSize: 12 }}>{t('settings.agents.hint')}</div>
                        {[...agentNames, ...draft.filter((n) => !agentNames.includes(n))].map((name) => (
                          <label key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Checkbox checked={draft.includes(name)} disabled={busy} aria-label={t('settings.agents.one', { name })}
                              onCheckedChange={(next) => { setDraft(toggleAgent(draft, name, next === true, agentNames)); setAck(false) }} />
                            <span style={S.mono}>{name}</span>
                            {!agentNames.includes(name) && <span style={{ color: C.textMuted, fontSize: 12 }}>{t('settings.agents.unknown')}</span>}
                          </label>
                        ))}
                        {agentNames.length === 0 && draft.length === 0 && (
                          <div style={{ color: C.textMuted }}>{t('settings.agents.noneRead')}</div>
                        )}
                      </div>
                    )}
                    {!editing.reset && row.kind === 'hours' && (
                      <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v.trim()); setAck(false) }}
                        placeholder="22:00-07:00" />
                    )}
                    {!editing.reset && (row.kind === 'text' || row.kind === 'roles') && (
                      <Field label={label} value={String(draft)} onChange={(v) => { setDraft(v); setAck(false) }} multiline
                        placeholder={row.kind === 'roles' ? t('settings.rolesPlaceholder') : undefined} />
                    )}
                    <ConfirmControl
                      ack={ack}
                      onAck={setAck}
                      busy={busy}
                      disabled={
                        editing.reset
                          ? null
                          : tooLong
                            ? t('settings.tooLong', { max: row.max_len })
                            : sameSetting(draft, row.value)
                              ? t('settings.unchanged')
                              : null
                      }
                      buttonLabel={t('settings.send')}
                      onClick={() => {
                        const target = editing
                        void mutation
                          .run(
                            () => api.mutate.setSetting(target.reset
                              ? { key: row.key, projectId: scope, reset: true }
                              : { key: row.key, projectId: scope, value: draft }),
                            `${VERB.settingsSet} ${row.key}`,
                          )
                          .then(() => {
                            setAck(false)
                            reload()
                          })
                      }}
                    >
                      {editing.reset
                        ? t('settings.ack.reset', {
                          label,
                          scope: scopeName,
                          fallback: fallback === undefined ? t('settings.source.global') : show(row, fallback),
                        })
                        : t('settings.ack.set', { label, scope: scopeName, from: show(row, row.value), to: show(row, draft) })}
                    </ConfirmControl>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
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
 *  route — so a person can only pick a bot where the backend really answers, and sees what to do where it does
 *  not. Choosing writes nothing to any bot: it is this app's preference (`ctx.storage`). */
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

  const isChosen = (profile: string): boolean => (chosen ?? '').toLowerCase() === profile.toLowerCase()

  return (
    <Card
      title={t('choice.title')}
      right={<Button variant="ghost" size="xs" type="button" onClick={() => setRound((r) => r + 1)}>{t('choice.recheck')}</Button>}
    >
      <div style={S.cardBody}>
        <p style={{ margin: '0 0 0.5rem' }}>{t('choice.intro')}</p>
        <p style={{ margin: 0, color: C.textMuted }}>
          {chosen ? t('choice.currentIs', { profile: chosen }) : t('choice.none')}
        </p>
      </div>
      {failure !== null && <div style={S.empty}>{failure}</div>}
      {rows === null && failure === null && <div style={S.empty}>{t('choice.checking')}</div>}
      {rows?.map(({ profile, probe }) => {
        const ready = probe?.state === 'ready'
        return (
          <div key={profile} style={{ ...S.cardBody, borderTop: LINE }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
              <strong>{profile}</strong>
              {isChosen(profile) && <Badge tone="accent">{t('choice.current')}</Badge>}
              <Badge tone={probe === null ? 'plain' : ready ? 'live' : probe.state === 'missing' ? 'stale' : 'error'}>
                {probe === null
                  ? t('choice.checking')
                  : probe.state === 'ready'
                    ? t('choice.ready', { version: probe.version })
                    : probe.state === 'missing' ? t('choice.missing') : t('choice.error')}
              </Badge>
              <span style={{ flex: 1 }} />
              {!isChosen(profile) && (
                <Button variant={ready ? 'default' : 'outline'} size="sm" type="button" disabled={!ready}
                  title={ready ? undefined : t('choice.needsBackend')}
                  onClick={() => {
                    orchestratorChoice.set(profile)
                    // Continue where the choice leads: the tab, on Projects, with "New project" open in this bot.
                    requestStartFlow(pluginStorage(), profile)
                    host.navigate?.(PAGE_PATH)
                  }}>
                  {t('choice.use')}
                </Button>
              )}
            </div>
            {probe?.state === 'missing' && (
              <div style={{ marginTop: '0.4rem' }}>
                <div style={{ color: C.textMuted, fontSize: 12 }}>{t('choice.installIn', { profile })}</div>
                <pre style={{ ...S.mono, margin: '0.25rem 0 0', whiteSpace: 'pre-wrap' }}>{setupLines(profile)}</pre>
              </div>
            )}
            {probe?.state === 'error' && (
              <div style={{ marginTop: '0.3rem', color: C.textMuted, fontSize: 12 }}>{probe.detail}</div>
            )}
          </div>
        )
      })}
      {chosen !== null && (
        <div style={{ ...S.cardBody, borderTop: LINE }}>
          <Button variant="outline" size="sm" type="button" onClick={() => orchestratorChoice.set(null)}>
            {t('choice.clear')}
          </Button>
        </div>
      )}
    </Card>
  )
}
