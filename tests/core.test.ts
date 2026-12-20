import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_COLS,
  MAX_ROWS,
  PRESETS,
  STATS_STORAGE_KEY,
  getPreset,
} from '../src/core/constants'
import { createRng, rngInt, rngNext } from '../src/core/rng'
import {
  chordCell,
  createGame,
  cycleMark,
  getAdjacent,
  getCellMine,
  getCellVisual,
  isInBounds,
  isCellMarkedQuestion,
  placeMines,
  remainingMines,
  revealCell,
  toggleFlag,
} from '../src/core/board'
import { defaultStats, loadStats, recordResult, saveStats } from '../src/core/storage'
import { FLAG_FLAGGED, FLAG_MINE, FLAG_QUESTION, FLAG_REVEALED } from '../src/core/types'
import type { GameRecord, GameState, StatsState } from '../src/core/types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function idxOf(state: GameState, r: number, c: number): number {
  return r * state.config.cols + c
}

function bruteMineCount(state: GameState): number {
  let n = 0
  for (let i = 0; i < state.cells.length; i++) {
    if (state.cells[i] & FLAG_MINE) n++
  }
  return n
}

function bruteAdjacent(state: GameState, r: number, c: number): number {
  let n = 0
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const nr = r + dr
      const nc = c + dc
      if (nr < 0 || nr >= state.config.rows || nc < 0 || nc >= state.config.cols) continue
      if (state.cells[idxOf(state, nr, nc)] & FLAG_MINE) n++
    }
  }
  return n
}

function bruteRevealedSafeCount(state: GameState): number {
  let n = 0
  for (let i = 0; i < state.cells.length; i++) {
    const bits = state.cells[i]
    if (bits & FLAG_REVEALED && !(bits & FLAG_MINE)) n++
  }
  return n
}

function bruteFlagCount(state: GameState): number {
  let n = 0
  for (let i = 0; i < state.cells.length; i++) {
    if (state.cells[i] & FLAG_FLAGGED) n++
  }
  return n
}

/** Assert core invariants hold (counts, cache, no revealed+flagged overlap, mine count). */
function expectConsistent(state: GameState): void {
  expect(bruteMineCount(state)).toBe(state.minesPlaced ? state.config.mines : 0)
  expect(bruteRevealedSafeCount(state)).toBe(state.revealedCount)
  expect(bruteFlagCount(state)).toBe(state.flagCount)
  for (let i = 0; i < state.cells.length; i++) {
    const bits = state.cells[i]
    expect((bits & FLAG_REVEALED) !== 0 && (bits & FLAG_FLAGGED) !== 0).toBe(false)
  }
}

function snapshot(state: GameState) {
  return {
    cells: Array.from(state.cells),
    adjacent: Array.from(state.adjacent),
    rngS: state.rng.s,
    status: state.status,
    revealedCount: state.revealedCount,
    flagCount: state.flagCount,
    version: state.version,
  }
}

function expectFirstClickSafe(
  rows: number,
  cols: number,
  mines: number,
  seed: number,
  clickR: number,
  clickC: number,
): GameState {
  const state = createGame({ rows, cols, mines }, seed)
  const res = revealCell(state, clickR, clickC)
  expect(res.changed).toBe(true)
  expect(state.status === 'lost').toBe(false)
  expect(state.minesPlaced).toBe(true)
  expect(getCellMine(state, clickR, clickC)).toBe(false)
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = clickR + dr
      const c = clickC + dc
      if (!isInBounds(state, r, c)) continue
      expect(getCellMine(state, r, c)).toBe(false)
    }
  }
  expectConsistent(state)
  return state
}

/** Builds a valid placed state with an explicit mine layout (test fixture). */
function fixtureGame(rows: number, cols: number, mineCoords: Array<[number, number]>): GameState {
  const state = createGame({ rows, cols, mines: mineCoords.length }, 1)
  state.minesPlaced = true
  state.status = 'playing'
  for (const [r, c] of mineCoords) {
    state.cells[idxOf(state, r, c)] |= FLAG_MINE
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      state.adjacent[idxOf(state, r, c)] = bruteAdjacent(state, r, c)
    }
  }
  return state
}

/** Independent flood-fill expectation: newly revealed hidden safe cells from starts. */
function expectedFloodReveal(state: GameState, starts: number[]): Set<number> {
  const out = new Set<number>()
  const stack: number[] = []
  const cols = state.config.cols
  const rows = state.config.rows
  const tryAdd = (idx: number): void => {
    const bits = state.cells[idx]
    if (bits & (FLAG_REVEALED | FLAG_FLAGGED | FLAG_MINE)) return
    if (out.has(idx)) return
    out.add(idx)
    if (state.adjacent[idx] === 0) stack.push(idx)
  }
  for (const s of starts) tryAdd(s)
  while (stack.length > 0) {
    const idx = stack.pop() as number
    const r = Math.floor(idx / cols)
    const c = idx % cols
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = r + dr
        const nc = c + dc
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
        tryAdd(nr * cols + nc)
      }
    }
  }
  return out
}

function hiddenUnflaggedNeighbors(state: GameState, r: number, c: number): number[] {
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const nr = r + dr
      const nc = c + dc
      if (!isInBounds(state, nr, nc)) continue
      const nidx = idxOf(state, nr, nc)
      if (state.cells[nidx] & (FLAG_REVEALED | FLAG_FLAGGED)) continue
      out.push(nidx)
    }
  }
  return out
}

interface FakeStorage {
  data: Map<string, string>
  getItem: ReturnType<typeof vi.fn>
  setItem: ReturnType<typeof vi.fn>
  removeItem: ReturnType<typeof vi.fn>
  clear: ReturnType<typeof vi.fn>
}

function makeFakeStorage(initial: Record<string, string> = {}): FakeStorage {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    data,
    getItem: vi.fn((key: string) => (data.has(key) ? (data.get(key) as string) : null)),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value)
    }),
    removeItem: vi.fn((key: string) => {
      data.delete(key)
    }),
    clear: vi.fn(() => {
      data.clear()
    }),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

// ---------------------------------------------------------------------------
// RNG
// ---------------------------------------------------------------------------

describe('rng', () => {
  it('implements the documented unsigned 32-bit LCG', () => {
    const rng = createRng(42)
    let s = 42 >>> 0
    for (let i = 0; i < 5; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      expect(rngNext(rng)).toBe(s / 2 ** 32)
      expect(rng.s).toBe(s)
      expect(Number.isInteger(rng.s)).toBe(true)
      expect(rng.s).toBeGreaterThanOrEqual(0)
      expect(rng.s).toBeLessThanOrEqual(0xffffffff)
    }
  })

  it('is deterministic for the same seed and differs across seeds', () => {
    const a = createRng(123456)
    const b = createRng(123456)
    const seqA: number[] = []
    const seqB: number[] = []
    for (let i = 0; i < 20; i++) {
      seqA.push(rngNext(a))
      seqB.push(rngNext(b))
    }
    expect(seqA).toEqual(seqB)

    const c = createRng(123457)
    const seqC: number[] = []
    for (let i = 0; i < 20; i++) seqC.push(rngNext(c))
    expect(seqC).not.toEqual(seqA)
  })

  it('returns floats in [0, 1)', () => {
    const rng = createRng(98765)
    for (let i = 0; i < 1000; i++) {
      const v = rngNext(rng)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('rngInt is inclusive and stays in range', () => {
    const rng = createRng(2024)
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const v = rngInt(rng, 1, 6)
      expect(Number.isInteger(v)).toBe(true)
      expect(v).toBeGreaterThanOrEqual(1)
      expect(v).toBeLessThanOrEqual(6)
      seen.add(v)
    }
    expect(seen).toEqual(new Set([1, 2, 3, 4, 5, 6]))
    expect(rngInt(createRng(1), 7, 7)).toBe(7)
    expect(rngInt(createRng(1), -3, -3)).toBe(-3)
  })

  it('createRng maps seed 0 to a non-zero state and never leaves 32-bit range', () => {
    expect(createRng(0).s).toBe(1)
    expect(createRng(-1).s).toBe(0xffffffff)
    const rng = createRng(0)
    for (let i = 0; i < 50; i++) rngNext(rng)
    expect(rng.s).toBeGreaterThan(0)
    expect(rng.s).toBeLessThanOrEqual(0xffffffff)
  })
})

// ---------------------------------------------------------------------------
// createGame
// ---------------------------------------------------------------------------

describe('createGame', () => {
  it('creates a fresh ready state matching the contract', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 42)
    expect(state.status).toBe('ready')
    expect(state.seed).toBe(42)
    expect(state.rng).toEqual(createRng(42))
    expect(state.minesPlaced).toBe(false)
    expect(state.cells).toHaveLength(81)
    expect(state.adjacent).toHaveLength(81)
    expect(state.cells.every((v) => v === 0)).toBe(true)
    expect(state.adjacent.every((v) => v === 0)).toBe(true)
    expect(state.revealedCount).toBe(0)
    expect(state.flagCount).toBe(0)
    expect(state.version).toBe(0)
    expect(state.config).toEqual({ rows: 9, cols: 9, mines: 10 })
    expectConsistent(state)
  })

  it('does not mutate the passed config object', () => {
    const config = { rows: 9, cols: 9, mines: 10 }
    const state = createGame(config, 1)
    expect(config).toEqual({ rows: 9, cols: 9, mines: 10 })
    expect(state.config).not.toBe(config)
  })

  it('derives an unsigned 32-bit seed when omitted', () => {
    const before = Date.now() >>> 0
    const state = createGame({ rows: 4, cols: 4, mines: 2 })
    const after = Date.now() >>> 0
    expect(Number.isInteger(state.seed)).toBe(true)
    expect(state.seed).toBeGreaterThanOrEqual(0)
    expect(state.seed).toBeLessThanOrEqual(0xffffffff)
    // Allow the second boundary to wrap by one if Date.now() ticked over 2^32.
    expect(state.seed >= before || state.seed <= after).toBe(true)
    expect(state.rng.s).toBe(state.seed >>> 0 || 1)
  })

  it('clamps/validates invalid config values', () => {
    const tiny = createGame({ rows: 0, cols: -5, mines: -1 }, 1)
    expect(tiny.config).toEqual({ rows: 1, cols: 1, mines: 0 })

    const tooMany = createGame({ rows: 3, cols: 3, mines: 9 }, 1)
    expect(tooMany.config).toEqual({ rows: 3, cols: 3, mines: 8 })

    const huge = createGame({ rows: 9999, cols: 9999, mines: 5 }, 1)
    expect(huge.config.rows).toBe(MAX_ROWS)
    expect(huge.config.cols).toBe(MAX_COLS)
    expect(huge.config.mines).toBe(5)

    const nonFinite = createGame({ rows: NaN, cols: Infinity, mines: NaN }, 1)
    expect(nonFinite.config).toEqual({ rows: 1, cols: 1, mines: 0 })

    const fractional = createGame({ rows: 2.8, cols: 3.9, mines: 2.7 }, 1)
    expect(fractional.config).toEqual({ rows: 2, cols: 3, mines: 2 })
  })

  it('treats explicit seeds as unsigned 32-bit', () => {
    const neg = createGame({ rows: 4, cols: 4, mines: 1 }, -1)
    expect(neg.seed).toBe(0xffffffff)
    expect(neg.rng).toEqual(createRng(-1))
    const zero = createGame({ rows: 4, cols: 4, mines: 1 }, 0)
    expect(zero.seed).toBe(0)
    expect(zero.rng).toEqual(createRng(0))
  })
})

// ---------------------------------------------------------------------------
// placeMines
// ---------------------------------------------------------------------------

describe('placeMines and first-click safety', () => {
  it('keeps the clicked cell and all 8 neighbors mine-free on 9x9 corners and center', () => {
    const clicks: Array<[number, number]> = [
      [0, 0],
      [0, 8],
      [8, 0],
      [8, 8],
      [4, 4],
    ]
    clicks.forEach(([r, c], i) => {
      expectFirstClickSafe(9, 9, 10, 100 + i, r, c)
    })
  })

  it('keeps the clicked cell and all 8 neighbors mine-free on 100x100 corners and center', () => {
    const clicks: Array<[number, number]> = [
      [0, 0],
      [0, 99],
      [99, 0],
      [99, 99],
      [50, 50],
    ]
    clicks.forEach(([r, c], i) => {
      expectFirstClickSafe(100, 100, 2000, 500 + i, r, c)
    })
  })

  it('falls back to excluding only the clicked cell on tiny boards', () => {
    const state = createGame({ rows: 3, cols: 3, mines: 8 }, 7)
    const res = revealCell(state, 1, 1)
    expect(res).toEqual({ changed: true, hitMine: false })
    // Revealing the only safe cell (adjacent=8) completes the board.
    expect(state.status).toBe('won')
    expect(getCellMine(state, 1, 1)).toBe(false)
    expect(bruteMineCount(state)).toBe(8)
    expect(getAdjacent(state, 1, 1)).toBe(8)
    expect(state.revealedCount).toBe(1)
    expect(state.flagCount).toBe(8)
    expectConsistent(state)

    const twoByTwo = createGame({ rows: 2, cols: 2, mines: 3 }, 1)
    placeMines(twoByTwo, 0, 0)
    expect(getCellMine(twoByTwo, 0, 0)).toBe(false)
    expect(bruteMineCount(twoByTwo)).toBe(3)
    expect(twoByTwo.status).toBe('playing')
    expect(twoByTwo.minesPlaced).toBe(true)
  })

  it('preserves flags placed before the first reveal', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 42)
    expect(toggleFlag(state, 0, 0)).toBe(true)
    expect(state.flagCount).toBe(1)
    expect(revealCell(state, 4, 4).hitMine).toBe(false)
    expect(state.cells[0] & FLAG_FLAGGED).toBeTruthy()
    expect(getCellVisual(state, 0, 0)).toBe('flagged')
    expect(state.flagCount).toBe(1)
    expectConsistent(state)
  })

  it('places the exact mine count and computes adjacent counts correctly', () => {
    for (const preset of PRESETS) {
      const state = createGame(preset, 314159)
      placeMines(state, Math.floor(preset.rows / 2), Math.floor(preset.cols / 2))
      expect(bruteMineCount(state)).toBe(preset.mines)
      expect(state.minesPlaced).toBe(true)
      expect(state.status).toBe('playing')
      for (let r = 0; r < preset.rows; r++) {
        for (let c = 0; c < preset.cols; c++) {
          const expected = bruteAdjacent(state, r, c)
          expect(state.adjacent[idxOf(state, r, c)]).toBe(expected)
          expect(getAdjacent(state, r, c)).toBe(expected)
        }
      }
      expectConsistent(state)
    }
  })

  it('is deterministic for same seed + first click and differs across seeds/clicks', () => {
    const a = createGame({ rows: 9, cols: 9, mines: 10 }, 123)
    const b = createGame({ rows: 9, cols: 9, mines: 10 }, 123)
    revealCell(a, 3, 4)
    revealCell(b, 3, 4)
    expect(snapshot(a)).toEqual(snapshot(b))

    const otherSeed = createGame({ rows: 9, cols: 9, mines: 10 }, 124)
    revealCell(otherSeed, 3, 4)
    expect(Array.from(otherSeed.cells)).not.toEqual(Array.from(a.cells))

    const otherClick = createGame({ rows: 9, cols: 9, mines: 10 }, 123)
    revealCell(otherClick, 5, 5)
    expect(Array.from(otherClick.cells)).not.toEqual(Array.from(a.cells))

    // Direct placeMines uses only state.rng and is repeatable.
    const c = createGame({ rows: 16, cols: 30, mines: 99 }, 777)
    const d = createGame({ rows: 16, cols: 30, mines: 99 }, 777)
    placeMines(c, 8, 15)
    placeMines(d, 8, 15)
    expect(Array.from(c.cells)).toEqual(Array.from(d.cells))
    expect(Array.from(c.adjacent)).toEqual(Array.from(d.adjacent))
    expect(c.rng).toEqual(d.rng)

    // Calling placeMines on an already-placed game is a no-op.
    const before = snapshot(c)
    placeMines(c, 0, 0)
    expect(snapshot(c)).toEqual(before)
  })
})

// ---------------------------------------------------------------------------
// revealCell
// ---------------------------------------------------------------------------

describe('revealCell', () => {
  it('reveals a numbered cell without flooding its neighbors', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 42)
    placeMines(state, 4, 4)
    let target: [number, number] | null = null
    for (let r = 0; r < 9 && !target; r++) {
      for (let c = 0; c < 9 && !target; c++) {
        if (!getCellMine(state, r, c) && getAdjacent(state, r, c) > 0) target = [r, c]
      }
    }
    expect(target).not.toBeNull()
    const [r, c] = target as [number, number]
    const versionBefore = state.version
    const res = revealCell(state, r, c)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('playing')
    expect(state.revealedCount).toBe(1)
    expect(getCellVisual(state, r, c)).toBe('revealed')
    expect(state.version).toBe(versionBefore + 1)
    expectConsistent(state)
  })

  it('flood-fills a zero board iteratively and wins when all safe cells open', () => {
    const state = createGame({ rows: 10, cols: 10, mines: 0 }, 99)
    const res = revealCell(state, 5, 5)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('won')
    expect(state.revealedCount).toBe(100)
    expect(state.flagCount).toBe(0)
    expect(state.version).toBe(1)
    for (let i = 0; i < 100; i++) expect(state.cells[i] & FLAG_REVEALED).toBeTruthy()
    expectConsistent(state)
  })

  it('flood fills the zero region and numbered border, skipping flagged cells', () => {
    const state = createGame({ rows: 10, cols: 10, mines: 0 }, 1)
    expect(toggleFlag(state, 5, 5)).toBe(true)
    const versionBefore = state.version
    const res = revealCell(state, 0, 0)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.revealedCount).toBe(99)
    expect(state.status).toBe('playing') // flagged safe cell blocks the win
    expect(state.version).toBe(versionBefore + 1)
    expect(getCellVisual(state, 5, 5)).toBe('flagged')
    expect(getCellVisual(state, 0, 0)).toBe('revealed')
    expect(remainingMines(state)).toBe(-1)
    expectConsistent(state)

    // Unflagging the last hidden safe cell is still allowed, then revealing it wins.
    expect(toggleFlag(state, 5, 5)).toBe(true)
    const revealLast = revealCell(state, 5, 5)
    expect(revealLast).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('won')
    expect(state.revealedCount).toBe(100)
    expect(state.flagCount).toBe(0)
    expectConsistent(state)
  })

  it('matches an independent flood-fill simulation on a real seeded board', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 2025)
    placeMines(state, 4, 4)
    // Find a zero cell to click.
    let zero: [number, number] | null = null
    for (let r = 0; r < 9 && !zero; r++) {
      for (let c = 0; c < 9 && !zero; c++) {
        if (!getCellMine(state, r, c) && getAdjacent(state, r, c) === 0) zero = [r, c]
      }
    }
    expect(zero).not.toBeNull()
    const [zr, zc] = zero as [number, number]
    const expected = expectedFloodReveal(state, [idxOf(state, zr, zc)])
    expect(expected.size).toBeGreaterThan(1)

    const res = revealCell(state, zr, zc)
    expect(res).toEqual({ changed: true, hitMine: false })
    const revealedAfter = new Set<number>()
    for (let i = 0; i < state.cells.length; i++) {
      if (state.cells[i] & FLAG_REVEALED) revealedAfter.add(i)
    }
    expect(revealedAfter).toEqual(expected)
    expect(state.revealedCount).toBe(expected.size)
    expect(state.version).toBe(1)
    expectConsistent(state)

    // Re-revealing already revealed cells is a no-op.
    const v = state.version
    const again = revealCell(state, zr, zc)
    expect(again).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(v)
    expect(state.revealedCount).toBe(expected.size)
  })

  it('skips flagged cells inside a flood fill', () => {
    const state = createGame({ rows: 10, cols: 10, mines: 0 }, 5)
    placeMines(state, 0, 0)
    expect(toggleFlag(state, 0, 1)).toBe(true)
    const expected = expectedFloodReveal(state, [0])
    expect(expected.size).toBe(99)
    revealCell(state, 0, 0)
    expect(state.revealedCount).toBe(99)
    expect(state.cells[1] & FLAG_REVEALED).toBeFalsy()
    expect(state.status).toBe('playing')
    expectConsistent(state)
  })

  it('hitting a mine reveals only that cell, sets lost, and ends the game', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 1234)
    placeMines(state, 4, 4)
    let minePos: [number, number] | null = null
    for (let r = 0; r < 9 && !minePos; r++) {
      for (let c = 0; c < 9 && !minePos; c++) {
        if (getCellMine(state, r, c)) minePos = [r, c]
      }
    }
    expect(minePos).not.toBeNull()
    const [mr, mc] = minePos as [number, number]
    const versionBefore = state.version

    const res = revealCell(state, mr, mc)
    expect(res).toEqual({ changed: true, hitMine: true })
    expect(state.status).toBe('lost')
    expect(state.version).toBe(versionBefore + 1)
    expect(state.revealedCount).toBe(0)
    expect(getCellVisual(state, mr, mc)).toBe('revealed')
    expect(getCellMine(state, mr, mc)).toBe(true)
    // Only the clicked mine is marked revealed; other mines stay hidden for the renderer.
    let revealedCells = 0
    let hiddenMines = 0
    for (let i = 0; i < state.cells.length; i++) {
      if (state.cells[i] & FLAG_REVEALED) revealedCells++
      if (state.cells[i] & FLAG_MINE && !(state.cells[i] & FLAG_REVEALED)) hiddenMines++
    }
    expect(revealedCells).toBe(1)
    expect(hiddenMines).toBe(9)
    expectConsistent(state)

    // Everything is a no-op after loss.
    const v = state.version
    const safePos = (() => {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (!getCellMine(state, r, c)) return [r, c] as [number, number]
        }
      }
      return [0, 0] as [number, number]
    })()
    expect(revealCell(state, safePos[0], safePos[1])).toEqual({ changed: false, hitMine: false })
    expect(toggleFlag(state, safePos[0], safePos[1])).toBe(false)
    expect(chordCell(state, mr, mc)).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(v)
  })

  it('ignores out-of-bounds, flagged, and revealed clicks without bumping version', () => {
    const state = createGame({ rows: 5, cols: 5, mines: 3 }, 11)
    expect(revealCell(state, -1, 0)).toEqual({ changed: false, hitMine: false })
    expect(revealCell(state, 0, 5)).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(0)
    expect(state.minesPlaced).toBe(false)

    expect(toggleFlag(state, 2, 2)).toBe(true)
    const v = state.version
    expect(revealCell(state, 2, 2)).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(v)
    expect(state.minesPlaced).toBe(false)
    expect(getCellVisual(state, 2, 2)).toBe('flagged')
  })

  it('auto-flags all remaining mines and wins on a small board', () => {
    const state = createGame({ rows: 6, cols: 6, mines: 5 }, 123)
    revealCell(state, 0, 0)
    expect(state.status).toBe('playing')

    // Flag one actual mine before the win to prove existing flags are handled.
    let flaggedMine = false
    for (let r = 0; r < 6 && !flaggedMine; r++) {
      for (let c = 0; c < 6 && !flaggedMine; c++) {
        if (getCellMine(state, r, c)) {
          expect(toggleFlag(state, r, c)).toBe(true)
          flaggedMine = true
        }
      }
    }
    expect(flaggedMine).toBe(true)

    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        if (state.status !== 'playing') break
        if (!getCellMine(state, r, c) && getCellVisual(state, r, c) === 'hidden') {
          revealCell(state, r, c)
        }
      }
    }

    expect(state.status).toBe('won')
    expect(state.revealedCount).toBe(36 - 5)
    expect(state.flagCount).toBe(5)
    expect(remainingMines(state)).toBe(0)
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        if (getCellMine(state, r, c)) {
          expect(getCellVisual(state, r, c)).toBe('flagged')
          expect(state.cells[idxOf(state, r, c)] & FLAG_FLAGGED).toBeTruthy()
        } else {
          expect(getCellVisual(state, r, c)).toBe('revealed')
        }
      }
    }
    expectConsistent(state)

    // No further actions after winning.
    const v = state.version
    expect(toggleFlag(state, 0, 0)).toBe(false)
    expect(revealCell(state, 0, 0)).toEqual({ changed: false, hitMine: false })
    expect(chordCell(state, 0, 0)).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(v)
  })

  it('handles a 1x1 board with zero mines', () => {
    const state = createGame({ rows: 1, cols: 1, mines: 0 }, 1)
    const res = revealCell(state, 0, 0)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('won')
    expect(state.revealedCount).toBe(1)
    expect(state.flagCount).toBe(0)
    expect(state.version).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// toggleFlag
// ---------------------------------------------------------------------------

describe('toggleFlag', () => {
  it('toggles hidden cells in ready and playing states and updates flagCount/version', () => {
    const state = createGame({ rows: 5, cols: 5, mines: 3 }, 7)
    expect(state.status).toBe('ready')
    expect(toggleFlag(state, 1, 1)).toBe(true)
    expect(state.flagCount).toBe(1)
    expect(state.version).toBe(1)
    expect(getCellVisual(state, 1, 1)).toBe('flagged')
    expect(remainingMines(state)).toBe(2)

    expect(toggleFlag(state, 1, 1)).toBe(true)
    expect(state.flagCount).toBe(0)
    expect(state.version).toBe(2)
    expect(getCellVisual(state, 1, 1)).toBe('hidden')
    expect(remainingMines(state)).toBe(3)

    revealCell(state, 0, 0)
    expect(state.status).toBe('playing')
    let hiddenPos: [number, number] | null = null
    for (let r = 0; r < 5 && !hiddenPos; r++) {
      for (let c = 0; c < 5 && !hiddenPos; c++) {
        if (getCellVisual(state, r, c) === 'hidden') hiddenPos = [r, c]
      }
    }
    expect(hiddenPos).not.toBeNull()
    expect(toggleFlag(state, hiddenPos![0], hiddenPos![1])).toBe(true)
    expect(state.flagCount).toBe(1)
    expectConsistent(state)
  })

  it('allows flags to exceed the mine count and reports negative remaining mines', () => {
    const state = createGame({ rows: 5, cols: 5, mines: 1 }, 7)
    expect(toggleFlag(state, 0, 0)).toBe(true)
    expect(toggleFlag(state, 0, 1)).toBe(true)
    expect(toggleFlag(state, 0, 2)).toBe(true)
    expect(state.flagCount).toBe(3)
    expect(remainingMines(state)).toBe(-2)
    expectConsistent(state)
  })

  it('refuses revealed and out-of-bounds cells without bumping version', () => {
    const state = createGame({ rows: 5, cols: 5, mines: 0 }, 1)
    revealCell(state, 0, 0)
    expect(state.status).toBe('won') // all cells revealed/auto flagged
    expect(toggleFlag(state, 0, 0)).toBe(false)
    const v = state.version

    const playing = createGame({ rows: 5, cols: 5, mines: 5 }, 2)
    revealCell(playing, 0, 0)
    const cellsBefore = Array.from(playing.cells)
    expect(toggleFlag(playing, 0, 0)).toBe(false)
    expect(Array.from(playing.cells)).toEqual(cellsBefore)
    expect(playing.version).toBe(1)
    expect(toggleFlag(playing, -1, 0)).toBe(false)
    expect(toggleFlag(playing, 0, 5)).toBe(false)
    expect(playing.version).toBe(1)
    expect(state.version).toBe(v)
  })
})

// ---------------------------------------------------------------------------
// cycleMark (three-state mark: unmarked -> flag -> question -> unmarked)
// ---------------------------------------------------------------------------

describe('cycleMark', () => {
  it('cycles a hidden cell through unmarked -> flagged -> question -> unmarked', () => {
    const state = createGame({ rows: 5, cols: 5, mines: 3 }, 7)
    expect(state.status).toBe('ready')

    // unmarked -> flagged
    expect(cycleMark(state, 1, 1)).toBe(true)
    expect(state.flagCount).toBe(1)
    expect(getCellVisual(state, 1, 1)).toBe('flagged')
    expect(isCellMarkedQuestion(state, 1, 1)).toBe(false)

    // flagged -> question (the flag is removed, so the counter drops)
    expect(cycleMark(state, 1, 1)).toBe(true)
    expect(state.flagCount).toBe(0)
    expect(getCellVisual(state, 1, 1)).toBe('question')
    expect(isCellMarkedQuestion(state, 1, 1)).toBe(true)

    // question -> unmarked
    expect(cycleMark(state, 1, 1)).toBe(true)
    expect(state.flagCount).toBe(0)
    expect(getCellVisual(state, 1, 1)).toBe('hidden')
    expect(isCellMarkedQuestion(state, 1, 1)).toBe(false)
  })

  it('bumps version on every change and leaves a full cycle net-neutral on flagCount', () => {
    const state = createGame({ rows: 4, cols: 4, mines: 2 }, 3)
    const v0 = state.version
    cycleMark(state, 0, 0) // flag
    expect(state.version).toBe(v0 + 1)
    cycleMark(state, 0, 0) // question
    expect(state.version).toBe(v0 + 2)
    cycleMark(state, 0, 0) // unmarked
    expect(state.version).toBe(v0 + 3)
    // A full cycle returns to the same flagCount it started with.
    expect(state.flagCount).toBe(0)
    expect(remainingMines(state)).toBe(2)
  })

  it('refuses revealed, out-of-bounds, and terminal-state cells without bumping version', () => {
    const state = createGame({ rows: 5, cols: 5, mines: 0 }, 1)
    revealCell(state, 0, 0) // mines=0 -> the whole board reveals -> won
    expect(state.status).toBe('won')
    const v = state.version
    expect(cycleMark(state, 0, 0)).toBe(false)
    expect(state.version).toBe(v)

    const playing = createGame({ rows: 5, cols: 5, mines: 5 }, 2)
    revealCell(playing, 0, 0)
    expect(playing.status).toBe('playing')
    const pv = playing.version
    expect(cycleMark(playing, -1, 0)).toBe(false)
    expect(cycleMark(playing, 0, 5)).toBe(false)
    expect(playing.version).toBe(pv)
  })

  it('a question mark never counts toward the mine counter and does not block revealing', () => {
    const state = createGame({ rows: 4, cols: 4, mines: 1 }, 5)
    // Mark a hidden cell as a question (flag then question); neither is a real flag.
    cycleMark(state, 0, 0) // flag
    cycleMark(state, 0, 0) // question
    expect(state.flagCount).toBe(0)
    expect(remainingMines(state)).toBe(1) // the question is not a flag
    expect(getCellVisual(state, 0, 0)).toBe('question')
    expect(isCellMarkedQuestion(state, 0, 0)).toBe(true)
    // Unlike a flag, a question mark does not block revealing: the cell can still be opened.
    revealCell(state, 0, 0)
    expect(getCellVisual(state, 0, 0)).toBe('revealed')
    expect(isCellMarkedQuestion(state, 0, 0)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// chordCell
// ---------------------------------------------------------------------------

describe('chordCell', () => {
  it('reveals hidden unflagged neighbors when the flagged count matches', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 4242)
    placeMines(state, 4, 4)

    let target: [number, number] | null = null
    for (let r = 0; r < 9 && !target; r++) {
      for (let c = 0; c < 9 && !target; c++) {
        if (getCellMine(state, r, c) || getAdjacent(state, r, c) === 0) continue
        const neighbors = hiddenUnflaggedNeighbors(state, r, c)
        if (neighbors.some((nidx) => !(state.cells[nidx] & FLAG_MINE))) target = [r, c]
      }
    }
    expect(target).not.toBeNull()
    const [tr, tc] = target as [number, number]

    expect(revealCell(state, tr, tc)).toEqual({ changed: true, hitMine: false })
    // Flag every adjacent mine.
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = tr + dr
        const nc = tc + dc
        if (!isInBounds(state, nr, nc)) continue
        if (state.cells[idxOf(state, nr, nc)] & FLAG_MINE) {
          expect(toggleFlag(state, nr, nc)).toBe(true)
        }
      }
    }

    const revealedBefore = new Set<number>()
    for (let i = 0; i < state.cells.length; i++) {
      if (state.cells[i] & FLAG_REVEALED) revealedBefore.add(i)
    }
    const starts = hiddenUnflaggedNeighbors(state, tr, tc)
    expect(starts.length).toBeGreaterThan(0)
    const expected = expectedFloodReveal(state, starts)
    const versionBefore = state.version

    const res = chordCell(state, tr, tc)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('playing')
    expect(state.version).toBe(versionBefore + 1)

    const revealedAfter = new Set<number>()
    for (let i = 0; i < state.cells.length; i++) {
      if (state.cells[i] & FLAG_REVEALED) revealedAfter.add(i)
    }
    const newlyRevealed = new Set<number>()
    revealedAfter.forEach((i) => {
      if (!revealedBefore.has(i)) newlyRevealed.add(i)
    })
    expect(newlyRevealed).toEqual(expected)
    expectConsistent(state)
  })

  it('is a no-op when flags do not match, on hidden cells, zero cells, or outside playing state', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 4242)
    placeMines(state, 4, 4)
    let target: [number, number] | null = null
    for (let r = 0; r < 9 && !target; r++) {
      for (let c = 0; c < 9 && !target; c++) {
        if (!getCellMine(state, r, c) && getAdjacent(state, r, c) > 0) target = [r, c]
      }
    }
    const [tr, tc] = target as [number, number]
    revealCell(state, tr, tc)
    const v = state.version
    const revealedBefore = Array.from(state.cells)

    // No flags placed at all -> mismatch since adjacent > 0.
    expect(chordCell(state, tr, tc)).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(v)
    expect(Array.from(state.cells)).toEqual(revealedBefore)

    // Hidden cell -> no-op.
    let hidden: [number, number] | null = null
    for (let r = 0; r < 9 && !hidden; r++) {
      for (let c = 0; c < 9 && !hidden; c++) {
        if (getCellVisual(state, r, c) === 'hidden') hidden = [r, c]
      }
    }
    expect(chordCell(state, hidden![0], hidden![1])).toEqual({ changed: false, hitMine: false })

    // Out of bounds -> no-op.
    expect(chordCell(state, -1, 0)).toEqual({ changed: false, hitMine: false })
    expect(state.version).toBe(v)

    // Revealed zero cell (playing) -> no-op. Use a fixture with a mine barrier row.
    const fixture = fixtureGame(5, 5, [
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
    ])
    expect(revealCell(fixture, 0, 0).changed).toBe(true)
    expect(fixture.status).toBe('playing')
    expect(getAdjacent(fixture, 0, 0)).toBe(0)
    const fv = fixture.version
    expect(chordCell(fixture, 0, 0)).toEqual({ changed: false, hitMine: false })
    expect(fixture.version).toBe(fv)

    // Ready state -> no-op.
    const ready = createGame({ rows: 5, cols: 5, mines: 3 }, 1)
    expect(chordCell(ready, 0, 0)).toEqual({ changed: false, hitMine: false })
    expect(ready.version).toBe(0)
  })

  it('loses when flags match the number but are placed on the wrong cells', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 777)
    placeMines(state, 4, 4)

    let target: [number, number] | null = null
    for (let r = 0; r < 9 && !target; r++) {
      for (let c = 0; c < 9 && !target; c++) {
        if (getCellMine(state, r, c) || getAdjacent(state, r, c) === 0) continue
        const hasSafeNeighbor = hiddenUnflaggedNeighbors(state, r, c).some(
          (nidx) => !(state.cells[nidx] & FLAG_MINE),
        )
        if (hasSafeNeighbor) target = [r, c]
      }
    }
    expect(target).not.toBeNull()
    const [tr, tc] = target as [number, number]
    revealCell(state, tr, tc)
    const required = getAdjacent(state, tr, tc)

    // Flag all mine neighbors except one, plus one safe neighbor, to match `required`.
    let mineFlags = 0
    let wrongFlagged = false
    let unflaggedMineIdx = -1
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = tr + dr
        const nc = tc + dc
        if (!isInBounds(state, nr, nc)) continue
        const nidx = idxOf(state, nr, nc)
        if (state.cells[nidx] & FLAG_MINE) {
          if (mineFlags < required - 1) {
            toggleFlag(state, nr, nc)
            mineFlags++
          } else {
            unflaggedMineIdx = nidx
          }
        } else if (!wrongFlagged && !(state.cells[nidx] & FLAG_REVEALED)) {
          toggleFlag(state, nr, nc)
          wrongFlagged = true
        }
      }
    }
    expect(mineFlags).toBe(required - 1)
    expect(wrongFlagged).toBe(true)
    expect(unflaggedMineIdx).toBeGreaterThanOrEqual(0)
    expect(state.flagCount).toBe(required)

    const versionBefore = state.version
    const res = chordCell(state, tr, tc)
    expect(res).toEqual({ changed: true, hitMine: true })
    expect(state.status).toBe('lost')
    expect(state.version).toBe(versionBefore + 1)
    // At least one unflagged mine was revealed, and the game stopped on it.
    const revealedMine = state.cells[unflaggedMineIdx] & FLAG_REVEALED
    expect(revealedMine).toBeTruthy()
    expectConsistent(state)
  })

  it('triggers a win inside a chord and auto-flags remaining mines', () => {
    // 3x3 with the only mine in the center; every safe cell is numbered (no flood).
    const state = fixtureGame(3, 3, [[1, 1]])
    expect(toggleFlag(state, 1, 1)).toBe(true)
    // Reveal all safe cells except the target corner and its two safe neighbors.
    for (const [r, c] of [
      [0, 2],
      [1, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ] as Array<[number, number]>) {
      expect(revealCell(state, r, c).changed).toBe(true)
    }
    expect(revealCell(state, 0, 0).changed).toBe(true)
    expect(state.status).toBe('playing')
    expect(state.revealedCount).toBe(6)

    const versionBefore = state.version
    const res = chordCell(state, 0, 0)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('won') // must win, not lose on the mine
    expect(state.revealedCount).toBe(8)
    expect(state.flagCount).toBe(1)
    expect(state.version).toBe(versionBefore + 1)
    expect(getCellVisual(state, 1, 1)).toBe('flagged')
    expect(state.cells[idxOf(state, 1, 1)] & FLAG_FLAGGED).toBeTruthy()
    expectConsistent(state)
  })

  it('does not double-count revealed cells when several chord neighbors flood', () => {
    const state = createGame({ rows: 10, cols: 10, mines: 0 }, 3)
    // 10x10 zero board: flag a cell, reveal a zero region, then unflag and chord?
    // Easier: fixture with one mine at (0,0). Reveal center of board first? Use revealCell
    // on a corner far away would flood almost everything. Instead use a custom barrier layout.
    const board = fixtureGame(5, 5, [
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
    ])
    // Reveal (0,1): adjacent=0? row0 adjacent mine row? (0,0) neighbor (1,0),(1,1),(0,1)
    // row2 mines are not adjacent to row0, so (0,0..4) are zeros; reveal (0,2) floods row0+row1.
    expect(revealCell(board, 0, 2).changed).toBe(true)
    expect(board.revealedCount).toBe(10)
    expect(board.status).toBe('playing')

    // Reveal bottom region cells (3,x) are numbered (adjacent to row2 mines); reveal (3,2)
    // only itself. Then (4,x) is zero, but chord on a numbered cell requires matching flags.
    // Flag the mine at (2,2) (adjacent to (3,2)) and chord (3,2) -> reveals (4,2) and floods
    // the bottom zero row, plus neighboring numbered (3,*) cells.
    expect(revealCell(board, 3, 2).changed).toBe(true)
    expect(board.revealedCount).toBe(11)
    expect(getAdjacent(board, 3, 2)).toBe(3)
    expect(toggleFlag(board, 2, 1)).toBe(true)
    expect(toggleFlag(board, 2, 2)).toBe(true)
    expect(toggleFlag(board, 2, 3)).toBe(true)
    const v = board.version
    const res = chordCell(board, 3, 2)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(board.version).toBe(v + 1)
    // Bottom safe cells: row3 has 5 safe cells, row4 has 5 zero cells = 10 total.
    // One row3 cell was already revealed before the chord; it should not be counted again.
    expect(board.revealedCount).toBe(11 + 9)
    expect(board.revealedCount).toBe(20)
    // All 20 safe cells are now revealed -> chord completes the board and auto-flags all mines.
    expect(board.status).toBe('won')
    expect(board.flagCount).toBe(5)
    for (let c = 0; c < 5; c++) {
      expect(getCellVisual(board, 2, c)).toBe('flagged')
    }
    expectConsistent(board)
  })
})

// ---------------------------------------------------------------------------
// Derived accessors / guards
// ---------------------------------------------------------------------------

describe('derived accessors and bounds guards', () => {
  it('handles out-of-bounds safely', () => {
    const state = createGame({ rows: 4, cols: 4, mines: 2 }, 1)
    expect(isInBounds(state, 0, 0)).toBe(true)
    expect(isInBounds(state, 3, 3)).toBe(true)
    expect(isInBounds(state, -1, 0)).toBe(false)
    expect(isInBounds(state, 0, -1)).toBe(false)
    expect(isInBounds(state, 4, 0)).toBe(false)
    expect(isInBounds(state, 0, 4)).toBe(false)
    expect(getCellVisual(state, -1, 0)).toBe('hidden')
    expect(getCellVisual(state, 100, 100)).toBe('hidden')
    expect(getCellMine(state, -1, 0)).toBe(false)
    expect(getAdjacent(state, 4, 4)).toBe(0)
  })

  it('returns false for getCellMine before mines are placed', () => {
    const state = createGame({ rows: 3, cols: 3, mines: 1 }, 1)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        expect(getCellMine(state, r, c)).toBe(false)
        expect(getAdjacent(state, r, c)).toBe(0)
      }
    }
  })

  it('gives revealed precedence over flagged in getCellVisual', () => {
    const state = createGame({ rows: 1, cols: 1, mines: 0 }, 1)
    state.cells[0] = FLAG_REVEALED | FLAG_FLAGGED
    expect(getCellVisual(state, 0, 0)).toBe('revealed')
    state.cells[0] = FLAG_FLAGGED
    expect(getCellVisual(state, 0, 0)).toBe('flagged')
    state.cells[0] = 0
    expect(getCellVisual(state, 0, 0)).toBe('hidden')
  })

  it('remainingMines equals config.mines - flagCount', () => {
    const state = createGame({ rows: 4, cols: 4, mines: 3 }, 1)
    expect(remainingMines(state)).toBe(3)
    toggleFlag(state, 0, 0)
    expect(remainingMines(state)).toBe(2)
    toggleFlag(state, 0, 1)
    toggleFlag(state, 0, 2)
    toggleFlag(state, 0, 3)
    expect(remainingMines(state)).toBe(-1)
  })
})

// ---------------------------------------------------------------------------
// storage
// ---------------------------------------------------------------------------

describe('storage', () => {
  it('defaultStats returns fresh independent empty maps', () => {
    const a = defaultStats()
    const b = defaultStats()
    expect(a).toEqual({ best: {}, won: {}, played: {}, seconds: {}, history: {} })
    a.best.easy = 10
    a.won.easy = 1
    a.played.easy = 2
    a.seconds.easy = 30
    a.history.easy = [{ w: 1, s: 30 }]
    expect(b).toEqual({ best: {}, won: {}, played: {}, seconds: {}, history: {} })
    // Mutating one preset's maps must not leak into another preset or into `b`.
    expect(a.seconds.medium).toBeUndefined()
    expect(a.history.medium).toBeUndefined()
  })

  it('loads defaults when storage is missing, corrupt, or not an object', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    expect(loadStats()).toEqual(defaultStats())

    for (const raw of ['{not json', 'null', '[]', '42', '"hi"', '', '{"best":null}']) {
      fake.data.set(STATS_STORAGE_KEY, raw)
      expect(loadStats()).toEqual(defaultStats())
    }
  })

  it('loads valid stats and drops malformed/negative/non-finite/unknown entries', () => {
    const fake = makeFakeStorage({
      [STATS_STORAGE_KEY]: JSON.stringify({
        best: { easy: 12, medium: -3, expert: 0, giant: 'x', bogus: 5 },
        won: { easy: 3, medium: 0, expert: -1, giant: null },
        played: { easy: 7, medium: 2.5, expert: 0, giant: '7', bogus: 100 },
      }),
    })
    vi.stubGlobal('localStorage', fake)
    const loaded = loadStats()
    expect(loaded.best).toEqual({ easy: 12 })
    expect(loaded.won).toEqual({ easy: 3 })
    expect(loaded.played).toEqual({ easy: 7, medium: 2.5 })
  })

  it('saveStats/loadStats round-trip through localStorage using the shared key', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    const stats: StatsState = {
      best: { easy: 32, giant: 120 },
      won: { easy: 2, giant: 1 },
      played: { easy: 5, giant: 3, medium: 1 },
      seconds: { easy: 64, giant: 240 },
      history: { easy: [{ w: 1, s: 32 }], giant: [{ w: 1, s: 120 }] },
    }
    saveStats(stats)
    expect(fake.setItem).toHaveBeenCalledTimes(1)
    expect(fake.setItem).toHaveBeenCalledWith(STATS_STORAGE_KEY, JSON.stringify(stats))
    expect(loadStats()).toEqual(stats)
  })

  it('loadStats/saveStats never throw when localStorage throws or is unavailable', () => {
    const throwing = {
      getItem: vi.fn(() => {
        throw new Error('storage denied')
      }),
      setItem: vi.fn(() => {
        throw new Error('storage full')
      }),
    }
    vi.stubGlobal('localStorage', throwing)
    expect(loadStats()).toEqual(defaultStats())
    expect(() => saveStats(defaultStats())).not.toThrow()

    vi.stubGlobal('localStorage', undefined)
    expect(loadStats()).toEqual(defaultStats())
    expect(() => saveStats(defaultStats())).not.toThrow()
  })

  it('saveStats swallows JSON serialization errors', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    const circular: Record<string, unknown> = { best: {}, won: {}, played: {} }
    circular.self = circular
    expect(() => saveStats(circular as unknown as StatsState)).not.toThrow()
    expect(fake.setItem).not.toHaveBeenCalled()
  })

  it('recordResult returns a new object and never mutates its input', () => {
    const original: StatsState = {
      best: { easy: 30, giant: 90 },
      won: { easy: 1, giant: 2 },
      played: { easy: 2, giant: 4 },
      seconds: { easy: 30, giant: 90 },
      history: { easy: [{ w: 1, s: 30 }], giant: [{ w: 1, s: 90 }] },
    }
    const before = JSON.stringify(original)
    const next = recordResult(original, 'easy', 'won', 12.9)

    expect(JSON.stringify(original)).toBe(before)
    expect(next).not.toBe(original)
    expect(next.best).not.toBe(original.best)
    expect(next.won).not.toBe(original.won)
    expect(next.played).not.toBe(original.played)
    expect(next.seconds).not.toBe(original.seconds)
    expect(next.history).not.toBe(original.history)
    // 12.9 floors to 12; the win adds to the easy seconds total and prepends the result.
    expect(next).toEqual({
      best: { easy: 12, giant: 90 },
      won: { easy: 2, giant: 2 },
      played: { easy: 3, giant: 4 },
      seconds: { easy: 42, giant: 90 },
      history: { easy: [{ w: 1, s: 12 }, { w: 1, s: 30 }], giant: [{ w: 1, s: 90 }] },
    })
  })

  it('recordResult records losses as played only and preserves other presets', () => {
    const stats: StatsState = {
      best: { easy: 10 },
      won: { easy: 2 },
      played: { easy: 2 },
      seconds: { easy: 20 },
      history: { easy: [{ w: 1, s: 10 }] },
    }
    const lost = recordResult(stats, 'easy', 'lost', 5)
    // A loss bumps played and prepends the result, but never touches best/won/seconds.
    expect(lost).toEqual({
      best: { easy: 10 },
      won: { easy: 2 },
      played: { easy: 3 },
      seconds: { easy: 20 },
      history: { easy: [{ w: 0, s: 5 }, { w: 1, s: 10 }] },
    })
    expect(stats.played.easy).toBe(2)
    expect(stats.history.easy).toEqual([{ w: 1, s: 10 }])
  })

  it('recordResult keeps the minimum best time and normalizes seconds to >= 1 integer', () => {
    const base: StatsState = {
      best: { easy: 10 },
      won: { easy: 2 },
      played: { easy: 2 },
      seconds: { easy: 20 },
      history: { easy: [{ w: 1, s: 10 }] },
    }
    expect(recordResult(base, 'easy', 'won', 25).best.easy).toBe(10)
    expect(recordResult(base, 'easy', 'won', 10).best.easy).toBe(10)
    expect(recordResult(base, 'easy', 'won', 5.9).best.easy).toBe(5)
    expect(recordResult(base, 'easy', 'won', 0).best.easy).toBe(1)
    expect(recordResult(base, 'easy', 'won', -3).best.easy).toBe(1)
    expect(recordResult(base, 'easy', 'won', Number.NaN).best.easy).toBe(1)

    const empty = defaultStats()
    const first = recordResult(empty, 'medium', 'won', 44.7)
    expect(first).toEqual({
      best: { medium: 44 },
      won: { medium: 1 },
      played: { medium: 1 },
      seconds: { medium: 44 },
      history: { medium: [{ w: 1, s: 44 }] },
    })
    expect(empty).toEqual({ best: {}, won: {}, played: {}, seconds: {}, history: {} })
    expect(recordResult(first, 'giant', 'lost', 12)).toEqual({
      best: { medium: 44 },
      won: { medium: 1 },
      played: { medium: 1, giant: 1 },
      seconds: { medium: 44 },
      history: { medium: [{ w: 1, s: 44 }], giant: [{ w: 0, s: 12 }] },
    })
  })

  it('recordResult never reads or writes localStorage', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    recordResult(defaultStats(), 'easy', 'won', 5)
    recordResult(defaultStats(), 'easy', 'lost', 5)
    expect(fake.getItem).not.toHaveBeenCalled()
    expect(fake.setItem).not.toHaveBeenCalled()
  })

  it('works against preset configs from constants', () => {
    const easy = getPreset('easy')
    expect(easy.rows * easy.cols).toBe(81)
  })
})

// ---------------------------------------------------------------------------
// Performance / stack safety
// ---------------------------------------------------------------------------

describe('performance and stack safety', () => {
  it('creates, places mines, and reveals a zero-heavy 100x100 board well under 100ms', () => {
    const t0 = performance.now()
    const zeroBoard = createGame({ rows: 100, cols: 100, mines: 0 }, 99)
    const res = revealCell(zeroBoard, 50, 50)
    const elapsed = performance.now() - t0
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(zeroBoard.status).toBe('won')
    expect(zeroBoard.revealedCount).toBe(10000)
    expect(elapsed).toBeLessThan(100)
    expectConsistent(zeroBoard)

    const t1 = performance.now()
    const giant = createGame({ rows: 100, cols: 100, mines: 2000 }, 2024)
    const res2 = revealCell(giant, 50, 50)
    const elapsed2 = performance.now() - t1
    expect(res2.changed).toBe(true)
    expect(res2.hitMine).toBe(false)
    expect(giant.minesPlaced).toBe(true)
    expect(elapsed2).toBeLessThan(100)
    expectConsistent(giant)
  })

  it('flood-fills a 200x200 empty board without stack overflow', () => {
    const state = createGame({ rows: MAX_ROWS, cols: MAX_COLS, mines: 0 }, 1)
    const res = revealCell(state, 0, 0)
    expect(res).toEqual({ changed: true, hitMine: false })
    expect(state.status).toBe('won')
    expect(state.revealedCount).toBe(MAX_ROWS * MAX_COLS)
    expectConsistent(state)
  })
})

describe('non-integer coordinate guards (regression)', () => {
  it('rejects fractional/NaN/Infinity coordinates without mutating state', () => {
    const state = createGame({ rows: 9, cols: 9, mines: 10 }, 7)
    const bad: Array<[number, number]> = [
      [1.5, 0],
      [0, 1.5],
      [NaN, 0],
      [0, Infinity],
      [-1, 2],
      [9, 0],
    ]
    for (const [r, c] of bad) {
      expect(isInBounds(state, r, c)).toBe(false)
      expect(revealCell(state, r, c)).toEqual({ changed: false, hitMine: false })
      expect(toggleFlag(state, r, c)).toBe(false)
      expect(chordCell(state, r, c)).toEqual({ changed: false, hitMine: false })
      expect(getCellVisual(state, r, c)).toBe('hidden')
      expect(getCellMine(state, r, c)).toBe(false)
      expect(getAdjacent(state, r, c)).toBe(0)
    }
    expect(state.version).toBe(0)
    expect(state.revealedCount).toBe(0)
    expect(state.flagCount).toBe(0)
    expect(state.minesPlaced).toBe(false)

    // Same guarantees after mines are placed and the game is playing.
    const playing = createGame({ rows: 9, cols: 9, mines: 10 }, 11)
    revealCell(playing, 4, 4)
    const version = playing.version
    const revealed = playing.revealedCount
    const flags = playing.flagCount
    expect(revealCell(playing, 1.5, 0)).toEqual({ changed: false, hitMine: false })
    expect(toggleFlag(playing, 1.5, 0)).toBe(false)
    expect(chordCell(playing, 1.5, 0)).toEqual({ changed: false, hitMine: false })
    expect(getAdjacent(playing, 1.5, 0)).toBe(0)
    expect(getCellVisual(playing, 1.5, 0)).toBe('hidden')
    expect(playing.version).toBe(version)
    expect(playing.revealedCount).toBe(revealed)
    expect(playing.flagCount).toBe(flags)
  })
})
