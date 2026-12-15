import { describe, expect, it } from 'vitest'
import { DEFAULT_PRESET_ID, getPreset, PRESETS } from '../src/core/constants'
import { createGame } from '../src/core/board'
import { fitViewport } from '../src/render/viewport'

describe('scaffold smoke', () => {
  it('defaults to a 16x16 board with 40 mines, with giant 100x100 still available', () => {
    expect(DEFAULT_PRESET_ID).toBe('medium')
    const medium = getPreset('medium')
    expect(medium.rows).toBe(16)
    expect(medium.cols).toBe(16)
    expect(medium.mines).toBe(40)
    const giant = getPreset('giant')
    expect(giant.rows).toBe(100)
    expect(giant.cols).toBe(100)
    expect(giant.mines).toBe(2000)
    expect(PRESETS.map((p) => p.id)).toEqual(['easy', 'medium', 'expert', 'giant'])
  })

  it('creates a fresh ready game', () => {
    const preset = getPreset(DEFAULT_PRESET_ID)
    const state = createGame(preset, 42)
    expect(state.status).toBe('ready')
    expect(state.cells).toHaveLength(256)
    expect(state.adjacent).toHaveLength(256)
  })

  it('fits the board into a viewport with finite numbers', () => {
    const vp = fitViewport({ width: 1200, height: 700 }, { rows: 100, cols: 100, cellSize: 28 })
    expect(Number.isFinite(vp.x)).toBe(true)
    expect(Number.isFinite(vp.y)).toBe(true)
    expect(vp.zoom).toBeGreaterThan(0)
  })
})
