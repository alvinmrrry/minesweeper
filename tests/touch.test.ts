import { describe, expect, it } from 'vitest'
import {
  DOUBLE_TAP_WINDOW_MS,
  LONG_PRESS_MS,
  TOUCH_SLOP_PX,
  isDoubleTap,
  pinchDelta,
  pinchFrameFor,
  toPoint,
  type PinchFrame,
} from '../src/ui/touch'

describe('touch constants', () => {
  it('exposes sane defaults', () => {
    expect(TOUCH_SLOP_PX).toBe(5)
    expect(LONG_PRESS_MS).toBe(350)
    expect(DOUBLE_TAP_WINDOW_MS).toBe(300)
  })
})

describe('toPoint', () => {
  it('normalizes DOM-style points', () => {
    expect(toPoint({ clientX: 12, clientY: -3 })).toEqual({ x: 12, y: -3 })
  })

  it('passes plain points through and falls back to 0 for non-finite values', () => {
    expect(toPoint({ x: 1, y: 2 })).toEqual({ x: 1, y: 2 })
    expect(toPoint({ clientX: NaN, clientY: Infinity })).toEqual({ x: 0, y: 0 })
  })
})

describe('pinchFrameFor', () => {
  it('computes distance and midpoint of two touches', () => {
    const frame = pinchFrameFor({ clientX: 0, clientY: 0 }, { clientX: 6, clientY: 8 })
    expect(frame).toEqual({ dist: 10, mid: { x: 3, y: 4 } })
  })

  it('returns null when fewer than two touches are provided', () => {
    expect(pinchFrameFor({ clientX: 0, clientY: 0 }, undefined)).toBeNull()
    expect(pinchFrameFor(undefined, { clientX: 1, clientY: 1 })).toBeNull()
  })

  it('normalizes non-finite coordinates to 0', () => {
    const frame = pinchFrameFor({ clientX: NaN, clientY: 0 }, { clientX: 4, clientY: 4 })
    expect(frame?.dist).toBeCloseTo(Math.hypot(4, 4))
    expect(frame?.mid).toEqual({ x: 2, y: 2 })
  })
})

describe('pinchDelta', () => {
  function frame(dist: number, midX: number, midY: number): PinchFrame {
    return { dist, mid: { x: midX, y: midY } }
  }

  it('converts finger movement into a zoom factor and pan', () => {
    const delta = pinchDelta(frame(100, 50, 50), frame(150, 60, 40))
    expect(delta.zoomFactor).toBeCloseTo(1.5)
    expect(delta.panX).toBe(10)
    expect(delta.panY).toBe(-10)
  })

  it('is a no-op without a previous frame', () => {
    const cur = frame(100, 10, 10)
    expect(pinchDelta(null, cur)).toEqual({ zoomFactor: 1, panX: 0, panY: 0 })
    expect(pinchDelta(frame(100, 0, 0), null)).toEqual({ zoomFactor: 1, panX: 0, panY: 0 })
    expect(pinchDelta(undefined, undefined)).toEqual({ zoomFactor: 1, panX: 0, panY: 0 })
  })

  it('falls back to factor 1 when the previous distance is zero', () => {
    const delta = pinchDelta(frame(0, 0, 0), frame(50, 0, 0))
    expect(delta.zoomFactor).toBe(1)
    expect(delta.panX).toBe(0)
  })

  it('never returns a non-finite factor or pan', () => {
    const delta = pinchDelta(frame(100, 0, 0), frame(NaN, 0, 0))
    expect(Number.isFinite(delta.zoomFactor)).toBe(true)
    expect(delta.zoomFactor).toBe(1)
    expect(delta.panX).toBe(0)
    expect(delta.panY).toBe(0)
  })
})

describe('isDoubleTap', () => {
  const cell = { row: 2, col: 3 }

  it('detects a second tap on the same cell within the window', () => {
    expect(isDoubleTap({ time: 100, cell }, 100 + DOUBLE_TAP_WINDOW_MS, cell)).toBe(true)
    expect(isDoubleTap({ time: 100, cell }, 250, cell)).toBe(true)
  })

  it('rejects taps outside the window', () => {
    expect(isDoubleTap({ time: 100, cell }, 100 + DOUBLE_TAP_WINDOW_MS + 1, cell)).toBe(false)
  })

  it('rejects taps on a different cell', () => {
    expect(isDoubleTap({ time: 100, cell }, 150, { row: 2, col: 4 })).toBe(false)
  })

  it('rejects an empty previous tap and negative or non-finite deltas', () => {
    expect(isDoubleTap({ time: 0, cell: null }, 50, cell)).toBe(false)
    expect(isDoubleTap({ time: 100, cell }, 50, cell)).toBe(false)
    expect(isDoubleTap({ time: 100, cell }, NaN, cell)).toBe(false)
    expect(isDoubleTap({ time: 100, cell }, Infinity, cell)).toBe(false)
  })
})
