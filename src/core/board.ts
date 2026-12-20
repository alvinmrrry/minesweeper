/**
 * Pure Minesweeper board logic. OWNER: W1 (core-logic).
 *
 * Cell indexing: idx = row * cols + col, row-major. Rows grow downward.
 * Mines are placed lazily on the FIRST reveal so the first click (and its 8 neighbors)
 * is always safe. All state changes go through these functions and bump `state.version`.
 */
import { MAX_COLS, MAX_ROWS } from './constants'
import { createRng, rngNext } from './rng'
import type {
  BoardConfig,
  CellVisual,
  GameState,
  PresetId,
  RevealResult,
} from './types'
import { FLAG_FLAGGED, FLAG_MINE, FLAG_QUESTION, FLAG_REVEALED } from './types'

function noChange(): RevealResult {
  return { changed: false, hitMine: false }
}

/**
 * Sets FLAG_REVEALED on a cell and clears any mark bits (flag/question), maintaining the
 * invariant that marks only exist on hidden cells. Use this everywhere a cell becomes revealed.
 */
function setRevealed(cells: Uint8Array, idx: number): void {
  cells[idx] = (cells[idx] | FLAG_REVEALED) & ~(FLAG_FLAGGED | FLAG_QUESTION)
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  const n = Math.trunc(value)
  if (n < min) return min
  if (n > max) return max
  return n
}

/**
 * Creates a fresh 'ready' game. If seed is omitted, derive one (Date.now() >>> 0).
 * Validation: clamps rows/cols into [1, MAX_ROWS/MAX_COLS], mines into
 * [0, rows*cols - 1], and floors non-integer values (non-finite values fall back to
 * rows=1, cols=1, mines=0). The passed config object is never mutated.
 */
export function createGame(config: BoardConfig, seed?: number): GameState {
  const rows = clampInt(config.rows, 1, MAX_ROWS, 1)
  const cols = clampInt(config.cols, 1, MAX_COLS, 1)
  const total = rows * cols
  const mines = clampInt(config.mines, 0, total - 1, 0)
  const actualSeed = seed === undefined ? Date.now() >>> 0 : seed >>> 0
  const cells = new Uint8Array(total)
  return {
    config: { rows, cols, mines },
    seed: actualSeed,
    status: 'ready',
    rng: createRng(actualSeed),
    minesPlaced: false,
    cells,
    adjacent: new Uint8Array(total),
    revealedCount: 0,
    flagCount: 0,
    version: 0,
  }
}

export function isInBounds(state: GameState, row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < state.config.rows &&
    col >= 0 &&
    col < state.config.cols
  )
}

function indexOf(state: GameState, row: number, col: number): number {
  return row * state.config.cols + col
}

type ExclusionMode = 'zone' | 'cell' | 'none'

/**
 * Places `mines` mines randomly using state.rng, excluding the 3x3 area around
 * (safeRow, safeCol) when possible (for tiny boards where the exclusion zone leaves
 * fewer cells than mines, exclude only the clicked cell; if still impossible, place anyway).
 * Computes `adjacent` for every cell, sets minesPlaced = true, status = 'playing'.
 * Deterministic for a given seed + first-click cell.
 */
export function placeMines(state: GameState, safeRow: number, safeCol: number): void {
  if (state.minesPlaced) return

  const { rows, cols, mines } = state.config
  const total = rows * cols
  const cells = state.cells
  const adjacent = state.adjacent

  let mode: ExclusionMode = 'none'
  const safeInBounds = isInBounds(state, safeRow, safeCol)
  if (safeInBounds) {
    const r0 = Math.max(0, safeRow - 1)
    const r1 = Math.min(rows - 1, safeRow + 1)
    const c0 = Math.max(0, safeCol - 1)
    const c1 = Math.min(cols - 1, safeCol + 1)
    const zoneSize = (r1 - r0 + 1) * (c1 - c0 + 1)
    if (total - zoneSize >= mines) {
      mode = 'zone'
    } else if (total - 1 >= mines) {
      mode = 'cell'
    }
  }

  // Build the list of eligible cells, then partial Fisher-Yates select `mines` of them.
  const candidates: number[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mode === 'zone' && Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) {
        continue
      }
      if (mode === 'cell' && r === safeRow && c === safeCol) continue
      candidates.push(r * cols + c)
    }
  }

  // Preserve flags placed before the first reveal; only clear mine bits.
  for (let i = 0; i < total; i++) cells[i] &= ~FLAG_MINE
  adjacent.fill(0)
  const picks = Math.min(mines, candidates.length)
  for (let i = 0; i < picks; i++) {
    const j = i + Math.floor(rngNext(state.rng) * (candidates.length - i))
    const tmp = candidates[i]
    candidates[i] = candidates[j]
    candidates[j] = tmp
    cells[candidates[i]] |= FLAG_MINE
  }

  // Compute adjacent counts by accumulating around each mine.
  for (let idx = 0; idx < total; idx++) {
    if (!(cells[idx] & FLAG_MINE)) continue
    const r = (idx / cols) | 0
    const c = idx - r * cols
    const nr0 = Math.max(0, r - 1)
    const nr1 = Math.min(rows - 1, r + 1)
    const nc0 = Math.max(0, c - 1)
    const nc1 = Math.min(cols - 1, c + 1)
    for (let nr = nr0; nr <= nr1; nr++) {
      const base = nr * cols
      for (let nc = nc0; nc <= nc1; nc++) {
        if (nr === r && nc === c) continue
        adjacent[base + nc]++
      }
    }
  }

  state.minesPlaced = true
  state.status = 'playing'
}

/**
 * Iteratively reveals a safe cell and, if it has zero adjacent mines, its connected
 * zero region plus the numbered border. Never touches mines, flagged or already
 * revealed cells. Marks cells revealed on discovery so each cell is counted once.
 * Returns true if the start cell was newly revealed.
 */
function revealFlood(state: GameState, startIdx: number): boolean {
  const cells = state.cells
  const adjacent = state.adjacent
  const startBits = cells[startIdx]
  if (startBits & (FLAG_REVEALED | FLAG_FLAGGED | FLAG_MINE)) return false

  const cols = state.config.cols
  const rows = state.config.rows

  setRevealed(cells, startIdx)
  state.revealedCount++
  if (adjacent[startIdx] !== 0) return true

  const stack: number[] = [startIdx]
  while (stack.length > 0) {
    const idx = stack.pop() as number
    const r = (idx / cols) | 0
    const c = idx - r * cols
    const nr0 = Math.max(0, r - 1)
    const nr1 = Math.min(rows - 1, r + 1)
    const nc0 = Math.max(0, c - 1)
    const nc1 = Math.min(cols - 1, c + 1)
    for (let nr = nr0; nr <= nr1; nr++) {
      const base = nr * cols
      for (let nc = nc0; nc <= nc1; nc++) {
        if (nr === r && nc === c) continue
        const nidx = base + nc
        if (cells[nidx] & (FLAG_REVEALED | FLAG_FLAGGED | FLAG_MINE)) continue
        setRevealed(cells, nidx)
        state.revealedCount++
        if (adjacent[nidx] === 0) stack.push(nidx)
      }
    }
  }
  return true
}

/**
 * Checks win condition after safe reveals. On win, auto-flags all hidden mines and
 * sets flagCount to config.mines. Returns true when the game transitioned to 'won'.
 */
function checkWin(state: GameState): boolean {
  if (state.status !== 'playing') return false
  const safeCells = state.config.rows * state.config.cols - state.config.mines
  if (state.revealedCount < safeCells) return false

  state.status = 'won'
  const cells = state.cells
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] & FLAG_MINE) cells[i] = (cells[i] | FLAG_FLAGGED) & ~FLAG_QUESTION
  }
  state.flagCount = state.config.mines
  return true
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
  if (state.status === 'won' || state.status === 'lost') return noChange()
  if (!isInBounds(state, row, col)) return noChange()

  const idx = indexOf(state, row, col)
  const bits = state.cells[idx]
  if (bits & (FLAG_FLAGGED | FLAG_REVEALED)) return noChange()

  if (!state.minesPlaced) {
    placeMines(state, row, col)
  } else if (state.status === 'ready') {
    state.status = 'playing'
  }

  if (state.cells[idx] & FLAG_MINE) {
    setRevealed(state.cells, idx)
    state.status = 'lost'
    state.version++
    return { changed: true, hitMine: true }
  }

  const changed = revealFlood(state, idx)
  const won = checkWin(state)
  if (changed || won) state.version++
  return { changed: changed || won, hitMine: false }
}

/**
 * Right-click flag toggle (binary): flagged <-> unflagged. Hidden cells only.
 * - Ignore if status is 'won'/'lost', out of bounds, or cell is revealed -> return false.
 * - Toggle FLAG_FLAGGED on hidden cells, update flagCount (flags may exceed mines; that's allowed).
 * - Bump version when changed, return true if changed.
 */
export function toggleFlag(state: GameState, row: number, col: number): boolean {
  if (state.status === 'won' || state.status === 'lost') return false
  if (!isInBounds(state, row, col)) return false

  const idx = indexOf(state, row, col)
  const bits = state.cells[idx]
  if (bits & FLAG_REVEALED) return false

  if (bits & FLAG_FLAGGED) {
    state.cells[idx] = bits & ~FLAG_FLAGGED
    state.flagCount--
  } else {
    state.cells[idx] = bits | FLAG_FLAGGED
    state.flagCount++
  }
  state.version++
  return true
}

/**
 * Classic three-state mark cycle for a hidden cell: unmarked -> flagged -> question -> unmarked.
 * Only real flags count toward flagCount / the mine counter; question marks are pure notes.
 * Returns true when the mark changed.
 */
export function cycleMark(state: GameState, row: number, col: number): boolean {
  if (state.status === 'won' || state.status === 'lost') return false
  if (!isInBounds(state, row, col)) return false

  const idx = indexOf(state, row, col)
  const bits = state.cells[idx]
  if (bits & FLAG_REVEALED) return false

  if (bits & FLAG_FLAGGED) {
    // flag -> question
    state.cells[idx] = (bits & ~FLAG_FLAGGED) | FLAG_QUESTION
    state.flagCount--
  } else if (bits & FLAG_QUESTION) {
    // question -> unmarked
    state.cells[idx] = bits & ~FLAG_QUESTION
  } else {
    // unmarked -> flag
    state.cells[idx] = bits | FLAG_FLAGGED
    state.flagCount++
  }
  state.version++
  return true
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
  if (state.status !== 'playing') return noChange()
  if (!isInBounds(state, row, col)) return noChange()

  const cols = state.config.cols
  const rows = state.config.rows
  const idx = indexOf(state, row, col)
  if (!(state.cells[idx] & FLAG_REVEALED)) return noChange()

  const required = state.adjacent[idx]
  if (required <= 0) return noChange()

  const nr0 = Math.max(0, row - 1)
  const nr1 = Math.min(rows - 1, row + 1)
  const nc0 = Math.max(0, col - 1)
  const nc1 = Math.min(cols - 1, col + 1)

  let flaggedNeighbors = 0
  for (let nr = nr0; nr <= nr1; nr++) {
    const base = nr * cols
    for (let nc = nc0; nc <= nc1; nc++) {
      if (nr === row && nc === col) continue
      if (state.cells[base + nc] & FLAG_FLAGGED) flaggedNeighbors++
    }
  }
  if (flaggedNeighbors !== required) return noChange()

  // Snapshot the hidden, unflagged neighbors so flood fill during the loop is safe.
  const targets: number[] = []
  for (let nr = nr0; nr <= nr1; nr++) {
    const base = nr * cols
    for (let nc = nc0; nc <= nc1; nc++) {
      if (nr === row && nc === col) continue
      const nidx = base + nc
      if (state.cells[nidx] & (FLAG_REVEALED | FLAG_FLAGGED)) continue
      targets.push(nidx)
    }
  }
  if (targets.length === 0) return noChange()

  let changed = false
  let hitMine = false
  for (let i = 0; i < targets.length; i++) {
    const tIdx = targets[i]
    const bits = state.cells[tIdx]
    if (bits & (FLAG_REVEALED | FLAG_FLAGGED)) continue
    if (bits & FLAG_MINE) {
      setRevealed(state.cells, tIdx)
      state.status = 'lost'
      changed = true
      hitMine = true
      break
    }
    if (revealFlood(state, tIdx)) {
      changed = true
      if (checkWin(state)) break
    }
  }

  if (changed) state.version++
  return { changed, hitMine }
}

/** Derived visual state of a cell. 'flagged' takes precedence for hidden cells; revealed wins over flag. */
export function getCellVisual(state: GameState, row: number, col: number): CellVisual {
  if (!isInBounds(state, row, col)) return 'hidden'
  const bits = state.cells[indexOf(state, row, col)]
  if (bits & FLAG_REVEALED) return 'revealed'
  if (bits & FLAG_FLAGGED) return 'flagged'
  if (bits & FLAG_QUESTION) return 'question'
  return 'hidden'
}

/** True when the cell carries the classic '?' suspicion mark (hidden, unflagged, not revealed). */
export function isCellMarkedQuestion(state: GameState, row: number, col: number): boolean {
  if (!isInBounds(state, row, col)) return false
  const bits = state.cells[indexOf(state, row, col)]
  if (bits & FLAG_REVEALED) return false
  return (bits & FLAG_QUESTION) !== 0 && (bits & FLAG_FLAGGED) === 0
}

/** True if the cell contains a mine (safe to call in any state; always false before mines are placed). */
export function getCellMine(state: GameState, row: number, col: number): boolean {
  if (!state.minesPlaced) return false
  if (!isInBounds(state, row, col)) return false
  return (state.cells[indexOf(state, row, col)] & FLAG_MINE) !== 0
}

/** Adjacent mine count 0..8 for the cell. */
export function getAdjacent(state: GameState, row: number, col: number): number {
  if (!isInBounds(state, row, col)) return 0
  return state.adjacent[indexOf(state, row, col)]
}

/** Remaining mines shown in the HUD: config.mines - flagCount (may be negative). */
export function remainingMines(state: GameState): number {
  return state.config.mines - state.flagCount
}

/** Convenience for callers that only have a preset id. */
export type { PresetId }
