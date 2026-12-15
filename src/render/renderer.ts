/**
 * Canvas board renderer. OWNER: W2 (renderer).
 *
 * Uses the pure viewport math from ./viewport.ts and palette from ./theme.ts.
 * Renders on demand (no rAF loop required; controller calls render()).
 * Only draws visible cells (culling via visibleCellRange) so the 100x100 board stays fast.
 */
import { CELL_SIZE } from '../core/constants'
import { getAdjacent, getCellMine, getCellVisual } from '../core/board'
import type { GameState } from '../core/types'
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

function drawRevealedCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  adjacent: number,
  drawText: boolean,
  drawGrid: boolean,
): void {
  ctx.fillStyle = THEME.revealedFill
  ctx.fillRect(x, y, w, h)

  if (drawGrid) {
    ctx.fillStyle = THEME.revealedLine
    ctx.fillRect(x, y + h - 1, w, 1)
    ctx.fillRect(x + w - 1, y, 1, h)
  }

  if (adjacent > 0 && drawText) {
    ctx.fillStyle = numberColor(adjacent)
    const label = NUMBER_TEXT[adjacent] ?? String(adjacent)
    const cx = Math.round(x + w / 2)
    const cy = Math.round(y + h / 2)
    ctx.fillText(label, cx, cy)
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
    this.commitViewport(vp, Boolean(this.game))
  }

  /** Fit the whole board into the canvas. */
  fit(): void {
    if (this.destroyed) return
    if (!this.game) {
      this.commitViewport({ x: 0, y: 0, zoom: 1 }, false)
      return
    }
    const fitted = fitViewport(this.canvasSizeRef(), this.boardSizeRef(), FIT_PADDING)
    this.commitViewport(fitted, true)
  }

  /** Sync canvas backing store to CSS size * devicePixelRatio and clamp/re-fit as appropriate. */
  resize(): void {
    if (this.destroyed) return
    const canvas = this.canvas

    // CSS size: prefer layout size, otherwise canvas attribute size, otherwise 800x600.
    let cssW = canvas.clientWidth
    let cssH = canvas.clientHeight
    if (!(cssW > 0) || !Number.isFinite(cssW)) cssW = canvas.width
    if (!(cssH > 0) || !Number.isFinite(cssH)) cssH = canvas.height
    if (!(cssW > 0) || !Number.isFinite(cssW)) cssW = 800
    if (!(cssH > 0) || !Number.isFinite(cssH)) cssH = 600

    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1
    const dpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1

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

    // Keep the existing zoom/pan; only clamp it to the new canvas/board.
    // If there is no game yet, keep the current viewport as-is (sanitized).
    this.commitViewport(this.viewport, Boolean(this.game))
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
    this.commitViewport(zoomed, true)
  }

  /** Pan by screen-pixel delta. Applies clampViewport. */
  panBy(dxScreen: number, dyScreen: number): void {
    if (this.destroyed || !this.game) return
    const dx = Number.isFinite(dxScreen) ? dxScreen : 0
    const dy = Number.isFinite(dyScreen) ? dyScreen : 0
    const panned = panViewportBy(this.viewport, dx, dy)
    this.commitViewport(panned, true)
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

    for (let ri = 0; ri < rowCount; ri++) {
      const row = rowStart + ri
      const y0 = this.yEdges[ri]
      const y1 = this.yEdges[ri + 1]
      const h = y1 - y0
      if (h <= 0) continue

      const chordRow = chordActive && Math.abs(row - pointerRow) <= 1
      const isPointerRow = row === pointerRow

      for (let ci = 0; ci < colCount; ci++) {
        const col = colStart + ci
        const x0 = this.xEdges[ci]
        const x1 = this.xEdges[ci + 1]
        const w = x1 - x0
        if (w <= 0) continue

        const visual = getCellVisual(game, row, col)
        const isHovered = hoverActive && isPointerRow && col === pointerCol
        const isPressed = pressedActive && isHovered
        const isChord =
          chordRow && (col === pointerCol || col === pointerCol - 1 || col === pointerCol + 1)

        if (visual === 'hidden') {
          drawHiddenTile(ctx, x0, y0, w, h, cellPx, isPressed)
          if (lost && getCellMine(game, row, col)) {
            drawMineGlyph(ctx, x0, y0, w, h, mineDetail, false)
          }
        } else if (visual === 'flagged') {
          drawHiddenTile(ctx, x0, y0, w, h, cellPx, isPressed)
          if (lost && !getCellMine(game, row, col)) {
            ctx.fillStyle = THEME.wrongFlagBg
            ctx.fillRect(x0, y0, w, h)
            drawFlagGlyph(ctx, x0, y0, w, h, flagDetail)
            drawWrongFlagCross(ctx, x0, y0, w, h)
          } else {
            drawFlagGlyph(ctx, x0, y0, w, h, flagDetail)
          }
        } else {
          // revealed
          if (lost && getCellMine(game, row, col)) {
            ctx.fillStyle = THEME.mineExplodedBg
            ctx.fillRect(x0, y0, w, h)
            drawMineGlyph(ctx, x0, y0, w, h, mineDetail, true)
          } else {
            const adjacent = getAdjacent(game, row, col)
            drawRevealedCell(ctx, x0, y0, w, h, adjacent, drawText, drawGrid)
          }
        }

        if (isChord) {
          ctx.fillStyle = THEME.chordHighlight
          ctx.fillRect(x0, y0, w, h)
        }
        if (isHovered && !isPressed) {
          ctx.fillStyle = visual === 'revealed' ? THEME.revealedHover : THEME.hoverOverlay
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
