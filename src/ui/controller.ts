/**
 * DOM controller: toolbar/HUD, mouse + keyboard input, timer, best-time stats, overlays.
 * OWNER: W3 (ui-controller).
 *
 * DOM contract: index.html ids are frozen (mine-counter, timer, restart-btn, presets,
 * zoom-in, zoom-out, zoom-label, fit-btn, board-wrap, board, overlay, overlay-title,
 * overlay-detail, overlay-restart, toast, best-time). Create preset buttons dynamically
 * inside #presets from PRESETS.
 *
 * Interactions:
 *  - Left click: revealCell. Right click (contextmenu prevented): cycleMark (three-state).
 *    Middle click or both buttons on a cell: chordCell. Drag with left button past ~5px pans
 *    instead of revealing (reveal only on pointerup when not dragged). Wheel zooms around cursor.
 *  - Keyboard: R restart, F fit, +/- zoom, 1-4 select preset (ignore when typing in inputs).
 *  - Timer starts when status becomes 'playing' (first reveal) and freezes on won/lost.
 *  - On win/lose: overlay with title/detail, record stats (recordResult + saveStats), update best time.
 */
import {
  CELL_SIZE,
  DEFAULT_PRESET_ID,
  PRESETS,
  getPreset,
} from '../core/constants'
import {
  chordCell,
  createGame,
  cycleMark,
  getAdjacent,
  getCellMine,
  getCellVisual,
  isInBounds,
  placeMines,
  remainingMines,
  revealCell,
} from '../core/board'
import { loadStats, recordResult, saveStats } from '../core/storage'
import { clearSession, loadSession, restoreGame, saveSession } from '../core/session'
import { dailySeed, parseDailyParam } from '../core/daily'
import type { GameState, PresetId, StatsState } from '../core/types'
import { FLAG_FLAGGED } from '../core/types'
import { BoardRenderer, type PointerState } from '../render/renderer'
import {
  DOUBLE_TAP_WINDOW_MS,
  LONG_PRESS_MS,
  TOUCH_SLOP_PX,
  isDoubleTap,
  pinchDelta,
  pinchFrameFor,
  type PinchFrame,
  type TapInfo,
} from './touch'

/**
 * Format the mine counter: zero-padded, supports negatives like "-03". Pure helper, unit-tested.
 * Non-finite values fall back to "000". The padded width is 3 characters, so a negative value
 * such as -3 becomes "-03" rather than "-003".
 */
export function formatMineCounter(n: number): string {
  const value = Number.isFinite(n) ? Math.trunc(n) : 0
  const negative = value < 0
  const digits = String(Math.abs(value))
  return negative ? `-${digits.padStart(2, '0')}` : digits.padStart(3, '0')
}

/**
 * Format timer seconds as zero-padded 3 digits (clamped 0..999). Pure helper, unit-tested.
 * NaN falls back to 0; +Infinity clamps to 999, -Infinity to 0.
 */
export function formatTimer(seconds: number): string {
  if (Number.isNaN(seconds)) return '000'
  const floored = Math.floor(seconds)
  if (!Number.isFinite(floored)) {
    return seconds > 0 ? '999' : '000'
  }
  const clamped = Math.min(999, Math.max(0, floored))
  return String(clamped).padStart(3, '0')
}

/**
 * Format zoom ratio as a percentage label, e.g. 0.256 -> "26%". Pure helper, unit-tested.
 * Non-finite values fall back to 100%.
 */
export function formatZoom(zoom: number): string {
  const value = Number.isFinite(zoom) ? zoom : 1
  return `${Math.round(value * 100)}%`
}

/**
 * Normalize a finished game's elapsed seconds for HUD, overlay and stats.
 * Pure helper (unit-tested): finite input floors, non-finite -> 0, clamped to >= 1s.
 */
export function normalizeResultSeconds(seconds: number): number {
  return Math.max(1, Math.floor(Number.isFinite(seconds) ? seconds : 0))
}

interface Cell {
  row: number
  col: number
}

interface LeftGesture {
  cell: Cell
  startX: number
  startY: number
  lastX: number
  lastY: number
  dragging: boolean
}

/** Per-finger bookkeeping for the touch gesture recognizer. */
interface TouchRecord {
  startX: number
  startY: number
  lastX: number
  lastY: number
}

function sameCell(a: Cell | null, b: Cell | null): boolean {
  return a !== null && b !== null && a.row === b.row && a.col === b.col
}

function parsePresetId(search: string): PresetId {
  const raw = new URLSearchParams(search).get('preset')
  if (raw) {
    const match = PRESETS.find((p) => p.id === raw)
    if (match) return match.id
  }
  return DEFAULT_PRESET_ID
}

/**
 * Parses the ?daily= query parameter into a date key, or null for normal mode.
 * An empty value (?daily=) means today; an invalid value falls back to normal mode.
 */
function parseDailyKey(search: string): string | null {
  return parseDailyParam(new URLSearchParams(search).get('daily'))
}

/**
 * Seed for a new game: deterministic for a given daily date key, otherwise
 * time-based. Shared by the initial game construction and startNewGame().
 */
function seedForNewGame(dailyKey: string | null): number {
  return dailyKey !== null ? dailySeed(dailyKey) : Date.now() >>> 0
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`Missing required element #${id}`)
  return el as T
}

function formatBest(stats: StatsState, presetId: PresetId): string {
  const best = stats.best[presetId]
  if (typeof best === 'number' && Number.isFinite(best) && best >= 0) {
    return `${Math.floor(best)}s`
  }
  return '—'
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/** Boots the app against the DOM from index.html. Safe to call once on DOMContentLoaded. */
export function startApp(): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => startApp(), { once: true })
    return
  }

  const mineCounterEl = byId<HTMLElement>('mine-counter')
  const timerEl = byId<HTMLElement>('timer')
  const restartBtn = byId<HTMLButtonElement>('restart-btn')
  const presetsEl = byId<HTMLElement>('presets')
  const zoomInBtn = byId<HTMLButtonElement>('zoom-in')
  const zoomOutBtn = byId<HTMLButtonElement>('zoom-out')
  const zoomLabelEl = byId<HTMLElement>('zoom-label')
  const fitBtn = byId<HTMLButtonElement>('fit-btn')
  const boardWrap = byId<HTMLElement>('board-wrap')
  const canvas = byId<HTMLCanvasElement>('board')
  const overlayEl = byId<HTMLElement>('overlay')
  const overlayTitleEl = byId<HTMLElement>('overlay-title')
  const overlayDetailEl = byId<HTMLElement>('overlay-detail')
  const overlayRestartBtn = byId<HTMLButtonElement>('overlay-restart')
  const toastEl = byId<HTMLElement>('toast')
  const bestTimeEl = byId<HTMLElement>('best-time')
  const statsBtn = byId<HTMLButtonElement>('stats-btn')
  const statsModalEl = byId<HTMLElement>('stats-modal')
  const statsBodyEl = byId<HTMLElement>('stats-body')
  const statsCloseBtn = byId<HTMLButtonElement>('stats-close')
  const dailyIndicatorEl = byId<HTMLSpanElement>('daily-indicator')

  const renderer = new BoardRenderer(canvas, { cellSize: CELL_SIZE })
  const search = window.location.search
  // ?daily= activates the daily challenge: a fixed medium board with a deterministic
  // seed derived from the date key. It takes precedence over ?preset=.
  let dailyKey: string | null = parseDailyKey(search)
  let currentPresetId: PresetId = dailyKey !== null ? 'medium' : parsePresetId(search)
  
  // Show the daily challenge indicator
  if (dailyKey !== null) {
    dailyIndicatorEl.textContent = `🎯 ${dailyKey}`
    dailyIndicatorEl.removeAttribute('hidden')
  } else {
    dailyIndicatorEl.setAttribute('hidden', '')
  }
  const initialPreset = getPreset(currentPresetId)
  let game: GameState = createGame(
    { rows: initialPreset.rows, cols: initialPreset.cols, mines: initialPreset.mines },
    seedForNewGame(dailyKey),
  )

  // Input state
  let hover: Cell | null = null
  let pressedCell: Cell | null = null
  let chordActiveCell: Cell | null = null
  let chordFired = false
  let leftGesture: LeftGesture | null = null
  let leftDownCell: Cell | null = null
  let rightHeldCell: Cell | null = null
  let leftButtonDown = false
  let rightButtonDown = false
  let middleButtonDown = false

  // Touch input state (tap = reveal, drag = pan, pinch = zoom, hold = flag, double tap = chord)
  const activeTouches = new Map<number, TouchRecord>()
  let pinchFrame: PinchFrame | null = null
  let touchPanned = false
  let suppressTap = false
  let longPressTimer: number | null = null
  let lastTapInfo: TapInfo = { time: 0, cell: null }
  let touchHintShown = false

  // Timer state (a single interval drives this for the whole app lifetime)
  let timerRunning = false
  let timerStartPerf = 0
  let timerElapsed = 0
  let terminalHandled = false
  let flagOverflowToastShown = false
  let toastTimeout: number | null = null

  // ---------------------------------------------------------------------------
  // Session persistence (resume where you left off)
  //
  // The live GameState (bit arrays + timer offset) is mirrored to localStorage after
  // every mutation and on pagehide/visibilitychange. Terminal games are never
  // restorable: the key is cleared when a game ends.
  // ---------------------------------------------------------------------------

  function currentElapsedMs(): number {
    if (timerRunning) {
      return Math.max(0, performance.now() - timerStartPerf)
    }
    return timerElapsed * 1000
  }

  function persistSession(): void {
    // Daily mode never writes the session, so an in-progress normal game is never
    // clobbered by a daily challenge played in the same tab.
    if (dailyKey !== null) return
    saveSession(game, currentElapsedMs())
  }

  /**
   * Restores the in-progress game from localStorage, if any. Returns true when a
   * restorable session was found and applied; false otherwise (caller then starts a
   * fresh game). The timer is rewound to the saved offset so the countdown continues
   * where the player left off.
   */
  function restoreSession(): boolean {
    const session = loadSession()
    if (!session) return false
    const restored = restoreGame(session)
    if (!restored) {
      clearSession()
      return false
    }
    game = restored
    // Rewind the timer to the saved offset. A 'ready' game has no elapsed time.
    if (session.status === 'playing' && session.elapsedMs > 0) {
      timerRunning = true
      timerStartPerf = performance.now() - session.elapsedMs
      timerElapsed = session.elapsedMs / 1000
    } else {
      timerRunning = false
      timerStartPerf = 0
      timerElapsed = 0
    }
    terminalHandled = false
    flagOverflowToastShown = false
    timerEl.textContent = formatTimer(timerElapsed)
    restartBtn.textContent = '🙂'
    syncPresetButtons()
    refreshBestLabel()
    renderer.setGame(game)
    renderer.fit()
    updateZoomLabel()
    updateHud()
    render()
    showToast('已恢复上次对局', 2000)
    return true
  }

  const presetButtons: HTMLButtonElement[] = []

  // ---------------------------------------------------------------------------
  // Rendering / HUD
  // ---------------------------------------------------------------------------

  function pointerState(): PointerState | null {
    const target = chordActiveCell ?? pressedCell ?? hover
    if (!target) return null
    return {
      row: target.row,
      col: target.col,
      pressed: sameCell(pressedCell, target),
      chord: chordActiveCell !== null && sameCell(chordActiveCell, target),
    }
  }

  function render(): void {
    renderer.render(pointerState())
  }

  function updateZoomLabel(): void {
    zoomLabelEl.textContent = formatZoom(renderer.getViewport().zoom)
  }

  function refreshBestLabel(stats?: StatsState): void {
    bestTimeEl.textContent = formatBest(stats ?? loadStats(), currentPresetId)
  }

  function syncPresetButtons(): void {
    for (const btn of presetButtons) {
      const active = btn.dataset.preset === currentPresetId
      btn.classList.toggle('active', active)
      btn.setAttribute('aria-pressed', active ? 'true' : 'false')
    }
  }

  function showToast(text: string, ms = 2000): void {
    toastEl.textContent = text
    toastEl.hidden = false
    if (toastTimeout !== null) window.clearTimeout(toastTimeout)
    toastTimeout = window.setTimeout(() => {
      toastEl.hidden = true
      toastTimeout = null
    }, Math.max(0, ms))
  }

  function hideToast(): void {
    if (toastTimeout !== null) {
      window.clearTimeout(toastTimeout)
      toastTimeout = null
    }
    toastEl.hidden = true
  }

  // ---------------------------------------------------------------------------
  // Stats modal
  //
  // A global overlay (not tied to the board) showing per-preset aggregates and a
  // recent-results strip for the active preset. Opened from the toolbar button or
  // closed via the header button, backdrop click, or Escape.
  // ---------------------------------------------------------------------------

  function formatSecondsLabel(seconds: number | undefined): string {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '—'
    return `${Math.floor(seconds)}s`
  }

  function winRateLabel(won: number, played: number): string {
    if (played <= 0) return '—'
    return `${Math.round((won / played) * 100)}%`
  }

  function dim(value: string): string {
    return value === '—' || value === '0' ? ' class="stats-dim"' : ''
  }

  function renderStats(): void {
    const stats = loadStats()
    let html = '<table class="stats-table"><thead><tr>'
    html += '<th>难度</th><th>场次</th><th>胜</th><th>胜率</th><th>最佳</th>'
    html += '</tr></thead><tbody>'
    for (const preset of PRESETS) {
      const played = stats.played[preset.id] ?? 0
      const won = stats.won[preset.id] ?? 0
      const isCurrent = preset.id === currentPresetId
      const rate = winRateLabel(won, played)
      const best = formatSecondsLabel(stats.best[preset.id])
      html += '<tr>'
      html += `<td class="stats-preset${isCurrent ? ' stats-current' : ''}">${preset.name}${isCurrent ? ' <span class="stats-current-tag">当前</span>' : ''}</td>`
      html += `<td${dim(String(played))}>${played}</td>`
      html += `<td${dim(String(won))}>${won}</td>`
      html += `<td${dim(rate)}>${rate}</td>`
      html += `<td${dim(best)}>${best}</td>`
      html += '</tr>'
    }
    html += '</tbody></table>'

    const history = Array.isArray(stats.history[currentPresetId]) ? stats.history[currentPresetId]! : []
    html += '<div class="stats-section">'
    html += `<div class="stats-section-title">近期 · ${getPreset(currentPresetId).name}</div>`
    if (history.length === 0) {
      html += '<div class="stats-empty">暂无对局记录</div>'
    } else {
      html += '<div class="stats-history">'
      for (const rec of history) {
        const label = rec.w === 1 ? '胜' : '负'
        html += `<span class="stats-dot ${rec.w === 1 ? 'won' : 'lost'}" title="${label} · ${rec.s}s"></span>`
      }
      html += '</div>'
    }
    html += '</div>'

    statsBodyEl.innerHTML = html
  }

  function openStatsModal(): void {
    renderStats()
    statsModalEl.hidden = false
    statsCloseBtn.focus({ preventScroll: true })
  }

  function closeStatsModal(): void {
    statsModalEl.hidden = true
    statsBtn.focus({ preventScroll: true })
  }

  function updateHud(): void {
    const remaining = remainingMines(game)
    mineCounterEl.textContent = formatMineCounter(remaining)
    if (!timerRunning) timerEl.textContent = formatTimer(timerElapsed)
    if (remaining < 0 && !flagOverflowToastShown && !terminalHandled) {
      flagOverflowToastShown = true
      showToast('旗子数量已超过雷数')
    }
  }

  function tickTimer(): void {
    if (!timerRunning) return
    const elapsed = Math.max(0, (performance.now() - timerStartPerf) / 1000)
    timerElapsed = Math.floor(elapsed)
    timerEl.textContent = formatTimer(timerElapsed)
  }

  // ---------------------------------------------------------------------------
  // Game lifecycle
  // ---------------------------------------------------------------------------

  function resetInteraction(): void {
    hover = null
    pressedCell = null
    chordActiveCell = null
    chordFired = false
    leftGesture = null
    leftDownCell = null
    rightHeldCell = null
    leftButtonDown = false
    rightButtonDown = false
    middleButtonDown = false
    cancelLongPress()
    activeTouches.clear()
    pinchFrame = null
    touchPanned = false
    suppressTap = false
    canvas.classList.remove('panning')
  }

  function startNewGame(presetId: PresetId): void {
    // In daily mode the board is always the fixed daily preset with a deterministic
    // seed, regardless of the requested preset.
    const activeId: PresetId = dailyKey !== null ? 'medium' : presetId
    currentPresetId = activeId
    const preset = getPreset(activeId)
    game = createGame(
      { rows: preset.rows, cols: preset.cols, mines: preset.mines },
      seedForNewGame(dailyKey),
    )
    resetInteraction()
    hideToast()
    overlayEl.hidden = true
    overlayTitleEl.textContent = ''
    overlayDetailEl.textContent = ''
    timerRunning = false
    timerStartPerf = 0
    timerElapsed = 0
    terminalHandled = false
    flagOverflowToastShown = false
    timerEl.textContent = formatTimer(0)
    restartBtn.textContent = '🙂'
    syncPresetButtons()
    refreshBestLabel()
    renderer.setGame(game)
    renderer.fit()
    updateZoomLabel()
    updateHud()
    render()
  }

  function handleTerminal(status: 'won' | 'lost'): void {
    terminalHandled = true
    let elapsedSeconds = timerElapsed
    if (timerRunning) {
      elapsedSeconds = Math.max(0, (performance.now() - timerStartPerf) / 1000)
      timerRunning = false
    }
    // One normalized result time drives HUD, overlay and stats (recordResult also clamps to >= 1s).
    const resultSeconds = normalizeResultSeconds(elapsedSeconds)
    timerElapsed = resultSeconds
    timerEl.textContent = formatTimer(timerElapsed)

    // Daily challenges do not contribute to persistent stats, to avoid polluting
    // normal presets with deterministic daily boards.
    const recordStats = dailyKey === null
    if (recordStats) {
      const before = loadStats()
      const prevBest = before.best[currentPresetId]
      const stats = recordResult(
        before,
        currentPresetId,
        status === 'won' ? 'won' : 'lost',
        resultSeconds,
      )
      saveStats(stats)
      refreshBestLabel()
    }
    const bestLabel = recordStats ? formatBest(loadStats(), currentPresetId) : '—'
    const isNewRecord =
      recordStats &&
      status === 'won' &&
      typeof bestLabel === 'string' &&
      bestLabel !== '—' &&
      (() => {
        const before = loadStats()
        const prev = before.best[currentPresetId]
        const best = loadStats().best[currentPresetId]
        return typeof best === 'number' && Number.isFinite(best) && (prev === undefined || best < prev)
      })()

    if (status === 'won') {
      overlayTitleEl.textContent = '🎉 通关！'
      overlayDetailEl.textContent = `用时 ${timerElapsed} 秒 · 最佳 ${bestLabel}`
      restartBtn.textContent = '😎'
    } else {
      const safeTotal = Math.max(0, game.config.rows * game.config.cols - game.config.mines)
      const progress = safeTotal > 0 ? Math.round((game.revealedCount / safeTotal) * 100) : 0
      overlayTitleEl.textContent = '💥 踩雷了'
      overlayDetailEl.textContent = `已翻开 ${game.revealedCount}/${safeTotal} 格（${progress}%）· 用时 ${timerElapsed} 秒`
      restartBtn.textContent = '😵'
    }

    overlayEl.hidden = false
    if (isNewRecord) showToast('新纪录！')
    overlayRestartBtn.focus({ preventScroll: true })
  }

  function afterMutation(): void {
    if (game.status === 'playing' && !timerRunning && !terminalHandled) {
      timerRunning = true
      timerStartPerf = performance.now()
      timerElapsed = 0
      timerEl.textContent = formatTimer(0)
    }
    if ((game.status === 'won' || game.status === 'lost') && !terminalHandled) {
      handleTerminal(game.status)
    }
    persistSession()
    updateHud()
    render()
  }

  // ---------------------------------------------------------------------------
  // Game actions
  // ---------------------------------------------------------------------------

  function revealAt(cell: Cell): void {
    hover = cell
    revealCell(game, cell.row, cell.col)
    afterMutation()
  }

  function markAt(cell: Cell): void {
    hover = cell
    cycleMark(game, cell.row, cell.col)
    afterMutation()
  }

  /** Touch parity with the mouse chord gesture: flag count must match the number. */
  function chordAt(cell: Cell): void {
    hover = cell
    chordCell(game, cell.row, cell.col)
    afterMutation()
  }

  // ---------------------------------------------------------------------------
  // Touch gestures
  //
  // Single finger: tap (release within TOUCH_SLOP_PX and LONG_PRESS_MS) reveals,
  // drag pans, hold toggles a flag. Two fingers always pinch-zoom/pan and never
  // trigger a tap. Double tap on the same cell chords.
  // ---------------------------------------------------------------------------

  function touchRecord(t: { clientX: number; clientY: number }): TouchRecord {
    return { startX: t.clientX, startY: t.clientY, lastX: t.clientX, lastY: t.clientY }
  }

  function cancelLongPress(): void {
    if (longPressTimer !== null) {
      window.clearTimeout(longPressTimer)
      longPressTimer = null
    }
  }

  function frameFromTouches(touches: TouchList): PinchFrame | null {
    if (touches.length < 2) return null
    return pinchFrameFor(touches[0], touches[1])
  }

  function vibrate(ms: number): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms)
      }
    } catch {
      /* vibration is best-effort */
    }
  }

  function flagAtTouch(x: number, y: number): void {
    const cell = pointToCell(x, y)
    if (!cell) return
    markAt(cell)
    vibrate(30)
    if (!touchHintShown) {
      touchHintShown = true
      showToast('点按翻开 · 长按标记（旗→?→无） · 双击和弦 · 双指缩放', 2600)
    }
  }

  function handleTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1 && e.touches[0]) {
      const t = e.touches[0]
      activeTouches.set(t.identifier, touchRecord(t))
      pinchFrame = null
      touchPanned = false
      suppressTap = false
      cancelLongPress()
      let moved = false
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null
        const rec = activeTouches.get(t.identifier)
        if (!rec) return
        moved = Math.hypot(rec.lastX - rec.startX, rec.lastY - rec.startY) > TOUCH_SLOP_PX
        if (!moved) {
          suppressTap = true
          flagAtTouch(rec.lastX, rec.lastY)
        }
      }, LONG_PRESS_MS)
      return
    }
    // Two or more fingers: pinch/zoom mode, never a tap.
    cancelLongPress()
    suppressTap = true
    touchPanned = true
    pinchFrame = frameFromTouches(e.touches)
  }

  function handleTouchMove(e: TouchEvent): void {
    if (e.touches.length >= 2) {
      cancelLongPress()
      const cur = frameFromTouches(e.touches)
      if (cur && pinchFrame) {
        const delta = pinchDelta(pinchFrame, cur)
        if (delta.zoomFactor !== 1) {
          renderer.zoomBy(delta.zoomFactor, pinchFrame.mid.x, pinchFrame.mid.y)
        }
        if (delta.panX !== 0 || delta.panY !== 0) {
          renderer.panBy(delta.panX, delta.panY)
        }
        updateZoomLabel()
        render()
      }
      pinchFrame = cur
      return
    }
    if (e.touches.length === 1) {
      const t = e.touches[0]
      const rec = activeTouches.get(t.identifier)
      if (!rec) return
      const total = Math.hypot(t.clientX - rec.startX, t.clientY - rec.startY)
      if (!touchPanned && total > TOUCH_SLOP_PX) {
        touchPanned = true
        suppressTap = true
        cancelLongPress()
        canvas.classList.add('panning')
      }
      if (touchPanned) {
        const dx = t.clientX - rec.lastX
        const dy = t.clientY - rec.lastY
        rec.lastX = t.clientX
        rec.lastY = t.clientY
        if (dx !== 0 || dy !== 0) {
          renderer.panBy(dx, dy)
          render()
        }
      }
    }
  }

  function endTouchSequence(e: TouchEvent): void {
    for (const t of e.changedTouches) {
      activeTouches.delete(t.identifier)
    }
    if (e.touches.length >= 2) {
      pinchFrame = frameFromTouches(e.touches)
      return
    }
    if (e.touches.length === 1) {
      // One finger left after a pinch: re-anchor it so the board cannot jump, and never treat it as a tap.
      const t = e.touches[0]
      activeTouches.set(t.identifier, touchRecord(t))
      pinchFrame = null
      suppressTap = true
      return
    }
    cancelLongPress()
    pinchFrame = null
    canvas.classList.remove('panning')
    if (!suppressTap && !touchPanned && e.changedTouches[0]) {
      const t = e.changedTouches[0]
      const cell = pointToCell(t.clientX, t.clientY)
      if (cell) {
        const now = performance.now()
        if (isDoubleTap(lastTapInfo, now, cell)) {
          lastTapInfo = { time: 0, cell: null }
          chordAt(cell)
        } else {
          lastTapInfo = { time: now, cell }
          revealAt(cell)
        }
      }
    }
    touchPanned = false
    suppressTap = false
  }

  function cancelLeftGesture(): void {
    leftGesture = null
    leftDownCell = null
    pressedCell = null
    canvas.classList.remove('panning')
  }

  function beginChord(cell: Cell): void {
    if (chordFired) {
      render()
      return
    }
    chordFired = true
    chordActiveCell = cell
    hover = cell
    pressedCell = null
    chordCell(game, cell.row, cell.col)
    afterMutation()
  }

  function maybeEndChord(): void {
    if (!leftButtonDown && !rightButtonDown && !middleButtonDown) {
      chordFired = false
      if (chordActiveCell !== null) {
        chordActiveCell = null
        render()
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Coordinate helpers
  // ---------------------------------------------------------------------------

  function pointToCell(x: number, y: number): Cell | null {
    const rect = canvas.getBoundingClientRect()
    const cell = renderer.screenToCell(x - rect.left, y - rect.top)
    if (!cell || !isInBounds(game, cell.row, cell.col)) return null
    return { row: cell.row, col: cell.col }
  }

  function eventToCell(e: MouseEvent): Cell | null {
    return pointToCell(e.clientX, e.clientY)
  }

  function isInsideCanvas(clientX: number, clientY: number): boolean {
    const rect = canvas.getBoundingClientRect()
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    )
  }

  function cancelInteraction(): void {
    resetInteraction()
    render()
  }

  // ---------------------------------------------------------------------------
  // DOM wiring (registered exactly once)
  // ---------------------------------------------------------------------------

  renderer.onViewportChange = () => updateZoomLabel()
  renderer.resize()
  updateZoomLabel()

  for (const preset of PRESETS) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'preset-btn'
    btn.dataset.preset = preset.id
    btn.textContent = preset.name
    btn.title = `${preset.rows}×${preset.cols} · ${preset.mines} 雷`
    btn.addEventListener('click', () => {
      // Choosing a difficulty explicitly leaves daily mode for a normal game.
      dailyKey = null
      startNewGame(preset.id)
    })
    presetsEl.appendChild(btn)
    presetButtons.push(btn)
  }

  restartBtn.addEventListener('click', () => startNewGame(currentPresetId))
  overlayRestartBtn.addEventListener('click', () => startNewGame(currentPresetId))

  zoomInBtn.addEventListener('click', () => {
    renderer.zoomBy(1.2)
    updateZoomLabel()
    render()
  })
  zoomOutBtn.addEventListener('click', () => {
    renderer.zoomBy(1 / 1.2)
    updateZoomLabel()
    render()
  })
  fitBtn.addEventListener('click', () => {
    renderer.fit()
    updateZoomLabel()
    render()
  })

  statsBtn.addEventListener('click', () => {
    if (statsModalEl.hidden) openStatsModal()
    else closeStatsModal()
  })
  statsCloseBtn.addEventListener('click', closeStatsModal)
  statsModalEl.addEventListener('click', (e) => {
    // Close when the backdrop (but not the card itself) is clicked.
    if (e.target === statsModalEl || (e.target as HTMLElement).classList?.contains('stats-backdrop')) {
      closeStatsModal()
    }
  })

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault()
  })
  canvas.addEventListener('auxclick', (e) => {
    if (e.button === 1) e.preventDefault()
  })

  canvas.addEventListener('mousedown', (e: MouseEvent) => {
    const cell = eventToCell(e)

    if (e.button === 0) {
      e.preventDefault()
      leftButtonDown = true
      leftDownCell = cell

      if (cell && rightButtonDown && sameCell(cell, rightHeldCell)) {
        cancelLeftGesture()
        beginChord(cell)
        return
      }
      if (!cell || middleButtonDown) return

      leftGesture = {
        cell,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        dragging: false,
      }
      pressedCell = cell
      hover = cell
      render()
      return
    }

    if (e.button === 1) {
      e.preventDefault()
      middleButtonDown = true
      if (!cell) return
      cancelLeftGesture()
      beginChord(cell)
      return
    }

    if (e.button === 2) {
      e.preventDefault()
      rightButtonDown = true
      rightHeldCell = cell
      if (!cell) return
      if (
        leftButtonDown &&
        leftGesture &&
        !leftGesture.dragging &&
        sameCell(cell, leftDownCell)
      ) {
        cancelLeftGesture()
        beginChord(cell)
      } else if (!chordFired) {
        markAt(cell)
      }
    }
  })

  canvas.addEventListener('mousemove', (e: MouseEvent) => {
    const cell = eventToCell(e)

    if (leftGesture) {
      const dxTotal = e.clientX - leftGesture.startX
      const dyTotal = e.clientY - leftGesture.startY

      if (!leftGesture.dragging && Math.hypot(dxTotal, dyTotal) > 5) {
        leftGesture.dragging = true
        pressedCell = null
        canvas.classList.add('panning')
        renderer.panBy(dxTotal, dyTotal)
        leftGesture.lastX = e.clientX
        leftGesture.lastY = e.clientY
        hover = cell
        render()
        return
      }

      if (leftGesture.dragging) {
        const dx = e.clientX - leftGesture.lastX
        const dy = e.clientY - leftGesture.lastY
        leftGesture.lastX = e.clientX
        leftGesture.lastY = e.clientY
        if (dx !== 0 || dy !== 0) renderer.panBy(dx, dy)
        hover = cell
        render()
        return
      }

      leftGesture.lastX = e.clientX
      leftGesture.lastY = e.clientY
    }

    if (!sameCell(cell, hover)) {
      hover = cell
      render()
    }
  })

  canvas.addEventListener('mouseleave', () => {
    cancelInteraction()
  })

  // Touch listeners: preventDefault suppresses the emulated mouse events, so tap
  // gestures never double-fire the mouse handlers on hybrid touch screens.
  canvas.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      e.preventDefault()
      handleTouchStart(e)
    },
    { passive: false },
  )
  canvas.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      e.preventDefault()
      handleTouchMove(e)
    },
    { passive: false },
  )
  canvas.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      e.preventDefault()
      endTouchSequence(e)
    },
    { passive: false },
  )
  canvas.addEventListener(
    'touchcancel',
    (e: TouchEvent) => {
      e.preventDefault()
      // A cancelled touch never counts as a tap or flag.
      suppressTap = true
      cancelLongPress()
      pinchFrame = null
      touchPanned = false
      for (const t of e.changedTouches) activeTouches.delete(t.identifier)
      canvas.classList.remove('panning')
    },
    { passive: false },
  )

  canvas.addEventListener(
    'wheel',
    (e: WheelEvent) => {
      if (e.deltaY === 0) return
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
      renderer.zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top)
      updateZoomLabel()
      render()
    },
    { passive: false },
  )

  window.addEventListener('mouseup', (e: MouseEvent) => {
    if (e.button === 0) {
      leftButtonDown = false
      const gesture = leftGesture
      leftGesture = null
      leftDownCell = null
      if (gesture) {
        const wasDragging = gesture.dragging
        pressedCell = null
        canvas.classList.remove('panning')
        if (!wasDragging && isInsideCanvas(e.clientX, e.clientY)) {
          revealAt(gesture.cell)
        } else {
          render()
        }
      }
      maybeEndChord()
      return
    }
    if (e.button === 2) {
      rightButtonDown = false
      rightHeldCell = null
      maybeEndChord()
      return
    }
    if (e.button === 1) {
      middleButtonDown = false
      maybeEndChord()
    }
  })

  window.addEventListener('blur', () => {
    cancelInteraction()
  })

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (isEditableTarget(e.target)) return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const key = e.key

    // While the stats modal is open, only Escape (to close) is handled; board
    // shortcuts are suppressed so the modal never double-fires a game action.
    if (!statsModalEl.hidden) {
      if (key === 'Escape') {
        e.preventDefault()
        closeStatsModal()
      }
      return
    }

    if (key === 'r' || key === 'R') {
      e.preventDefault()
      if (!e.repeat) startNewGame(currentPresetId)
      return
    }
    if (key === 'f' || key === 'F') {
      e.preventDefault()
      renderer.fit()
      updateZoomLabel()
      render()
      return
    }
    if (key === '+' || key === '=') {
      e.preventDefault()
      renderer.zoomBy(1.2)
      updateZoomLabel()
      render()
      return
    }
    if (key === '-' || key === '_') {
      e.preventDefault()
      renderer.zoomBy(1 / 1.2)
      updateZoomLabel()
      render()
      return
    }
    if (/^[1-4]$/.test(key)) {
      const preset = PRESETS[Number(key) - 1]
      if (preset) {
        e.preventDefault()
        if (!e.repeat) {
          // Choosing a difficulty explicitly leaves daily mode for a normal game.
          dailyKey = null
          startNewGame(preset.id)
        }
      }
      return
    }
    if (key === 'Escape') {
      hideToast()
      if (!overlayEl.hidden) overlayEl.hidden = true
    }
  })

  const handleResize = (): void => {
    renderer.resize()
    updateZoomLabel()
    render()
  }
  // Window resize also catches devicePixelRatio changes (browser zoom / monitor move)
  // that do not change the CSS box size, while ResizeObserver catches layout-only changes.
  window.addEventListener('resize', handleResize)
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => handleResize())
    observer.observe(boardWrap)
  }

  // Single timer interval for the app's lifetime; restarts only reset the state it reads.
  window.setInterval(tickTimer, 100)

  // Resume an in-progress game when one was saved; otherwise start a fresh game.
  // Daily mode always starts a fresh deterministic board and never touches the saved
  // session, so the two never conflict.
  if (dailyKey === null && restoreSession()) {
    // Restored a saved normal game; restoreSession already refreshed the UI.
  } else {
    startNewGame(currentPresetId)
  }

  if (dailyKey !== null) {
    showToast(`🎯 每日挑战 · ${dailyKey}`, 3200)
  }

  // Mirror the live game to storage when the tab is hidden or the page is about to
  // be discarded, so a reload/restore always has the latest state.
  window.addEventListener('pagehide', () => persistSession())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistSession()
  })

  // DEV-only inspection/automation handle for browser QA (stripped from production builds).
  if (import.meta.env.DEV) {
    const getState = () => ({
      rows: game.config.rows,
      cols: game.config.cols,
      mines: game.config.mines,
      status: game.status,
      seed: game.seed,
      minesPlaced: game.minesPlaced,
      revealedCount: game.revealedCount,
      flagCount: game.flagCount,
      remainingMines: remainingMines(game),
      version: game.version,
      timerElapsed,
      timerRunning,
      presetId: currentPresetId,
      viewport: renderer.getViewport(),
      zoomLabel: zoomLabelEl.textContent,
      mineCounter: mineCounterEl.textContent,
      timerText: timerEl.textContent,
      bestTime: bestTimeEl.textContent,
      overlayHidden: overlayEl.hidden,
      overlayTitle: overlayTitleEl.textContent,
      overlayDetail: overlayDetailEl.textContent,
      toastHidden: toastEl.hidden,
      toastText: toastEl.textContent,
    })
    const getCell = (row: number, col: number) => ({
      visual: getCellVisual(game, row, col),
      mine: getCellMine(game, row, col),
      adjacent: getAdjacent(game, row, col),
      flagged: isInBounds(game, row, col)
        ? (game.cells[row * game.config.cols + col] & FLAG_FLAGGED) !== 0
        : false,
    })
    const statusNow = (): GameState['status'] => game.status
    const debugWin = (): boolean => {
      if (statusNow() === 'won' || statusNow() === 'lost') return false
      if (!game.minesPlaced) {
        if (isInBounds(game, 0, 0) && !getCellMine(game, 0, 0)) {
          revealAt({ row: 0, col: 0 })
        } else {
          placeMines(game, 0, 0)
          afterMutation()
        }
      }
      const rows = game.config.rows
      const cols = game.config.cols
      for (let r = 0; r < rows && statusNow() === 'playing'; r++) {
        for (let c = 0; c < cols && statusNow() === 'playing'; c++) {
          if (!getCellMine(game, r, c)) revealCell(game, r, c)
        }
      }
      afterMutation()
      return statusNow() === 'won'
    }
    const debugLose = (): boolean => {
      if (statusNow() === 'won' || statusNow() === 'lost') return false
      if (!game.minesPlaced) revealAt({ row: 0, col: 0 })
      if (statusNow() === 'lost') return true
      const rows = game.config.rows
      const cols = game.config.cols
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (getCellMine(game, r, c)) {
            revealCell(game, r, c)
            afterMutation()
            return statusNow() === 'lost'
          }
        }
      }
      return false
    }
    const hook = {
      getState,
      getCell,
      getGame: () => game,
      getRenderer: () => renderer,
      restart: () => startNewGame(currentPresetId),
      startPreset: (id: PresetId) => startNewGame(id),
      debugWin,
      debugLose,
    }
    ;(window as unknown as Record<string, unknown>).__minesweeper = hook
  }
}
