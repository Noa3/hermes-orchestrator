/** The pane's fixed names and timings: verb labels derived from the wire names, storage keys, poll intervals.
 *  Split out of index.tsx unchanged (see the module map in index.tsx). */
import { host } from '@hermes/plugin-sdk'
import { VERSION } from './version'
import { RPC, PLUGIN_ID } from './api'

/**
 * The four verbs as the backend names them, DERIVED from the wire names in `api.ts` rather than retyped.
 *
 * A label that names a method the host does not serve is a small lie with long legs, so the strings here
 * are what `send()` actually calls with the forced namespace stripped (`plugin.<id>.` is added by the host,
 * hermes_cli/plugin_rpc.py:18 — our own handler keys are in backend/orchestrator/rpc.py:RPC_METHODS). The
 * short form is therefore greppable in rpc.py, which is the point of printing it on a button at all.
 */
export const bare = (method: string) => method.replace(`plugin.${PLUGIN_ID}.`, '')

export const VERB = {
  createTasks: bare(RPC.createTasks),
  handoff: bare(RPC.handoff),
  attentionReply: bare(RPC.attentionReply),
  pause: bare(RPC.pause),
  setPolicy: bare(RPC.setPolicy),
  defineWorkflow: bare(RPC.defineWorkflow),
  importBoard: bare(RPC.importBoard),
  assignAgent: bare(RPC.assignAgent),
  projectCreate: bare(RPC.projectCreate),
  projectRename: bare(RPC.projectRename),
  projectImport: bare(RPC.projectImport),
  pauseAll: bare(RPC.pauseAll),
  templateSave: bare(RPC.templateSave),
  backupNow: bare(RPC.backupNow),
  advisorRun: bare(RPC.advisorRun),
  recordVerdict: bare(RPC.recordVerdict),
  advisorJob: bare(RPC.advisorJob),
  retryStep: bare(RPC.retryStep),
  templateDelete: bare(RPC.templateDelete),
  projectDuplicate: bare(RPC.projectDuplicate),
  projectArchive: bare(RPC.projectArchive),
  projectRestore: bare(RPC.projectRestore),
  projectDelete: bare(RPC.projectDelete),
  projectLink: bare(RPC.projectLink),
  projectUnlink: bare(RPC.projectUnlink),
  workflowComplete: bare(RPC.workflowComplete),
  settingsSet: bare(RPC.settingsSet),
} as const

/** The four autonomy modes, in the order `policy.MODES` declares them. Hard-coded here (rather than read
 *  from `/policy`, which returns the whole decision table) because the *offer* must match the enum the
 *  backend validates against; a mode the backend does not know would be refused on send, and offering it
 *  would be a button that always fails. */
export const POLICY_MODES = ['manual', 'assisted', 'autonomous', 'unattended'] as const

/** The four handoff kinds, in the order `actions.py` validates them (backend/orchestrator/actions.py:923
 *  refuses anything outside `HANDOFF_KINDS`). A fifth kind does not exist: no re-assign, no archive, no
 *  status edit (§ 17), so nothing here offers one. */
export const HANDOFF_KINDS = ['comment', 'link', 'review', 'unblock'] as const

export type HandoffKind = (typeof HANDOFF_KINDS)[number]

/** Node types that materialise as a Kanban task. Mirrors `TASK_NODE_TYPES` in
 *  backend/orchestrator/model.py:17; the other types are control-flow nodes and `create_tasks` filters
 *  them out with `n.is_task` (backend/orchestrator/actions.py:659), so offering them would be a lie. */
export const TASK_NODE_TYPES = ['task', 'review', 'recovery'] as const

/** The sentence the backend attaches to every pause refusal and every accepted pause
 *  (policy.PAUSE_SCOPE, backend/orchestrator/policy.py:46-50; surfaced to us as
 *  `attention.controls.paused_means`, backend/orchestrator/views.py:358). It is duplicated here because the
 *  header offers pause from the /status read, which does not carry it — and § 9 says the UI must never be
 *  able to disagree with the engine about what pausing does NOT stop. */
export const PAUSE_SCOPE_FALLBACK =
  'Paused means this plugin will not create or change Kanban work for this workflow. It does not ' +
  "stop Hermes' dispatcher from dispatching tasks that are already ready — that engine is the " +
  "host's, and taking it over would be a second scheduler (ARCHITECTURE.md § 9)."

// ----------------------------------------------------------------------------------------------
// Identity. Source of truth: backend/orchestrator/version.py (PLUGIN_ID, VERSION); the generator
// (tools/gen_manifest.py) rewrites the two constants below together with every manifest, and
// `tools/gen_manifest.py --check` fails the build if they drift (PLUGIN_MINING.md P11).
// VERSION is also read back from the backend's own payloads, so the header can prove that what is
// rendering and what is serving are the same build.
export const LOCAL_PLUGIN_ID = PLUGIN_ID

// Both halves of the mismatch check come from one generated constant now: a hand-written `'0.1.0'`
// kept reporting "pane/backend version mismatch" for a correct 0.2.0 install.
export const LOCAL_PLUGIN_VERSION = VERSION

/** Our page's route inside the app router (one hash route segment). */
export const PAGE_PATH = '/hermes-orchestrator'

/** Storage key of the studio's side-column widths (app-wide, like the orchestrator choice). */
export const SIDES_KEY = 'studioSides'
/** `ctx.storage` key of the pane's view: 'simple' (the default) or 'expert'. App-wide, like the column widths. */
export const VIEW_KEY = 'view'

/** The canvas direction (`GraphDirection`), kept for the app in plugin storage. */
export const DIRECTION_KEY = 'graphDirection'

/** Poll cadence for the event log. Deliberately not "as fast as possible": the log is the truth and
 *  a stale cursor is harmless, while an eager loop is gateway traffic (§ 15 concurrency notes). */
export const POLL_MS = 5000

/** Rows of the log we keep in memory. The log itself is append-only and unbounded; this is a window,
 *  and the footer says so instead of implying we rendered the whole history. */
export const LOG_WINDOW = 200
// ----------------------------------------------------------------------------------------------

/** What the node's worker is doing, from the board's record of the card's current run (`worker.ts`), and the
 *  way into its session. Opening is a person's click only: it reads nothing until then, and the session lives in
 *  the profile that runs the card, so that profile is named to the host. */
/** How often a selected node's running worker is asked for its recent tool calls. */
export const TRAIL_POLL_MS = 3000

/** The whole event log of one plan, paged by cursor (at most `REPLAY_MAX` events): what a replay folds. */
export const REPLAY_MAX = 5000

/** How often the open studio asks the board again while cards of the shown workflow are out there. Nothing of
 *  ours is told when Hermes' dispatcher moves a card, so the board is read, not waited for; one read is a
 *  local read-only SQLite query, and it stops as soon as every card is done or another tab is shown. */
export const BOARD_POLL_MS = 20000
