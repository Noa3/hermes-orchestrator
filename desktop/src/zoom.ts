/** How large the workflow canvas is drawn.
 *
 *  "Fit" used to mean "always the column's width": a seven-node plan in a 600 px column then rendered its text at
 *  under half size, unreadable at 1920 × 1080. Fit now shrinks only down to a readable floor and lets the canvas
 *  scroll beyond it; the person can still zoom out further on purpose, or in. No SDK import, so
 *  `desktop/test/zoom.test.ts` covers it.
 */

export type CanvasZoom = 'fit' | number

/** The smallest scale "fit" will use: below it the node text stops being legible, so the canvas scrolls. */
export const MIN_FIT = 0.8
/** The largest scale "fit" will use: a two-node plan in a wide column is not blown up past this. */
export const MAX_FIT = 1.5
/** What − and + step through. */
export const ZOOM_STEPS: readonly number[] = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2]

/** The scale to draw at: a chosen step as is; "fit" as the column allows, between MIN_FIT and MAX_FIT. Before the
 *  column has been measured (width 0) fit draws at 1. */
export function canvasScale(zoom: CanvasZoom, boxWidth: number, contentWidth: number): number {
  if (zoom !== 'fit') return zoom
  if (boxWidth <= 0 || contentWidth <= 0) return 1
  return Math.min(MAX_FIT, Math.max(MIN_FIT, boxWidth / contentWidth))
}

/** The next step from the scale currently drawn (which, under "fit", is usually between two steps). */
export function zoomStep(current: number, direction: 1 | -1): number {
  const smallest = ZOOM_STEPS[0] ?? 1
  const largest = ZOOM_STEPS[ZOOM_STEPS.length - 1] ?? 1
  if (direction > 0) return ZOOM_STEPS.find((s) => s > current + 1e-6) ?? largest
  return [...ZOOM_STEPS].reverse().find((s) => s < current - 1e-6) ?? smallest
}
