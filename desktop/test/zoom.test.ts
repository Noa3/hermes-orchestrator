import assert from 'node:assert/strict'
import test from 'node:test'

import { MAX_FIT, MIN_FIT, ZOOM_STEPS, canvasScale, zoomStep } from '../src/zoom'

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
