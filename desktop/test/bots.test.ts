import assert from 'node:assert/strict'
import test from 'node:test'

import { allowedAfter, botRows, parseRoles, roleChanges, rolesText } from '../src/bots'

const hermes = [
  { name: 'default', description: 'general work' },
  { name: 'runa', description: null },
  { name: 'vela' },
]

test('the bots table lists Hermes’ bots in Hermes’ order, then names only the settings still mention', () => {
  const rows = botRows(hermes, ['runa', 'gone'], 'vela: review lane\nold: was here\nruna: rules')
  assert.deepEqual(rows.map((r) => [r.name, r.known, r.on, r.role]), [
    ['default', true, false, ''],
    ['runa', true, true, 'rules'],
    ['vela', true, false, 'review lane'],
    ['gone', false, true, ''],
    ['old', false, false, 'was here'],
  ])
  assert.equal(rows[0]!.description, 'general work')
  assert.equal(rows[1]!.description, null)
})

test('an empty allowed list means every bot: every switch is on', () => {
  assert.deepEqual(botRows(hermes, [], '').map((r) => r.on), [true, true, true])
})

test('a switch turned off lists the others; all on again is the empty list (every bot, new ones too)', () => {
  const names = hermes.map((b) => b.name)
  assert.deepEqual(allowedAfter([], 'vela', false, names), ['default', 'runa'])
  assert.deepEqual(allowedAfter(['default', 'runa'], 'vela', true, names), [])
  assert.deepEqual(allowedAfter(['runa'], 'default', true, names), ['default', 'runa'])
  // A listed name Hermes no longer reports stays until it is switched off, so the list is kept explicit.
  assert.deepEqual(allowedAfter(['gone', 'runa'], 'default', true, names), ['default', 'runa', 'gone'])
  assert.deepEqual(allowedAfter(['gone', 'runa'], 'gone', false, names), ['runa'])
})

test('the last bot that may get work cannot be switched off (an empty list would mean every bot)', () => {
  const names = hermes.map((b) => b.name)
  assert.equal(allowedAfter(['runa'], 'runa', false, names), null)
  assert.equal(allowedAfter([], 'runa', false, ['runa']), null)
})

test('roles are written back as one "bot: role" line per filled field, in the table’s order', () => {
  assert.equal(rolesText([
    { name: 'default', role: '' },
    { name: 'runa', role: '  rules and game state ' },
    { name: 'vela', role: 'review\nlane' },
    { name: 'old', role: 'was here' },
  ]), 'runa: rules and game state\nvela: review lane\nold: was here')
  assert.equal(rolesText([{ name: 'runa', role: '   ' }]), '')
})

test('roles are read the way the backend reads them: a line that is not "bot: role" is skipped', () => {
  assert.deepEqual(parseRoles('runa: rules\n\nnot a role line\nVela: upper case\nvela: review: and more\nmica:'), [
    ['runa', 'rules'],
    ['vela', 'review: and more'],
  ])
})

test('the confirmation lists only the roles that change, from what to what', () => {
  const rows = botRows(hermes, [], 'runa: rules\nvela: review')
  assert.deepEqual(roleChanges(rows, { runa: 'rules', vela: '', default: 'general' }), [
    { name: 'default', from: '', to: 'general' },
    { name: 'vela', from: 'review', to: '' },
  ])
  assert.deepEqual(roleChanges(rows, { runa: ' rules ' }), [])
})
