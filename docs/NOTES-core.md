# Core logic notes (W1)

## Implemented
- `src/core/rng.ts`: deterministic unsigned 32-bit LCG (unchanged scaffold implementation already matched the contract).
- `src/core/board.ts`: game creation, lazy mine placement, iterative flood-fill reveal, flags, chord, win/loss handling, derived accessors.
- `src/core/storage.ts`: guarded localStorage load/save, shape validation, pure `recordResult`.
- `tests/core.test.ts`: 50 unit/integration tests covering RNG, board rules, edge cases, storage and performance.

## Design decisions
- `createGame` clamps instead of throwing: rows/cols into `[1, MAX_ROWS/MAX_COLS]`, mines into `[0, rows*cols - 1]`; fractional values are truncated and non-finite values fall back to 1×1 with 0 mines. The input config object is never mutated.
- `placeMines` uses a partial Fisher-Yates shuffle over eligible cells. Fallback order is: exclude the 3×3 zone, then exclude only the clicked cell, then no exclusion. Flags placed before the first reveal are preserved.
- Flood fill is iterative (explicit stack), marks cells revealed on discovery so each cell is counted exactly once, skips flagged/mine/revealed cells, and expands only from zero-adjacency cells.
- Wins are checked after every safe reveal (including inside a chord) and stop the chord before any remaining mine neighbor could be opened. On win, all mines get `FLAG_FLAGGED` and `flagCount` is set to `config.mines`.
- `version` is bumped once per call that visibly changes the game state (first reveal = 1 bump; `placeMines` itself does not bump so lazy placement is not double-counted).
- `loadStats` keeps only known `PresetId` keys with finite positive numeric values; anything else falls back to fresh empty maps. `won`/`played` counts are also required to be positive because recorded counts start at 1 (absent == 0).
- `recordResult` normalizes win seconds with `max(1, floor(seconds))` and treats non-finite seconds as 1; it returns new maps and never touches storage.
- `storage.ts` uses `globalThis.localStorage` inside try/catch so Node/SSR/blocked storage never throws.

## Performance
- 100×100 zero-board create + reveal (10,000-cell flood): ~1 ms locally.
- 100×100 with 2,000 mines create + place + reveal: ~1 ms locally.
- 200×200 empty-board flood also tested without stack overflow.

## Limitations
- No solver/auto-play helpers (out of scope).
- `chordCell` only supports the documented exact flag-count condition; no "reveal all neighbors if flagged count >= adjacent" variant.
