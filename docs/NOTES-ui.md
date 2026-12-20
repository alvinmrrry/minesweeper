# UI controller notes (W3)

- `src/ui/controller.ts` wires the frozen DOM contract in `index.html`; IDs and the exported
  helpers (`startApp`, `formatMineCounter`, `formatTimer`, `formatZoom`) are unchanged.
- Input uses mouse events (not pointer capture) so left/right button combinations arrive reliably:
  - left down starts a pressed gesture; moving > 5 CSS px switches to pan mode (no reveal on release)
  - right down toggles a flag unless left is already held on the same cell, in which case the
    second button triggers a chord immediately (highlight via `PointerState.chord`)
  - middle down triggers a chord; `chordFired` blocks duplicate calls until all buttons release
  - `mouseleave` and window `blur` cancel hover/press/drag/chord state
- All window/canvas listeners, the 100 ms timer interval, and the toast timeout are created once.
  Repeated restarts/preset switches only replace game state and reset timer/overlay state, so
  there are no accumulating intervals or listeners.
- The timer interval only writes `#timer` text; board rendering happens on demand after state,
  input or viewport changes (and after `ResizeObserver` resizes).
- Stats are loaded/recorded via `loadStats` / `recordResult` / `saveStats`; "新纪录！" is shown
  when a win improves the previous best (including the first win). Flag overflow toast shows once
  per game when `remainingMines < 0`.
- Formatting edge cases: `formatMineCounter` pads to width 3 including the minus sign (`-3` ->
  `-03`), non-finite values -> `"000"`; `formatTimer` floors, clamps 0..999, NaN -> `"000"`;
  `formatZoom` rounds `zoom * 100` and falls back to `"100%"` for non-finite input.
- WebAudio blips were intentionally skipped (optional and adds autoplay/robustness risk).
- Unit tests in `tests/ui.test.ts` cover only the pure helpers (Node env, no DOM).

## Touch support (P0)
- New pure module `src/ui/touch.ts` (point math, pinch frame/delta, double-tap window) unit-tested in
  `tests/touch.test.ts`; gesture contract: tap = reveal, drag > 5px = pan, hold 350ms = flag (with
  `navigator.vibrate` feedback + one-time onboarding toast), double tap on the same cell within 300ms =
  chord. Two/finger gestures always pinch-zoom/pan and never trigger a tap.
- Canvas touch listeners call `preventDefault` so emulated mouse events never double-fire on hybrid
  screens (`touch-action: none` was already set in `style.css`).
- Degenerate pinch frames (zero/NaN finger distance) collapse to a no-op `pinchDelta` (factor 1, pan 0)
  so a finger passing over another cannot teleport the viewport.
- `resetInteraction` clears all touch state (long-press timer, tracked fingers, pinch frame) on restart,
  preset switch, window blur and `mouseleave`.


## QA polish changes (W5)
- Added pure `normalizeResultSeconds(seconds)`: terminal results use one floored `>= 1` value for
  the HUD timer, overlay detail and `recordResult`, so sub-1s wins show `用时 1 秒` / `最佳 1s`
  instead of `0 秒` vs `1s`. Unit-tested.
- Wheel handler ignores `deltaY === 0` (horizontal/trackpad noise) without calling `preventDefault`.
- Window `resize` listener is registered alongside `ResizeObserver` so devicePixelRatio changes
  (browser zoom / monitor move) refresh the canvas backing store even when the CSS box is unchanged.
- DEV-only `window.__minesweeper` handle (inside `if (import.meta.env.DEV)`): `getState`, `getCell`,
  `getGame`, `getRenderer`, `restart`, `startPreset`, `debugWin`, `debugLose`. It is stripped from
  production builds (verified with `grep` on `dist/`).
- `index.html`: favicon link plus small a11y attributes (`aria-label` on zoom/fit buttons,
  `role="application"` + fallback text on canvas, `role="status" aria-live="polite"` on toast).

## Daily challenge & stats modal (W6)
- `src/core/daily.ts`: pure helpers `isValidDateKey` (explicit days-in-month, leap-year aware,
  handles years 0–99), `todayDateKey`, `dailySeed` (FNV-1a `minesweeper:<dateKey>`),
  `parseDailyParam(raw, now)` (absent -> null, empty -> today, invalid -> null).
- `src/core/session.ts`: pure session persistence (`saveSession`/`loadSession`/`restoreGame`/
  `clearSession`); base64 bit arrays, guarded storage, corrupt payload degrades to no session.
- Controller integration: `?daily=` takes precedence over `?preset=`; daily forces medium and
  deterministic seed; `dailyKey` is cleared on preset click / keys 1–4. Daily never writes session
  stats; `persistSession` early-returns in daily mode. On startup, session is only restored when
  `dailyKey === null`; otherwise a fresh daily board starts.
- Stats modal: toolbar `📊` button opens a global overlay (`#stats-modal`) with per-preset aggregates
  (played/won/win-rate/best) and recent-results dots for the active preset. Closed via header `×`,
  backdrop click, or `Escape`. Focus returns to `#stats-btn` on close. Modal suppresses board
  shortcuts while open.
- Daily terminal games do not contribute to persistent stats (`recordStats = dailyKey === null`);
  the overlay shows `—` for best time in daily mode to avoid implying a normal-mode record.
- New DOM IDs (additive, frozen contract preserved): `stats-btn`, `stats-modal`, `stats-title`,
  `stats-close`, `stats-body`.
- New CSS: `.stats-modal`, `.stats-backdrop`, `.stats-card`, `.stats-header`, `.stats-title`,
  `#stats-close`, `.stats-body`, `.stats-table`, `.stats-preset`, `.stats-current`,
  `.stats-current-tag`, `.stats-dim`, `.stats-section`, `.stats-section-title`, `.stats-history`,
  `.stats-dot` (won/lost), `.stats-empty`.
- `docs/tips.md` and `README.md` document the daily challenge URL and stats modal.
