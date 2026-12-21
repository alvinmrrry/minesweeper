import Decimal from 'decimal.js'
import type { Notation } from '../game/types'

export type NumberInput = Decimal | number | string | bigint

export function toDecimal(value: NumberInput): Decimal {
  if (value instanceof Decimal) return value
  if (typeof value === 'bigint') return new Decimal(value.toString())
  try {
    return new Decimal(value)
  } catch {
    return new Decimal(0)
  }
}

const trimTrailingZeros = (text: string): string => {
  if (!text.includes('.')) return text
  return text.replace(/\.?0+$/, '')
}

const groupThousands = (intPart: string): string => {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function formatNumber(
  value: NumberInput,
  notation: Notation = 'standard',
  precision = 2,
): string {
  const d = toDecimal(value)
  if (d.isNaN()) return '0'
  if (!d.isFinite()) return '∞'
  if (d.eq(0)) return '0'

  const negative = d.lt(0)
  const abs = d.abs()
  const sign = negative ? '-' : ''

  if (abs.lt(1000)) {
    const fixed = trimTrailingZeros(abs.toFixed(Math.min(6, precision + 2)))
    return sign + fixed
  }

  if (notation === 'engineering') {
    const expRaw = abs.log(10).floor().toNumber()
    const exp = Math.floor(expRaw / 3) * 3
    const mantissa = abs.div(new Decimal(10).pow(exp))
    return `${sign}${mantissa.toFixed(precision)}e${exp}`
  }

  if (notation === 'scientific' || abs.gte(1e9)) {
    const exp = abs.log(10).floor().toNumber()
    const mantissa = abs.div(new Decimal(10).pow(exp))
    return `${sign}${mantissa.toFixed(precision)}e${exp}`
  }

  // Standard notation under 1e9: grouped decimal
  const withDecimals = abs.toFixed(abs.gte(100) ? 0 : precision)
  const trimmed = trimTrailingZeros(withDecimals)
  const [intPart, fracPart] = trimmed.split('.')
  const grouped = groupThousands(intPart)
  return sign + (fracPart ? `${grouped}.${fracPart}` : grouped)
}

export function formatWhole(
  value: NumberInput,
  notation: Notation = 'standard',
): string {
  return formatNumber(toDecimal(value).floor(), notation, 0)
}

export function formatPercent(value: number, precision = 1): string {
  const safe = Number.isFinite(value) ? value : 0
  return `${(safe * 100).toFixed(precision)}%`
}

export function formatTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  parts.push(`${secs}s`)
  return parts.join(' ')
}
