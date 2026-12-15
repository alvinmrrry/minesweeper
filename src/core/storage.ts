/**
 * Best-time / win stats persistence (localStorage, guarded). OWNER: W1 (core-logic).
 */
import { STATS_STORAGE_KEY } from './constants'
import type { PresetId, StatsState } from './types'

export function defaultStats(): StatsState {
  return { best: {}, won: {}, played: {} }
}

/** Loads stats; returns defaults on missing/corrupt storage or when localStorage is unavailable (Node tests). */
export function loadStats(): StatsState {
  // TODO(W1)
  try {
    const raw = globalThis.localStorage?.getItem(STATS_STORAGE_KEY)
    if (!raw) return defaultStats()
    const parsed = JSON.parse(raw) as Partial<StatsState>
    void parsed
    return defaultStats()
  } catch {
    return defaultStats()
  }
}

/** Persists stats (no-op if storage unavailable). Never throws. */
export function saveStats(stats: StatsState): void {
  // TODO(W1)
  void stats
  try {
    void STATS_STORAGE_KEY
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
  // TODO(W1)
  void presetId
  void result
  void seconds
  return { best: { ...stats.best }, won: { ...stats.won }, played: { ...stats.played } }
}
