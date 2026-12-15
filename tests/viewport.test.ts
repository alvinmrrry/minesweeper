import { describe, expect, it } from 'vitest'
import {
  boardToScreen,
  clampViewport,
  clampZoom,
  fitViewport,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  screenToBoard,
  screenToCell,
  visibleCellRange,
  zoomAt,
  type BoardSize,
  type Viewport,
} from '../src/render/viewport'

const board100: BoardSize = { rows: 100, cols: 100, cellSize: 28 }
const board16: BoardSize = { rows: 16, cols: 16, cellSize: 28 }

describe('clampZoom', () => {
  it('clamps into [MIN_ZOOM, MAX_ZOOM]', () => {
    expect(clampZoom(0.0001)).toBe(MIN_ZOOM)
    expect(clampZoom(-5)).toBe(MIN_ZOOM)
    expect(clampZoom(100)).toBe(MAX_ZOOM)
    expect(clampZoom(1)).toBe(1)
    expect(clampZoom(0.5)).toBe(0.5)
  })

  it('maps NaN to 1 and infinities to bounds', () => {
    expect(clampZoom(Number.NaN)).toBe(1)
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(MAX_ZOOM)
    expect(clampZoom(Number.NEGATIVE_INFINITY)).toBe(MIN_ZOOM)
  })
})

describe('fitViewport', () => {
  it('fits and centers the 16x16 board', () => {
    const canvas = { width: 800, height: 600 }
    const vp = fitViewport(canvas, board16, 24)
    // board 448x448 -> avail 752x552 -> zoom = 552/448 > 1 -> clamped to 1
    expect(vp.zoom).toBe(1)
    expect(vp.x * vp.zoom * -1).toBeCloseTo((800 - 448) / 2, 5)
    expect(vp.y * vp.zoom * -1).toBeCloseTo((600 - 448) / 2, 5)
  })

  it('fits the 100x100 board zoomed out and centered', () => {
    const canvas = { width: 1200, height: 700 }
    const vp = fitViewport(canvas, board100, 24)
    // board 2800x2800 -> avail 1152x652 -> zoom = 652/2800
    const expectedZoom = 652 / 2800
    expect(vp.zoom).toBeCloseTo(expectedZoom, 10)
    expect(vp.zoom).toBeLessThan(1)
    const left = -vp.x * vp.zoom
    const top = -vp.y * vp.zoom
    expect(left).toBeCloseTo((1200 - 2800 * vp.zoom) / 2, 6)
    expect(top).toBeCloseTo(24, 6)
  })

  it('never zooms above 1 for a tiny board', () => {
    const vp = fitViewport({ width: 1200, height: 900 }, { rows: 9, cols: 9, cellSize: 28 })
    expect(vp.zoom).toBe(1)
  })

  it('handles degenerate sizes without NaN', () => {
    for (const canvas of [
      { width: 0, height: 0 },
      { width: -10, height: 50 },
    ]) {
      const vp = fitViewport(canvas, board16)
      expect(Number.isFinite(vp.x)).toBe(true)
      expect(Number.isFinite(vp.y)).toBe(true)
      expect(Number.isFinite(vp.zoom)).toBe(true)
      expect(vp.zoom).toBeGreaterThan(0)
    }
    const vp = fitViewport({ width: 10, height: 10 }, board16, 24)
    expect(Number.isFinite(vp.x)).toBe(true)
    expect(vp.zoom).toBeGreaterThan(0)
  })
})

describe('zoomAt / panBy', () => {
  it('keeps the board point under the anchor fixed', () => {
    const vp: Viewport = { x: 30, y: -10, zoom: 1.2 }
    const anchor = { x: 320, y: 210 }
    const before = screenToBoard(vp, anchor.x, anchor.y)
    const zoomed = zoomAt(vp, anchor.x, anchor.y, 1.5)
    const after = screenToBoard(zoomed, anchor.x, anchor.y)
    expect(zoomed.zoom).toBeCloseTo(1.8, 10)
    expect(after.x).toBeCloseTo(before.x, 8)
    expect(after.y).toBeCloseTo(before.y, 8)
  })

  it('respects zoom limits while anchored', () => {
    const vp: Viewport = { x: 0, y: 0, zoom: 2.5 }
    const z = zoomAt(vp, 100, 100, 10)
    expect(z.zoom).toBe(MAX_ZOOM)
    const b = screenToBoard(vp, 100, 100)
    const a = screenToBoard(z, 100, 100)
    expect(a.x).toBeCloseTo(b.x, 8)
    expect(a.y).toBeCloseTo(b.y, 8)
  })

  it('panBy subtracts screen delta divided by zoom', () => {
    const vp: Viewport = { x: 10, y: 20, zoom: 2 }
    const moved = panBy(vp, 40, -20)
    expect(moved).toEqual({ x: -10, y: 30, zoom: 2 })
  })
})

describe('clampViewport', () => {
  it('keeps at least margin px of the board visible', () => {
    const canvas = { width: 800, height: 600 }
    const vp: Viewport = { x: -99999, y: -99999, zoom: 0.5 }
    const clamped = clampViewport(vp, canvas, board16, 48)
    // board screen width = 448*0.5 = 224, smaller than canvas -> centered
    expect(clamped.x).toBeCloseTo((224 - 800) / (2 * 0.5), 6)
    expect(clamped.y).toBeCloseTo((224 - 600) / (2 * 0.5), 6)
    expect(clamped.zoom).toBe(0.5)
  })

  it('clamps huge pan on a big board so some board remains visible', () => {
    const canvas = { width: 800, height: 600 }
    const vp: Viewport = { x: 5000, y: 5000, zoom: 1 }
    const clamped = clampViewport(vp, canvas, board100, 48)
    const boardLeft = -clamped.x * clamped.zoom
    const boardTop = -clamped.y * clamped.zoom
    expect(boardLeft).toBeLessThanOrEqual(canvas.width - 48 + 1e-6)
    expect(boardTop).toBeLessThanOrEqual(canvas.height - 48 + 1e-6)
    expect(boardLeft + 2800).toBeGreaterThanOrEqual(48 - 1e-6)
    expect(boardTop + 2800).toBeGreaterThanOrEqual(48 - 1e-6)

    const vp2: Viewport = { x: -5000, y: -5000, zoom: 1 }
    const c2 = clampViewport(vp2, canvas, board100, 48)
    expect(-c2.x).toBeGreaterThanOrEqual(48 - 1e-6)
    expect(-c2.y).toBeGreaterThanOrEqual(48 - 1e-6)
  })

  it('leaves valid viewports unchanged', () => {
    const canvas = { width: 800, height: 600 }
    const vp = fitViewport(canvas, board16)
    const clamped = clampViewport(vp, canvas, board16)
    expect(clamped.x).toBeCloseTo(vp.x, 8)
    expect(clamped.y).toBeCloseTo(vp.y, 8)
    expect(clamped.zoom).toBeCloseTo(vp.zoom, 8)
  })
})

describe('board <-> screen conversions', () => {
  it('round-trips points', () => {
    const vp: Viewport = { x: 12.5, y: -30, zoom: 0.75 }
    const screen = boardToScreen(vp, 200, 300)
    const back = screenToBoard(vp, screen.x, screen.y)
    expect(back.x).toBeCloseTo(200, 8)
    expect(back.y).toBeCloseTo(300, 8)
  })

  it('screenToCell floors and handles boundaries', () => {
    const vp: Viewport = { x: 0, y: 0, zoom: 1 }
    expect(screenToCell(vp, 0, 0, 28)).toEqual({ row: 0, col: 0 })
    expect(screenToCell(vp, 27.9, 28, 28)).toEqual({ row: 1, col: 0 })
    expect(screenToCell(vp, 28, 28, 28)).toEqual({ row: 1, col: 1 })
    expect(screenToCell(vp, -1, -1, 28)).toEqual({ row: -1, col: -1 })
    const zoomed: Viewport = { x: 0, y: 0, zoom: 3 }
    expect(screenToCell(zoomed, 83.9, 83.9, 28)).toEqual({ row: 0, col: 0 })
    expect(screenToCell(zoomed, 84, 0, 28)).toEqual({ row: 0, col: 1 })
  })
})

describe('visibleCellRange', () => {
  it('returns the clipped range of visible cells', () => {
    const canvas = { width: 280, height: 280 }
    const vp: Viewport = { x: 0, y: 0, zoom: 1 }
    expect(visibleCellRange(vp, canvas, 16, 16, 28)).toEqual({
      rowStart: 0,
      rowEnd: 10,
      colStart: 0,
      colEnd: 10,
    })
  })

  it('handles partial visibility and offsets', () => {
    const canvas = { width: 280, height: 280 }
    const vp: Viewport = { x: 14, y: 42, zoom: 2 }
    // screen 280 / zoom 2 = 140 board px visible; rows from 42 to 182 -> 1.5 .. 6.5
    expect(visibleCellRange(vp, canvas, 16, 16, 28)).toEqual({
      rowStart: 1,
      rowEnd: 7,
      colStart: 0,
      colEnd: 6,
    })
  })

  it('clamps to board bounds and allows empty range offscreen', () => {
    const canvas = { width: 280, height: 280 }
    const far: Viewport = { x: 10000, y: 10000, zoom: 1 }
    expect(visibleCellRange(far, canvas, 16, 16, 28)).toEqual({
      rowStart: 16,
      rowEnd: 16,
      colStart: 16,
      colEnd: 16,
    })
    const negative: Viewport = { x: -1000, y: -1000, zoom: 1 }
    expect(visibleCellRange(negative, canvas, 16, 16, 28)).toEqual({
      rowStart: 0,
      rowEnd: 0,
      colStart: 0,
      colEnd: 0,
    })
  })
})

describe('robustness regressions', () => {
  it('centers the board instead of pushing it offscreen on tiny canvases with huge margins', () => {
    const board: BoardSize = { rows: 9, cols: 9, cellSize: 28 }
    const canvas = { width: 20, height: 20 }
    const vp = clampViewport({ x: 0, y: 0, zoom: 0.08 }, canvas, board, 48)
    const boardLen = 9 * 28 * vp.zoom
    expect(vp.x).toBeCloseTo((boardLen - 20) / (2 * vp.zoom), 6)
    expect(vp.y).toBeCloseTo((boardLen - 20) / (2 * vp.zoom), 6)
    const left = -vp.x * vp.zoom
    const top = -vp.y * vp.zoom
    expect(left).toBeLessThan(20)
    expect(left + boardLen).toBeGreaterThan(0)
    expect(top).toBeLessThan(20)
    expect(top + boardLen).toBeGreaterThan(0)
  })

  it('sanitizes NaN/Infinity/non-positive viewport fields in all helpers', () => {
    const badViewports: Viewport[] = [
      { x: NaN, y: 0, zoom: 1 },
      { x: 0, y: Infinity, zoom: 1 },
      { x: 0, y: 0, zoom: NaN },
      { x: NaN, y: NaN, zoom: Infinity },
      { x: Infinity, y: -Infinity, zoom: 0 },
      { x: -5, y: 10, zoom: -2 },
    ]
    const canvas = { width: 280, height: 280 }
    for (const vp of badViewports) {
      const p = panBy(vp, 10, 20)
      expect(Number.isFinite(p.x)).toBe(true)
      expect(Number.isFinite(p.y)).toBe(true)
      expect(Number.isFinite(p.zoom)).toBe(true)
      expect(p.zoom).toBeGreaterThan(0)

      const z = zoomAt(vp, 10, 20, 1.2)
      expect(Number.isFinite(z.x)).toBe(true)
      expect(Number.isFinite(z.y)).toBe(true)
      expect(Number.isFinite(z.zoom)).toBe(true)

      const b = boardToScreen(vp, 50, 60)
      expect(Number.isFinite(b.x)).toBe(true)
      expect(Number.isFinite(b.y)).toBe(true)

      const sb = screenToBoard(vp, 10, 20)
      expect(Number.isFinite(sb.x)).toBe(true)
      expect(Number.isFinite(sb.y)).toBe(true)

      const sc = screenToCell(vp, 10, 20, 28)
      expect(Number.isInteger(sc.row)).toBe(true)
      expect(Number.isInteger(sc.col)).toBe(true)

      const range = visibleCellRange(vp, canvas, 16, 16, 28)
      for (const value of [range.rowStart, range.rowEnd, range.colStart, range.colEnd]) {
        expect(Number.isFinite(value)).toBe(true)
      }

      const clamped = clampViewport(vp, canvas, board16, 48)
      expect(Number.isFinite(clamped.x)).toBe(true)
      expect(Number.isFinite(clamped.y)).toBe(true)
      expect(Number.isFinite(clamped.zoom)).toBe(true)
      expect(clamped.zoom).toBeGreaterThan(0)
    }
  })
})
