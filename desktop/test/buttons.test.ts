import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

// "No pretend buttons": every host Button the pane renders does something — an onClick, or it submits its form.
// A button that would certainly fail is disabled and says why (ConfirmControl, the busy/loading labels); this
// test guards the first half, statically, over the source the bundle is built from. Run from desktop/.
const SOURCES = ['src/index.tsx']

test('every Button in the pane has an action', () => {
  const dead: string[] = []
  for (const file of SOURCES) {
    const text = readFileSync(join(process.cwd(), file), 'utf8')
    for (const match of text.matchAll(/<Button\b([\s\S]*?)>/g)) {
      const attributes = match[1] ?? ''
      // A menu trigger's action is opening its menu (the host's DropdownMenuTrigger supplies the handler).
      const trigger = /<DropdownMenuTrigger asChild>\s*$/.test(text.slice(Math.max(0, (match.index ?? 0) - 80), match.index))
      if (!trigger && !attributes.includes('onClick=') && !attributes.includes('type="submit"')) {
        const line = text.slice(0, match.index).split('\n').length
        dead.push(`${file}:${line}`)
      }
    }
  }
  assert.deepEqual(dead, [], `buttons without an action: ${dead.join(', ')}`)
})
