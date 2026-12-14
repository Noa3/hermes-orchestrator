/** Project export and import in the pane: the file name an export is offered under, and what a chosen file
 *  holds before anything is sent. The backend checks every graph again before it writes (transfer.py); this
 *  check exists so the confirmation can say what will be created, and so a wrong file is named as such before
 *  any click. No SDK import, so `desktop/test/transfer.test.ts` covers it. */

export const EXPORT_FORMAT = 'hermes-orchestrator.project'
export const EXPORT_FORMAT_VERSION = 1

/** `release-notes-0-5.2026-12-14.orchestrator.json`: the project's name made file-safe, and the day. */
export function exportFileName(name: string, isoDate: string): string {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project'
  return `${slug}.${isoDate.slice(0, 10)}.orchestrator.json`
}

export type ExportPreview =
  | { ok: true; document: Record<string, unknown>; name: string; plans: number; revisions: number; notIncluded: string[] }
  | { ok: false; reason: string }

/** What a picked file is, read locally: an export of this format and version, with a project name and plans. */
export function readExport(text: string): ExportPreview {
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'not JSON' }
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, reason: 'not a JSON object' }
  const d = doc as Record<string, unknown>
  if (d.format !== EXPORT_FORMAT) return { ok: false, reason: `not an orchestrator project export (${String(d.format ?? 'no format')})` }
  if (d.format_version !== EXPORT_FORMAT_VERSION) {
    return { ok: false, reason: `format version ${String(d.format_version)}; this pane reads ${EXPORT_FORMAT_VERSION}` }
  }
  const project = d.project as Record<string, unknown> | undefined
  const name = typeof project?.name === 'string' ? project.name.trim() : ''
  if (!name) return { ok: false, reason: 'the export names no project' }
  const plans = Array.isArray(d.workflows) ? (d.workflows as Array<Record<string, unknown>>) : null
  if (plans === null) return { ok: false, reason: 'the export has no list of plans' }
  const revisions = plans.reduce((n, p) => n + (Array.isArray(p?.revisions) ? (p.revisions as unknown[]).length : 0), 0)
  const notIncluded = Array.isArray(d.not_included) ? (d.not_included as unknown[]).map(String) : []
  // The read answer's own `ok` is not part of the file a person keeps.
  const { ok: _ok, ...document } = d
  return { ok: true, document, name, plans: plans.length, revisions, notIncluded }
}
