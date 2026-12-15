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
 *  - Left click: revealCell. Right click (contextmenu prevented): toggleFlag. Middle click or both
 *    buttons on a cell: chordCell. Drag with left button past ~5px pans instead of revealing
 *    (reveal only on pointerup when not dragged). Wheel zooms around cursor.
 *  - Keyboard: R restart, F fit, +/- zoom, 1-4 select preset (ignore when typing in inputs).
 *  - Timer starts when status becomes 'playing' (first reveal) and freezes on won/lost.
 *  - On win/lose: overlay with title/detail, record stats (recordResult + saveStats), update best time.
 */
import type { PresetId } from '../core/types'

/** Format the mine counter: zero-padded, supports negatives like "-03". Pure helper, unit-tested. */
export function formatMineCounter(n: number): string {
  // TODO(W3)
  return String(n)
}

/** Format timer seconds as zero-padded 3 digits (clamped 0..999). Pure helper, unit-tested. */
export function formatTimer(seconds: number): string {
  // TODO(W3)
  return '000'
}

/** Format zoom ratio as a percentage label, e.g. 0.256 -> "26%". Pure helper, unit-tested. */
export function formatZoom(zoom: number): string {
  // TODO(W3)
  return '100%'
}

/** Boots the app against the DOM from index.html. Safe to call once on DOMContentLoaded. */
export function startApp(): void {
  // TODO(W3)
  void (null as unknown as PresetId)
}
