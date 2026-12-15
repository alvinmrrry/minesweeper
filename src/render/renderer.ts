/**
 * Canvas board renderer. OWNER: W2 (renderer).
 *
 * Uses the pure viewport math from ./viewport.ts and palette from ./theme.ts.
 * Renders on demand (no rAF loop required; controller calls render()).
 * Only draws visible cells (culling via visibleCellRange) so the 100x100 board stays fast.
 */
import { CELL_SIZE } from '../core/constants'
import type { GameState } from '../core/types'
import type { Viewport } from './viewport'

export interface PointerState {
  /** hovered cell (may be outside board; renderer ignores out-of-bounds) */
  row: number
  col: number
  /** left button held down on this cell (pressed relief) */
  pressed: boolean
  /** neutral/chord highlight (both buttons held or middle button down) */
  chord: boolean
}

export class BoardRenderer {
  readonly canvas: HTMLCanvasElement
  readonly cellSize: number
  /** called whenever the viewport changes (zoom/pan/fit/resize) so the UI can refresh its zoom label */
  onViewportChange: (() => void) | null = null

  constructor(canvas: HTMLCanvasElement, options?: { cellSize?: number }) {
    // TODO(W2)
    this.canvas = canvas
    this.cellSize = options?.cellSize ?? CELL_SIZE
  }

  setGame(_game: GameState): void {
    // TODO(W2)
  }

  getGame(): GameState | null {
    // TODO(W2)
    return null
  }

  getViewport(): Viewport {
    // TODO(W2)
    return { x: 0, y: 0, zoom: 1 }
  }

  setViewport(_vp: Viewport): void {
    // TODO(W2)
  }

  /** Fit the whole board into the canvas. */
  fit(): void {
    // TODO(W2)
  }

  /** Sync canvas backing store to CSS size * devicePixelRatio and clamp/re-fit as appropriate. */
  resize(): void {
    // TODO(W2)
  }

  /** Zoom around an anchor screen point (defaults to canvas center). Applies clampViewport. */
  zoomBy(_factor: number, _anchorScreenX?: number, _anchorScreenY?: number): void {
    // TODO(W2)
  }

  /** Pan by screen-pixel delta. Applies clampViewport. */
  panBy(_dxScreen: number, _dyScreen: number): void {
    // TODO(W2)
  }

  /** Cell under screen point, or null when outside the board. */
  screenToCell(_sx: number, _sy: number): { row: number; col: number } | null {
    // TODO(W2)
    return null
  }

  /** Draw the current game state. When status === 'lost', reveal all mines and mark wrong flags. */
  render(_pointer?: PointerState | null): void {
    // TODO(W2)
  }

  destroy(): void {
    // TODO(W2)
  }
}
