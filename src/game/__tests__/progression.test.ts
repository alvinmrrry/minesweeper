import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../initial'
import { useGameStore } from '../store'
import { canPrestige, canTranscend } from '../formulas'

describe('progression simulation', () => {
  beforeEach(() => {
    localStorage.clear()
    useGameStore.setState({ game: createInitialState(), initialized: true, lastOffline: null })
  })

  it('reaches Prestige and Transcension through normal play', () => {
    const store = () => useGameStore.getState()
    const buySmart = () => {
      // Buy the highest-tier building we can afford, one at a time.
      const tiers = ['alchemies', 'coinMints', 'printers', 'investments', 'workers'] as const
      for (const tier of tiers) {
        const before = store().game.buildings[tier]
        store().buyBuilding(tier, 1)
        if (store().game.buildings[tier] > before) return true
      }
      // Buy accelerators/multipliers only when we have surplus coins.
      const s = store().game
      if (s.resources.coins.gte(10000)) {
        const before = s.accelerators.toString()
        store().buyAccelerator(1)
        if (store().game.accelerators.toString() !== before) return true
      }
      if (s.resources.coins.gte(100000)) {
        const before = s.multipliers.toString()
        store().buyMultiplier(1)
        if (store().game.multipliers.toString() !== before) return true
      }
      return false
    }

    let firstPrestigeAt = -1
    for (let second = 0; second < 600; second++) {
      // Spend the tick interval buying as many as sensible (up to 10 purchases per second).
      for (let i = 0; i < 10; i++) {
        if (!buySmart()) break
      }
      store().tick(1)
      if (firstPrestigeAt < 0 && canPrestige(store().game)) firstPrestigeAt = second
    }
    const game = store().game
    console.log('FIRST_PRESTIGE_AT', firstPrestigeAt, 'coinsThisPrestige', game.counters.coinsThisPrestige.toExponential(2), 'buildings', JSON.stringify(game.buildings))
    expect(game.counters.coinsThisPrestige.gte(1e12)).toBe(true)
    expect(canPrestige(game)).toBe(true)

    // Prestige and repeat with diamond upgrades to reach Transcension (1e100).
    for (let reset = 0; reset < 8; reset++) {
      for (const id of ['coin1', 'coin2', 'coin3', 'coin4', 'coin5', 'dia1', 'dia2', 'dia3', 'dia4', 'dia5', 'dia7']) {
        store().buyUpgrade(id)
      }
      for (let second = 0; second < 300; second++) {
        for (let i = 0; i < 10; i++) {
          if (!buySmart()) break
        }
        store().tick(1)
      }
      const s = store().game
      if (canTranscend(s)) break
      if (canPrestige(s)) store().prestige()
    }
    const end = store().game
    console.log('PROGRESSION', {
      prestigeCount: end.counters.prestigeCount,
      diamonds: end.resources.diamonds.toString(),
      coinsThisTranscension: end.counters.coinsThisTranscension.toExponential(2),
      canTranscend: canTranscend(end),
    })
    expect(end.counters.prestigeCount).toBeGreaterThanOrEqual(1)
    expect(canTranscend(end)).toBe(true)
  })
})
