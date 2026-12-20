/**
 * Shared constants. OWNER: coordinator (frozen in Phase 1).
 */
import type { Preset, PresetId } from './types'

export const PRESETS: Preset[] = [
  { id: 'easy', name: '初级 9×9', rows: 9, cols: 9, mines: 10 },
  { id: 'medium', name: '中级 16×16', rows: 16, cols: 16, mines: 40 },
  { id: 'expert', name: '高级 30×16', rows: 16, cols: 30, mines: 99 },
  { id: 'giant', name: '巨型 100×100', rows: 100, cols: 100, mines: 2000 },
]

export const DEFAULT_PRESET_ID: PresetId = 'medium'

/** Default board-space cell size in px at zoom 1. */
export const CELL_SIZE = 28

/** localStorage key for StatsState. */
export const STATS_STORAGE_KEY = 'minesweeper.stats.v1'

/** localStorage key for the in-progress game session (resume support). */
export const SESSION_STORAGE_KEY = 'minesweeper.session.v1'

/** Maximum number of recent per-preset results kept in StatsState.history. */
export const HISTORY_LIMIT = 20

/** Input guards. */
export const MAX_ROWS = 200
export const MAX_COLS = 200

export function getPreset(id: PresetId): Preset {
  const preset = PRESETS.find((p) => p.id === id)
  if (!preset) throw new Error(`Unknown preset: ${id}`)
  return preset
}
