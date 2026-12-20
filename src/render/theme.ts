/**
 * Color palette / drawing constants for the canvas renderer. OWNER: W2 (renderer).
 * (W2 may extend this file freely.)
 */

/** Classic Minesweeper number colors (1..8). */
export const NUMBER_COLORS: Record<number, string> = {
  1: '#1d4ed8',
  2: '#15803d',
  3: '#dc2626',
  4: '#1e3a8a',
  5: '#991b1b',
  6: '#0e7490',
  7: '#111827',
  8: '#6b7280',
}

/** Used for out-of-range/invalid adjacent counts passed to numberColor(). */
export const NUMBER_FALLBACK_COLOR = '#0f172a'

/**
 * Pure color lookup for a revealed adjacent-mine count.
 * Returns the classic color for 1..8 and a neutral fallback for anything else.
 */
export function numberColor(n: number): string {
  if (Number.isInteger(n)) {
    const color = NUMBER_COLORS[n]
    if (color) return color
  }
  return NUMBER_FALLBACK_COLOR
}

export const THEME = {
  background: '#0b1220',
  boardBackdrop: '#0f1a2d',
  boardBorder: '#334155',
  hiddenFill: '#cbd5e1',
  hiddenLight: '#f1f5f9',
  hiddenDark: '#64748b',
  revealedFill: '#e2e8f0',
  revealedLine: '#cbd5e1',
  hoverOverlay: 'rgba(56, 189, 248, 0.28)',
  revealedHover: 'rgba(56, 189, 248, 0.10)',
  pressedFill: '#94a3b8',
  flagColor: '#dc2626',
  flagPole: '#475569',
  flagBase: '#334155',
  questionColor: '#b45309',
  questionBg: 'rgba(180, 83, 9, 0.14)',
  mineColor: '#0f172a',
  mineHiddenColor: '#334155',
  mineHighlight: '#f8fafc',
  mineExplodedBg: '#f87171',
  wrongFlagColor: '#ef4444',
  wrongFlagOutline: '#7f1d1d',
  wrongFlagBg: 'rgba(239, 68, 68, 0.20)',
  gridLine: 'rgba(100, 116, 139, 0.35)',
  chordHighlight: 'rgba(250, 204, 21, 0.35)',
  winBorder: '#22c55e',
  winTint: 'rgba(34, 197, 94, 0.08)',
} as const
