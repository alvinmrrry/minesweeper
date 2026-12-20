import { afterEach, describe, expect, it, vi } from 'vitest'
import { SESSION_STORAGE_KEY } from '../src/core/constants'
import { createGame } from '../src/core/board'
import { clearSession, loadSession, restoreGame, saveSession } from '../src/core/session'
import type { GameState } from '../src/core/types'
import { FLAG_FLAGGED, FLAG_MINE, FLAG_QUESTION, FLAG_REVEALED } from '../src/core/types'

// ---------------------------------------------------------------------------
// Fake localStorage (mirrors the helper used by core.test.ts)
// ---------------------------------------------------------------------------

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

/** Base64-encode a raw byte array the same way the module does. */
function b64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}

/** Build a SavedSession record directly for malformed-payload tests. */
function rawRecord(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    v: 1,
    presetId: 'medium',
    rows: 2,
    cols: 2,
    mines: 1,
    seed: 7,
    minesPlaced: true,
    status: 'playing',
    elapsedMs: 0,
    cells: b64(new Uint8Array([0, FLAG_MINE, 0, 0])),
    adjacent: b64(new Uint8Array([1, 0, 1, 0])),
    ...overrides,
  })
}

function placedGame(rows: number, cols: number, mines: number, seed = 7): GameState {
  const game = createGame({ rows, cols, mines }, seed)
  game.minesPlaced = true
  game.status = 'playing'
  // Place mines deterministically in the first `mines` cells.
  for (let i = 0; i < mines && i < game.cells.length; i++) {
    game.cells[i] |= FLAG_MINE
  }
  return game
}

afterEach(() => {
  vi.unstubAllGlobals()
})

// ---------------------------------------------------------------------------
// saveSession / loadSession round-trip
// ---------------------------------------------------------------------------

describe('session: saveSession / loadSession round-trip', () => {
  it('persists a playing game and reads it back unchanged', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)

    const game = placedGame(4, 4, 3)
    saveSession(game, 1500)

    const restored = loadSession()
    expect(restored).not.toBeNull()
    expect(restored!.v).toBe(1)
    expect(restored!.presetId).toBe('medium')
    expect(restored!.rows).toBe(4)
    expect(restored!.cols).toBe(4)
    expect(restored!.mines).toBe(3)
    expect(restored!.seed).toBe(7)
    expect(restored!.minesPlaced).toBe(true)
    expect(restored!.status).toBe('playing')
    expect(restored!.elapsedMs).toBe(1500)
    // Round-tripped byte arrays match the original game state.
    expect(Array.from(Buffer.from(restored!.cells, 'base64'))).toEqual(Array.from(game.cells))
    expect(Array.from(Buffer.from(restored!.adjacent, 'base64'))).toEqual(Array.from(game.adjacent))
  })

  it('saves a ready (no mines placed) game with status "ready"', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)

    const game = createGame({ rows: 9, cols: 9, mines: 10 }, 42)
    saveSession(game, 0)

    const restored = loadSession()
    expect(restored!.status).toBe('ready')
    expect(restored!.minesPlaced).toBe(false)
    expect(restored!.elapsedMs).toBe(0)
  })

  it('floors and clamps the elapsed time: negative/NaN/Infinity -> 0, decimals floored', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    const game = placedGame(2, 2, 1)

    saveSession(game, 12.9)
    expect(loadSession()!.elapsedMs).toBe(12)
    saveSession(game, -5)
    expect(loadSession()!.elapsedMs).toBe(0)
    saveSession(game, Number.NaN)
    expect(loadSession()!.elapsedMs).toBe(0)
    saveSession(game, Number.POSITIVE_INFINITY)
    expect(loadSession()!.elapsedMs).toBe(0)
    saveSession(game, 0)
    expect(loadSession()!.elapsedMs).toBe(0)
  })

  it('never throws when storage is unavailable or throws', () => {
    const throwing = {
      getItem: vi.fn(() => {
        throw new Error('denied')
      }),
      setItem: vi.fn(() => {
        throw new Error('full')
      }),
      removeItem: vi.fn(() => {
        throw new Error('denied')
      }),
    }
    vi.stubGlobal('localStorage', throwing)
    const game = placedGame(2, 2, 1)
    expect(() => saveSession(game, 100)).not.toThrow()
    expect(() => clearSession()).not.toThrow()

    vi.stubGlobal('localStorage', undefined)
    expect(() => saveSession(game, 100)).not.toThrow()
    expect(() => clearSession()).not.toThrow()
    expect(loadSession()).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Terminal games are never restorable
// ---------------------------------------------------------------------------

describe('session: terminal games are never restorable', () => {
  it('saveSession on a won/lost game clears the key instead of writing', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)

    const game = placedGame(2, 2, 1)
    // Force a terminal status.
    game.status = 'won'
    saveSession(game, 100)
    expect(fake.data.has(SESSION_STORAGE_KEY)).toBe(false)
    expect(loadSession()).toBeNull()

    game.status = 'lost'
    saveSession(game, 100)
    expect(fake.data.has(SESSION_STORAGE_KEY)).toBe(false)
    expect(loadSession()).toBeNull()
  })

  it('loadSession rejects a stored session whose status is a terminal value', () => {
    const fake = makeFakeStorage({
      [SESSION_STORAGE_KEY]: rawRecord({ status: 'won' }),
    })
    vi.stubGlobal('localStorage', fake)
    // A terminal status is never a valid session; loadSession rejects it outright.
    expect(loadSession()).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// clearSession
// ---------------------------------------------------------------------------

describe('session: clearSession', () => {
  it('removes the stored key and never throws when storage is missing', () => {
    const fake = makeFakeStorage({ [SESSION_STORAGE_KEY]: '{}' })
    vi.stubGlobal('localStorage', fake)
    clearSession()
    expect(fake.data.has(SESSION_STORAGE_KEY)).toBe(false)
    expect(loadSession()).toBeNull()

    vi.stubGlobal('localStorage', undefined)
    expect(() => clearSession()).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// loadSession sanitization
// ---------------------------------------------------------------------------

describe('session: loadSession sanitization', () => {
  it('returns null for missing, non-JSON, non-object, wrong-version and array payloads', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)

    for (const raw of ['', '{not json', 'null', '[]', '42', '"hi"', '{"v":2}', '{"v":1}']) {
      fake.data.set(SESSION_STORAGE_KEY, raw)
      expect(loadSession()).toBeNull()
    }
  })

  it('rejects a "playing" session with no mines placed', () => {
    const fake = makeFakeStorage({
      [SESSION_STORAGE_KEY]: rawRecord({ status: 'playing', minesPlaced: false }),
    })
    vi.stubGlobal('localStorage', fake)
    expect(loadSession()).toBeNull()
  })

  it('rejects base64 payloads that decode to the wrong byte count', () => {
    const fake = makeFakeStorage({
      [SESSION_STORAGE_KEY]: rawRecord({ cells: b64(new Uint8Array([0, 0])) }),
    })
    vi.stubGlobal('localStorage', fake)
    // 2 bytes for a 2x2 board (needs 4) -> length mismatch -> null.
    expect(loadSession()).toBeNull()
  })

  it('rejects non-string / missing cells and adjacent fields', () => {
    const fake = makeFakeStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify({
        v: 1,
        presetId: 'medium',
        rows: 2,
        cols: 2,
        mines: 1,
        seed: 7,
        minesPlaced: true,
        status: 'playing',
        elapsedMs: 0,
        cells: 42,
        adjacent: null,
      }),
    })
    vi.stubGlobal('localStorage', fake)
    expect(loadSession()).toBeNull()
  })

  it('falls back to the medium preset for an unknown presetId', () => {
    const fake = makeFakeStorage({
      [SESSION_STORAGE_KEY]: rawRecord({ presetId: 'bogus' }),
    })
    vi.stubGlobal('localStorage', fake)
    const restored = loadSession()
    expect(restored!.presetId).toBe('medium')
  })
})

// ---------------------------------------------------------------------------
// restoreGame
// ---------------------------------------------------------------------------

describe('session: restoreGame', () => {
  it('rebuilds a GameState with re-derived counts and version 0', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)

    const game = placedGame(4, 4, 3)
    // Flag one hidden non-mine cell and reveal one safe cell.
    game.cells[3] |= FLAG_FLAGGED
    game.cells[5] = (game.cells[5] | FLAG_REVEALED) & ~FLAG_FLAGGED & ~FLAG_MINE
    saveSession(game, 500)

    const session = loadSession()
    expect(session).not.toBeNull()
    const restored = restoreGame(session!)
    expect(restored).not.toBeNull()
    expect(restored!.config).toEqual({ rows: 4, cols: 4, mines: 3 })
    expect(restored!.status).toBe('playing')
    expect(restored!.minesPlaced).toBe(true)
    expect(restored!.version).toBe(0)
    expect(restored!.seed).toBe(7)
    // Counts are re-derived from the bits, not trusted from storage.
    let flagged = 0
    let revealed = 0
    let mines = 0
    for (let i = 0; i < restored!.cells.length; i++) {
      if (restored!.cells[i] & FLAG_FLAGGED) flagged++
      if (restored!.cells[i] & FLAG_REVEALED) revealed++
      if (restored!.cells[i] & FLAG_MINE) mines++
    }
    expect(restored!.flagCount).toBe(flagged)
    expect(restored!.revealedCount).toBe(revealed)
    expect(mines).toBe(3)
  })

  it('returns null when the mine count implied by the bits disagrees with the record', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    // Claim 2 mines but only place 1 in the payload.
    fake.data.set(
      SESSION_STORAGE_KEY,
      rawRecord({
        mines: 2,
        minesPlaced: true,
        cells: b64(new Uint8Array([FLAG_MINE, 0, 0, 0])),
      }),
    )
    vi.stubGlobal('localStorage', fake)
    const session = loadSession()
    expect(session).not.toBeNull()
    expect(restoreGame(session!)).toBeNull()
  })

  it('returns null for a base64 payload that decodes to the wrong length', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    fake.data.set(
      SESSION_STORAGE_KEY,
      rawRecord({ cells: b64(new Uint8Array([0, 0])) }),
    )
    const session = loadSession()
    // loadSession rejects length mismatch before restoreGame is reached.
    expect(session).toBeNull()
  })

  it('restores a ready game (no mines) as a fresh ready state', () => {
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    const game = createGame({ rows: 9, cols: 9, mines: 10 }, 42)
    saveSession(game, 0)
    const session = loadSession()
    const restored = restoreGame(session!)
    expect(restored!.status).toBe('ready')
    expect(restored!.minesPlaced).toBe(false)
    expect(restored!.revealedCount).toBe(0)
    expect(restored!.flagCount).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Encoding helpers (base64 round-trip for giant boards)
// ---------------------------------------------------------------------------

describe('session: base64 encoding', () => {
  it('round-trips arbitrary byte arrays through base64', () => {
    const bytes = new Uint8Array(256)
    for (let i = 0; i < 256; i++) bytes[i] = i
    expect(Array.from(Buffer.from(b64(bytes), 'base64'))).toEqual(Array.from(bytes))
  })

  it('keeps a giant 100x100 board payload compact', () => {
    const game = placedGame(100, 100, 2000)
    const fake = makeFakeStorage()
    vi.stubGlobal('localStorage', fake)
    saveSession(game, 0)
    const raw = fake.data.get(SESSION_STORAGE_KEY) ?? ''
    // 10,000 cells x2 arrays, base64 -> ~27 KB total, well under any storage quota.
    expect(raw.length).toBeLessThan(40_000)
    expect(loadSession()).not.toBeNull()
  })
})