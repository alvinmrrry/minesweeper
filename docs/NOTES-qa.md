# QA notes (W5) — real-browser QA, integration polish & docs

## Latest run

- Command: `node scripts/browser-smoke.mjs` against `http://127.0.0.1:5174/` (Vite dev server, Orca embedded browser).
- Result: **125 / 125 checks PASS**, exit code 0, zero console errors or warnings.
- Viewport: 1200×700 @ DPR 2 during desktop checks, 480×800 @ DPR 2 for narrow checks; browser window was resized during the run.
- Screenshot directory: `/tmp/minesweeper-smoke-2026-12-15T10-49-56-445Z/`
  - `01-default.png` — default 16×16 / 40, HUD `MINES 040`, `TIME 000`, 100%.
  - `02-revealed.png` — first-click safe zero flood, colored numbers, timer ticking.
  - `03-chord.png` — chords applied with flags around revealed numbers.
  - `04-flag-overflow.png` — 41 flags, HUD `-01`, overflow toast.
  - `05-lost.png` — loss overlay, all mines exposed, wrong flag cross, mine counter 039, timer frozen.
  - `06-won.png` — win overlay, `用时 1 秒 · 最佳 1s`, auto-flagged mines, `新纪录！` toast.
  - `07-giant-fit.png` — 100×100 giant board fitted to screen (20%).
  - `08-giant-zoomed.png` — giant board zoomed/paned (49%).
  - `09-narrow.png` — 480×800 narrow layout, wrapped toolbar, fitted 96% board, no scrollbars.
  - `10-wide.png` — 1200×700 layout restored after resize.
- Note: `docs/tips.md` and `public/favicon.svg` came from `main` (lead fallback); `index.html` links the favicon and the production build copies it into `dist/`.

## What the smoke script checks

`scripts/browser-smoke.mjs` (Node 24, no extra deps) drives real Orca browser mouse/keyboard input plus
the DEV-only `window.__minesweeper` handle (`getState`, `getCell`, `getGame`, `getRenderer`, `restart`,
`startPreset`, `debugWin`, `debugLose`):

1. Load / title / DEV hook / default medium 16×16 / 40; HUD `040` / `000` / `—`; active preset; 256 hidden cells.
2. Canvas backing store vs CSS client size × DPR (DPR 2), canvas fills `#board-wrap`, no overflow/scrollbars.
3. Pixel sample of the canvas: non-background pixels, light tile pixels, distinct colors; after reveal also classic number-color hits.
4. Real left click: first-click safety, zero flood ≥ 9 cells, timer starts/ticking, canvas re-render.
5. Real right click: flag/unflag, cell visual, HUD `039` / `040`.
6. Middle-click chord and both-buttons chord: flags match number, reveals increase, version +1 (no double fire), flag count unchanged.
7. Flag overflow (41 flags): HUD `-01`, toast; restart clears fields/toast/overlay.
8. Loss via real mine click after wrong flag: lost state, overlay title/detail, exploded mine, wrong flag preserved, timer freezes and stays frozen, screenshot.
9. Restart paths: overlay button, toolbar button, `R` key; single click after repeated restarts produces exactly one mutation (no listener leaks); fresh timer/overlay/canvas.
10. Win via `debugWin`: auto-flag all mines + HUD `000`, consistent ≥1s normalization across HUD timer, overlay detail and best label, first-win NEW record toast, `localStorage` `minesweeper.stats.v1` played/won/best, best label persists across restart.
11. Win improving an injected 99s record updates best and shows NEW record; slower win against 1s best keeps best and does not show NEW record. `debugLose` hook ends game with lose overlay.
12. Preset buttons easy/expert/medium/giant + keyboard `1`–`4`: dimensions, mines, HUD, active `aria-pressed`, fit inside canvas, zoom label sync; `?preset=giant` boots giant; `?preset=bogus` falls back to medium.
13. Giant smoke: 10,000 hidden cells, pixel sample, fit bounds, per-frame render benchmark, fit click accuracy (`screenToCell` matches target), zoom-in buttons, wheel zoom anchor (in/out), pan drag without mutate, click accuracy after zoom/pan, zoom-out and fit buttons.
14. Medium zoom/pan: zoom buttons, `+`/`-`/`F` real key presses, click accuracy at 100%, 120%, ~299%, ~69%, hover highlight changes canvas without state change, wheel anchor at high zoom, drag pan no mutate, click accuracy after pan, <5px wiggle still reveals.
15. Responsive: 480×800 narrow (no overflow, toolbar wraps to 134px, controls/presets in viewport, canvas fills wrap with DPR-correct backing, board auto-refits to 96%, footer inside viewport), then back to 1200×700 (auto-refit to 100%).
16. Console error/warning collection at each phase: zero findings.

## Bugs found & fixed

- **Single source of truth for sub-1s results** (`src/ui/controller.ts`): previously a fast win could show overlay `用时 0 秒` / timer `000` while `recordResult` clamped best to `1s`. Added pure `normalizeResultSeconds` (floor + `>=1`, safe non-finite) used for HUD timer, overlay detail and stats; unit tests in `tests/ui.test.ts`.
- **Wheel with `deltaY === 0`** (`src/ui/controller.ts`): horizontal trackpad scroll previously fell into zoom-out and called `preventDefault()`; now returns early without preventing default.
- **Resize fallback inflation when CSS size is 0** (`src/render/renderer.ts`, W6 review #1): fallback CSS size now uses `canvas.width / dpr` / `canvas.height / dpr`, so repeated `resize()` no longer grows 1600 → 3200 → 6400 at DPR 2. Regression test mocks a zero-size canvas in `tests/renderer.test.ts`.
- **Tiny-canvas clamp inversion** (`src/render/viewport.ts`, W6 review #2): `clampViewport` with margins larger than canvas + board produced `minPos > maxPos` and pushed the board offscreen; now centers the axis when the allowed interval is empty. Regression test in `tests/viewport.test.ts`.
- **Fractional coordinate aliasing** (`src/core/board.ts`, W6 review #3): `isInBounds` now requires `Number.isInteger(row) && Number.isInteger(col)`, so fractional/NaN/Infinity coordinates are rejected by reveal/flag/chord/accessors without corrupting counters or indexing typed arrays. Regression tests in `tests/core.test.ts`.
- **NaN/Infinity viewport sanitization** (`src/render/viewport.ts`, W6 review #4): every helper now sanitizes `vp.x`/`vp.y` (`finiteOr(...,0)`) and `vp.zoom` (`finite && >0 ? clampZoom : 1`), and `clampNum` guards NaN. Regression tests cover pan/zoom/board<->screen/cell range/viewport clamp.
- **Resize re-fit for fitted board** (`src/render/renderer.ts`): discovered in browser QA — resizing 1200×700 → 480×800 left the medium board mostly offscreen because old centered `x/y` was preserved while the board was bigger than the new view. Added `isFitted` flag: resize auto-refits while the viewport is still the automatic fit, and preserves user zoom/pan (clamped) once the user zooms or pans. Unit test in `tests/renderer.test.ts` + smoke cover narrow/wide resize.
- **DPR changes without CSS box change** (`src/ui/controller.ts`): window `resize` listener is now registered in addition to `ResizeObserver`, so browser zoom/monitor DPR changes update the backing store even if the CSS box size is unchanged.
- **Giant-board render hot path** (`src/render/renderer.ts`): batched hidden/flagged tile fills (base/light/dark) and revealed backgrounds/grids so `fillStyle` switches are per pass instead of per cell; direct cell bitmask reads instead of per-cell helper calls; new LOD threshold `MIN_BEVEL_CELL_PX = 8` (`shouldDrawBevel`) replaces 5-rect bevels with a flat fill + 1px grid on tiny cells. Tests in `tests/renderer.test.ts`.
- **Housekeeping** (`index.html`): added `<link rel="icon" href="/favicon.svg" />`, aria labels for zoom/fit buttons, `role="application"` + fallback text on canvas, `role="status" aria-live="polite"` on toast.

## Performance measurements

Giant 100×100 at fit (10,000 cells, 25 runs after 3 warmups, synchronous `BoardRenderer.render()`; measured in the same Orca tab at 1200×700 CSS, DPR 2, canvas backing 2400×1204, `cellPx ≈ 5.54`):

- Before optimization (initial baseline, 1460×937 viewport, DPR 2): 20 runs min ≈ 9.1 ms, median ≈ 17.5 ms, avg ≈ 41.6 ms, max ≈ 275 ms (per-cell fillStyle switching + 5 fillRect bevels × 10k cells).
- After batching + tiny-cell LOD (final smoke run): **min 5.00 ms, median 7.70 ms**, avg 28.15 ms, p95 125.20 ms, max 127.30 ms (an earlier passing run measured min 4.70 ms / median 7.20 ms).
- The mean/p95/max are dominated by sporadic 60–130 ms stalls in this shared/background browser environment (similar spikes appear in isolated fillRect microbenchmarks); steady-state/min/median are well inside the <16 ms target. The smoke check asserts median < 16 ms.
- Other smoke timings: default reveal/timer/restart flows are instantaneous; single clicks/chords update state in one frame; resize 1200×700 ↔ 480×800 re-fits and re-renders without overflow.

## Verification

- `npm run typecheck` — PASS.
- `npm test` — **96 tests pass** (88 existing + 8 new regression tests in core/viewport/renderer/ui).
- `npm run build` — PASS; `dist/` contains `favicon.svg`; `grep -R "__minesweeper\|debugWin\|debugLose" dist` returns no matches, so the DEV hook is stripped from production.

## Limitations

- Touch input (two-finger pan / long-press flag) is not implemented; desktop mouse + keyboard is the supported input (contract said touch optional). Narrow-layout CSS still verified at 480×800.
- Audio cues are intentionally omitted.
- `docs/tips.md` and `public/favicon.svg` are provided by `main`/another worker; this branch only adds the favicon link and does not edit those two files.
- Browser smoke requires Orca + a running dev server; it is a manual QA script and not wired into CI (per ownership rules, `.github/**` and `package.json` are untouched).
- Resizing while the viewport is manually zoomed/panned preserves the user transform and only clamps (by design); pressing `F` or switching presets re-fits.
