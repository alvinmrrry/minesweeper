/**
 * Pure viewport / coordinate math for the board canvas. OWNER: implemented by lead after W4
 * (local qwen3-8b) hit its context/output limits; contract frozen from Phase 0.
 * No DOM access — everything is plain numbers, unit-testable in Node.
 *
 * Coordinate model:
 *  - Board space: pixels. The whole board is (cols * cellSize) wide and (rows * cellSize) tall,
 *    origin (0,0) at the top-left of cell (0,0).
 *  - Screen space: canvas CSS pixels, origin (0,0) at canvas top-left.
 *  - Viewport { x, y, zoom }: board-space point (x, y) is displayed at screen (0, 0);
 *    screen = (board - (x, y)) * zoom. Therefore cells are drawn at size cellSize * zoom.
 */

export interface Viewport {
  /** board-space x shown at screen x = 0 */
  x: number
  /** board-space y shown at screen y = 0 */
  y: number
  /** screen px per board px; cells are cellSize * zoom screen px */
  zoom: number
}

export interface Size {
  width: number
  height: number
}

export interface BoardSize {
  rows: number
  cols: number
  cellSize: number
}

export const MIN_ZOOM = 0.08
export const MAX_ZOOM = 3

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

function clampNum(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min
  return value < min ? min : value > max ? max : value
}

/** Returns a finite viewport: bad x/y -> 0, bad/<=0/non-finite zoom -> 1, finite zoom clamped. */
function sanitizeViewport(vp: Viewport): Viewport {
  const zoomNow =
    vp && Number.isFinite(vp.zoom) && vp.zoom > 0 ? clampZoom(vp.zoom) : 1
  return {
    x: finiteOr(vp?.x, 0),
    y: finiteOr(vp?.y, 0),
    zoom: zoomNow,
  }
}

/** Clamp zoom into [MIN_ZOOM, MAX_ZOOM]. NaN -> 1. */
export function clampZoom(zoom: number): number {
  if (Number.isNaN(zoom)) return 1
  if (!Number.isFinite(zoom)) return zoom > 0 ? MAX_ZOOM : MIN_ZOOM
  return clampNum(zoom, MIN_ZOOM, MAX_ZOOM)
}

/**
 * Fits the entire board inside the canvas, centered, with `padding` screen px on each side
 * (default 24). Zoom = clampZoom(min((width - 2*pad) / boardW, (height - 2*pad) / boardH)),
 * never greater than 1. Degenerate canvas/board sizes fall back to a finite viewport.
 */
export function fitViewport(
  canvas: Size,
  board: BoardSize,
  padding: number = 24,
): Viewport {
  const cw = finiteOr(canvas?.width, 0)
  const ch = finiteOr(canvas?.height, 0)
  const boardW = finiteOr(board?.cols, 0) * finiteOr(board?.cellSize, 0)
  const boardH = finiteOr(board?.rows, 0) * finiteOr(board?.cellSize, 0)
  const pad = Math.max(0, finiteOr(padding, 24))

  if (cw <= 0 || ch <= 0 || boardW <= 0 || boardH <= 0) {
    return { x: 0, y: 0, zoom: MIN_ZOOM }
  }

  const availW = cw - 2 * pad
  const availH = ch - 2 * pad
  if (availW <= 0 || availH <= 0) {
    const zoom = MIN_ZOOM
    return {
      x: (boardW - cw / zoom) / 2,
      y: (boardH - ch / zoom) / 2,
      zoom,
    }
  }

  const zoom = clampZoom(Math.min(1, availW / boardW, availH / boardH))
  const offsetX = (cw - boardW * zoom) / 2
  const offsetY = (ch - boardH * zoom) / 2
  return { x: -offsetX / zoom, y: -offsetY / zoom, zoom }
}

/**
 * Zooms by `factor` while keeping the board point currently under screen (screenX, screenY)
 * fixed at that same screen position.
 */
export function zoomAt(
  vp: Viewport,
  screenX: number,
  screenY: number,
  factor: number,
): Viewport {
  const safe = sanitizeViewport(vp)
  const zoomNow = safe.zoom
  const sx = finiteOr(screenX, 0)
  const sy = finiteOr(screenY, 0)
  const bx = safe.x + sx / zoomNow
  const by = safe.y + sy / zoomNow
  const wanted = Number.isFinite(factor) ? zoomNow * factor : zoomNow
  const newZoom = clampZoom(wanted)
  return {
    x: bx - sx / newZoom,
    y: by - sy / newZoom,
    zoom: newZoom,
  }
}

/** Moves the view by a screen-pixel drag delta. */
export function panBy(vp: Viewport, dxScreen: number, dyScreen: number): Viewport {
  const safe = sanitizeViewport(vp)
  return {
    x: safe.x - finiteOr(dxScreen, 0) / safe.zoom,
    y: safe.y - finiteOr(dyScreen, 0) / safe.zoom,
    zoom: safe.zoom,
  }
}

/**
 * Keeps at least `margin` screen px (default 48) of the board visible inside the canvas.
 * If the board is smaller than the canvas minus margins on an axis, it is centered on that axis.
 */
export function clampViewport(
  vp: Viewport,
  canvas: Size,
  board: BoardSize,
  margin: number = 48,
): Viewport {
  const safe = sanitizeViewport(vp)
  const zoomNow = safe.zoom
  const cw = Math.max(0, finiteOr(canvas?.width, 0))
  const ch = Math.max(0, finiteOr(canvas?.height, 0))
  const boardW = finiteOr(board?.cols, 0) * finiteOr(board?.cellSize, 0)
  const boardH = finiteOr(board?.rows, 0) * finiteOr(board?.cellSize, 0)
  const m = Math.max(0, finiteOr(margin, 48))

  const bw = boardW * zoomNow
  const bh = boardH * zoomNow

  // Visible board screen-left = -x * zoom, board-right = bw - x * zoom.
  // Need boardRight >= m -> x <= (bw - m) / zoom
  // Need boardLeft <= cw - m -> x >= (m - cw) / zoom   [= -(cw - m) / zoom]
  const clampAxis = (
    value: number,
    viewLen: number,
    boardLenScreen: number,
  ): number => {
    const current = finiteOr(value, 0)
    if (boardLenScreen <= 0) return current
    if (boardLenScreen + 2 * m <= viewLen) {
      // Board fits inside the view with margins to spare: keep it centered.
      return (boardLenScreen - viewLen) / (2 * zoomNow)
    }
    const minPos = (m - viewLen) / zoomNow
    const maxPos = (boardLenScreen - m) / zoomNow
    // When the margin alone is wider than view + board (tiny canvas), the
    // allowed interval is empty; center the board instead of pushing it offscreen.
    if (minPos > maxPos) return (boardLenScreen - viewLen) / (2 * zoomNow)
    return clampNum(current, minPos, maxPos)
  }

  return {
    x: clampAxis(safe.x, cw, bw),
    y: clampAxis(safe.y, ch, bh),
    zoom: zoomNow,
  }
}

/** Board-space point -> screen-space point. */
export function boardToScreen(vp: Viewport, bx: number, by: number): { x: number; y: number } {
  const safe = sanitizeViewport(vp)
  return {
    x: (finiteOr(bx, 0) - safe.x) * safe.zoom,
    y: (finiteOr(by, 0) - safe.y) * safe.zoom,
  }
}

/** Screen-space point -> board-space point. */
export function screenToBoard(vp: Viewport, sx: number, sy: number): { x: number; y: number } {
  const safe = sanitizeViewport(vp)
  return {
    x: safe.x + finiteOr(sx, 0) / safe.zoom,
    y: safe.y + finiteOr(sy, 0) / safe.zoom,
  }
}

/**
 * Screen point -> integer cell under it (floor division by cellSize * zoom).
 * Returns row/col which may be outside the board — callers bounds-check.
 */
export function screenToCell(
  vp: Viewport,
  sx: number,
  sy: number,
  cellSize: number,
): { row: number; col: number } {
  const size = finiteOr(cellSize, 0)
  if (size <= 0) return { row: 0, col: 0 }
  const board = screenToBoard(vp, sx, sy)
  return {
    row: Math.floor(board.y / size),
    col: Math.floor(board.x / size),
  }
}

/**
 * Half-open range of cells intersecting the canvas, clipped to [0, rows] / [0, cols].
 */
export function visibleCellRange(
  vp: Viewport,
  canvas: Size,
  rows: number,
  cols: number,
  cellSize: number,
): { rowStart: number; rowEnd: number; colStart: number; colEnd: number } {
  const r = Math.max(0, Math.floor(finiteOr(rows, 0)))
  const c = Math.max(0, Math.floor(finiteOr(cols, 0)))
  const size = finiteOr(cellSize, 0)
  const safe = sanitizeViewport(vp)
  const zoomNow = safe.zoom
  if (size <= 0) return { rowStart: 0, rowEnd: 0, colStart: 0, colEnd: 0 }

  const cw = Math.max(0, finiteOr(canvas?.width, 0))
  const ch = Math.max(0, finiteOr(canvas?.height, 0))

  const rowStart = clampNum(Math.floor(safe.y / size), 0, r)
  const rowEnd = clampNum(Math.ceil((safe.y + ch / zoomNow) / size), 0, r)
  const colStart = clampNum(Math.floor(safe.x / size), 0, c)
  const colEnd = clampNum(Math.ceil((safe.x + cw / zoomNow) / size), 0, c)

  return {
    rowStart,
    rowEnd: Math.max(rowStart, rowEnd),
    colStart,
    colEnd: Math.max(colStart, colEnd),
  }
}
