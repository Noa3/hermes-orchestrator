/**
 * One place for every sentence this pane says, in the languages it ships.
 *
 * Why a module and not inline strings: the assignment asks for a prepared, translatable product
 * (`REQUIREMENTS.md` F8/A3), and a pane whose text lives inside 2 200 lines of JSX cannot be
 * handed to a translator or checked for completeness. So text is data here, keyed, and the pane
 * reads it through `useT()`.
 *
 * The rules this file keeps:
 *
 *   • English is the source of truth. A missing German key falls back to English and is reported by
 *     `missingKeys()`, which the test suite asserts is empty — a silently untranslated button is a bug,
 *     not a rounding error.
 *   • Placeholders are `{name}` and substituted by `t()`. No string concatenation at the call site:
 *     word order differs between languages.
 *   • Nothing here decides behaviour. Keys describe what already happened (a status the backend
 *     returned, a refusal it wrote); the pane never substitutes its own optimistic wording for the
 *     engine's (see the module header of `index.tsx`). Backend sentences that arrive as DATA
 *     (`reason`, `gaps[]`, `policy.requires[]`) are rendered verbatim and are deliberately NOT keyed.
 *   • The default locale is the user's, then English: `hermes-orchestrator.locale` in localStorage
 *     (written by the switcher), else `navigator.language`, else `en`.
 *
 * The host has no locale API a disk plugin may read (verified: `@hermes/plugin-sdk` exposes no
 * locale/i18n member, and `src/i18n` is app-internal), so the pane owns its own chooser. When the
 * host adds one, `resolveLocale()` is the single seam to change.
 */

export type Locale = 'en' | 'de'

export const LOCALES: readonly Locale[] = ['en', 'de']

/** How each language names itself — never translated, or a French user sees "German" in German. */
export const LOCALE_LABELS: Record<Locale, string> = { en: 'English', de: 'Deutsch' }

const STORAGE_KEY = 'hermes-orchestrator.locale'

type Messages = Record<string, string>

const en: Messages = {
  // ── header ──────────────────────────────────────────────────────────────────
  'pane.title': 'Hermes Visual Orchestrator',
  'pane.subtitle': 'Workflows, live state and Needs Attention over the Hermes board.',
  'pane.reload': 'Reload',
  'pane.language': 'Language',

  // ── tabs ────────────────────────────────────────────────────────────────────
  'tab.graph': 'Graph & events',
  'tab.board': 'Board & import',
  'tab.agents': 'Agents',
  'tab.sessions': 'Sessions',
  'tab.attention': 'Needs Attention ({count})',

  // ── backend / channel badges ────────────────────────────────────────────────
  'badge.backend.ok': 'backend reachable',
  'badge.backend.unreachable': 'backend unreachable',
  'badge.backend.mismatch': 'pane/backend version mismatch',
  'badge.live': 'live',
  'badge.stale': 'stale',
  'badge.pending': 'no read yet',
  'badge.plain': 'read',

  // ── graph pane ──────────────────────────────────────────────────────────────
  'graph.workflows': 'Workflows',
  'graph.graph': 'Graph',
  'graph.events': 'Live event log',
  'graph.noWorkflow': 'No workflow yet — a plan has to be created before a graph can be drawn.',
  'graph.selectWorkflow': 'Select a workflow',

  // ── node inspector ──────────────────────────────────────────────────────────
  'inspector.title': 'Node inspector',
  'inspector.noNode': 'No node selected. Click a node in the graph to see what it is doing.',
  'inspector.assignee': 'Assignee',
  'inspector.status': 'Status',
  'inspector.lease': 'Lease',
  'inspector.dependencies': 'Dependencies',
  'inspector.nextStep': 'Next step',

  // ── board pane ──────────────────────────────────────────────────────────────
  'board.title': 'Kanban board (read-only)',
  'board.importPreview': 'Import preview',
  'board.empty': 'No Kanban board is readable on this host.',

  // ── agents pane ─────────────────────────────────────────────────────────────
  'agents.title': 'Agent registry',
  'agents.count': '{count} agents',
  'agents.empty': 'No agent is configured for this orchestrator yet.',

  // ── sessions ────────────────────────────────────────────────────────────────
  'sessions.live': 'Live sessions — host session.active_list',
  'sessions.stored': 'Stored sessions — host session.list',
  'sessions.seen': 'Sessions seen in our own log',
  'sessions.rows': '{count} rows',
  'sessions.empty': 'No session has been observed yet.',

  // ── attention ───────────────────────────────────────────────────────────────
  'attention.title': 'Needs Attention',
  'attention.empty': 'Nothing needs a person right now.',
  'attention.open': 'Open',
  'attention.resolved': 'Resolved',
  'attention.reply': 'Reply',
  'attention.sendReply': 'Send reply',
  'attention.limits': 'What this list cannot say',

  // ── controls ────────────────────────────────────────────────────────────────
  'control.pause': 'Pause',
  'control.resume': 'Resume',
  'control.paused': 'paused',
  'control.running': 'running',
  'control.ack': 'I have read what this does',
  'control.cancel': 'Cancel',
  'control.noWorkflow': 'No workflow selected — pause is per workflow.',

  // ── generic states ──────────────────────────────────────────────────────────
  'state.loading': 'Loading…',
  'state.empty': 'Nothing to show.',
  'state.error': 'Read failed — {error}',
  'state.noSelection': 'Nothing selected.',
  'state.retry': 'Try again',

  // ── host state card ─────────────────────────────────────────────────────────
  'host.title': 'Host state',
  'host.viewport': 'Window',
  'host.statusbar': 'Status bar',

  // ── autonomy control ────────────────────────────────────────────────────────
  'policy.title': 'Autonomy',
  'policy.current': 'autonomy in force (re-read): {mode}',
  'policy.noWorkflow': 'no workflow selected — autonomy is per workflow',
  'policy.noChange': 'pick a mode other than the one in force; sending the same mode would only write an audit row',
  'policy.send': 'Send policy_set ({mode})',
  'policy.ack': 'I understand this changes what {plugin} may do without asking me again: from “{from}” to “{to}”. It cannot grant permissions Hermes itself withholds, and it never lets an agent raise its own autonomy.',
  'policy.mode.manual': 'Manual — ask before every step',
  'policy.mode.assisted': 'Assisted — act, then report so I can veto',
  'policy.mode.autonomous': 'Autonomous — act within the limits above',
  'policy.mode.unattended': 'Unattended — only the scheduled advisor, no edits',

  // ── create a workflow ───────────────────────────────────────────────────────
  'create.new': 'New workflow',
  'create.cancel': 'Cancel',
  'create.key': 'Key (unique, used to find the workflow again)',
  'create.title': 'Title (optional)',
  'create.graph': 'Plan as JSON — nodes and edges',
  'create.noKey': 'a key is required: it is how this workflow is found again',
  'create.send': 'Send define_workflow',
  'create.ack': 'I understand this stores a plan in this plugin’s own database. It creates no Kanban task, starts no agent and touches no repository — creating the tasks is a separate, separately confirmed step.',
  'create.invalid': 'The plan was not sent: {error}',
  'create.none': 'No workflow exists in this plugin’s own database yet. Nothing here is faked: the graph, the inspector and the validation report stay empty until a revision is stored.',
  'create.close': 'Close',

  // ── import a board ──────────────────────────────────────────────────────────
  'import.send': 'Send import_board',
  'import.ack': 'I understand this adopts the board I am looking at as a workflow of this plugin. It reads that board read-only and writes only our own rows — it creates, edits and reassigns no Kanban task, and it starts nothing.',
  'import.blocked': 'the preview has validator errors, so importing would store a plan that cannot start: fix the board or pick another one',

  // ── assign an agent ─────────────────────────────────────────────────────────
  'assign.title': 'Write · assign_agent',
  'assign.send': 'Send assign_agent',
  'assign.ack': 'I understand this records “{agent}” as the agent for node “{node}”. It writes our own row only — no Kanban task is created, nothing is started, and no permission is granted.',
  'assign.pick': 'pick a profile from the list above: the backend counts that pick as the user choice, and without it there is no evidence of a choice',
  'assign.bound': 'this node is already bound to a Kanban task; Hermes has no re-assign tool, so the assignee was fixed at creation',
  'assign.same': 'that is already this node’s assignee',
  'assign.noOptions': 'no assignee option has been read: /agents has not answered yet, or this host has no profiles',

  // ── projects ────────────────────────────────────────────────────────────────
  'project.title': 'Projects',
  'project.none': 'No project yet. A project is your filing system: it holds plans, and deleting it deletes none of them.',
  'project.new': 'New project',
  'project.name': 'Name',
  'project.goal': 'Goal (optional)',
  'project.plans': '{count} plans',
  'project.archive': 'Archive',
  'project.rename': 'Rename',
  'project.restore': 'Restore',
  'project.delete': 'Delete',
  'project.close': 'Close',
  'project.nameRequired': 'a project needs a name',
  'project.ack.create': 'I understand this opens a project in this plugin’s own database. It holds plans; it creates no Kanban task and touches no repository.',
  'project.ack.archive': 'I understand this only hides “{name}” from the list. Nothing is deleted — its {count} plans stay exactly where they are.',
  'project.ack.restore': 'I understand this puts “{name}” back into the list.',
  'project.ack.delete': 'I understand this removes the project “{name}” from this plugin’s database. Its plans are NOT deleted — they are kept and merely unlinked. No Kanban task, no file and no agent profile is touched.',
  'project.ack.rename': 'I understand this renames the project “{name}” to “{to}”. Only its name changes; its plans, their revisions and every Kanban task stay exactly as they are.',
  'project.renameSame': 'that is already the project’s name',
  'project.link': 'Link plan',
  'project.unlink': 'Unlink',
  'project.pickWorkflow': 'plan to link',
  'project.noWorkflows': 'no plan exists yet — create one in the Graph tab first, then file it here',
  'project.ack.link': 'I understand this files “{plan}” under “{project}”. It changes one link row; the plan and every Kanban task stay exactly as they are.',
  'project.ack.unlink': 'I understand this takes “{plan}” out of “{project}”. The plan itself is untouched — only the link goes.',

  // ── completing a workflow ───────────────────────────────────────────────────
  'complete.noWorkflow': 'no workflow selected — completing is per workflow',
  'complete.status': 'status (re-read): {status}',
  'complete.alreadyDone': 'this workflow already reads completed',
  'complete.send': 'Send workflow_complete',
  'complete.ack': 'I understand this marks “{name}” completed in this plugin’s own status column. Kanban stays the truth about the work: every bound card the last board read still shows unfinished is reported back as a gap, not hidden.',

  // ── errors ──────────────────────────────────────────────────────────────────
  'error.noSession': 'The host has not opened a session yet, so this read cannot run.',
  'error.rpcMissing': 'This host version does not expose the call this action needs.',
}

const de: Messages = {
  'pane.title': 'Hermes Visual Orchestrator',
  'pane.subtitle': 'Workflows, Live-Zustand und „Needs Attention" über dem Hermes-Board.',
  'pane.reload': 'Neu laden',
  'pane.language': 'Sprache',

  'tab.graph': 'Graph & Ereignisse',
  'tab.board': 'Board & Import',
  'tab.agents': 'Agenten',
  'tab.sessions': 'Sitzungen',
  'tab.attention': 'Needs Attention ({count})',

  'badge.backend.ok': 'Backend erreichbar',
  'badge.backend.unreachable': 'Backend nicht erreichbar',
  'badge.backend.mismatch': 'Pane und Backend haben verschiedene Versionen',
  'badge.live': 'live',
  'badge.stale': 'veraltet',
  'badge.pending': 'noch nicht gelesen',
  'badge.plain': 'gelesen',

  'graph.workflows': 'Workflows',
  'graph.graph': 'Graph',
  'graph.events': 'Live-Ereignisprotokoll',
  'graph.noWorkflow': 'Noch kein Workflow — ohne Plan lässt sich kein Graph zeichnen.',
  'graph.selectWorkflow': 'Workflow auswählen',

  'inspector.title': 'Knoten-Inspektor',
  'inspector.noNode': 'Kein Knoten ausgewählt. Im Graphen auf einen Knoten klicken.',
  'inspector.assignee': 'Zugewiesen an',
  'inspector.status': 'Status',
  'inspector.lease': 'Lease',
  'inspector.dependencies': 'Abhängigkeiten',
  'inspector.nextStep': 'Nächster Schritt',

  'board.title': 'Kanban-Board (nur lesend)',
  'board.importPreview': 'Import-Vorschau',
  'board.empty': 'Auf diesem Host ist kein Kanban-Board lesbar.',

  'agents.title': 'Agenten-Registry',
  'agents.count': '{count} Agenten',
  'agents.empty': 'Für diesen Orchestrator ist noch kein Agent eingerichtet.',

  'sessions.live': 'Aktive Sitzungen — Host session.active_list',
  'sessions.stored': 'Gespeicherte Sitzungen — Host session.list',
  'sessions.seen': 'Sitzungen aus unserem eigenen Protokoll',
  'sessions.rows': '{count} Zeilen',
  'sessions.empty': 'Es wurde noch keine Sitzung beobachtet.',

  'attention.title': 'Needs Attention',
  'attention.empty': 'Derzeit braucht nichts eine Person.',
  'attention.open': 'Offen',
  'attention.resolved': 'Erledigt',
  'attention.reply': 'Antworten',
  'attention.sendReply': 'Antwort senden',
  'attention.limits': 'Was diese Liste nicht aussagen kann',

  'control.pause': 'Pausieren',
  'control.resume': 'Fortsetzen',
  'control.paused': 'pausiert',
  'control.running': 'läuft',
  'control.ack': 'Ich habe gelesen, was das bewirkt',
  'control.cancel': 'Abbrechen',
  'control.noWorkflow': 'Kein Workflow gewählt — Pause gilt pro Workflow.',

  'state.loading': 'Wird geladen…',
  'state.empty': 'Nichts anzuzeigen.',
  'state.error': 'Lesen fehlgeschlagen — {error}',
  'state.noSelection': 'Nichts ausgewählt.',
  'state.retry': 'Erneut versuchen',

  'host.title': 'Host-Zustand',
  'host.viewport': 'Fenster',
  'host.statusbar': 'Statusleiste',

  'policy.title': 'Autonomie',
  'policy.current': 'geltende Autonomie (neu gelesen): {mode}',
  'policy.noWorkflow': 'kein Workflow gewählt — Autonomie gilt pro Workflow',
  'policy.noChange': 'wähle einen anderen Modus als den geltenden; denselben Modus zu senden schriebe nur eine Audit-Zeile',
  'policy.send': 'policy_set senden ({mode})',
  'policy.ack': 'Ich verstehe, dass sich damit ändert, was {plugin} ohne erneute Nachfrage tun darf: von „{from}" zu „{to}". Es erweitert keine Rechte, die Hermes selbst verweigert, und niemals darf ein Agent seine eigene Autonomie erhöhen.',
  'policy.mode.manual': 'Manual — vor jedem Schritt fragen',
  'policy.mode.assisted': 'Assisted — handeln und melden, damit ich vetoen kann',
  'policy.mode.autonomous': 'Autonomous — innerhalb der obigen Grenzen handeln',
  'policy.mode.unattended': 'Unattended — nur der geplante Advisor, keine Änderungen',

  'create.new': 'Neuer Workflow',
  'create.cancel': 'Abbrechen',
  'create.key': 'Schlüssel (eindeutig, um den Workflow wiederzufinden)',
  'create.title': 'Titel (optional)',
  'create.graph': 'Plan als JSON — Knoten und Kanten',
  'create.noKey': 'ein Schlüssel ist nötig: über ihn wird der Workflow wiedergefunden',
  'create.send': 'define_workflow senden',
  'create.ack': 'Ich verstehe, dass dies einen Plan in der Datenbank dieses Plugins ablegt. Es entsteht keine Kanban-Aufgabe, kein Agent startet und kein Repository wird berührt — Aufgaben anzulegen ist ein eigener, separat bestätigter Schritt.',
  'create.invalid': 'Der Plan wurde nicht gesendet: {error}',
  'create.none': 'In der Datenbank dieses Plugins existiert noch kein Workflow. Nichts hier ist vorgetäuscht: Graph, Inspektor und Validierungsbericht bleiben leer, bis eine Revision gespeichert ist.',
  'create.close': 'Schließen',

  'import.send': 'import_board senden',
  'import.ack': 'Ich verstehe, dass dies das Board, das ich gerade sehe, als Workflow dieses Plugins übernimmt. Es liest dieses Board nur lesend und schreibt ausschließlich eigene Zeilen — es legt keine Kanban-Aufgabe an, ändert keine und weist keine zu, und es startet nichts.',
  'import.blocked': 'die Vorschau hat Validierungsfehler; ein Import würde einen Plan speichern, der nicht starten kann: Board korrigieren oder ein anderes wählen',

  'assign.title': 'Schreiben · assign_agent',
  'assign.send': 'assign_agent senden',
  'assign.ack': 'Ich verstehe, dass dies „{agent}" als Agenten für Knoten „{node}" festhält. Es schreibt nur eine eigene Zeile — keine Kanban-Aufgabe entsteht, nichts startet und keine Berechtigung wird erteilt.',
  'assign.pick': 'wähle oben ein Profil: der Backend zählt diese Auswahl als Nutzerentscheidung, ohne sie gibt es keinen Beleg für eine Wahl',
  'assign.bound': 'dieser Knoten ist bereits an eine Kanban-Aufgabe gebunden; Hermes hat kein Re-Assign, die Zuweisung wurde beim Anlegen festgelegt',
  'assign.same': 'das ist bereits der Assignee dieses Knotens',
  'assign.noOptions': 'es wurde keine Assignee-Option gelesen: /agents hat noch nicht geantwortet oder dieser Host hat keine Profile',

  'project.title': 'Projekte',
  'project.none': 'Noch kein Projekt. Ein Projekt ist deine Ablage: es hält Pläne, und es zu löschen löscht keinen davon.',
  'project.new': 'Neues Projekt',
  'project.name': 'Name',
  'project.goal': 'Ziel (optional)',
  'project.plans': '{count} Pläne',
  'project.archive': 'Archivieren',
  'project.rename': 'Umbenennen',
  'project.restore': 'Wiederherstellen',
  'project.delete': 'Löschen',
  'project.close': 'Schließen',
  'project.nameRequired': 'ein Projekt braucht einen Namen',
  'project.ack.create': 'Ich verstehe, dass dies ein Projekt in der Datenbank dieses Plugins anlegt. Es hält Pläne; es entsteht keine Kanban-Aufgabe und kein Repository wird berührt.',
  'project.ack.archive': 'Ich verstehe, dass dies „{name}" nur aus der Liste nimmt. Nichts wird gelöscht — die {count} Pläne bleiben, wo sie sind.',
  'project.ack.restore': 'Ich verstehe, dass dies „{name}" zurück in die Liste holt.',
  'project.ack.delete': 'Ich verstehe, dass dies das Projekt „{name}" aus der Datenbank dieses Plugins entfernt. Seine Pläne werden NICHT gelöscht — sie bleiben und werden nur entkoppelt. Keine Kanban-Aufgabe, keine Datei und kein Agentenprofil wird berührt.',
  'project.ack.rename': 'Ich verstehe, dass dies das Projekt „{name}" in „{to}" umbenennt. Es ändert sich nur der Name; seine Pläne, deren Revisionen und jede Kanban-Aufgabe bleiben, wie sie sind.',
  'project.renameSame': 'das ist bereits der Name des Projekts',
  'project.link': 'Plan zuordnen',
  'project.unlink': 'Zuordnung lösen',
  'project.pickWorkflow': 'zuzuordnender Plan',
  'project.noWorkflows': 'es existiert noch kein Plan — lege zuerst einen im Graph-Tab an und ordne ihn dann hier zu',
  'project.ack.link': 'Ich verstehe, dass dies „{plan}" unter „{project}" ablegt. Es ändert eine Verknüpfungszeile; der Plan und jede Kanban-Aufgabe bleiben, wie sie sind.',
  'project.ack.unlink': 'Ich verstehe, dass dies „{plan}" aus „{project}" herausnimmt. Der Plan selbst bleibt unberührt — nur die Verknüpfung geht.',

  'complete.noWorkflow': 'kein Workflow gewählt — Abschließen gilt pro Workflow',
  'complete.status': 'Status (neu gelesen): {status}',
  'complete.alreadyDone': 'dieser Workflow liest bereits „completed"',
  'complete.send': 'workflow_complete senden',
  'complete.ack': 'Ich verstehe, dass dies „{name}" in der Statusspalte dieses Plugins als abgeschlossen markiert. Kanban bleibt die Wahrheit über die Arbeit: jede gebundene Karte, die der letzte Board-Lesestand als unfertig zeigt, wird als Lücke gemeldet und nicht versteckt.',

  'error.noSession': 'Der Host hat noch keine Sitzung geöffnet, daher kann dieses Lesen nicht laufen.',
  'error.rpcMissing': 'Diese Host-Version bietet den Aufruf für diese Aktion nicht an.',
}

const MESSAGES: Record<Locale, Messages> = { en, de }

/** Keys the given locale is missing — the test asserts these stay empty. */
export function missingKeys(locale: Locale): string[] {
  if (locale === 'en') return []
  return Object.keys(en).filter((key) => !(key in MESSAGES[locale]))
}

/** Every key this pane knows. Useful for the completeness test and for translators. */
export function messageKeys(): string[] {
  return Object.keys(en)
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/** Stored choice → the browser's preference → English. Never throws (storage can be blocked). */
export function resolveLocale(read?: (key: string) => string | null): Locale {
  try {
    const stored = read ? read(STORAGE_KEY) : globalThis.localStorage?.getItem(STORAGE_KEY) ?? null
    if (isLocale(stored)) return stored
  } catch {
    // Private mode / disabled storage: fall through to the browser's language.
  }
  const nav = typeof navigator === 'undefined' ? '' : navigator.language ?? ''
  if (nav.toLowerCase().startsWith('de')) return 'de'
  return 'en'
}

/** Persist a choice. Storage being unavailable is not worth failing a UI action over. */
export function storeLocale(locale: Locale, write?: (key: string, value: string) => void): void {
  try {
    if (write) write(STORAGE_KEY, locale)
    else globalThis.localStorage?.setItem(STORAGE_KEY, locale)
  } catch {
    // The pane keeps the in-memory choice for this session; nothing else breaks.
  }
}

/**
 * Translate one key. `vars` fills `{placeholders}`.
 *
 * A key that exists in neither language returns the key itself: a visible, greppable
 * `tab.board`-looking string in the UI is a better failure than a blank button.
 */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const table = MESSAGES[locale] ?? en
  const template = table[key] ?? en[key] ?? key
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

export type Translate = (key: string, vars?: Record<string, string | number>) => string

/** A bound translator for one locale — what the hook returns and what pure helpers take. */
export function translator(locale: Locale): Translate {
  return (key, vars) => translate(locale, key, vars)
}

// ── the live choice ───────────────────────────────────────────────────────────
// One module-level atom rather than a prop drilled through every card: the pane has two columns and
// a dozen nested components, and a language that only half the tree follows is worse than no
// switcher. `useLocale()` subscribes; `setLocale()` is the only writer and it persists.

let current: Locale = resolveLocale()
const listeners = new Set<() => void>()

export function getLocale(): Locale {
  return current
}

export function setLocale(next: Locale): void {
  if (!isLocale(next) || next === current) return
  current = next
  storeLocale(next)
  for (const listener of listeners) listener()
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
