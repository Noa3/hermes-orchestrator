import assert from 'node:assert/strict'
import test from 'node:test'

import { MAX_FIT, MIN_FIT, ZOOM_STEPS, canvasScale, zoomStep, minimap, minimapScroll } from '../src/zoom'

test('fit follows the column but never below the readable floor', () => {
  // A seven-node plan (~1400 px) in a 600 px column: before, 0.43; now the floor, and the canvas scrolls.
  assert.equal(canvasScale('fit', 600, 1400), MIN_FIT)
  assert.equal(canvasScale('fit', 1200, 1400), 1200 / 1400)
})

test('fit does not blow a small plan up past the cap', () => {
  assert.equal(canvasScale('fit', 1600, 400), MAX_FIT)
})

test('an unmeasured column draws at 1; a chosen step is drawn as chosen', () => {
  assert.equal(canvasScale('fit', 0, 1400), 1)
  assert.equal(canvasScale(0.5, 600, 1400), 0.5)
})

test('− and + walk the steps from whatever scale is drawn now', () => {
  assert.equal(zoomStep(1, 1), 1.25)
  assert.equal(zoomStep(1, -1), 0.8)
  assert.equal(zoomStep(0.857, 1), 1)
  assert.equal(zoomStep(0.857, -1), 0.8)
  assert.equal(zoomStep(ZOOM_STEPS[ZOOM_STEPS.length - 1], 1), ZOOM_STEPS[ZOOM_STEPS.length - 1])
  assert.equal(zoomStep(ZOOM_STEPS[0], -1), ZOOM_STEPS[0])
})

test('the minimap shows only when the canvas does not fit, and frames what is visible', () => {
  const view = { left: 0, top: 0, width: 600, height: 400, scrollWidth: 600, scrollHeight: 400 }
  assert.equal(minimap(view, { width: 160, height: 120 }), null)
  const tall = { left: 0, top: 800, width: 600, height: 400, scrollWidth: 600, scrollHeight: 2000 }
  const m = minimap(tall, { width: 160, height: 120 })!
  assert.ok(m)
  // The whole content fits the box, keeping its aspect: 2000 tall -> 120 px, so 600 wide -> 36 px.
  assert.equal(m.width, 36)
  assert.equal(m.height, 120)
  assert.deepEqual(m.frame, { x: 0, y: 48, width: 36, height: 24 })
})

test('a click on the minimap centres the view there, kept inside the content', () => {
  const tall = { left: 0, top: 0, width: 600, height: 400, scrollWidth: 600, scrollHeight: 2000 }
  const m = minimap(tall, { width: 160, height: 120 })!
  assert.deepEqual(minimapScroll(m, tall, { x: 18, y: 60 }), { left: 0, top: 800 })
  assert.deepEqual(minimapScroll(m, tall, { x: 18, y: 0 }), { left: 0, top: 0 })
  assert.deepEqual(minimapScroll(m, tall, { x: 18, y: 120 }), { left: 0, top: 1600 })
})

test('in a column of fixed height, fit takes the whole plan: the smaller of the two ratios, never below the floor', () => {
  // A narrow, tall plan in a wide, short column: the height decides, not the width (it drew at the 150 % cap and
  // cut off the lower half before).
  assert.equal(canvasScale('fit', 1200, 600, 900, 1000), 0.9)
  assert.equal(canvasScale('fit', 1200, 600, 2000, 1000), MAX_FIT)
  assert.equal(canvasScale('fit', 1200, 600, 100, 1000), MIN_FIT, 'readable first: past the floor the plan scrolls')
  assert.equal(canvasScale('fit', 1200, 600), MAX_FIT, 'without a height, only the width counts (a growing panel)')
})
