import assert from 'node:assert/strict'
import test from 'node:test'

import { layoutGraph } from '../src/graph'

const chain = {
  nodes: [{ id: 'a', type: 'task', title: 'A' }, { id: 'b', type: 'task', title: 'B' }, { id: 'c', type: 'terminal', title: 'C' }],
  edges: [{ source: 'a', target: 'b' }, { source: 'b', target: 'c' }],
}
const fan = {
  nodes: [{ id: 'start', type: 'parallel', title: 'fan' }, { id: 'x', type: 'task', title: 'X' },
    { id: 'y', type: 'task', title: 'Y' }, { id: 'end', type: 'merge', title: 'join' }],
  edges: [{ source: 'start', target: 'x' }, { source: 'start', target: 'y' }, { source: 'x', target: 'end' }, { source: 'y', target: 'end' }],
}
const at = (layout: ReturnType<typeof layoutGraph>, id: string) => layout.nodes.find((n) => n.id === id)!

test('top to bottom: each step below the one before it, a plain chain in one column', () => {
  const down = layoutGraph(chain, 'down')
  assert.ok(at(down, 'a').y < at(down, 'b').y && at(down, 'b').y < at(down, 'c').y)
  assert.equal(at(down, 'a').x, at(down, 'c').x)
  assert.ok(down.height > down.width, `a chain grows downward (${down.width} × ${down.height})`)
})

test('top to bottom: work that runs side by side sits side by side, centred under its start', () => {
  const down = layoutGraph(fan, 'down')
  assert.equal(at(down, 'x').y, at(down, 'y').y)
  assert.notEqual(at(down, 'x').x, at(down, 'y').x)
  assert.equal(at(down, 'start').x, (at(down, 'x').x + at(down, 'y').x) / 2)
  assert.equal(at(down, 'end').x, at(down, 'start').x)
})

test('left to right stays available, and top to bottom is the default', () => {
  const right = layoutGraph(chain, 'right')
  assert.ok(at(right, 'a').x < at(right, 'b').x && at(right, 'a').y === at(right, 'b').y)
  assert.deepEqual(layoutGraph(chain).nodes.map((n) => [n.x, n.y]), layoutGraph(chain, 'down').nodes.map((n) => [n.x, n.y]))
})
