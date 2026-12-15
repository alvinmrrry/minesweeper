/**
 * Deterministic RNG (LCG). OWNER: W1 (core-logic).
 */
import type { RngState } from './types'

export function createRng(seed: number): RngState {
  return { s: (seed >>> 0) || 1 }
}

/** Returns a float in [0, 1). */
export function rngNext(rng: RngState): number {
  // TODO(W1): unsigned 32-bit LCG, e.g. s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2**32
  rng.s = (Math.imul(rng.s, 1664525) + 1013904223) >>> 0
  return rng.s / 4294967296
}

/** Inclusive integer range [min, max]. */
export function rngInt(rng: RngState, min: number, max: number): number {
  return min + Math.floor(rngNext(rng) * (max - min + 1))
}
