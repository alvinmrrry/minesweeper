import { describe, expect, it } from 'vitest'
import {
  formatMineCounter,
  formatTimer,
  formatZoom,
  normalizeResultSeconds,
} from '../src/ui/controller'

describe('formatMineCounter', () => {
  it('zero-pads non-negative values to at least 3 characters', () => {
    expect(formatMineCounter(0)).toBe('000')
    expect(formatMineCounter(7)).toBe('007')
    expect(formatMineCounter(42)).toBe('042')
    expect(formatMineCounter(999)).toBe('999')
  })

  it('does not truncate values wider than 3 characters', () => {
    expect(formatMineCounter(1000)).toBe('1000')
    expect(formatMineCounter(2000)).toBe('2000')
  })

  it('formats negatives with a leading minus inside the 3-character width', () => {
    expect(formatMineCounter(-3)).toBe('-03')
    expect(formatMineCounter(-30)).toBe('-30')
    expect(formatMineCounter(-300)).toBe('-300')
    expect(formatMineCounter(-2000)).toBe('-2000')
  })

  it('truncates fractional numbers and is safe for non-finite values', () => {
    expect(formatMineCounter(7.9)).toBe('007')
    expect(formatMineCounter(-3.9)).toBe('-03')
    expect(formatMineCounter(NaN)).toBe('000')
    expect(formatMineCounter(Infinity)).toBe('000')
    expect(formatMineCounter(-Infinity)).toBe('000')
  })
})

describe('formatTimer', () => {
  it('zero-pads to 3 digits', () => {
    expect(formatTimer(0)).toBe('000')
    expect(formatTimer(7)).toBe('007')
    expect(formatTimer(44)).toBe('044')
    expect(formatTimer(999)).toBe('999')
  })

  it('floors fractional seconds', () => {
    expect(formatTimer(12.9)).toBe('012')
    expect(formatTimer(0.99)).toBe('000')
  })

  it('clamps to 0..999', () => {
    expect(formatTimer(-1)).toBe('000')
    expect(formatTimer(-125.7)).toBe('000')
    expect(formatTimer(1000)).toBe('999')
    expect(formatTimer(12345)).toBe('999')
  })

  it('is safe for NaN and infinities', () => {
    expect(formatTimer(NaN)).toBe('000')
    expect(formatTimer(Infinity)).toBe('999')
    expect(formatTimer(-Infinity)).toBe('000')
  })
})

describe('formatZoom', () => {
  it('renders rounded percentages', () => {
    expect(formatZoom(1)).toBe('100%')
    expect(formatZoom(0.256)).toBe('26%')
    expect(formatZoom(0.255)).toBe('26%')
    expect(formatZoom(0.254)).toBe('25%')
    expect(formatZoom(0.5)).toBe('50%')
    expect(formatZoom(1.5)).toBe('150%')
    expect(formatZoom(0)).toBe('0%')
  })

  it('is safe for NaN and infinities', () => {
    expect(formatZoom(NaN)).toBe('100%')
    expect(formatZoom(Infinity)).toBe('100%')
    expect(formatZoom(-Infinity)).toBe('100%')
  })
})

describe('normalizeResultSeconds', () => {
  it('floors finite results and clamps to at least 1 second', () => {
    expect(normalizeResultSeconds(0)).toBe(1)
    expect(normalizeResultSeconds(0.2)).toBe(1)
    expect(normalizeResultSeconds(1)).toBe(1)
    expect(normalizeResultSeconds(4.9)).toBe(4)
    expect(normalizeResultSeconds(44)).toBe(44)
  })

  it('handles negative and non-finite inputs safely', () => {
    expect(normalizeResultSeconds(-3)).toBe(1)
    expect(normalizeResultSeconds(NaN)).toBe(1)
    expect(normalizeResultSeconds(Infinity)).toBe(1)
    expect(normalizeResultSeconds(-Infinity)).toBe(1)
  })
})
