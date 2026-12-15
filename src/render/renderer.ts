/**
 * Canvas board renderer. OWNER: W2 (renderer).
 *
 * Uses the pure viewport math from ./viewport.ts and palette from ./theme.ts.
 * Renders on demand (no rAF loop required; controller calls render()).
 * Only draws visible cells (culling via visibleCellRange) so the 100x100 board stays fast.
 */
import { CELL_SIZE } from '../core/constants'
import { FLAG_FLAGGED, FLAG_MINE, FLAG_REVEALED, type GameState } from '../core/types'
import { numberColor, THEME } from './theme'
import {
  boardToScreen,
  clampViewport,
  clampZoom,
  fitViewport,
  panBy as panViewportBy,
  screenToCell as viewportScreenToCell,
  visibleCellRange,
  zoomAt,
  type BoardSize,
  type Size,
  type Viewport,
} from './viewport'

export interface PointerState {
  /** hovered cell (may be outside board; renderer ignores out-of-bounds) */
  row: number
  col: number
  /** left button held down on this cell (pressed relief) */
  pressed: boolean
  /** neutral/chord highlight (both buttons held or middle button down) */
  chord: boolean
}

/* -------------------------------------------------------------------------- */
/* Pure LOD / typography helpers (Node-safe, unit-tested in tests/renderer)   */
/* -------------------------------------------------------------------------- */

/** Number glyph size relative to the drawn cell size. */
export const NUMBER_FONT_RATIO = 0.62
/** Below this cell size (screen px), skip drawing numbers to stay fast. */
export const MIN_TEXT_CELL_PX = 7
/** Below this cell size, simplify flags/mines (skip poles/spikes). */
export const MIN_DETAIL_CELL_PX = 8
/** Below this cell size, skip per-cell grid/inset lines (LOD). */
export const MIN_GRID_CELL_PX = 9
/** Below this cell size, replace 5-rect beveled hidden tiles with a fill + thin grid (LOD). */
export const MIN_BEVEL_CELL_PX = 8

/** Font size in CSS px for a cell drawn at `cellPx` screen px. 0 for invalid input. */
export function chooseNumberFontSize(cellPx: number): number {
  if (!Number.isFinite(cellPx) || cellPx <= 0) return 0
  return cellPx * NUMBER_FONT_RATIO
}

/** Whether revealed numbers should be drawn at this cell size. */
export function shouldDrawText(cellPx: number): boolean {
  return Number.isFinite(cellPx) && cellPx >= MIN_TEXT_CELL_PX
}

/** Whether detailed flag/mine glyphs (pole/base/spikes) should be drawn. */
export function shouldDrawFlagDetail(cellPx: number): boolean {
  return Number.isFinite(cellPx) && cellPx >= MIN_DETAIL_CELL_PX
}

export function shouldDrawMineDetail(cellPx: number): boolean {
  return Number.isFinite(cellPx) && cellPx >= MIN_DETAIL_CELL_PX
}

/** Whether revealed cells get the subtle inset grid line at this cell size. */
export function shouldDrawGrid(cellPx: number): boolean {
  return Number.isFinite(cellPx) && cellPx >= MIN_GRID_CELL_PX
}

/** Whether hidden tiles get the classic beveled relief (skipped when cells are tiny). */
export function shouldDrawBevel(cellPx: number): boolean {
  return Number.isFinite(cellPx) && cellPx >= MIN_BEVEL_CELL_PX
}

/* -------------------------------------------------------------------------- */
/* Internal constants                                                         */
/* -------------------------------------------------------------------------- */

const FIT_PADDING = 24
const PAN_MARGIN = 48
const BOARD_FRAME_PAD = 4
const BOARD_FRAME_WIDTH = 2
const NUMBER_FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif'
const NUMBER_TEXT = ['', '1', '2', '3', '4', '5', '6', '7', '8']
const NUMBER_FONT_WEIGHT = 700

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  const n = Math.trunc(value)
  if (n < min) return min
  if (n > max) return max
  return n
}

function viewportsEqual(a: Viewport, b: Viewport): boolean {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom
}

/* -------------------------------------------------------------------------- */
/* Draw helpers                                                               */
/* -------------------------------------------------------------------------- */

function drawHiddenTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cellPx: number,
  pressed: boolean,
): void {
  const minDim = Math.min(w, h)
  let bevel = Math.max(1, Math.floor(cellPx * 0.12))
  const maxBevel = Math.max(1, Math.floor((minDim - 1) / 2))
  if (bevel > maxBevel) bevel = maxBevel
  const bw = Math.min(bevel, w)
  const bh = Math.min(bevel, h)

  ctx.fillStyle = pressed ? THEME.pressedFill : THEME.hiddenFill
  ctx.fillRect(x, y, w, h)

  if (pressed) {
    // Sunken: dark top/left, light bottom/right.
    ctx.fillStyle = THEME.hiddenDark
    ctx.fillRect(x, y, w, bh)
    ctx.fillRect(x, y, bw, h)
    ctx.fillStyle = THEME.hiddenLight
    ctx.fillRect(x, y + h - bh, w, bh)
    ctx.fillRect(x + w - bw, y, bw, h)
  } else {
    // Raised: light top/left, dark bottom/right.
    ctx.fillStyle = THEME.hiddenLight
    ctx.fillRect(x, y, w, bh)
    ctx.fillRect(x, y, bw, h)
    ctx.fillStyle = THEME.hiddenDark
    ctx.fillRect(x, y + h - bh, w, bh)
    ctx.fillRect(x + w - bw, y, bw, h)
  }
}

function drawFlagGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  detailed: boolean,
): void {
  const cx = x + w / 2
  const cy = y + h / 2
  const s = Math.min(w, h)

  if (!detailed) {
    // Compact LOD: just the red pennant.
    const poleX = cx - s * 0.12
    ctx.fillStyle = THEME.flagColor
    ctx.beginPath()
    ctx.moveTo(poleX, cy - s * 0.26)
    ctx.lineTo(cx + s * 0.24, cy - s * 0.12)
    ctx.lineTo(poleX, cy + s * 0.02)
    ctx.closePath()
    ctx.fill()
    return
  }

  const poleX = cx - s * 0.1
  const topY = cy - s * 0.3
  const bottomY = cy + s * 0.27

  // Pole
  ctx.strokeStyle = THEME.flagPole
  ctx.lineWidth = Math.max(1, s * 0.07)
  ctx.beginPath()
  ctx.moveTo(poleX, topY)
  ctx.lineTo(poleX, bottomY)
  ctx.stroke()

  // Base
  ctx.strokeStyle = THEME.flagBase
  ctx.lineWidth = Math.max(1, s * 0.09)
  ctx.beginPath()
  ctx.moveTo(cx - s * 0.24, bottomY)
  ctx.lineTo(cx + s * 0.14, bottomY)
  ctx.stroke()

  // Pennant
  ctx.fillStyle = THEME.flagColor
  ctx.beginPath()
  ctx.moveTo(poleX, topY)
  ctx.lineTo(cx + s * 0.24, topY + s * 0.13)
  ctx.lineTo(poleX, topY + s * 0.29)
  ctx.closePath()
  ctx.fill()
}

function drawWrongFlagCross(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const s = Math.min(w, h)
  const inset = s * 0.16
  const x0 = x + inset
  const y0 = y + inset
  const x1 = x + w - inset
  const y1 = y + h - inset
  const lw = Math.max(1, s * 0.12)

  // Dark under-stroke keeps the cross legible over the red flag.
  ctx.lineCap = 'round'
  ctx.strokeStyle = THEME.wrongFlagOutline
  ctx.lineWidth = lw + Math.max(1, s * 0.06)
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.moveTo(x1, y0)
  ctx.lineTo(x0, y1)
  ctx.stroke()

  ctx.strokeStyle = THEME.wrongFlagColor
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.moveTo(x1, y0)
  ctx.lineTo(x0, y1)
  ctx.stroke()
}

function drawMineGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  detailed: boolean,
  exploded: boolean,
): void {
  const cx = x + w / 2
  const cy = y + h / 2
  const s = Math.min(w, h)
  const color = exploded ? THEME.mineColor : THEME.mineHiddenColor

  ctx.fillStyle = color

  if (!detailed) {
    // Compact LOD: simple mine dot.
    ctx.beginPath()
    ctx.arc(cx, cy, Math.max(1, s * 0.24), 0, Math.PI * 2)
    ctx.fill()
    return
  }

  const radius = s * 0.22
  const spike = s * 0.34
  const diagonal = spike * 0.68
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, s * 0.075)
  ctx.beginPath()
  ctx.moveTo(cx - spike, cy)
  ctx.lineTo(cx + spike, cy)
  ctx.moveTo(cx, cy - spike)
  ctx.lineTo(cx, cy + spike)
  ctx.moveTo(cx - diagonal, cy - diagonal)
  ctx.lineTo(cx + diagonal, cy + diagonal)
  ctx.moveTo(cx + diagonal, cy - diagonal)
  ctx.lineTo(cx - diagonal, cy + diagonal)
  ctx.stroke()

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()

  // Small specular highlight.
  ctx.fillStyle = THEME.mineHighlight
  ctx.beginPath()
  ctx.arc(cx - radius * 0.35, cy - radius * 0.35, Math.max(0.75, radius * 0.28), 0, Math.PI * 2)
  ctx.fill()
}

/* -------------------------------------------------------------------------- */
/* BoardRenderer                                                              */
/* -------------------------------------------------------------------------- */

export class BoardRenderer {
  readonly canvas: HTMLCanvasElement
  readonly cellSize: number
  /** called whenever the viewport changes (zoom/pan/fit/resize) so the UI can refresh its zoom label */
  onViewportChange: (() => void) | null = null

  private ctx: CanvasRenderingContext2D | null
  private game: GameState | null = null
  private viewport: Viewport = { x: 0, y: 0, zoom: 1 }
  private cssWidth = 800
  private cssHeight = 600
  private dpr = 1
  private destroyed = false
  /** True while the viewport is the automatic whole-board fit (re-fit on resize). */
  private isFitted = true

  // Reused scratch objects/arrays to avoid per-render/per-cell allocations.
  private readonly canvasSize: Size = { width: 800, height: 600 }
  private readonly boardSize: BoardSize = { rows: 0, cols: 0, cellSize: CELL_SIZE }
  private xEdges: number[] = []
  private yEdges: number[] = []

  constructor(canvas: HTMLCanvasElement, options?: { cellSize?: number }) {
    this.canvas = canvas
    this.cellSize = options?.cellSize ?? CELL_SIZE
    this.boardSize.cellSize = this.cellSize
    this.ctx = canvas.getContext('2d')
    this.resize()
    this.fit()
  }

  setGame(game: GameState): void {
    if (this.destroyed) return
    // Do not force-fit: the controller is responsible for calling fit() for a new game/preset.
    this.game = game
  }

  getGame(): GameState | null {
    return this.game
  }

  getViewport(): Viewport {
    return { ...this.viewport }
  }

  setViewport(vp: Viewport): void {
    if (this.destroyed) return
    if (this.commitViewport(vp, Boolean(this.game))) this.isFitted = false
  }

  /** Fit the whole board into the canvas. */
  fit(): void {
    if (this.destroyed) return
    if (!this.game) {
      this.commitViewport({ x: 0, y: 0, zoom: 1 }, false)
      this.isFitted = true
      return
    }
    const fitted = fitViewport(this.canvasSizeRef(), this.boardSizeRef(), FIT_PADDING)
    this.commitViewport(fitted, true)
    this.isFitted = true
  }

  /** Sync canvas backing store to CSS size * devicePixelRatio and clamp/re-fit as appropriate. */
  resize(): void {
    if (this.destroyed) return
    const canvas = this.canvas

    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1
    const dpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1

    // CSS size: prefer layout size. When layout size is unavailable, the canvas
    // backing-store attributes are already DPR-scaled, so divide by dpr before
    // feeding them back as CSS size (otherwise repeated resize() inflates them).
    let cssW = canvas.clientWidth
    let cssH = canvas.clientHeight
    if (!(cssW > 0) || !Number.isFinite(cssW)) {
      cssW = canvas.width > 0 && Number.isFinite(canvas.width) ? canvas.width / dpr : 800
    }
    if (!(cssH > 0) || !Number.isFinite(cssH)) {
      cssH = canvas.height > 0 && Number.isFinite(canvas.height) ? canvas.height / dpr : 600
    }
    if (!(cssW > 0) || !Number.isFinite(cssW)) cssW = 800
    if (!(cssH > 0) || !Number.isFinite(cssH)) cssH = 600

    this.cssWidth = cssW
    this.cssHeight = cssH
    this.dpr = dpr

    const backingW = Math.max(1, Math.round(cssW * dpr))
    const backingH = Math.max(1, Math.round(cssH * dpr))
    if (canvas.width !== backingW) canvas.width = backingW
    if (canvas.height !== backingH) canvas.height = backingH

    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    // While the viewport is still the automatic fit, re-fit to the new canvas size
    // (keeps the board fully visible on narrow/mobile resize). Once the user has
    // zoomed or panned, preserve their transform and only clamp it.
    if (this.game && this.isFitted) {
      this.fit()
    } else {
      this.commitViewport(this.viewport, Boolean(this.game))
    }
  }

  /** Zoom around an anchor screen point (defaults to canvas center). Applies clampViewport. */
  zoomBy(factor: number, anchorScreenX?: number, anchorScreenY?: number): void {
    if (this.destroyed || !this.game) return
    if (!Number.isFinite(factor) || factor <= 0) return
    const ax =
      typeof anchorScreenX === 'number' && Number.isFinite(anchorScreenX)
        ? anchorScreenX
        : this.cssWidth / 2
    const ay =
      typeof anchorScreenY === 'number' && Number.isFinite(anchorScreenY)
        ? anchorScreenY
        : this.cssHeight / 2
    const zoomed = zoomAt(this.viewport, ax, ay, factor)
    if (this.commitViewport(zoomed, true)) this.isFitted = false
  }

  /** Pan by screen-pixel delta. Applies clampViewport. */
  panBy(dxScreen: number, dyScreen: number): void {
    if (this.destroyed || !this.game) return
    const dx = Number.isFinite(dxScreen) ? dxScreen : 0
    const dy = Number.isFinite(dyScreen) ? dyScreen : 0
    const panned = panViewportBy(this.viewport, dx, dy)
    if (this.commitViewport(panned, true)) this.isFitted = false
  }

  /** Cell under screen point, or null when outside the board. */
  screenToCell(sx: number, sy: number): { row: number; col: number } | null {
    if (this.destroyed || !this.game) return null
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null
    const cell = viewportScreenToCell(this.viewport, sx, sy, this.cellSize)
    if (!cell || !Number.isFinite(cell.row) || !Number.isFinite(cell.col)) return null
    const rows = this.game.config.rows
    const cols = this.game.config.cols
    if (cell.row < 0 || cell.row >= rows || cell.col < 0 || cell.col >= cols) return null
    return cell
  }

  /** Draw the current game state. When status === 'lost', reveal all mines and mark wrong flags. */
  render(pointer?: PointerState | null): void {
    if (this.destroyed) return
    const ctx = this.ctx
    if (!ctx) return

    // Safe fallback when render() is called before resize() / on a freshly attached canvas.
    if (
      !(this.cssWidth > 0) ||
      !(this.cssHeight > 0) ||
      this.canvas.width <= 0 ||
      this.canvas.height <= 0
    ) {
      this.resize()
    }

    const width = this.cssWidth
    const height = this.cssHeight

    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.fillStyle = THEME.background
    ctx.fillRect(0, 0, width, height)

    const game = this.game
    if (!game) {
      ctx.restore()
      return
    }

    const rows = game.config.rows
    const cols = game.config.cols
    if (rows <= 0 || cols <= 0) {
      ctx.restore()
      return
    }

    const vp = this.viewport
    const cellPx = this.cellSize * vp.zoom
    if (!Number.isFinite(cellPx) || cellPx <= 0) {
      ctx.restore()
      return
    }

    const origin = boardToScreen(vp, 0, 0)
    const originX = origin.x
    const originY = origin.y
    if (!Number.isFinite(originX) || !Number.isFinite(originY)) {
      ctx.restore()
      return
    }

    const boardLeft = Math.round(originX)
    const boardTop = Math.round(originY)
    const boardRight = Math.round(originX + cols * cellPx)
    const boardBottom = Math.round(originY + rows * cellPx)
    const frameW = boardRight - boardLeft + BOARD_FRAME_PAD * 2
    const frameH = boardBottom - boardTop + BOARD_FRAME_PAD * 2

    // Board backdrop and frame.
    ctx.fillStyle = THEME.boardBackdrop
    ctx.fillRect(boardLeft - BOARD_FRAME_PAD, boardTop - BOARD_FRAME_PAD, frameW, frameH)
    ctx.strokeStyle = THEME.boardBorder
    ctx.lineWidth = BOARD_FRAME_WIDTH
    ctx.strokeRect(
      boardLeft - BOARD_FRAME_PAD + BOARD_FRAME_WIDTH / 2,
      boardTop - BOARD_FRAME_PAD + BOARD_FRAME_WIDTH / 2,
      Math.max(0, frameW - BOARD_FRAME_WIDTH),
      Math.max(0, frameH - BOARD_FRAME_WIDTH),
    )

    const sizeRef = this.canvasSizeRef()
    const range = visibleCellRange(vp, sizeRef, rows, cols, this.cellSize)
    const rowStart = clampInt(range.rowStart, 0, rows)
    const rowEnd = clampInt(range.rowEnd, 0, rows)
    const colStart = clampInt(range.colStart, 0, cols)
    const colEnd = clampInt(range.colEnd, 0, cols)
    if (rowEnd <= rowStart || colEnd <= colStart) {
      ctx.restore()
      return
    }

    const colCount = colEnd - colStart
    const rowCount = rowEnd - rowStart
    if (this.xEdges.length < colCount + 1) this.xEdges = new Array(colCount + 1)
    if (this.yEdges.length < rowCount + 1) this.yEdges = new Array(rowCount + 1)
    for (let i = 0; i <= colCount; i++) {
      this.xEdges[i] = Math.round(originX + (colStart + i) * cellPx)
    }
    for (let i = 0; i <= rowCount; i++) {
      this.yEdges[i] = Math.round(originY + (rowStart + i) * cellPx)
    }

    const drawText = shouldDrawText(cellPx)
    const drawGrid = shouldDrawGrid(cellPx)
    const drawBevel = shouldDrawBevel(cellPx)
    const flagDetail = shouldDrawFlagDetail(cellPx)
    const mineDetail = shouldDrawMineDetail(cellPx)

    if (drawText) {
      const fontSize = chooseNumberFontSize(cellPx)
      ctx.font = `${NUMBER_FONT_WEIGHT} ${fontSize.toFixed(2)}px ${NUMBER_FONT_FAMILY}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
    }
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const status = game.status
    const lost = status === 'lost'
    const won = status === 'won'
    const interactive = !lost && !won

    const pointerRow = pointer ? pointer.row : -1
    const pointerCol = pointer ? pointer.col : -1
    const pointerInBounds =
      interactive &&
      !!pointer &&
      Number.isFinite(pointerRow) &&
      Number.isFinite(pointerCol) &&
      pointerRow >= 0 &&
      pointerRow < rows &&
      pointerCol >= 0 &&
      pointerCol < cols
    const hoverActive = pointerInBounds
    const pressedActive = pointerInBounds && !!pointer?.pressed
    const chordActive = pointerInBounds && !!pointer?.chord

    const cells = game.cells
    const adjacent = game.adjacent
    const bevelBase = Math.max(1, Math.floor(cellPx * 0.12))
    const pressedHidden =
      pressedActive &&
      pointerRow >= rowStart &&
      pointerRow < rowEnd &&
      pointerCol >= colStart &&
      pointerCol < colEnd &&
      !(cells[pointerRow * cols + pointerCol] & FLAG_REVEALED)

    // Batched tile passes: draw all hidden/flagged tiles grouped by fill style so the
    // 10,000-cell giant board at fit zoom does not switch fillStyle per cell.
    ctx.fillStyle = THEME.hiddenFill
    for (let ri = 0; ri < rowCount; ri++) {
      const row = rowStart + ri
      const y0 = this.yEdges[ri]
      const h = this.yEdges[ri + 1] - y0
      if (h <= 0) continue
      const rowBase = row * cols
      for (let ci = 0; ci < colCount; ci++) {
        const col = colStart + ci
        const bits = cells[rowBase + col]
        if (bits & FLAG_REVEALED) continue
        if (pressedHidden && row === pointerRow && col === pointerCol) continue
        const x0 = this.xEdges[ci]
        const w = this.xEdges[ci + 1] - x0
        if (w <= 0) continue
        ctx.fillRect(x0, y0, w, h)
      }
    }

    if (drawBevel) {
      ctx.fillStyle = THEME.hiddenLight
      for (let ri = 0; ri < rowCount; ri++) {
        const row = rowStart + ri
        const y0 = this.yEdges[ri]
        const h = this.yEdges[ri + 1] - y0
        if (h <= 0) continue
        const rowBase = row * cols
        for (let ci = 0; ci < colCount; ci++) {
          const col = colStart + ci
          const bits = cells[rowBase + col]
          if (bits & FLAG_REVEALED) continue
          if (pressedHidden && row === pointerRow && col === pointerCol) continue
          const x0 = this.xEdges[ci]
          const w = this.xEdges[ci + 1] - x0
          if (w <= 0) continue
          const minDim = w < h ? w : h
          const maxBevel = Math.floor((minDim - 1) / 2)
          let bevel = bevelBase
          if (maxBevel < 1) bevel = 1
          else if (bevel > maxBevel) bevel = maxBevel
          ctx.fillRect(x0, y0, w, Math.min(bevel, h))
          ctx.fillRect(x0, y0, Math.min(bevel, w), h)
        }
      }

      ctx.fillStyle = THEME.hiddenDark
      for (let ri = 0; ri < rowCount; ri++) {
        const row = rowStart + ri
        const y0 = this.yEdges[ri]
        const h = this.yEdges[ri + 1] - y0
        if (h <= 0) continue
        const rowBase = row * cols
        for (let ci = 0; ci < colCount; ci++) {
          const col = colStart + ci
          const bits = cells[rowBase + col]
          if (bits & FLAG_REVEALED) continue
          if (pressedHidden && row === pointerRow && col === pointerCol) continue
          const x0 = this.xEdges[ci]
          const w = this.xEdges[ci + 1] - x0
          if (w <= 0) continue
          const minDim = w < h ? w : h
          const maxBevel = Math.floor((minDim - 1) / 2)
          let bevel = bevelBase
          if (maxBevel < 1) bevel = 1
          else if (bevel > maxBevel) bevel = maxBevel
          const bw = Math.min(bevel, w)
          const bh = Math.min(bevel, h)
          ctx.fillRect(x0, y0 + h - bh, w, bh)
          ctx.fillRect(x0 + w - bw, y0, bw, h)
        }
      }
    } else if (cellPx >= 3) {
      // Tiny cells: a 1px grid separates tiles far more cheaply than 4 bevel rects.
      ctx.fillStyle = THEME.hiddenDark
      for (let ri = 0; ri < rowCount; ri++) {
        const row = rowStart + ri
        const y0 = this.yEdges[ri]
        const h = this.yEdges[ri + 1] - y0
        if (h <= 0) continue
        const rowBase = row * cols
        for (let ci = 0; ci < colCount; ci++) {
          const col = colStart + ci
          const bits = cells[rowBase + col]
          if (bits & FLAG_REVEALED) continue
          if (pressedHidden && row === pointerRow && col === pointerCol) continue
          const x0 = this.xEdges[ci]
          const w = this.xEdges[ci + 1] - x0
          if (w <= 0) continue
          ctx.fillRect(x0, y0 + h - 1, w, 1)
          ctx.fillRect(x0 + w - 1, y0, 1, h)
        }
      }
    }

    if (pressedHidden) {
      const ri = pointerRow - rowStart
      const ci = pointerCol - colStart
      const x0 = this.xEdges[ci]
      const y0 = this.yEdges[ri]
      const w = this.xEdges[ci + 1] - x0
      const h = this.yEdges[ri + 1] - y0
      if (w > 0 && h > 0) drawHiddenTile(ctx, x0, y0, w, h, cellPx, true)
    }

    // Revealed cell backgrounds (normal + exploded mine background on loss).
    ctx.fillStyle = THEME.revealedFill
    for (let ri = 0; ri < rowCount; ri++) {
      const row = rowStart + ri
      const y0 = this.yEdges[ri]
      const h = this.yEdges[ri + 1] - y0
      if (h <= 0) continue
      const rowBase = row * cols
      for (let ci = 0; ci < colCount; ci++) {
        const col = colStart + ci
        const bits = cells[rowBase + col]
        if (!(bits & FLAG_REVEALED)) continue
        if (lost && bits & FLAG_MINE) continue
        const x0 = this.xEdges[ci]
        const w = this.xEdges[ci + 1] - x0
        if (w <= 0) continue
        ctx.fillRect(x0, y0, w, h)
      }
    }
    if (lost) {
      ctx.fillStyle = THEME.mineExplodedBg
      for (let ri = 0; ri < rowCount; ri++) {
        const row = rowStart + ri
        const y0 = this.yEdges[ri]
        const h = this.yEdges[ri + 1] - y0
        if (h <= 0) continue
        const rowBase = row * cols
        for (let ci = 0; ci < colCount; ci++) {
          const col = colStart + ci
          const bits = cells[rowBase + col]
          if (!(bits & FLAG_REVEALED) || !(bits & FLAG_MINE)) continue
          const x0 = this.xEdges[ci]
          const w = this.xEdges[ci + 1] - x0
          if (w <= 0) continue
          ctx.fillRect(x0, y0, w, h)
        }
      }
    }

    if (drawGrid) {
      ctx.fillStyle = THEME.revealedLine
      for (let ri = 0; ri < rowCount; ri++) {
        const row = rowStart + ri
        const y0 = this.yEdges[ri]
        const h = this.yEdges[ri + 1] - y0
        if (h <= 0) continue
        const rowBase = row * cols
        for (let ci = 0; ci < colCount; ci++) {
          const col = colStart + ci
          const bits = cells[rowBase + col]
          if (!(bits & FLAG_REVEALED)) continue
          if (lost && bits & FLAG_MINE) continue
          const x0 = this.xEdges[ci]
          const w = this.xEdges[ci + 1] - x0
          if (w <= 0) continue
          ctx.fillRect(x0, y0 + h - 1, w, 1)
          ctx.fillRect(x0 + w - 1, y0, 1, h)
        }
      }
    }

    // Glyphs, numbers and pointer highlights.
    for (let ri = 0; ri < rowCount; ri++) {
      const row = rowStart + ri
      const y0 = this.yEdges[ri]
      const h = this.yEdges[ri + 1] - y0
      if (h <= 0) continue
      const rowBase = row * cols
      const chordRow = chordActive && Math.abs(row - pointerRow) <= 1
      const isPointerRow = row === pointerRow

      for (let ci = 0; ci < colCount; ci++) {
        const col = colStart + ci
        const idx = rowBase + col
        const bits = cells[idx]
        const x0 = this.xEdges[ci]
        const w = this.xEdges[ci + 1] - x0
        if (w <= 0) continue

        const visualRevealed = (bits & FLAG_REVEALED) !== 0
        const isHovered = hoverActive && isPointerRow && col === pointerCol
        const isPressed = pressedActive && isHovered
        const isChord =
          chordRow && (col === pointerCol || col === pointerCol - 1 || col === pointerCol + 1)

        if (visualRevealed) {
          if (lost && bits & FLAG_MINE) {
            drawMineGlyph(ctx, x0, y0, w, h, mineDetail, true)
          } else {
            const adj = adjacent[idx]
            if (adj > 0 && drawText) {
              ctx.fillStyle = numberColor(adj)
              const label = NUMBER_TEXT[adj] ?? String(adj)
              ctx.fillText(label, Math.round(x0 + w / 2), Math.round(y0 + h / 2))
            }
          }
        } else if (bits & FLAG_FLAGGED) {
          if (lost && !(bits & FLAG_MINE)) {
            ctx.fillStyle = THEME.wrongFlagBg
            ctx.fillRect(x0, y0, w, h)
            drawFlagGlyph(ctx, x0, y0, w, h, flagDetail)
            drawWrongFlagCross(ctx, x0, y0, w, h)
          } else {
            drawFlagGlyph(ctx, x0, y0, w, h, flagDetail)
          }
        } else if (lost && bits & FLAG_MINE) {
          drawMineGlyph(ctx, x0, y0, w, h, mineDetail, false)
        }

        if (isChord) {
          ctx.fillStyle = THEME.chordHighlight
          ctx.fillRect(x0, y0, w, h)
        }
        if (isHovered && !isPressed) {
          ctx.fillStyle = visualRevealed ? THEME.revealedHover : THEME.hoverOverlay
          ctx.fillRect(x0, y0, w, h)
        }
      }
    }

    if (won) {
      // Subtle win tint over the board and a crisp green border.
      ctx.fillStyle = THEME.winTint
      ctx.fillRect(boardLeft, boardTop, boardRight - boardLeft, boardBottom - boardTop)
      const inset = 1.5
      ctx.strokeStyle = THEME.winBorder
      ctx.lineWidth = 3
      ctx.strokeRect(
        boardLeft + inset,
        boardTop + inset,
        Math.max(0, boardRight - boardLeft - inset * 2),
        Math.max(0, boardBottom - boardTop - inset * 2),
      )
    }

    ctx.restore()
  }

  destroy(): void {
    this.destroyed = true
    this.game = null
    this.onViewportChange = null
    this.ctx = null
    this.xEdges.length = 0
    this.yEdges.length = 0
  }

  /* ------------------------------------------------------------------------ */
  /* Internals                                                                */
  /* ------------------------------------------------------------------------ */

  private canvasSizeRef(): Size {
    this.canvasSize.width = this.cssWidth
    this.canvasSize.height = this.cssHeight
    return this.canvasSize
  }

  private boardSizeRef(): BoardSize {
    const game = this.game
    this.boardSize.rows = game ? game.config.rows : 0
    this.boardSize.cols = game ? game.config.cols : 0
    this.boardSize.cellSize = this.cellSize
    return this.boardSize
  }

  private sanitizeViewport(vp: Viewport): Viewport {
    const zoomRaw = clampZoom(vp.zoom)
    const zoom = Number.isFinite(zoomRaw) && zoomRaw > 0 ? zoomRaw : 1
    const x = Number.isFinite(vp.x) ? vp.x : 0
    const y = Number.isFinite(vp.y) ? vp.y : 0
    return { x, y, zoom }
  }

  private commitViewport(next: Viewport, clamp: boolean): boolean {
    if (this.destroyed) return false
    let resolved = this.sanitizeViewport(next)
    if (clamp && this.game) {
      resolved = this.sanitizeViewport(
        clampViewport(resolved, this.canvasSizeRef(), this.boardSizeRef(), PAN_MARGIN),
      )
    }
    if (viewportsEqual(this.viewport, resolved)) return false
    this.viewport = resolved
    this.onViewportChange?.()
    return true
  }
}
