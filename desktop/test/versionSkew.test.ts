import assert from 'node:assert/strict'
import test from 'node:test'

import { versionSkew } from '../src/versionSkew'

test('equal versions, or no reading yet, are not a skew', () => {
  assert.equal(versionSkew('0.5.0', '0.5.0'), null)
  assert.equal(versionSkew('0.5.0', null), null)
  assert.equal(versionSkew('0.5.0', undefined), null)
  assert.equal(versionSkew('0.5.0', ''), null)
})

test('a backend that has not restarted yet is behind', () => {
  assert.deepEqual(versionSkew('0.5.0', '0.4.0'), { pane: '0.5.0', backend: '0.4.0', behind: 'backend' })
  assert.deepEqual(versionSkew('0.10.0', '0.9.3'), { pane: '0.10.0', backend: '0.9.3', behind: 'backend' },
    'compared as numbers, not as text')
})

test('a pane older than the backend is behind', () => {
  assert.deepEqual(versionSkew('0.4.0', '0.5.0'), { pane: '0.4.0', backend: '0.5.0', behind: 'pane' })
})

test('an unreadable version is still reported, never silently accepted', () => {
  assert.equal(versionSkew('0.5.0', 'dev')?.behind, 'backend')
})

test('crossing a major version: a 1.0.0 pane over a 0.5.22 backend says the backend is behind (the restart is due)', () => {
  assert.deepEqual(versionSkew('1.0.0', '0.5.22'), { pane: '1.0.0', backend: '0.5.22', behind: 'backend' })
  assert.deepEqual(versionSkew('0.5.22', '1.0.0'), { pane: '0.5.22', backend: '1.0.0', behind: 'pane' })
})
