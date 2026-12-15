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
export function canvasScale(zoom: CanvasZoom, boxWidth: number, contentWidth: number, boxHeight = 0,
  contentHeight = 0): number {
  if (zoom !== 'fit') return zoom
  if (boxWidth <= 0 || contentWidth <= 0) return 1
  // In a column of fixed height (the studio, fullscreen) the whole plan has to fit: the smaller ratio decides.
  const byHeight = boxHeight > 0 && contentHeight > 0 ? boxHeight / contentHeight : Infinity
  return Math.min(MAX_FIT, Math.max(MIN_FIT, Math.min(boxWidth / contentWidth, byHeight)))
}

/** The next step from the scale currently drawn (which, under "fit", is usually between two steps). */
export function zoomStep(current: number, direction: 1 | -1): number {
  const smallest = ZOOM_STEPS[0] ?? 1
  const largest = ZOOM_STEPS[ZOOM_STEPS.length - 1] ?? 1
  if (direction > 0) return ZOOM_STEPS.find((s) => s > current + 1e-6) ?? largest
  return [...ZOOM_STEPS].reverse().find((s) => s < current - 1e-6) ?? smallest
}

/** What the canvas's scroll box shows: its scroll offset, its visible size, and the drawn content's size. */
export type CanvasView = { left: number; top: number; width: number; height: number; scrollWidth: number; scrollHeight: number }

/** The minimap's drawing: the whole content scaled into the box (aspect kept), and the frame of what is visible —
 *  or `null` when everything is visible already, so the minimap is not shown. */
export type Minimap = { scale: number; width: number; height: number; frame: { x: number; y: number; width: number; height: number } }

export function minimap(view: CanvasView, box: { width: number; height: number }): Minimap | null {
  if (view.scrollWidth <= view.width + 1 && view.scrollHeight <= view.height + 1) return null
  if (view.scrollWidth <= 0 || view.scrollHeight <= 0) return null
  const scale = Math.min(box.width / view.scrollWidth, box.height / view.scrollHeight)
  const r = (n: number): number => Math.round(n * 100) / 100
  return {
    scale,
    width: r(view.scrollWidth * scale),
    height: r(view.scrollHeight * scale),
    frame: { x: r(view.left * scale), y: r(view.top * scale), width: r(Math.min(view.width, view.scrollWidth) * scale),
      height: r(Math.min(view.height, view.scrollHeight) * scale) },
  }
}

/** Where to scroll so the view is centred on a point clicked in the minimap, kept inside the content. */
export function minimapScroll(map: Minimap, view: CanvasView, point: { x: number; y: number }): { left: number; top: number } {
  const clamp = (n: number, max: number): number => Math.max(0, Math.min(max, Math.round(n)))
  return {
    left: clamp(point.x / map.scale - view.width / 2, view.scrollWidth - view.width),
    top: clamp(point.y / map.scale - view.height / 2, view.scrollHeight - view.height),
  }
}
