/**
 * Pure Minesweeper board logic. OWNER: W1 (core-logic).
 *
 * Cell indexing: idx = row * cols + col, row-major. Rows grow downward.
 * Mines are placed lazily on the FIRST reveal so the first click (and its 8 neighbors)
 * is always safe. All state changes go through these functions and bump `state.version`.
 */
import type {
  BoardConfig,
  CellVisual,
  GameState,
  PresetId,
  RevealResult,
} from './types'

/**
 * Creates a fresh 'ready' game. If seed is omitted, derive one (e.g. Date.now() >>> 0).
 * Validation: rows/cols >= 1, mines >= 0 and mines < rows*cols (clamp or throw on invalid;
 * document choice). cells/adjacent are zeroed Uint8Arrays of length rows*cols.
 */
export function createGame(config: BoardConfig, seed?: number): GameState {
  // TODO(W1)
  void seed
  const cells = new Uint8Array(config.rows * config.cols)
  return {
    config: { ...config },
    seed: 1,
    status: 'ready',
    rng: { s: 1 },
    minesPlaced: false,
    cells,
    adjacent: new Uint8Array(config.rows * config.cols),
    revealedCount: 0,
    flagCount: 0,
    version: 0,
  }
}

export function isInBounds(state: GameState, row: number, col: number): boolean {
  return row >= 0 && row < state.config.rows && col >= 0 && col < state.config.cols
}

/**
 * Places `mines` mines randomly using state.rng, excluding the 3x3 area around
 * (safeRow, safeCol) when possible (for tiny boards where the exclusion zone leaves
 * fewer cells than mines, exclude only the clicked cell; if still impossible, place anyway).
 * Computes `adjacent` for every cell, sets minesPlaced = true, status = 'playing'.
 * Deterministic for a given seed + first-click cell.
 */
export function placeMines(state: GameState, safeRow: number, safeCol: number): void {
  // TODO(W1)
  void safeRow
  void safeCol
}

/**
 * Left-click reveal:
 *  - Ignore if status is 'won'/'lost', cell out of bounds, flagged, or already revealed -> { changed: false, hitMine: false }.
 *  - If status === 'ready' (and !minesPlaced): placeMines(state, row, col); status becomes 'playing'.
 *  - If the cell is a mine: set FLAG_REVEALED on it, status = 'lost', bump version, return { changed: true, hitMine: true }.
 *  - Otherwise flood-fill reveal: reveal the cell; if its adjacent count is 0, iteratively (explicit stack/queue,
 *    no recursion) reveal all connected zero-cells and their numbered neighbors, skipping flagged cells.
 *    revealedCount must count every newly revealed non-mine cell exactly once.
 *  - Win check: if revealedCount === rows*cols - mines -> status = 'won'; auto-flag all remaining hidden mines
 *    (set FLAG_FLAGGED on them) and set flagCount = config.mines.
 *  - Return { changed: true, hitMine: false }.
 */
export function revealCell(state: GameState, row: number, col: number): RevealResult {
  // TODO(W1)
  void row
  void col
  return { changed: false, hitMine: false }
}

/**
 * Right-click flag toggle:
 *  - Ignore if status is 'won'/'lost', out of bounds, or cell is revealed -> return false.
 *  - Toggle FLAG_FLAGGED on hidden cells, update flagCount (flags may exceed mines; that's allowed).
 *  - Bump version when changed, return true if changed.
 */
export function toggleFlag(state: GameState, row: number, col: number): boolean {
  // TODO(W1)
  return false
}

/**
 * Chord (middle click / both buttons) on a revealed numbered cell:
 *  - Ignore unless status is 'playing', cell is revealed, adjacent > 0, and the number of flagged
 *    neighbors equals adjacent.
 *  - Then reveal every hidden, unflagged neighbor (can hit a mine -> status 'lost').
 *    If several neighbors are revealed, count them all; stop as soon as a mine is hit (lost).
 *  - Return { changed, hitMine }.
 */
export function chordCell(state: GameState, row: number, col: number): RevealResult {
  // TODO(W1)
  return { changed: false, hitMine: false }
}

/** Derived visual state of a cell. 'flagged' takes precedence for hidden cells; revealed wins over flag. */
export function getCellVisual(state: GameState, row: number, col: number): CellVisual {
  // TODO(W1)
  void row
  void col
  return 'hidden'
}

/** True if the cell contains a mine (safe to call in any state; always false before mines are placed). */
export function getCellMine(state: GameState, row: number, col: number): boolean {
  // TODO(W1)
  void row
  void col
  return false
}

/** Adjacent mine count 0..8 for the cell. */
export function getAdjacent(state: GameState, row: number, col: number): number {
  // TODO(W1)
  void row
  void col
  return 0
}

/** Remaining mines shown in the HUD: config.mines - flagCount (may be negative). */
export function remainingMines(state: GameState): number {
  return state.config.mines - state.flagCount
}

/** Convenience for callers that only have a preset id. */
export type { PresetId }
