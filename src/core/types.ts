/**
 * Shared contracts for the pure Minesweeper core (no DOM / no browser APIs except guarded localStorage in storage.ts).
 * OWNERSHIP: coordinator owns this file. Workers must NOT edit it; ask the coordinator via Orca `ask` if something is missing.
 */

export type PresetId = 'easy' | 'medium' | 'expert' | 'giant'

export interface Preset {
  id: PresetId
  /** Display name, e.g. "巨型 100×100" */
  name: string
  rows: number
  cols: number
  mines: number
}

export interface BoardConfig {
  rows: number
  cols: number
  mines: number
}

export interface RngState {
  /** unsigned 32-bit LCG state */
  s: number
}

/** Bits stored per cell in GameState.cells (row-major flat Uint8Array of length rows*cols). */
export const FLAG_MINE = 1
export const FLAG_REVEALED = 2
export const FLAG_FLAGGED = 4
/** Classic third mark state ("?"): a suspicion marker, never counted as a flag. */
export const FLAG_QUESTION = 8

export type GameStatus = 'ready' | 'playing' | 'won' | 'lost'

export interface GameState {
  config: BoardConfig
  /** seed actually used for this game (explicit or generated) */
  seed: number
  status: GameStatus
  rng: RngState
  /** false until the first reveal places the mines */
  minesPlaced: boolean
  /** bitmask per cell: FLAG_MINE | FLAG_REVEALED | FLAG_FLAGGED | FLAG_QUESTION */
  cells: Uint8Array
  /** adjacent mine count per cell (0..8; 0 before mines are placed) */
  adjacent: Uint8Array
  /** number of revealed cells that are not mines */
  revealedCount: number
  /** number of currently flagged cells */
  flagCount: number
  /** increments on every visible state mutation (useful for render caching) */
  version: number
}

/** Result of revealCell / chordCell. */
export interface RevealResult {
  /** true if at least one cell changed (revealed / status changed) */
  changed: boolean
  /** true if this action hit a mine and ended the game */
  hitMine: boolean
}

/** Derived per-cell visual state used by renderers. */
export type CellVisual = 'hidden' | 'flagged' | 'question' | 'revealed'

/** One finished game, newest-first in StatsState.history. */
export interface GameRecord {
  /** 1 = won, 0 = lost */
  w: 0 | 1
  /** elapsed seconds (floored, >= 1) */
  s: number
}

/** Persisted per-preset stats (whole seconds). */
export interface StatsState {
  /** best completion time in seconds per preset id */
  best: Partial<Record<PresetId, number>>
  won: Partial<Record<PresetId, number>>
  played: Partial<Record<PresetId, number>>
  /** total seconds spent on won games per preset id (for average-win stats) */
  seconds: Partial<Record<PresetId, number>>
  /** recent results per preset id, newest first, capped at HISTORY_LIMIT */
  history: Partial<Record<PresetId, GameRecord[]>>
}
