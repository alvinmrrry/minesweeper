import { describe, expect, it } from 'vitest'
import {
  chooseNumberFontSize,
  MIN_DETAIL_CELL_PX,
  MIN_GRID_CELL_PX,
  MIN_TEXT_CELL_PX,
  NUMBER_FONT_RATIO,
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
