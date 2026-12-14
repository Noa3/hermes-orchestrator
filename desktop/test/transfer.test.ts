import assert from 'node:assert/strict'
import test from 'node:test'

import { EXPORT_FORMAT, exportFileName, readExport } from '../src/transfer'

const doc = {
  ok: true,
  format: EXPORT_FORMAT,
  format_version: 1,
  project: { name: 'Release notes 0.5', goal: 'Write them' },
  workflows: [{ key: 'notes', revisions: [{ revision: 1 }, { revision: 2 }] }, { key: 'review', revisions: [{ revision: 1 }] }],
  not_included: ['Kanban bindings — the cards stay on their board'],
}

test('an export is offered under a file-safe name with the day', () => {
  assert.equal(exportFileName('Release notes 0.5', '2026-12-14T23:50:00Z'), 'release-notes-0-5.2026-12-14.orchestrator.json')
  assert.equal(exportFileName('Übersetzung: Café/Ärger!', '2026-12-14'), 'ubersetzung-cafe-arger.2026-12-14.orchestrator.json')
  assert.equal(exportFileName('???', '2026-12-14'), 'project.2026-12-14.orchestrator.json')
})

test('a picked export is read before anything is sent: name, plans, revisions, what it leaves out', () => {
  const out = readExport(JSON.stringify(doc))
  assert.equal(out.ok, true)
  if (!out.ok) return
  assert.equal(out.name, 'Release notes 0.5')
  assert.equal(out.plans, 2)
  assert.equal(out.revisions, 3)
  assert.deepEqual(out.notIncluded, ['Kanban bindings — the cards stay on their board'])
  assert.equal('ok' in out.document, false)
})

test('a wrong file is named as such before any click', () => {
  assert.match(readExport('not json').ok === false ? (readExport('not json') as { reason: string }).reason : '', /not JSON/)
  const reasons = [
    readExport('[]'),
    readExport(JSON.stringify({ format: 'other' })),
    readExport(JSON.stringify({ ...doc, format_version: 2 })),
    readExport(JSON.stringify({ ...doc, project: { name: ' ' } })),
    readExport(JSON.stringify({ ...doc, workflows: null })),
  ].map((r) => (r.ok ? 'ok' : r.reason))
  assert.deepEqual(reasons.map((r) => r !== 'ok'), [true, true, true, true, true])
  assert.match(reasons[2]!, /format version 2/)
})
