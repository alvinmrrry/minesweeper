import type { ButtonHTMLAttributes, ReactNode } from 'react'
import Decimal from 'decimal.js'
import { useGameStore } from '../game/store'
import type { BuyAmount } from '../game/types'
import {
  formatNumber,
  formatPercent,
  formatWhole,
  type NumberInput,
} from '../utils/formatting'

export function useFormat() {
  const notation = useGameStore((s) => s.game.settings.notation)
  return {
    fmt: (value: NumberInput, precision = 2) => formatNumber(value, notation, precision),
    whole: (value: NumberInput) => formatWhole(value, notation),
    pct: formatPercent,
  }
}

export function Panel({
  title,
  subtitle,
  right,
  children,
  className = '',
}: {
  title?: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || subtitle || right) && (
        <div className="panel-head">
          <div>
            {title && <h2 className="panel-title">{title}</h2>}
            {subtitle && <p className="panel-subtitle">{subtitle}</p>}
          </div>
          {right && <div className="panel-right">{right}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`card ${className}`}>{children}</div>
}

type ButtonVariant = 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost'

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: 'sm' | 'md'
}) {
  const variantClass = `btn-${variant}`
  const sizeClass = size === 'sm' ? 'btn-sm' : ''
  return (
    <button type="button" className={`btn ${variantClass} ${sizeClass} ${className}`} {...rest}>
      {children}
    </button>
  )
}

export function ProgressBar({ value, max }: { value: Decimal; max: Decimal }) {
  const ratio = max.gt(0) ? Decimal.min(1, Decimal.max(0, value.div(max))).toNumber() : 0
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
    >
      <div className="progress-fill" style={{ width: `${(ratio * 100).toFixed(2)}%` }} />
    </div>
  )
}

const BUY_OPTIONS: BuyAmount[] = [1, 10, 100, 'max']

export function BuyAmountSelector({ label }: { label: string }) {
  const buyAmount = useGameStore((s) => s.game.settings.buyAmount)
  const setSetting = useGameStore((s) => s.setSetting)
  return (
    <div className="inline-flex items-center gap-2">
      <span className="muted text-xs uppercase tracking-wide">{label}</span>
      <div className="flex gap-1">
        {BUY_OPTIONS.map((option) => (
          <button
            key={String(option)}
            type="button"
            className={`btn btn-sm ${buyAmount === option ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setSetting('buyAmount', option)}
          >
            {option === 'max' ? 'Max' : option}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Chip({
  icon,
  label,
  value,
  title,
}: {
  icon: string
  label: string
  value: string
  title?: string
}) {
  return (
    <span className="chip" title={title ?? label}>
      <span aria-hidden>{icon}</span>
      <span className="muted">{label}</span>
      <span className="chip-value">{value}</span>
    </span>
  )
}

export function LockHint({ children }: { children: ReactNode }) {
  return (
    <div className="lock-hint">
      <span aria-hidden>🔒</span>
      <span>{children}</span>
    </div>
  )
}

export function StatLine({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="stat-line">
      <span className="muted">{label}</span>
      <span className="mono">{value}</span>
    </div>
  )
}
