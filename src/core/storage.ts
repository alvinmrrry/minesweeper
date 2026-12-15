/**
 * Best-time / win stats persistence (localStorage, guarded). OWNER: W1 (core-logic).
 */
import { PRESETS, STATS_STORAGE_KEY } from './constants'
import type { PresetId, StatsState } from './types'

export function defaultStats(): StatsState {
  return { best: {}, won: {}, played: {} }
}

type StatsMap = Partial<Record<PresetId, number>>

function sanitizeMap(value: unknown): StatsMap {
  const out: StatsMap = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out
  const record = value as Record<string, unknown>
  for (const preset of PRESETS) {
    const v = record[preset.id]
    // Keep finite positive numbers only; drop NaN/Infinity/0/negatives/strings.
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) continue
    out[preset.id] = v
  }
  return out
}

function sanitizeStats(value: unknown): StatsState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaultStats()
  const parsed = value as Record<string, unknown>
  return {
    best: sanitizeMap(parsed.best),
    won: sanitizeMap(parsed.won),
    played: sanitizeMap(parsed.played),
  }
}

/** Loads stats; returns defaults on missing/corrupt storage or when localStorage is unavailable (Node tests). */
export function loadStats(): StatsState {
  try {
    const raw = globalThis.localStorage?.getItem(STATS_STORAGE_KEY)
    if (!raw) return defaultStats()
    return sanitizeStats(JSON.parse(raw))
  } catch {
    return defaultStats()
  }
}

/** Persists stats (no-op if storage unavailable). Never throws. */
export function saveStats(stats: StatsState): void {
  try {
    if (typeof globalThis.localStorage?.setItem !== 'function') return
    globalThis.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats))
  } catch {
    /* ignore */
  }
}

/**
 * Pure helper: returns a NEW StatsState with the result recorded.
 *  - played[presetId] += 1
 *  - on 'won': won[presetId] += 1, best[presetId] = min(existing, max(1, floor(seconds)))
 *  - on 'lost': unchanged other than played
 */
export function recordResult(
  stats: StatsState,
  presetId: PresetId,
  result: 'won' | 'lost',
  seconds: number,
): StatsState {
  const next: StatsState = {
    best: { ...stats.best },
    won: { ...stats.won },
    played: { ...stats.played },
  }
  next.played[presetId] = (next.played[presetId] ?? 0) + 1

  if (result === 'won') {
    next.won[presetId] = (next.won[presetId] ?? 0) + 1
    const time = Number.isFinite(seconds) ? Math.max(1, Math.floor(seconds)) : 1
    const existing = next.best[presetId]
    if (existing === undefined || !Number.isFinite(existing) || time < existing) {
      next.best[presetId] = time
    }
  }

  return next
}
