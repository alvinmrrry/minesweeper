import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import { createInitialState } from '../initial'
import {
  canPrestige,
  getAcceleratorEffect,
  getBuildingBulkCost,
  getBuildingNextCost,
  getChallengeGoal,
  getCoinProductionPerSecond,
  getPrestigeGain,
  maxAffordableBuildings,
  getScalingCost,
} from '../formulas'
import { applyOfflineProgress, deserializeState, serializeState } from '../save'

describe('building costs', () => {
  it('follows the 1.15^growth cost curve', () => {
    const state = createInitialState()
    expect(getBuildingNextCost(state, 'workers').toNumber()).toBe(100)
    expect(getBuildingBulkCost(state, 'workers', 2).toNumber()).toBe(215)
    state.buildings.workers = 1
    expect(getBuildingNextCost(state, 'workers').toNumber()).toBe(115)
  })

  it('computes max affordable buildings', () => {
    const state = createInitialState()
    expect(maxAffordableBuildings(state, 'workers', new Decimal(99))).toBe(0)
    expect(maxAffordableBuildings(state, 'workers', new Decimal(100))).toBe(1)
    expect(maxAffordableBuildings(state, 'workers', new Decimal(1000))).toBeGreaterThanOrEqual(5)
  })
})

describe('production', () => {
  it('produces 2 coins/s per worker', () => {
    const state = createInitialState()
    state.buildings.workers = 1
    expect(getCoinProductionPerSecond(state).toNumber()).toBe(2)
  })

  it('applies accelerator and multiplier effects', () => {
    const state = createInitialState()
    state.buildings.workers = 1
    state.accelerators = new Decimal(1)
    const effect = getAcceleratorEffect(state)
    expect(effect.toNumber()).toBeCloseTo(1.02, 6)
    state.multipliers = new Decimal(1)
    expect(getCoinProductionPerSecond(state).toNumber()).toBeCloseTo(2 * 1.02 * 1.05, 6)
  })
})

describe('prestige', () => {
  it('requires 1e12 coins and rewards floor(sqrt(coins/1e12))', () => {
    const state = createInitialState()
    state.counters.coinsThisPrestige = new Decimal(999)
    expect(canPrestige(state)).toBe(false)
    state.counters.coinsThisPrestige = new Decimal(1e12)
    expect(canPrestige(state)).toBe(true)
    expect(getPrestigeGain(state).toNumber()).toBe(1)
    state.counters.coinsThisPrestige = new Decimal(1e16)
    expect(getPrestigeGain(state).toNumber()).toBe(100)
  })
})

describe('challenges and scaling costs', () => {
  it('computes challenge goals by completion count', () => {
    const state = createInitialState()
    expect(getChallengeGoal(state, 1).toNumber()).toBe(1e8)
    state.challengeCompletions[1] = 1
    expect(getChallengeGoal(state, 1).toNumber()).toBe(1e11)
  })

  it('scales upgrade costs', () => {
    expect(getScalingCost(50, 2, 0).toNumber()).toBe(50)
    expect(getScalingCost(50, 2, 1).toNumber()).toBe(100)
    expect(getScalingCost(50, 2, 3).toNumber()).toBe(400)
  })
})

describe('offline progress', () => {
  it('simulates coin gain while offline', () => {
    const state = createInitialState()
    state.buildings.workers = 10
    const next = applyOfflineProgress(state, 60)
    expect(next.resources.coins.gt(100)).toBe(true)
    expect(next.playTime).toBe(60)
  })
})

describe('save serialization', () => {
  it('round-trips state without losing Decimals', () => {
    const state = createInitialState()
    state.counters.prestigeCount = 3
    state.buildings.workers = 12
    state.accelerators = new Decimal(7)
    state.resources.diamonds = new Decimal(42)
    state.upgrades.coin1 = 1
    state.runes.speed.level = 2
    state.runes.speed.xp = new Decimal(125)
    state.talismans.midas = 1
    state.settings.language = 'zh'

    const json = JSON.parse(JSON.stringify(serializeState(state)))
    const restored = deserializeState(json)

    expect(restored.counters.prestigeCount).toBe(3)
    expect(restored.buildings.workers).toBe(12)
    expect(restored.accelerators).toBeInstanceOf(Decimal)
    expect(restored.accelerators.toNumber()).toBe(7)
    expect(restored.resources.diamonds.toNumber()).toBe(42)
    expect(restored.runes.speed.level).toBe(2)
    expect(restored.runes.speed.xp.toNumber()).toBe(125)
    expect(restored.upgrades.coin1).toBe(1)
    expect(restored.talismans.midas).toBe(1)
    expect(restored.settings.language).toBe('zh')
  })

  it('tolerates missing fields and migrates legacy buildings without double counting', () => {
    const restored = deserializeState({ buildings: { workers: '5' } })
    expect(restored.resources.coins.toNumber()).toBe(100)
    expect(restored.generatedBuildings.workers.toNumber()).toBe(5)
    expect(restored.buildings.workers).toBe(0)
  })

  it('sanitizes invalid active challenges and completion records', () => {
    const restored = deserializeState({
      activeChallenge: 999,
      activeSingularityChallenge: 'not-a-real-challenge',
      challengeCompletions: { 1: 3, 99: 5, 2: -4 },
      singularityChallengeCompletions: { barDependence: 2, bogus: 4 },
    })
    expect(restored.activeChallenge).toBeNull()
    expect(restored.activeSingularityChallenge).toBeNull()
    expect(restored.challengeCompletions[1]).toBe(3)
    expect(restored.challengeCompletions[99]).toBeUndefined()
    expect(restored.challengeCompletions[2]).toBeUndefined()
    expect(restored.singularityChallengeCompletions.barDependence).toBe(2)
    expect(restored.singularityChallengeCompletions.bogus).toBeUndefined()
  })
})
