/**
 * One place for every sentence this pane says, in the languages it ships — as a bundle for Hermes
 * Desktop, not as a control of our own.
 *
 * The pane follows the language the user chose for Hermes Desktop. It does that the way the host
 * intends: this module produces the locale bundles, `register(ctx)` hands them over once via
 * `ctx.i18n.register(...)`, and every component translates through `usePluginI18n(id)`, which resolves
 * against the app's ACTIVE locale and re-renders when the user switches language in Settings. There is
 * therefore no language selector in this pane and no stored preference: two places to choose a language
 * is one place too many.
 *
 * The rules this file keeps:
 *
 *   • English is the source of truth, and it is the fallback the HOST applies too (then the raw key).
 *     `missingKeys()` is asserted empty by the test suite — a silently untranslated button is a bug.
 *   • Placeholders are `{name}` and substituted by `interpolate()`, our own function, because the host's
 *     translator only formats positional `{0}` arguments for function-valued entries. No string
 *     concatenation at the call site: word order differs between languages.
 *   • Nothing here decides behaviour. Keys describe what already happened (a status the backend
 *     returned, a refusal it wrote); the pane never substitutes its own optimistic wording for the
 *     engine's. Backend sentences that arrive as DATA (`reason`, `gaps[]`, `policy.requires[]`) are
 *     rendered verbatim and are deliberately NOT keyed.
 *
 * Verified host surface (not assumed):
 *   apps/desktop/src/i18n/plugin-i18n.ts:43-52  PluginMessages / PluginLocaleBundles (flat dotted keys)
 *   apps/desktop/src/i18n/plugin-i18n.ts:65-84  PluginI18n.register / .t / .onLocaleChange
 *   apps/desktop/src/i18n/plugin-i18n.ts:190-207  usePluginI18n(pluginId) — reactive, app-locale
 *   apps/desktop/src/sdk/index.ts:1415, 1700-1730  the `ctx.i18n` door and its exports
 */

export type Locale = 'en' | 'de'

type Messages = Record<string, string>


const en: Messages = {
  // ── header ──────────────────────────────────────────────────────────────────
  'pane.title': 'Hermes Visual Orchestrator',
  'pane.subtitle': 'Workflows, live state and Needs Attention over the Hermes board.',
  'pane.reload': 'Reload',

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
  'project.goal': 'What should be built? (a sentence or two is enough; the planner reads it)',
  'project.ack.createAndPlan': 'I understand this opens a project in this plugin’s own database and — because “Plan automatically” is on in Settings — immediately starts a Hermes agent session that plans it on my configured model, which may cost tokens.',
  'skew.backendBehind': 'Updated, but not active yet: this pane is v{pane}, while the gateway still runs backend v{backend}. Restart the gateway (`hermes gateway restart`) and reload this tab; until then, anything newer than v{backend} — settings, planning, project progress — is unavailable or shown as unknown.',
  'skew.paneBehind': 'This pane (v{pane}) is older than the backend the gateway runs (v{backend}). Reload this tab so the app picks up the installed pane.',
  'progress.unknown': 'Progress unknown: the backend running in the gateway does not report it yet (see the notice above).',
  'control.pauseNoWorkflow': 'pause: no workflow selected',
  'control.statusReread': 'workflow status (re-read): {status}',
  'confirm.sending': 'sending…',
  'confirm.tickFirst': 'tick the line above first',
  'log.pause': 'Pause',
  'log.resume': 'Resume',
  'status.readFailed': 'Status read failed — {error}',
  'progress.none': 'No plan yet — use “Plan & build”, or create one in the Graph tab and link it here.',
  'progress.aria': 'Project progress {percent} %',
  'progress.line': '{done} of {planned} tasks done · {active} running · {waiting} queued · {stuck} need attention · {notStarted} not started',
  'agent.failed': 'Planning agent: the hand-over failed — {detail}',
  'agent.working': 'Planning agent is working (session {session})',
  'agent.waiting': 'Planning agent is waiting for you (session {session})',
  'agent.idle': 'Planning agent finished its turn — read what it said (session {session})',
  'agent.closed': 'Planning session {session} is not live (closed, or the gateway restarted); its conversation is still stored',
  'agent.open': 'Open session',
  'agent.openFailed': 'Could not open the session: {error}',
  'project.showPlan': 'Show plan: {title} ({done}/{planned})',
  'plan.button': 'Plan & build',
  'plan.send': 'Send project_plan_start',
  'plan.running': 'Handing the brief to a new agent session…',
  'plan.ack': 'I understand this opens a new Hermes agent session in this profile and sends it the brief for “{name}”. It runs on my configured model and may cost tokens. The agent plans with the orchestrator tools; whether it may also start tasks or repair problems on its own is decided by the project’s autonomy (Settings tab), and the policy enforces it.',
  'plan.ok': 'The brief went to session {session}. The agent is planning now: its plan appears under this project and in the Graph tab, and its questions appear in that session.',
  'plan.failed': 'Planning did not start (step: {stage}): {error}',
  'plan.needsGoal': 'add a description first: the planner needs to know what to build',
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
  'project.ack.delete': 'I understand this removes the project “{name}” from this plugin’s database, together with its project-only settings and its planning records. Its plans are NOT deleted — they are kept and merely unlinked. No Kanban task, no file, no Hermes session and no agent profile is touched.',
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

  // ── read states, call outcomes, option labels ───────────────────────────────
  'read.reading': '{label}: reading…',
  'read.failed': '{label}: read failed — {error}',
  'readState.workflowDetail': 'Workflow detail',
  'readState.agentRegistry': 'Agent registry',
  'readState.board': 'Board',
  'readState.inspector': 'Inspector',
  'readState.attention': 'Attention list',
  'gaps.title': 'What this read cannot say',
  'gaps.more': '… {count} more',
  'gaps.none': 'No gaps reported by this read.',
  'call.theRequest': 'The request',
  'call.sent': '{label}: sent, waiting for the answer…',
  'call.notSatisfied': 'This call did not satisfy:',
  'call.notCreated': 'Not created:',
  'call.written': 'written',
  'call.refused': 'refused',
  'call.modePolicy': '{action} · mode says {verdict} — {reason}',
  'call.allowed': 'allowed',
  'call.notAllowed': 'not allowed',
  'agents.runElsewherePresent': 'interface present (behaviour unmeasured)',
  'badge.readAt': 'read {at}',
  'graph.selectHead': 'Select a workflow above to read its head revision.',
  'agents.noneRead': 'No agent could be read. The gaps below are the whole answer.',
  'board.returned': '{returned} of {total}',
  'board.noTasks': 'no tasks',
  'board.noRows': 'No task rows in this board. Task bodies and results are never read by this plugin, so they cannot appear here.',
  'board.readAt': 'read {at}',
  'board.reread': 'Re-read board',
  'graph.noBoundTasks': 'no bound tasks',
  'graph.boardUnknown': 'board unknown (see gaps)',
  'graph.notReadable': 'Graph not readable: {error}',
  'graph.noNodes': 'This revision has no nodes.',
  'inspector.selectWorkflow': 'Select a workflow to inspect its nodes.',
  'option.current': 'current',
  'option.select': 'select…',
  'option.noAssignee': 'no assignee option available',
  'option.selectAssignee': 'select an assignee…',
  'option.noReviewer': 'no reviewer option available',
  'option.leaveOwner': '— leave the current owner —',
  'option.noBoundParent': 'no bound parent task in this revision',
  'option.selectParent': 'select a parent…',
  'host.callFailed': 'Host call did not complete (gateway socket: {gateway}).',
  'host.noStoredSessions': 'Host returned no stored sessions.',
  'sessions.logFailed': 'Session log read failed — {error}',
  'sessions.noneLive': 'No live sessions in this gateway process (gateway socket: {gateway}).',
  'sessions.notIdle': '{count} not idle',
  'sessions.push': 'push: sessions.changed ×{count}',
  'sessions.rereadHost': 'Re-read host sessions',
  'sessions.rereadLog': 'Re-read log',
  'inspector.reread': 'Re-read inspector',
  'graph.rereadRevision': 'Re-read revision',
  'agents.rereadRegistry': 'Re-read registry',
  'attention.reread': 'Re-read',
  'attention.totals': 'open {open} · resolved {resolved} · dismissed {dismissed}',
  'attention.readUnknown': 'board read time unknown',
  'attention.none': 'No attention items for {workflow} in this read. That is the backend’s answer, not an empty default: the table was queried and nothing matched.',
  'attention.noneFiltered': 'No {filter} attention items for {workflow} in this read. That is the backend’s answer, not an empty default: the table was queried and nothing matched.',
  'attention.anyWorkflow': 'any workflow',

  // ── settings tab ────────────────────────────────────────────────────────────
  'tab.settings': 'Settings',
  'settings.title': 'Orchestrator settings',
  'settings.intro': 'These decide what the orchestrator may do on its own. They apply to orchestrator projects only — normal Hermes chats, your Hermes configuration and other plugins are not touched. The interface language follows Hermes Desktop.',
  'settings.scope.label': 'Applies to',
  'settings.scope.global': 'All projects (global default)',
  'settings.scope.project': 'Project: {name}',
  'settings.source.default': 'built-in default',
  'settings.source.global': 'global value',
  'settings.source.project': 'this project only',
  'settings.current': 'now: {value} · {source}',
  'settings.on': 'on',
  'settings.off': 'off',
  'settings.empty': '(empty)',
  'settings.change': 'Change',
  'settings.reset': 'Reset to {fallback}',
  'settings.send': 'Send settings_set',
  'settings.unchanged': 'that is already the value in force',
  'settings.tooLong': 'limited to {max} characters',
  'settings.ack.set': 'I understand this changes “{label}” for {scope} from “{from}” to “{to}”. It changes what the orchestrator may do without asking me again in orchestrator projects only.',
  'settings.ack.reset': 'I understand this removes the stored “{label}” for {scope}; it then falls back to {fallback}.',
  'settings.key.default_autonomy.label': 'Autonomy for new plans',
  'settings.key.default_autonomy.summary': 'Manual: the agent draws the plan, starting tasks needs your click. Assisted: it may start tasks and reports so you can veto. Autonomous: it acts within the policy limits.',
  'settings.key.auto_plan_on_create.label': 'Plan automatically when a project is created',
  'settings.key.auto_plan_on_create.summary': 'Starts the planning agent as soon as a project with a description exists. Off by default, because it starts a Hermes agent session on your configured model, which may cost tokens.',
  'settings.key.planner_instructions.label': 'Extra instructions for the planner',
  'settings.key.planner_instructions.summary': 'Appended to every planning brief: conventions, tools to prefer, what to avoid. It is guidance for the planner, never an override of the safety rules.',
  'settings.choice.manual': 'Manual',
  'settings.choice.assisted': 'Assisted',
  'settings.choice.autonomous': 'Autonomous',

  // ── errors ──────────────────────────────────────────────────────────────────
  'error.noSession': 'The host has not opened a session yet, so this read cannot run.',
  'error.rpcMissing': 'This host version does not expose the call this action needs.',
}

const de: Messages = {
  'pane.title': 'Hermes Visual Orchestrator',
  'pane.subtitle': 'Workflows, Live-Zustand und „Needs Attention" über dem Hermes-Board.',
  'pane.reload': 'Neu laden',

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
  'project.goal': 'Was soll gebaut werden? (ein, zwei Sätze genügen; der Planer liest das)',
  'project.ack.createAndPlan': 'Ich verstehe, dass dies ein Projekt in der Datenbank dieses Plugins anlegt und — weil „Automatisch planen" in den Einstellungen an ist — sofort eine Hermes-Agentensitzung startet, die es mit meinem Modell plant, was Tokens kosten kann.',
  'skew.backendBehind': 'Aktualisiert, aber noch nicht aktiv: dieses Pane ist v{pane}, das Gateway führt noch Backend v{backend} aus. Gateway neu starten (`hermes gateway restart`) und diesen Tab neu laden; bis dahin ist alles, was neuer als v{backend} ist — Einstellungen, Planung, Projektfortschritt — nicht verfügbar oder wird als unbekannt angezeigt.',
  'skew.paneBehind': 'Dieses Pane (v{pane}) ist älter als das Backend im Gateway (v{backend}). Diesen Tab neu laden, damit die App das installierte Pane übernimmt.',
  'progress.unknown': 'Fortschritt unbekannt: das Backend im Gateway meldet ihn noch nicht (siehe Hinweis oben).',
  'control.pauseNoWorkflow': 'Pause: kein Workflow ausgewählt',
  'control.statusReread': 'Workflow-Status (neu gelesen): {status}',
  'confirm.sending': 'wird gesendet…',
  'confirm.tickFirst': 'erst die Zeile oben abhaken',
  'log.pause': 'Anhalten',
  'log.resume': 'Fortsetzen',
  'status.readFailed': 'Status konnte nicht gelesen werden — {error}',
  'progress.none': 'Noch kein Plan — „Planen & bauen“ nutzen oder im Graph-Tab einen anlegen und hier zuordnen.',
  'progress.aria': 'Projektfortschritt {percent} %',
  'progress.line': '{done} von {planned} Aufgaben erledigt · {active} laufen · {waiting} in der Warteschlange · {stuck} brauchen Aufmerksamkeit · {notStarted} nicht begonnen',
  'agent.failed': 'Planungs-Agent: Übergabe fehlgeschlagen — {detail}',
  'agent.working': 'Planungs-Agent arbeitet (Sitzung {session})',
  'agent.waiting': 'Planungs-Agent wartet auf dich (Sitzung {session})',
  'agent.idle': 'Planungs-Agent ist mit seinem Schritt fertig — lies seine Antwort (Sitzung {session})',
  'agent.closed': 'Planungssitzung {session} ist nicht live (geschlossen oder Gateway neu gestartet); das Gespräch ist weiterhin gespeichert',
  'agent.open': 'Sitzung öffnen',
  'agent.openFailed': 'Sitzung konnte nicht geöffnet werden: {error}',
  'project.showPlan': 'Plan zeigen: {title} ({done}/{planned})',
  'plan.button': 'Planen & bauen',
  'plan.send': 'project_plan_start senden',
  'plan.running': 'Briefing geht an eine neue Agentensitzung…',
  'plan.ack': 'Ich verstehe, dass dies eine neue Hermes-Agentensitzung in diesem Profil öffnet und ihr das Briefing für „{name}" schickt. Sie läuft mit meinem Modell und kann Tokens kosten. Der Agent plant mit den Orchestrator-Werkzeugen; ob er auch Aufgaben starten oder Probleme selbst lösen darf, entscheidet die Autonomie des Projekts (Einstellungen), und die Policy setzt das durch.',
  'plan.ok': 'Das Briefing ging an Sitzung {session}. Der Agent plant jetzt: sein Plan erscheint unter diesem Projekt und im Graph-Tab, seine Rückfragen erscheinen in dieser Sitzung.',
  'plan.failed': 'Die Planung ist nicht gestartet (Schritt: {stage}): {error}',
  'plan.needsGoal': 'erst eine Beschreibung ergänzen: der Planer muss wissen, was gebaut werden soll',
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
  'project.ack.delete': 'Ich verstehe, dass dies das Projekt „{name}" aus der Datenbank dieses Plugins entfernt, zusammen mit seinen projektbezogenen Einstellungen und Planungsprotokollen. Seine Pläne werden NICHT gelöscht — sie bleiben und werden nur entkoppelt. Keine Kanban-Aufgabe, keine Datei, keine Hermes-Sitzung und kein Agentenprofil wird berührt.',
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

  'read.reading': '{label}: wird gelesen…',
  'read.failed': '{label}: Lesen fehlgeschlagen — {error}',
  'readState.workflowDetail': 'Workflow-Details',
  'readState.agentRegistry': 'Agenten-Registry',
  'readState.board': 'Board',
  'readState.inspector': 'Inspektor',
  'readState.attention': 'Aufmerksamkeitsliste',
  'gaps.title': 'Was dieser Lesevorgang nicht sagen kann',
  'gaps.more': '… {count} weitere',
  'gaps.none': 'Keine Lücken von diesem Lesevorgang gemeldet.',
  'call.theRequest': 'Die Anfrage',
  'call.sent': '{label}: gesendet, warte auf Antwort…',
  'call.notSatisfied': 'Dieser Aufruf erfüllt nicht:',
  'call.notCreated': 'Nicht angelegt:',
  'call.written': 'geschrieben',
  'call.refused': 'abgelehnt',
  'call.modePolicy': '{action} · Modus sagt {verdict} — {reason}',
  'call.allowed': 'erlaubt',
  'call.notAllowed': 'nicht erlaubt',
  'agents.runElsewherePresent': 'Schnittstelle vorhanden (Verhalten nicht gemessen)',
  'badge.readAt': 'gelesen {at}',
  'graph.selectHead': 'Wähle oben einen Workflow, um dessen Kopf-Revision zu lesen.',
  'agents.noneRead': 'Kein Agent konnte gelesen werden. Die Lücken unten sind die ganze Antwort.',
  'board.returned': '{returned} von {total}',
  'board.noTasks': 'keine Aufgaben',
  'board.noRows': 'Keine Aufgabenzeilen in diesem Board. Aufgabentexte und Ergebnisse werden von diesem Plugin nie gelesen und können daher hier nicht erscheinen.',
  'board.readAt': 'gelesen {at}',
  'board.reread': 'Board neu lesen',
  'graph.noBoundTasks': 'keine gebundenen Aufgaben',
  'graph.boardUnknown': 'Board unbekannt (siehe Lücken)',
  'graph.notReadable': 'Graph nicht lesbar: {error}',
  'graph.noNodes': 'Diese Revision hat keine Knoten.',
  'inspector.selectWorkflow': 'Wähle einen Workflow, um seine Knoten zu untersuchen.',
  'option.current': 'aktuell',
  'option.select': 'auswählen…',
  'option.noAssignee': 'keine Assignee-Option verfügbar',
  'option.selectAssignee': 'Assignee auswählen…',
  'option.noReviewer': 'keine Reviewer-Option verfügbar',
  'option.leaveOwner': '— aktuellen Eigentümer behalten —',
  'option.noBoundParent': 'keine gebundene Elternaufgabe in dieser Revision',
  'option.selectParent': 'Elternaufgabe auswählen…',
  'host.callFailed': 'Host-Aufruf nicht abgeschlossen (Gateway-Socket: {gateway}).',
  'host.noStoredSessions': 'Der Host hat keine gespeicherten Sitzungen geliefert.',
  'sessions.logFailed': 'Sitzungsprotokoll-Lesen fehlgeschlagen — {error}',
  'sessions.noneLive': 'Keine laufenden Sitzungen in diesem Gateway-Prozess (Gateway-Socket: {gateway}).',
  'sessions.notIdle': '{count} nicht im Leerlauf',
  'sessions.push': 'Push: sessions.changed ×{count}',
  'sessions.rereadHost': 'Host-Sitzungen neu lesen',
  'sessions.rereadLog': 'Protokoll neu lesen',
  'inspector.reread': 'Inspektor neu lesen',
  'graph.rereadRevision': 'Revision neu lesen',
  'agents.rereadRegistry': 'Registry neu lesen',
  'attention.reread': 'Neu lesen',
  'attention.totals': 'offen {open} · erledigt {resolved} · verworfen {dismissed}',
  'attention.readUnknown': 'Lesezeitpunkt des Boards unbekannt',
  'attention.none': 'Keine Aufmerksamkeits-Einträge für {workflow} in diesem Lesevorgang. Das ist die Antwort des Backends, kein leerer Standardwert: die Tabelle wurde abgefragt und nichts passte.',
  'attention.noneFiltered': 'Keine {filter} Aufmerksamkeits-Einträge für {workflow} in diesem Lesevorgang. Das ist die Antwort des Backends, kein leerer Standardwert: die Tabelle wurde abgefragt und nichts passte.',
  'attention.anyWorkflow': 'jeden Workflow',

  'tab.settings': 'Einstellungen',
  'settings.title': 'Orchestrator-Einstellungen',
  'settings.intro': 'Hier legst du fest, was der Orchestrator selbstständig tun darf. Die Einstellungen gelten nur für Orchestrator-Projekte — normale Hermes-Chats, deine Hermes-Konfiguration und andere Plugins bleiben unberührt. Die Sprache folgt Hermes Desktop.',
  'settings.scope.label': 'Gilt für',
  'settings.scope.global': 'Alle Projekte (globaler Standard)',
  'settings.scope.project': 'Projekt: {name}',
  'settings.source.default': 'eingebauter Standard',
  'settings.source.global': 'globaler Wert',
  'settings.source.project': 'nur dieses Projekt',
  'settings.current': 'jetzt: {value} · {source}',
  'settings.on': 'an',
  'settings.off': 'aus',
  'settings.empty': '(leer)',
  'settings.change': 'Ändern',
  'settings.reset': 'Zurücksetzen auf {fallback}',
  'settings.send': 'settings_set senden',
  'settings.unchanged': 'das ist bereits der geltende Wert',
  'settings.tooLong': 'höchstens {max} Zeichen',
  'settings.ack.set': 'Ich verstehe, dass dies „{label}" für {scope} von „{from}" auf „{to}" ändert. Es ändert, was der Orchestrator ohne erneute Nachfrage tun darf — nur in Orchestrator-Projekten.',
  'settings.ack.reset': 'Ich verstehe, dass dies den gespeicherten Wert „{label}" für {scope} entfernt; danach gilt {fallback}.',
  'settings.key.default_autonomy.label': 'Autonomie für neue Pläne',
  'settings.key.default_autonomy.summary': 'Manual: der Agent zeichnet den Plan, Aufgaben starten braucht deinen Klick. Assisted: er darf Aufgaben starten und meldet es, damit du widersprechen kannst. Autonomous: er handelt innerhalb der Policy-Grenzen.',
  'settings.key.auto_plan_on_create.label': 'Automatisch planen, wenn ein Projekt angelegt wird',
  'settings.key.auto_plan_on_create.summary': 'Startet den Planungs-Agenten, sobald ein Projekt mit Beschreibung existiert. Standardmäßig aus, weil dabei eine Hermes-Agentensitzung mit deinem Modell startet, was Tokens kosten kann.',
  'settings.key.planner_instructions.label': 'Zusätzliche Anweisungen für den Planer',
  'settings.key.planner_instructions.summary': 'Wird an jedes Planungs-Briefing angehängt: Konventionen, bevorzugte Werkzeuge, was zu vermeiden ist. Es ist eine Anleitung für den Planer, nie eine Übersteuerung der Sicherheitsregeln.',
  'settings.choice.manual': 'Manual',
  'settings.choice.assisted': 'Assisted',
  'settings.choice.autonomous': 'Autonomous',

  'error.noSession': 'Der Host hat noch keine Sitzung geöffnet, daher kann dieses Lesen nicht laufen.',
  'error.rpcMissing': 'Diese Host-Version bietet den Aufruf für diese Aktion nicht an.',
}

const MESSAGES: Record<Locale, Messages> = { en, de }

/** One locale's messages as the nested tree the host walks.
 *
 *  The host resolves a key by splitting on '.' and walking objects (`i18n/runtime.ts:18-20`) — it does
 *  NOT look up a flat object by the literal dotted key. Our register is flat because a flat key is
 *  greppable and `missingKeys()` stays trivial, so the tree is derived here, once, at registration.
 */
export type NestedMessages = { [key: string]: NestedMessages | string }

export function nestMessages(messages: Messages): NestedMessages {
  const root: NestedMessages = {}
  for (const [key, value] of Object.entries(messages)) {
    const parts = key.split('.')
    let node = root
    for (const part of parts.slice(0, -1)) {
      const next = node[part]
      if (next !== undefined && typeof next === 'object') {
        node = next
      } else {
        const child: NestedMessages = {}
        node[part] = child
        node = child
      }
    }
    const leaf = parts[parts.length - 1]
    if (leaf !== undefined) node[leaf] = value
  }
  return root
}

/** The bundles handed to Hermes Desktop once, from `register(ctx)`.
 *
 *  Registration is not selection: this only makes the strings available for the locales the app can
 *  select, and the host resolves them against whatever language the user chose in Settings. That is the
 *  whole point — one language switch in Hermes, none in this pane.
 *
 *  Nested, not flat: the host's lookup splits the key on '.' and walks a tree, so a flat map with literal
 *  dotted keys resolves to nothing and the pane falls back to printing raw keys.
 */
export function pluginLocaleBundles(): Record<Locale, NestedMessages> {
  return { en: nestMessages(en), de: nestMessages(de) }
}

/** Fill `{placeholders}` from `vars`.
 *
 *  Our own function rather than the host's argument formatting, which is positional (`{0}`, `{1}`) and
 *  only applies to function-valued entries. An unknown placeholder is left visible on purpose: a
 *  half-formed sentence is easier to report than a silently missing number.
 */
export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

/** Keys the given locale is missing — the test asserts these stay empty. */
export function missingKeys(locale: Locale): string[] {
  if (locale === 'en') return []
  return Object.keys(en).filter((key) => !(key in MESSAGES[locale]))
}

/** Every key this pane knows. Useful for the completeness test and for translators. */
export function messageKeys(): string[] {
  return Object.keys(en)
}

/** Pure translation, for the tests and for the fallback path where a host exposes no translator.
 *
 *  In the pane the host does the resolving (`usePluginI18n`), so that the text follows the app's active
 *  locale and re-renders when the user switches. This function answers the same question without React
 *  and without a host: English is the source of truth, and a key in neither table returns itself —
 *  greppable, visible, never an empty button.
 */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const table = MESSAGES[locale] ?? en
  return interpolate(table[key] ?? en[key] ?? key, vars)
}

export type Translate = (key: string, vars?: Record<string, string | number>) => string
