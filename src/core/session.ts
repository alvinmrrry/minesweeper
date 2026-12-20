/**
 * In-progress game persistence ("resume where you left off").
 *
 * The controller saves the live GameState (bit arrays + timer offset) to
 * localStorage after every mutation and on pagehide/visibilitychange. Terminal
 * games are never restorable: loadSession() only returns 'ready'/'playing'
 * snapshots, and the controller clears the key when a game ends.
 *
 * Encoding: cells/adjacent are Uint8Arrays stored as base64 so giant boards
 * (10,000 cells -> ~13 KB) stay compact. All storage access is guarded and
 * never throws; corrupt payloads degrade to "no session".
 */
import { PRESETS, SESSION_STORAGE_KEY } from './constants'
import { createGame } from './board'
import type { GameState, PresetId } from './types'
import { FLAG_FLAGGED, FLAG_MINE, FLAG_REVEALED } from './types'

export interface SavedSession {
  v: 1
  presetId: PresetId
  /** board-space config actually played (may differ from the preset after clamping) */
  rows: number
  cols: number
  mines: number
  seed: number
  minesPlaced: boolean
  status: 'ready' | 'playing'
  /** timer offset in milliseconds at save time (>= 0, finite) */
  elapsedMs: number
  /** base64 of the per-cell bit array */
  cells: string
  /** base64 of the per-cell adjacent-mine counts */
  adjacent: string
}

const KNOWN_PRESET_IDS = new Set<string>(PRESETS.map((p) => p.id))

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function base64ToBytes(text: string): Uint8Array | null {
  try {
    const binary = atob(text)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  const n = Math.trunc(value)
  if (n < min) return min
  if (n > max) return max
  return n
}

/** Persists the current game; no-op (never throws) when storage is unavailable. */
export function saveSession(game: GameState, elapsedMs: number): void {
  if (game.status === 'won' || game.status === 'lost') {
    clearSession()
    return
  }
  const session: SavedSession = {
    v: 1,
    presetId: findPresetId(game.config) ?? 'medium',
    rows: game.config.rows,
    cols: game.config.cols,
    mines: game.config.mines,
    seed: game.seed >>> 0,
    minesPlaced: game.minesPlaced === true,
    status: game.status === 'playing' ? 'playing' : 'ready',
    elapsedMs: Number.isFinite(elapsedMs) && elapsedMs > 0 ? Math.floor(elapsedMs) : 0,
    cells: bytesToBase64(game.cells),
    adjacent: bytesToBase64(game.adjacent),
  }
  try {
    globalThis.localStorage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  } catch {
    /* storage denied or full: resume is best-effort */
  }
}

/** Loads and sanitizes the saved session, or null when none/corrupt. */
export function loadSession(): SavedSession | null {
  let raw: string | null = null
  try {
    raw = globalThis.localStorage?.getItem(SESSION_STORAGE_KEY) ?? null
  } catch {
    return null
  }
  if (!raw) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const record = parsed as Record<string, unknown>
  if (record.v !== 1) return null

  const presetId = typeof record.presetId === 'string' && KNOWN_PRESET_IDS.has(record.presetId)
    ? (record.presetId as PresetId)
    : 'medium'
  const preset = PRESETS.find((p) => p.id === presetId)!
  const rows = clampInt(finiteNumber(record.rows, preset.rows), 1, 200, preset.rows)
  const cols = clampInt(finiteNumber(record.cols, preset.cols), 1, 200, preset.cols)
  const total = rows * cols
  const mines = clampInt(finiteNumber(record.mines, preset.mines), 0, total - 1, preset.mines)

  const status =
    record.status === 'playing' ? 'playing' : record.status === 'ready' ? 'ready' : null
  if (status === null) return null
  const minesPlaced = record.minesPlaced === true
  // Invariant: a 'playing' game always has mines placed, and a 'ready' game never does.
  if ((status === 'playing') !== minesPlaced) return null

  const cells = typeof record.cells === 'string' ? base64ToBytes(record.cells) : null
  const adjacent = typeof record.adjacent === 'string' ? base64ToBytes(record.adjacent) : null
  if (!cells || !adjacent) return null
  if (cells.length !== total || adjacent.length !== total) return null

  return {
    v: 1,
    presetId,
    rows,
    cols,
    mines,
    seed: finiteNumber(record.seed, 0) >>> 0,
    minesPlaced,
    status,
    elapsedMs: Math.max(0, finiteNumber(record.elapsedMs, 0)),
    cells: bytesToBase64(cells),
    adjacent: bytesToBase64(adjacent),
  }
}

/** Removes the saved session; never throws. */
export function clearSession(): void {
  try {
    globalThis.localStorage?.removeItem(SESSION_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * Rebuilds a GameState from a sanitized session. Counts are re-derived from the
 * decoded bits (never trusted from storage). Returns null on any inconsistency.
 */
export function restoreGame(session: SavedSession): GameState | null {
  const total = session.rows * session.cols
  const cells = base64ToBytes(session.cells)
  const adjacent = base64ToBytes(session.adjacent)
  if (!cells || !adjacent || cells.length !== total || adjacent.length !== total) return null

  let mineCount = 0
  for (let i = 0; i < total; i++) {
    if (cells[i] & FLAG_MINE) mineCount++
  }
  if (session.minesPlaced && mineCount !== session.mines) return null

  const game = createGame({ rows: session.rows, cols: session.cols, mines: session.mines }, session.seed)
  game.cells.set(cells)
  game.adjacent.set(adjacent)
  game.minesPlaced = session.minesPlaced
  game.status = session.minesPlaced ? 'playing' : 'ready'

  let revealed = 0
  let flagged = 0
  for (let i = 0; i < total; i++) {
    const bits = game.cells[i]
    if (bits & FLAG_REVEALED) revealed++
    if (bits & FLAG_FLAGGED) flagged++
  }
  game.revealedCount = revealed
  game.flagCount = flagged
  game.version = 0
  return game
}

/** Best-effort preset lookup for a raw config (exact rows/cols/mines match). */
function findPresetId(config: { rows: number; cols: number; mines: number }): PresetId | null {
  for (const preset of PRESETS) {
    if (preset.rows === config.rows && preset.cols === config.cols && preset.mines === config.mines) {
      return preset.id
    }
  }
  return null
}
