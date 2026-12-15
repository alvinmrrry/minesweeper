/**
 * Pure viewport / coordinate math for the board canvas. OWNER: W4 (viewport-math, local qwen3).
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

/** Clamp zoom into [MIN_ZOOM, MAX_ZOOM]. NaN -> 1. */
export function clampZoom(zoom: number): number {
  // TODO(W4)
  return zoom
}

/**
 * Fits the entire board inside the canvas, centered, with `padding` screen px on each side
 * (default 24). Zoom = clampZoom(min((width - 2*pad) / boardW, (height - 2*pad) / boardH)),
 * never greater than 1. The resulting board is centered horizontally and vertically:
 * screen offset of board origin = ((width - boardW*zoom)/2, (height - boardH*zoom)/2),
 * so vp.x = -offsetX / zoom, vp.y = -offsetY / zoom.
 * Degenerate canvas sizes (<= 0) must still return a finite viewport (fall back to zoom MIN_ZOOM, x/y 0).
 */
export function fitViewport(
  canvas: Size,
  board: BoardSize,
  padding: number = 24,
): Viewport {
  // TODO(W4)
  return { x: 0, y: 0, zoom: 1 }
}

/**
 * Zooms by `factor` while keeping the board point currently under screen (screenX, screenY)
 * fixed at that same screen position. newZoom = clampZoom(vp.zoom * factor);
 * board point under anchor: bx = vp.x + screenX / vp.zoom, by = vp.y + screenY / vp.zoom;
 * new x = bx - screenX / newZoom, new y = by - screenY / newZoom.
 */
export function zoomAt(
  vp: Viewport,
  screenX: number,
  screenY: number,
  factor: number,
): Viewport {
  // TODO(W4)
  void screenX
  void screenY
  void factor
  return { ...vp }
}

/** Moves the view by a screen-pixel drag delta: new x = vp.x - dxScreen / zoom, new y = vp.y - dyScreen / zoom. */
export function panBy(vp: Viewport, dxScreen: number, dyScreen: number): Viewport {
  // TODO(W4)
  void dxScreen
  void dyScreen
  return { ...vp }
}

/**
 * Keeps at least `margin` screen px (default 48) of the board visible inside the canvas:
 * in screen space, boardLeft = -vp.x * zoom, boardRight = boardLeft + cols*cellSize*zoom
 * (same for y with rows). Clamp vp.x/vp.y (never change zoom) so that:
 *   boardRight >= margin, boardLeft <= width - margin,
 *   boardBottom >= margin, boardTop <= height - margin.
 * Equivalently x must lie within [ (boardW - width + margin)/zoom ... ] — derive and verify in tests.
 */
export function clampViewport(
  vp: Viewport,
  canvas: Size,
  board: BoardSize,
  margin: number = 48,
): Viewport {
  // TODO(W4)
  void canvas
  void board
  void margin
  return { ...vp }
}

/** Board-space point -> screen-space point. */
export function boardToScreen(vp: Viewport, bx: number, by: number): { x: number; y: number } {
  // TODO(W4)
  void bx
  void by
  return { x: 0, y: 0 }
}

/** Screen-space point -> board-space point. */
export function screenToBoard(vp: Viewport, sx: number, sy: number): { x: number; y: number } {
  // TODO(W4)
  void sx
  void sy
  return { x: 0, y: 0 }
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
  // TODO(W4)
  void sx
  void sy
  void cellSize
  return { row: 0, col: 0 }
}

/**
 * Half-open range of cells intersecting the canvas:
 * rowStart = clamp(floor(vp.y / cellSize), 0, rows)
 * rowEnd   = clamp(ceil((vp.y + canvas.height / zoom) / cellSize), 0, rows)
 * colStart = clamp(floor(vp.x / cellSize), 0, cols)
 * colEnd   = clamp(ceil((vp.x + canvas.width / zoom) / cellSize), 0, cols)
 * (rowStart may equal rowEnd when no rows are visible). Return { rowStart, rowEnd, colStart, colEnd }.
 */
export function visibleCellRange(
  vp: Viewport,
  canvas: Size,
  rows: number,
  cols: number,
  cellSize: number,
): { rowStart: number; rowEnd: number; colStart: number; colEnd: number } {
  // TODO(W4)
  void vp
  void canvas
  void rows
  void cols
  void cellSize
  return { rowStart: 0, rowEnd: 0, colStart: 0, colEnd: 0 }
}
