import { afterEach, describe, expect, it } from 'vitest'
import { createGame } from '../src/core/board'
import {
  BoardRenderer,
  chooseNumberFontSize,
  MIN_BEVEL_CELL_PX,
  MIN_DETAIL_CELL_PX,
  MIN_GRID_CELL_PX,
  MIN_TEXT_CELL_PX,
  NUMBER_FONT_RATIO,
  shouldDrawBevel,
  shouldDrawFlagDetail,
  shouldDrawGrid,
  shouldDrawMineDetail,
  shouldDrawText,
} from '../src/render/renderer'
import { NUMBER_COLORS, numberColor, THEME } from '../src/render/theme'

describe('numberColor', () => {
  it('maps 1..8 to distinct classic colors', () => {
    const colors = new Set<string>()
    for (let n = 1; n <= 8; n++) {
      const c = numberColor(n)
      expect(typeof c).toBe('string')
      expect(c).toBe(NUMBER_COLORS[n])
      expect(c.length).toBeGreaterThan(0)
      colors.add(c)
    }
    expect(colors.size).toBe(8)
  })

  it('returns a stable fallback for invalid values', () => {
    const fallback = numberColor(0)
    expect(typeof fallback).toBe('string')
    expect(fallback.length).toBeGreaterThan(0)
    for (const invalid of [-1, 9, 100, 1.5, NaN, Infinity, -Infinity]) {
      expect(numberColor(invalid)).toBe(fallback)
    }
    expect(numberColor('2' as unknown as number)).toBe(fallback)
  })
})

describe('renderer LOD helpers', () => {
  it('sizes number font at ~0.62 * cell px', () => {
    expect(chooseNumberFontSize(28)).toBeCloseTo(28 * 0.62, 6)
    expect(chooseNumberFontSize(10)).toBeCloseTo(10 * NUMBER_FONT_RATIO, 6)
    expect(chooseNumberFontSize(0)).toBe(0)
    expect(chooseNumberFontSize(-4)).toBe(0)
    expect(chooseNumberFontSize(NaN)).toBe(0)
    expect(chooseNumberFontSize(Infinity)).toBe(0)
  })

  it('skips text below the text threshold', () => {
    expect(MIN_TEXT_CELL_PX).toBe(7)
    expect(shouldDrawText(28)).toBe(true)
    expect(shouldDrawText(MIN_TEXT_CELL_PX)).toBe(true)
    expect(shouldDrawText(MIN_TEXT_CELL_PX - 0.01)).toBe(false)
    expect(shouldDrawText(NaN)).toBe(false)
    expect(shouldDrawText(0)).toBe(false)
  })

  it('falls back to simplified glyphs below the detail threshold', () => {
    expect(MIN_DETAIL_CELL_PX).toBe(8)
    expect(shouldDrawFlagDetail(28)).toBe(true)
    expect(shouldDrawFlagDetail(MIN_DETAIL_CELL_PX)).toBe(true)
    expect(shouldDrawFlagDetail(MIN_DETAIL_CELL_PX - 0.01)).toBe(false)
    expect(shouldDrawMineDetail(28)).toBe(true)
    expect(shouldDrawMineDetail(MIN_DETAIL_CELL_PX - 0.01)).toBe(false)
    expect(shouldDrawFlagDetail(NaN)).toBe(false)
    expect(shouldDrawMineDetail(Infinity)).toBe(false)
  })

  it('drops revealed grid lines when zoomed far out', () => {
    expect(MIN_GRID_CELL_PX).toBe(9)
    expect(shouldDrawGrid(28)).toBe(true)
    expect(shouldDrawGrid(MIN_GRID_CELL_PX)).toBe(true)
    expect(shouldDrawGrid(MIN_GRID_CELL_PX - 0.01)).toBe(false)
    expect(shouldDrawGrid(NaN)).toBe(false)
  })

  it('switches tiny hidden tiles from beveled relief to a flat fill + grid', () => {
    expect(MIN_BEVEL_CELL_PX).toBe(8)
    expect(shouldDrawBevel(28)).toBe(true)
    expect(shouldDrawBevel(MIN_BEVEL_CELL_PX)).toBe(true)
    expect(shouldDrawBevel(MIN_BEVEL_CELL_PX - 0.01)).toBe(false)
    expect(shouldDrawBevel(NaN)).toBe(false)
    expect(shouldDrawBevel(0)).toBe(false)
  })
})

describe('theme completeness', () => {
  it('defines all palette entries as non-empty strings', () => {
    const required = [
      'background',
      'boardBorder',
      'hiddenFill',
      'hiddenLight',
      'hiddenDark',
      'revealedFill',
      'revealedLine',
      'hoverOverlay',
      'pressedFill',
      'flagColor',
      'flagPole',
      'flagBase',
      'mineColor',
      'mineHiddenColor',
      'mineHighlight',
      'mineExplodedBg',
      'wrongFlagColor',
      'wrongFlagOutline',
      'wrongFlagBg',
      'gridLine',
      'chordHighlight',
      'winBorder',
      'winTint',
    ] as const
    for (const key of required) {
      expect(typeof THEME[key]).toBe('string')
      expect(THEME[key].length).toBeGreaterThan(0)
    }
    expect(THEME.mineExplodedBg).not.toBe(THEME.revealedFill)
    expect(THEME.hiddenFill).not.toBe(THEME.revealedFill)
  })

  it('has 8 distinct number colors', () => {
    const keys = Object.keys(NUMBER_COLORS)
    expect(keys).toHaveLength(8)
    expect(new Set(Object.values(NUMBER_COLORS)).size).toBe(8)
  })
})

describe('BoardRenderer resize fallback (regression)', () => {
  const originalWindow = (globalThis as { window?: unknown }).window
  afterEach(() => {
    if (originalWindow === undefined) delete (globalThis as { window?: unknown }).window
    else (globalThis as { window?: unknown }).window = originalWindow
  })

  it('does not inflate the backing store when CSS size is 0 and dpr > 1', () => {
    ;(globalThis as { window?: unknown }).window = { devicePixelRatio: 2 }
    const ctx = { setTransform() {} }
    const canvas = {
      clientWidth: 0,
      clientHeight: 0,
      width: 1600,
      height: 1200,
      getContext: () => ctx,
    } as unknown as HTMLCanvasElement
    const renderer = new BoardRenderer(canvas, { cellSize: 28 })
    for (let i = 0; i < 5; i++) renderer.resize()
    expect(canvas.width).toBe(1600)
    expect(canvas.height).toBe(1200)

    const mutable = canvas as unknown as { clientWidth: number; clientHeight: number }
    mutable.clientWidth = 800
    mutable.clientHeight = 600
    renderer.resize()
    expect(canvas.width).toBe(1600)
    expect(canvas.height).toBe(1200)
    renderer.destroy()
  })

  it('re-fits on resize while fitted, then preserves user zoom/pan after manual zoom', () => {
    ;(globalThis as { window?: unknown }).window = { devicePixelRatio: 2 }
    const ctx = { setTransform() {} }
    const canvas = {
      clientWidth: 1200,
      clientHeight: 600,
      width: 2400,
      height: 1200,
      getContext: () => ctx,
    } as unknown as HTMLCanvasElement
    const renderer = new BoardRenderer(canvas, { cellSize: 28 })
    renderer.setGame(createGame({ rows: 16, cols: 16, mines: 40 }, 1))
    renderer.fit()
    expect(renderer.getViewport().zoom).toBe(1)

    const mutable = canvas as unknown as { clientWidth: number; clientHeight: number }
    mutable.clientWidth = 480
    mutable.clientHeight = 600
    renderer.resize()
    const narrow = renderer.getViewport()
    // 480 - 2*24 padding = 432 available for the 448px board.
    expect(narrow.zoom).toBeCloseTo(432 / 448, 6)
    expect(-narrow.x * narrow.zoom).toBeCloseTo(24, 5)

    renderer.zoomBy(1.5)
    const zoomed = renderer.getViewport().zoom
    mutable.clientWidth = 800
    mutable.clientHeight = 600
    renderer.resize()
    expect(renderer.getViewport().zoom).toBeCloseTo(zoomed, 8)
    renderer.destroy()
  })
})

describe('BoardRenderer render (regression)', () => {
  it('paints hidden tiles at finite, on-canvas coordinates', () => {
    const rects: number[][] = []
    const ctx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      textBaseline: '',
      lineCap: '',
      lineJoin: '',
      save() {},
      restore() {},
      setTransform() {},
      fillRect(...args: number[]) {
        rects.push(args)
      },
      strokeRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {},
      stroke() {},
      arc() {},
      fillText() {},
    } as unknown as CanvasRenderingContext2D

    const canvas = {
      clientWidth: 800,
      clientHeight: 600,
      width: 800,
      height: 600,
      getContext: () => ctx,
    } as unknown as HTMLCanvasElement

    const renderer = new BoardRenderer(canvas, { cellSize: 28 })
    renderer.setGame(createGame({ rows: 16, cols: 16, mines: 40 }, 1))
    renderer.fit()
    renderer.render()

    // Every fillRect must have finite arguments (no NaN coordinates).
    expect(rects.length).toBeGreaterThan(0)
    for (const args of rects) {
      for (const value of args) expect(Number.isFinite(value)).toBe(true)
    }

    // The 16x16 hidden board must produce at least 256 non-degenerate tile rects.
    const tiles = rects.filter((r) => r[2] > 0 && r[3] > 0 && r[2] <= 40 && r[3] <= 40)
    expect(tiles.length).toBeGreaterThanOrEqual(16 * 16)

    renderer.destroy()
  })
})
