/**
 * Best-time / win stats persistence (localStorage, guarded). OWNER: W1 (core-logic).
 */
import { HISTORY_LIMIT, PRESETS, STATS_STORAGE_KEY } from './constants'
import type { GameRecord, PresetId, StatsState } from './types'

export function defaultStats(): StatsState {
  return { best: {}, won: {}, played: {}, seconds: {}, history: {} }
}

type StatsMap = Partial<Record<PresetId, number>>
type StatsHistory = Partial<Record<PresetId, GameRecord[]>>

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

function sanitizeRecord(value: unknown): GameRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const rec = value as { w?: unknown; s?: unknown }
  const w = rec.w === 1 ? 1 : rec.w === 0 ? 0 : null
  if (w === null) return null
  if (typeof rec.s !== 'number' || !Number.isFinite(rec.s) || rec.s <= 0) return null
  return { w, s: Math.floor(rec.s) }
}

function sanitizeHistory(value: unknown): GameRecord[] {
  if (!Array.isArray(value)) return []
  const out: GameRecord[] = []
  for (const item of value) {
    const rec = sanitizeRecord(item)
    if (!rec) continue
    out.push(rec)
    if (out.length >= HISTORY_LIMIT) break
  }
  return out
}

function sanitizeStats(value: unknown): StatsState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaultStats()
  const parsed = value as Record<string, unknown>
  const history: StatsHistory = {}
  if (parsed.history && typeof parsed.history === 'object' && !Array.isArray(parsed.history)) {
    const rawHistory = parsed.history as Record<string, unknown>
    for (const preset of PRESETS) {
      const list = sanitizeHistory(rawHistory[preset.id])
      if (list.length > 0) history[preset.id] = list
    }
  }
  return {
    best: sanitizeMap(parsed.best),
    won: sanitizeMap(parsed.won),
    played: sanitizeMap(parsed.played),
    seconds: sanitizeMap(parsed.seconds),
    history,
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
 *  - on 'won': won[presetId] += 1, best[presetId] = min(existing, max(1, floor(seconds))),
 *    seconds[presetId] += result, and the result is prepended to history (newest first, capped).
 *  - on 'lost': only played and history change.
 */
export function recordResult(
  stats: StatsState,
  presetId: PresetId,
  result: 'won' | 'lost',
  seconds: number,
): StatsState {
  const t = Number.isFinite(seconds) ? Math.max(1, Math.floor(seconds)) : 1
  const w: 0 | 1 = result === 'won' ? 1 : 0
  const previous = Array.isArray(stats.history[presetId]) ? stats.history[presetId]! : []
  const next: StatsState = {
    best: { ...stats.best },
    won: { ...stats.won },
    played: { ...stats.played },
    seconds: { ...stats.seconds },
    history: { ...stats.history },
  }
  next.played[presetId] = (next.played[presetId] ?? 0) + 1
  next.history[presetId] = [{ w, s: t }, ...previous].slice(0, HISTORY_LIMIT)

  if (result === 'won') {
    next.won[presetId] = (next.won[presetId] ?? 0) + 1
    next.seconds[presetId] = (next.seconds[presetId] ?? 0) + t
    const existing = next.best[presetId]
    if (existing === undefined || !Number.isFinite(existing) || t < existing) {
      next.best[presetId] = t
    }
  }

  return next
}
