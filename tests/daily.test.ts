import { describe, expect, it } from 'vitest'
import { dailySeed, isValidDateKey, parseDailyParam, todayDateKey } from '../src/core/daily'

// ---------------------------------------------------------------------------
// isValidDateKey
// ---------------------------------------------------------------------------

describe('isValidDateKey', () => {
  it('accepts well-formed calendar dates', () => {
    expect(isValidDateKey('2026-12-15')).toBe(true)
    expect(isValidDateKey('2024-02-29')).toBe(true) // leap day
    expect(isValidDateKey('2023-02-28')).toBe(true)
    expect(isValidDateKey('1999-12-31')).toBe(true)
    expect(isValidDateKey('2000-02-29')).toBe(true) // century leap year
    expect(isValidDateKey('0001-01-01')).toBe(true)
    expect(isValidDateKey('9999-12-31')).toBe(true)
  })

  it('rejects non-string / malformed shapes', () => {
    expect(isValidDateKey('')).toBe(false)
    expect(isValidDateKey('2026-12')).toBe(false)
    expect(isValidDateKey('2026-12-15 ')).toBe(false)
    expect(isValidDateKey(' 2026-12-15')).toBe(false)
    expect(isValidDateKey('2026-12-15T00:00:00Z')).toBe(false)
    expect(isValidDateKey('2026/12/15')).toBe(false)
    expect(isValidDateKey('26-12-15')).toBe(false)
    expect(isValidDateKey('2026-1-5')).toBe(false)
    expect(isValidDateKey('abcdefg')).toBe(false)
    expect(isValidDateKey('2026-12-15\n')).toBe(false)
  })

  it('rejects out-of-range months, days and leap-day overflow', () => {
    expect(isValidDateKey('2026-00-15')).toBe(false)
    expect(isValidDateKey('2026-13-01')).toBe(false)
    expect(isValidDateKey('2026-01-00')).toBe(false)
    expect(isValidDateKey('2026-01-32')).toBe(false)
    expect(isValidDateKey('2026-02-30')).toBe(false)
    expect(isValidDateKey('2026-04-31')).toBe(false) // April has 30 days
    expect(isValidDateKey('2025-02-29')).toBe(false) // not a leap year
    expect(isValidDateKey('2100-02-29')).toBe(false) // not a century leap year
    expect(isValidDateKey('1900-02-29')).toBe(false) // not a leap year (century, non-400)
  })

  it('accepts day 30/31 only in months that have them', () => {
    expect(isValidDateKey('2026-04-30')).toBe(true)
    expect(isValidDateKey('2026-04-31')).toBe(false)
    expect(isValidDateKey('2026-12-31')).toBe(true)
    expect(isValidDateKey('2026-12-32')).toBe(false)
    expect(isValidDateKey('2026-09-30')).toBe(true)
    expect(isValidDateKey('2026-09-31')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// todayDateKey
// ---------------------------------------------------------------------------

describe('todayDateKey', () => {
  it('formats a local calendar date as zero-padded YYYY-MM-DD', () => {
    expect(todayDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(todayDateKey(new Date(2026, 11, 31))).toBe('2026-12-31')
    expect(todayDateKey(new Date(1999, 8, 9))).toBe('1999-09-09')
    expect(todayDateKey(new Date(2024, 1, 29))).toBe('2024-02-29')
  })

  it('zero-pads month and day to two digits', () => {
    const key = todayDateKey(new Date(2026, 2, 3))
    expect(key).toBe('2026-03-03')
    expect(key.length).toBe(10)
    expect(key.split('-')[1]).toBe('03')
    expect(key.split('-')[2]).toBe('03')
  })

  it('round-trips through isValidDateKey for any constructed date', () => {
    // A whole year of daily keys must all validate.
    for (let month = 0; month < 12; month++) {
      for (let day = 1; day <= 28; day++) {
        const key = todayDateKey(new Date(2026, month, day))
        expect(isValidDateKey(key)).toBe(true)
        expect(key).toBe(`2026-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
      }
    }
  })

  it('defaults to the current local date when no argument is given', () => {
    const now = new Date()
    expect(todayDateKey()).toBe(todayDateKey(now))
    expect(isValidDateKey(todayDateKey())).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// dailySeed
// ---------------------------------------------------------------------------

describe('dailySeed', () => {
  it('is deterministic: the same date key always yields the same seed', () => {
    expect(dailySeed('2026-12-15')).toBe(dailySeed('2026-12-15'))
    expect(dailySeed('2026-12-15')).toBe(dailySeed('2026-12-15'))
  })

  it('returns an unsigned 32-bit integer', () => {
    const seed = dailySeed('2026-12-15')
    expect(Number.isInteger(seed)).toBe(true)
    expect(seed).toBeGreaterThanOrEqual(0)
    expect(seed).toBeLessThanOrEqual(0xffffffff)
    expect(seed >>> 0).toBe(seed)
  })

  it('produces different seeds for different date keys', () => {
    const a = dailySeed('2026-12-15')
    const b = dailySeed('2026-12-16')
    const c = dailySeed('2026-12-14')
    expect(a).not.toBe(b)
    expect(b).not.toBe(c)
    expect(a).not.toBe(c)
  })

  it('does not degenerate on adjacent or empty inputs', () => {
    // Sanity: a spread of keys should not all collide.
    const keys = [
      '2026-01-01',
      '2026-01-02',
      '2026-02-01',
      '2026-12-31',
      '2024-02-29',
      '1999-12-31',
      '2000-02-29',
    ]
    const seeds = new Set(keys.map(dailySeed))
    expect(seeds.size).toBe(keys.length)
  })

  it('accepts arbitrary (even invalid) strings without throwing', () => {
    // dailySeed is a pure hash; it must not care about validity.
    expect(() => dailySeed('not-a-date')).not.toThrow()
    expect(Number.isFinite(dailySeed('not-a-date'))).toBe(true)
    expect(dailySeed('')).toBe(dailySeed(''))
    expect(dailySeed('2026-12-15')).not.toBe(dailySeed('2026-12-15'.split('').reverse().join('')))
  })
})

// ---------------------------------------------------------------------------
// parseDailyParam
// ---------------------------------------------------------------------------

describe('parseDailyParam', () => {
  it('returns null when the parameter is absent', () => {
    expect(parseDailyParam(null)).toBeNull()
  })

  it('returns today key when the parameter is present but empty', () => {
    const now = new Date(2026, 11, 15)
    expect(parseDailyParam('', now)).toBe('2026-12-15')
    expect(parseDailyParam('')).toBe(todayDateKey())
  })

  it('returns the explicit valid date unchanged', () => {
    expect(parseDailyParam('2026-12-15', new Date(2026, 0, 1))).toBe('2026-12-15')
    expect(parseDailyParam('2024-02-29')).toBe('2024-02-29')
  })

  it('rejects invalid date values by returning null', () => {
    expect(parseDailyParam('2026-13-01')).toBeNull()
    expect(parseDailyParam('2026-02-30')).toBeNull()
    expect(parseDailyParam('yesterday')).toBeNull()
    expect(parseDailyParam('2026-12')).toBeNull()
    expect(parseDailyParam('2026-1-5')).toBeNull()
  })

  it('ignores the injected date when the value is a valid key', () => {
    // An explicit valid date wins over "now".
    const now = new Date(2020, 0, 1)
    expect(parseDailyParam('2026-12-15', now)).toBe('2026-12-15')
  })
})