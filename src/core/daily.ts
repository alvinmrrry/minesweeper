/**
 * Daily challenge support: date-key validation, local-date formatting and a
 * deterministic per-day seed. Pure module, unit-tested in tests/daily.test.ts.
 */

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** True for Gregorian leap years (drives February's day count). */
function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/**
 * True for 'YYYY-MM-DD' strings that denote a real calendar date.
 * Uses an explicit days-in-month table rather than Date round-tripping, because the
 * Date constructor maps years 0-99 to 1900+year (a legacy JS quirk) which would
 * wrongly reject e.g. '0001-01-01'.
 */
export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_RE.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1) return false
  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= daysInMonth[month - 1]
}

/** Local-calendar 'YYYY-MM-DD' key for the given date (defaults to now). */
export function todayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Deterministic 32-bit seed for a date key: FNV-1a over "minesweeper:<key>".
 * Same date key always yields the same board layout sequence.
 */
export function dailySeed(dateKey: string): number {
  const text = `minesweeper:${dateKey}`
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/**
 * Parses a ?daily= query value: absent -> null, empty -> today's key,
 * otherwise the value must be a valid 'YYYY-MM-DD' date.
 */
export function parseDailyParam(raw: string | null, now: Date = new Date()): string | null {
  if (raw === null) return null
  if (raw === '') return todayDateKey(now)
  return isValidDateKey(raw) ? raw : null
}