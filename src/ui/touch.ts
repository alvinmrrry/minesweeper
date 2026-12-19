/**
 * Pure touch-math helpers for the minesweeper canvas.
 *
 * No DOM access — everything here is plain numbers, unit-tested in tests/touch.test.ts.
 * The controller wires these into canvas touch listeners.
 *
 * Gesture contract (single finger):
 *  - Tap   (release within TOUCH_SLOP_PX and LONG_PRESS_MS): reveal the cell.
 *  - Drag  (travel past TOUCH_SLOP_PX): pan the board.
 *  - Hold  (LONG_PRESS_MS without panning): toggle flag on the cell.
 *  - Double tap on the same cell within DOUBLE_TAP_WINDOW_MS: chord.
 * Two fingers always mean pinch-zoom / pan and never trigger a tap.
 */

export interface TouchPoint {
  x: number
  y: number
}

export interface PinchFrame {
  /** distance between the two fingers (screen px, >= 0) */
  dist: number
  /** midpoint between the two fingers (screen px) */
  mid: TouchPoint
}

export interface PinchDelta {
  /** multiplicative zoom factor to apply (1 when the previous frame is unusable) */
  zoomFactor: number
  /** screen-px pan to apply for the midpoint movement */
  panX: number
  panY: number
}

export interface TapInfo {
  /** performance.now() of the previous tap, or 0 when there is no previous tap */
  time: number
  cell: { row: number; col: number } | null
}

/** Total finger travel (px) that still counts as a tap instead of a pan. */
export const TOUCH_SLOP_PX = 5
/** Hold duration (ms) after which a stationary finger toggles flag placement. */
export const LONG_PRESS_MS = 350
/** Two taps on the same cell within this window trigger a chord. */
export const DOUBLE_TAP_WINDOW_MS = 300

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

/** Normalizes any { clientX, clientY } DOM point (or plain point) into a TouchPoint. */
export function toPoint(p: { clientX: number; clientY: number } | TouchPoint): TouchPoint {
  if ('x' in p && 'y' in p) {
    return { x: finiteOr(p.x, 0), y: finiteOr(p.y, 0) }
  }
  return { x: finiteOr(p.clientX, 0), y: finiteOr(p.clientY, 0) }
}

/** Ordered pair of the first two touches, or null when fewer than two are present. */
export function pinchFrameFor(
  a: { clientX: number; clientY: number } | TouchPoint | undefined,
  b: { clientX: number; clientY: number } | TouchPoint | undefined,
): PinchFrame | null {
  if (!a || !b) return null
  const pa = toPoint(a)
  const pb = toPoint(b)
  return {
    dist: Math.max(0, Math.hypot(pb.x - pa.x, pb.y - pa.y)),
    mid: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
  }
}

/**
 * Converts a movement from the previous pinch frame to the current one into
 * { zoomFactor, panX, panY }: multiply the zoom by dist(cur)/dist(prev) anchored
 * at the previous midpoint, then pan by the midpoint movement. Non-finite or
 * degenerate previous frames produce a no-op delta (factor 1, pan 0).
 */
export function pinchDelta(prev: PinchFrame | null | undefined, cur: PinchFrame | null | undefined): PinchDelta {
  if (!prev || !cur) return { zoomFactor: 1, panX: 0, panY: 0 }
  const prevDist = Number.isFinite(prev.dist) ? Math.max(0, prev.dist) : 0
  const curDist = Number.isFinite(cur.dist) ? Math.max(0, cur.dist) : 0
  const zoomFactor =
    prevDist > 0 && curDist > 0 && Number.isFinite(curDist / prevDist) ? curDist / prevDist : 1
  const panX = finiteOr(cur.mid.x - prev.mid.x, 0)
  const panY = finiteOr(cur.mid.y - prev.mid.y, 0)
  return { zoomFactor, panX, panY }
}

/** True when `cell` is tapped again within DOUBLE_TAP_WINDOW_MS of the previous tap on the same cell. */
export function isDoubleTap(prev: TapInfo, now: number, cell: { row: number; col: number }): boolean {
  if (prev.cell === null) return false
  const since = now - prev.time
  if (!Number.isFinite(since) || since < 0 || since > DOUBLE_TAP_WINDOW_MS) return false
  return prev.cell.row === cell.row && prev.cell.col === cell.col
}
