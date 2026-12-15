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

export const THEME = {
  background: '#0b1220',
  boardBorder: '#334155',
  hiddenFill: '#cbd5e1',
  hiddenLight: '#f1f5f9',
  hiddenDark: '#64748b',
  revealedFill: '#e2e8f0',
  revealedLine: '#cbd5e1',
  hoverOverlay: 'rgba(56, 189, 248, 0.28)',
  pressedFill: '#94a3b8',
  flagColor: '#dc2626',
  mineColor: '#0f172a',
  mineExplodedBg: '#f87171',
  wrongFlagColor: '#ef4444',
  gridLine: 'rgba(100, 116, 139, 0.35)',
  chordHighlight: 'rgba(250, 204, 21, 0.35)',
} as const
