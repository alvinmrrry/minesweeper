# Renderer notes (W2)

- `BoardRenderer` calls the pure `src/render/viewport.ts` contract for all viewport math
  (`fitViewport`, `zoomAt`, `panBy`, `clampViewport`, `boardToScreen`, `screenToCell`,
  `visibleCellRange`) and only draws cells inside `visibleCellRange`.
- Reused per-frame scratch: cell-edge coordinate arrays (`xEdges`/`yEdges`) are precomputed
  once per render and reused across frames; no per-cell objects are allocated in the draw loop.
- Batching: hidden/flagged tile base, light bevel and dark bevel fills run in separate passes so
  `fillStyle` switches once per pass instead of per cell; revealed cell backgrounds, exploded-mine
  backgrounds and revealed grid lines are likewise batched. Glyphs/numbers/pointer highlights run
  in a final pass. Cell bits are read directly from `game.cells`/`game.adjacent` in the hot loops.
- LOD thresholds (pure helpers exported from `renderer.ts`, tested in
  `tests/renderer.test.ts`):
  - numbers: drawn when `cellPx >= 7` (`MIN_TEXT_CELL_PX`), font size `0.62 * cellPx`
  - flag/mine detail (pole, base, spikes): drawn when `cellPx >= 8` (`MIN_DETAIL_CELL_PX`);
    below that a compact pennant / dot is drawn
  - revealed inset grid lines: drawn when `cellPx >= 9` (`MIN_GRID_CELL_PX`)
  - hidden-tile bevel relief: drawn when `cellPx >= 8` (`MIN_BEVEL_CELL_PX`, `shouldDrawBevel`);
    below that, tiles use a flat fill + 1px `hiddenDark` grid lines (or just flat fill below 3px)
- Hidden tiles are integer-aligned beveled rects (light top-left, dark bottom-right);
  pressed tiles reverse the bevel and use `pressedFill`. Pointer hover and chord previews are
  simple alpha overlays; chord covers the target cell and its 8 neighbors.
- `status === 'lost'`: visible mines on hidden tiles are drawn dimly; revealed mines use
  `mineExplodedBg`; wrong flags get a red cross; flagged mines remain flags.
- `status === 'won'`: core auto-flags all mines, so flags suffice; renderer adds a subtle win
  tint and green border.
- `theme.ts` extends the scaffold palette with glyph/win/wrong-flag colors and exports the pure
  `numberColor(n)` helper (classic 1..8 colors, neutral fallback for invalid values).
- High-DPI: `resize()` syncs the backing store to CSS size × `devicePixelRatio` and sets
  `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`. When `clientWidth/Height` are 0, the fallback divides
  the existing backing-store attributes by `dpr` before multiplying again (no inflation on repeated
  resize), then falls back to 800×600.
- Resize behavior: while the viewport is still the automatic whole-board fit (`isFitted`), `resize()`
  re-fits to the new canvas size (so a fitted board stays fully visible when narrowing to mobile).
  After the user zooms or pans (`zoomBy`/`panBy`/`setViewport`), `resize()` preserves the transform
  and only clamps it; `fit()` and preset changes re-fit.
- `destroy()` clears game/context state and cached scratch arrays; no event listeners are
  attached by the renderer (the controller owns resize/input listeners).
