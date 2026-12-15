# Minesweeper (100×100) — Architecture & Parallel-Development Contract

A classic Minesweeper with a **16×16 (40 mines) default board**, classic presets, and an optional **100×100 (10,000-cell) giant board**.
**TypeScript + Vite + Canvas 2D**, zero runtime dependencies. Pure core logic in `src/core/`
(no DOM), pure viewport math in `src/render/viewport.ts`, Canvas rendering in
`src/render/renderer.ts`, DOM/input/HUD in `src/ui/controller.ts`.

```
index.html                    DOM contract (ids/classes)           [coordinator, frozen]
src/main.ts                   app entry (imports style.css, startApp) [W3 ui-controller]
src/style.css                 full UI theme                          [W3 ui-controller]
src/core/
  types.ts constants.ts       shared types + presets + constants     [coordinator, frozen]
  rng.ts board.ts storage.ts  game rules + persistence               [W1 core-logic]
src/render/
  viewport.ts                 pure viewport/coordinate math         [W4 viewport-math, qwen3]
  renderer.ts theme.ts        Canvas board renderer                  [W2 renderer]
src/ui/controller.ts (+ any src/ui/*.ts)  DOM wiring, input, timer, overlays [W3 ui-controller]
tests/
  core.test.ts                [W1]   tests/viewport.test.ts  [W4]
  renderer.test.ts            [W2]   ui.test.ts              [W3]
  smoke.test.ts               [coordinator]
scripts/browser-smoke.mjs     real-browser smoke (Phase 2)
docs/                         this contract + per-area NOTES-*.md
```

## Hard rules for every worker

1. **Only edit files you own** (see table) plus your new test file under `tests/`. NEVER edit
   `src/core/types.ts`, `src/core/constants.ts`, `index.html`, `package.json`, `vite.config.ts`,
   `tsconfig.json`, `.github/**`, `docs/ARCHITECTURE.md`, or other workers' files.
2. If a contract is missing something, **ask the coordinator** via Orca `ask` instead of editing shared files.
3. **No new dependencies.** Everything uses TypeScript + Vite + vitest. No network/CDN/asset files.
4. Keep every exported signature from the scaffold. Internals are yours. You may add new exports/helpers/files in your own area.
5. `npm run typecheck && npm test && npm run build` must pass before you open a PR. All existing tests must keep passing unmodified.
6. No `git push --force`. Push to your `feat/<area>` branch and open a PR against `main` with `gh pr create` (write the PR body with your file tool; never heredocs). Coordinator merges.
7. Board rules: cell flags are bits in `GameState.cells` (`FLAG_MINE=1, FLAG_REVEALED=2, FLAG_FLAGGED=4`); index = `row * cols + col`. First reveal is always safe (3×3 exclusion zone). 100×100 = 10,000 cells is the primary target — watch performance (no O(n²) hot loops, iterative flood fill only, cull rendering to visible cells).

## Core contract (`src/core/board.ts`, `storage.ts`, `rng.ts`) — W1

See exact signatures + detailed semantics in `src/core/board.ts` TODO comments. Summary:

- `createGame(config, seed?) → GameState` (`status: 'ready'`, empty board, `version: 0`)
- `placeMines(state, safeRow, safeCol)` — lazy, called by first `revealCell`; excludes 3×3 around click when possible; computes `adjacent`; sets `minesPlaced = true`, `status = 'playing'`.
- `revealCell(state, row, col) → RevealResult`:
  - no-op on flagged/revealed/out-of-bounds or ended game
  - mine → `status = 'lost'`, reveal that cell, `hitMine: true`
  - otherwise iterative flood fill: reveal connected zero cells + their numbered neighbors, skip flagged cells, count every newly revealed non-mine cell once in `revealedCount`
  - win when `revealedCount === rows*cols - mines` → `status = 'won'`, auto-flag all remaining hidden mines, `flagCount = mines`
  - bump `version` whenever visible state changes
- `toggleFlag(state, row, col) → boolean` — only hidden cells while `ready`/`playing`; flags may exceed mine count.
- `chordCell(state, row, col) → RevealResult` — revealed numbered cell, flagged-neighbor count === adjacent → reveal all hidden unflagged neighbors (can hit a mine → lost).
- `getCellVisual(state, row, col) → 'hidden' | 'flagged' | 'revealed'`, `getCellMine`, `getAdjacent`, `remainingMines`, `isInBounds`.
- `storage.ts`: `loadStats()`, `saveStats(stats)`, `recordResult(stats, presetId, 'won'|'lost', seconds)`, `defaultStats()`; localStorage key from constants; fully guarded for Node.
- `rng.ts`: deterministic 32-bit LCG (`createRng`, `rngNext`, `rngInt`). No `Math.random` in core (seed fallback `Date.now() >>> 0` only in `createGame` when seed omitted).

## Viewport contract (`src/render/viewport.ts`) — W4 (local qwen3)

Pure functions, exact formulas in the file's doc comments: `clampZoom`, `fitViewport`, `zoomAt`,
`panBy`, `clampViewport`, `boardToScreen`, `screenToBoard`, `screenToCell`, `visibleCellRange`,
`MIN_ZOOM`, `MAX_ZOOM`. Model: `screen = (board - vp.x/y) * vp.zoom`, board pixel size =
`cols*cellSize × rows*cellSize`. Tests in `tests/viewport.test.ts` must cover each function incl.
anchor-preserving zoom, round-trip screen↔board, cell floor division, visibility culling edges,
clamping overlap margins, degenerate canvas sizes.

## Renderer contract (`src/render/renderer.ts`, `theme.ts`) — W2

`new BoardRenderer(canvas, { cellSize? })` (default `CELL_SIZE` from constants). Must:
- Handle high-DPI (`devicePixelRatio`) and CSS-sized canvas (`resize()` reads `canvas.clientWidth/Height`, sets backing store, scales context). `render()` must work even if `resize()` wasn't called (fallback to client/attribute size).
- Maintain a `Viewport` (starts with `fit()`); `getViewport/setViewport/fit/resize/zoomBy(factor, anchorX?, anchorY?)/panBy(dx, dy)` use viewport.ts math and clamp; call `onViewportChange` when viewport changes.
- `setGame(state)` / `getGame()`; `render(pointer?)` draws ONLY visible cells (`visibleCellRange`), classic style:
  - hidden: raised tile (light top-left / dark bottom-right bevel), hovered → hover overlay, pressed → sunken/pressed look
  - flagged: hidden tile + flag icon; revealed`n` (1..8): flat background + classic number color from `NUMBER_COLORS`; `0`: blank; hover/chord highlight; when `status==='lost'`: show all mines (clicked mine with red background; `getCellVisual`/`getCellMine`), wrong flags marked distinctly (e.g. ✕ over flag); when `status==='won'`: all mines auto-flagged by core.
  - Draw crisp (crispEdges / integer-ish lines); avoid blurry text; scale number font with `cellSize*zoom`; skip text when cell drawn size < ~7px; LOD grid lines when zoomed far out.
  - Large-board performance: 10,000 cells only partially visible when zoomed in; when fully zoomed out (fit shows all 10k cells) a single render pass must stay smooth (target < 16 ms on a normal laptop; avoid per-cell shadows/gradients/fonts where possible; cache where sensible). `render()` is on-demand, no internal rAF required.
- `screenToCell(sx, sy)` returns null when outside board. `destroy()` removes listeners it added.
- `theme.ts`: palette + `NUMBER_COLORS` (classic colors), may extend.

## UI controller contract (`src/ui/controller.ts`, `main.ts`, `style.css`) — W3

`startApp()` boots on `index.html`'s frozen DOM (ids: `mine-counter`, `timer`, `restart-btn`, `presets`,
`zoom-in`, `zoom-out`, `zoom-label`, `fit-btn`, `board-wrap`, `board`, `overlay`, `overlay-title`,
`overlay-detail`, `overlay-restart`, `toast`, `best-time`). Also export pure helpers
`formatMineCounter(n)`, `formatTimer(seconds)`, `formatZoom(zoom)` and unit-test them.

- Read initial preset from `?preset=easy|medium|expert|giant` (default `DEFAULT_PRESET_ID` = medium 16×16 / 40 mines).
- Create preset buttons in `#presets` from `PRESETS` with active state; switching preset starts a new game + `renderer.fit()`.
- Restart button / `R` / overlay restart: new game (fresh random seed) of the current preset, timer reset, fit view, overlay hidden, focus/face reset 🙂.
- Input (mouse, desktop; touch optional nice-to-have):
  - left mouse down on cell → pressed state; move > 5 px while down → pan the board (`renderer.panBy`), suppress reveal; left up without drag → `revealCell`; `mouseleave` cancels pressed.
  - right click (contextmenu prevented) → `toggleFlag`; middle button or both left+right held on same cell → `chordCell` (preview highlight via `PointerState.chord`).
  - wheel over canvas → zoom around cursor (`renderer.zoomBy`, prevent page scroll).
  - hover updates pointer highlight.
  - Keyboard: `R` restart, `F` fit, `+`/`=` zoom in, `-` zoom out, `1..4` presets, `Escape` hide toast/overlay.
  - Ignore keyboard shortcuts when target is input/textarea/select.
- HUD: mine counter (`formatMineCounter(remainingMines(state))`), timer (starts when status becomes `'playing'`, ticks ~10 Hz or via rAF/interval, freezes on won/lost; display `formatTimer`), zoom label (`formatZoom(renderer.getViewport().zoom)` updated via `onViewportChange`), best time for current preset in `#best-time` (`—` when none; e.g. `44s`).
- On `status === 'won'`: overlay title "🎉 通关！" / detail with time + best; save stats via `recordResult` + `saveStats`; update best label; button `#overlay-restart`.
- On `status === 'lost'`: overlay title "💥 踩雷了" / detail with revealed progress + time; record stats `'lost'`; let renderer show mines. Overlay must not block toolbar clicks (position it over the board only; allow restart button too; pointer-events on overlay card only or close).
- `#toast` for short messages (e.g. new record / flags exceed mines hint) auto-hide ~2s.
- Responsive layout: toolbar wraps on narrow screens, board takes remaining height; `ResizeObserver`/window resize → `renderer.resize()` + re-render; when a new preset starts, fit view.
- CSS (`style.css`): cohesive retro-modern dark arcade theme, readable buttons/HUD with clear active/hover/focus states, canvas filling `#board-wrap`, overlay card, footer hints. Desktop-first; no external fonts/assets.
- Performance: don't re-render more than needed; render on input/state changes; timer tick should not rerender the board.

## Commands

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run dev      # http://127.0.0.1:5174
```

## PR flow

- Remote: `origin` → `https://github.com/alvinmrrry/minesweeper` (public), base branch `main`.
- CI runs typecheck + test + build on every PR. Push: `git push -u origin HEAD:feat/<area>` then
  `gh pr create --base main --head feat/<area> --title ... --body-file <file>`. Report the PR URL and verification output.
