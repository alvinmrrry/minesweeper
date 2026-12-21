import Decimal from 'decimal.js'
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../initial'
import { useGameStore } from '../store'
import { getChallengeGoal, getCoinProductionPerSecond } from '../formulas'

const resetStore = (patch: Partial<ReturnType<typeof createInitialState>> = {}) => {
  const game = { ...createInitialState(), ...patch }
  useGameStore.setState({ game, initialized: true, lastOffline: null })
}

describe('game store actions', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStore()
  })

  it('buys the first Worker and produces coins over time', () => {
    useGameStore.getState().buyBuilding('workers')
    let state = useGameStore.getState()
    expect(state.game.buildings.workers).toBe(1)
    expect(state.game.resources.coins.toNumber()).toBe(0)

    state.tick(1)
    state = useGameStore.getState()
    expect(state.game.resources.coins.toNumber()).toBeCloseTo(2, 3)
    expect(state.game.counters.coinsTotal.toNumber()).toBeCloseTo(102, 3)
  })

  it('buys Accelerators and increases production', () => {
    resetStore()
    useGameStore.setState({
      game: {
        ...useGameStore.getState().game,
        resources: { ...useGameStore.getState().game.resources, coins: new Decimal(1e6) },
      },
    })
    const before = getCoinProductionPerSecond(useGameStore.getState().game).toNumber()
    useGameStore.getState().buyAccelerator(1)
    const state = useGameStore.getState()
    expect(state.game.accelerators.toNumber()).toBe(1)
    expect(state.game.resources.coins.toNumber()).toBe(999500)
    expect(getCoinProductionPerSecond(state.game).toNumber()).toBeGreaterThanOrEqual(before)
  })

  it('saves and loads through localStorage', () => {
    resetStore()
    useGameStore.setState({
      game: {
        ...useGameStore.getState().game,
        resources: { ...useGameStore.getState().game.resources, coins: new Decimal(12345) },
      },
    })
    useGameStore.getState().saveNow()
    resetStore()
    expect(useGameStore.getState().game.resources.coins.toNumber()).toBe(100)
    useGameStore.getState().loadNow()
    expect(useGameStore.getState().game.resources.coins.toNumber()).toBe(12345)
  })

  it('prestiges for Diamonds and resets the coin run', () => {
    resetStore()
    const game = useGameStore.getState().game
    game.counters.coinsThisPrestige = new Decimal(1e16)
    game.resources.coins = new Decimal(1e16)
    game.buildings.workers = 50
    useGameStore.getState().prestige()
    const state = useGameStore.getState().game
    expect(state.resources.diamonds.toNumber()).toBe(100)
    expect(state.counters.prestigeCount).toBe(1)
    expect(state.buildings.workers).toBe(0)
    expect(state.resources.coins.toNumber()).toBe(100)
  })

  it('enters and completes a challenge, awarding Quarks', () => {
    resetStore()
    useGameStore.getState().enterChallenge(1)
    expect(useGameStore.getState().game.activeChallenge).toBe(1)
    const goal = getChallengeGoal(useGameStore.getState().game, 1)
    const game = useGameStore.getState().game
    game.counters.coinsThisChallenge = goal.add(1)
    useGameStore.setState({ game })
    useGameStore.getState().tick(0.1)
    const next = useGameStore.getState().game
    expect(next.challengeCompletions[1]).toBe(1)
    expect(next.activeChallenge).toBeNull()
    expect(next.resources.quarks.gt(0)).toBe(true)
  })

  it('buys Ant producers and produces ants', () => {
    resetStore()
    useGameStore.getState().buyAntProducer('workers', 1)
    const state = useGameStore.getState().game
    expect(state.antProducers.workers).toBe(1)
    expect(state.resources.ants.toNumber()).toBe(9)
    useGameStore.getState().tick(1)
    expect(useGameStore.getState().game.resources.ants.toNumber()).toBeCloseTo(9.4, 3)
  })

  it('opens Wow Cubes for cube rewards', () => {
    resetStore()
    const game = useGameStore.getState().game
    game.resources.wowCubes = new Decimal(100)
    useGameStore.setState({ game })
    useGameStore.getState().openCubes(1)
    const next = useGameStore.getState().game
    expect(next.resources.wowCubes.toNumber()).toBe(0)
    const gained =
      next.resources.tesseracts.toNumber() +
      next.resources.hypercubes.toNumber() +
      next.resources.platonicCubes.toNumber()
    expect(gained).toBeGreaterThanOrEqual(0)
  })
})

describe('feature coverage: all tabs actions', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStore()
  })

  const patchGame = (mutator: (game: ReturnType<typeof createInitialState>) => void) => {
    const game = useGameStore.getState().game
    mutator(game)
    useGameStore.setState({ game })
  }

  it('respects bulk buy amounts for buildings', () => {
    patchGame((g) => {
      g.settings.buyAmount = 10
      g.resources.coins = new Decimal(1e6)
    })
    useGameStore.getState().buyBuilding('workers')
    expect(useGameStore.getState().game.buildings.workers).toBe(10)
  })

  it('buys upgrades and enforces requirements', () => {
    patchGame((g) => {
      g.resources.coins = new Decimal(1e7)
      g.counters.transcensionCount = 1
      g.resources.mythos = new Decimal(10)
    })
    useGameStore.getState().buyUpgrade('coin1')
    useGameStore.getState().buyUpgrade('myth1')
    const game = useGameStore.getState().game
    expect(game.upgrades.coin1).toBe(1)
    expect(game.upgrades.myth1).toBe(1)
    expect(game.resources.coins.lt(1e7)).toBe(true)
    expect(game.resources.mythos.lt(10)).toBe(true)
  })

  it('buys quark and ambrosia upgrades', () => {
    patchGame((g) => {
      g.resources.quarks = new Decimal(10000)
      g.resources.ambrosia = new Decimal(1000)
      g.resources.redAmbrosia = new Decimal(100)
      g.resources.blueAmbrosia = new Decimal(100)
    })
    useGameStore.getState().buyQuarkUpgrade('quarkAmplifier')
    useGameStore.getState().buyAmbrosiaUpgrade('ambrosiaLuck1')
    const game = useGameStore.getState().game
    expect(game.quarkUpgrades.quarkAmplifier).toBe(1)
    expect(game.ambrosiaUpgrades.ambrosiaLuck1).toBe(1)
    expect(game.resources.quarks.lt(10000)).toBe(true)
    expect(game.resources.ambrosia.lt(1000)).toBe(true)
  })

  it('levels runes individually and in bulk', () => {
    patchGame((g) => {
      for (const key of Object.keys(g.runes) as Array<keyof typeof g.runes>) {
        g.runes[key].xp = new Decimal(10000)
      }
    })
    useGameStore.getState().levelRune('speed')
    expect(useGameStore.getState().game.runes.speed.level).toBe(1)
    useGameStore.getState().levelAllRunes()
    expect(useGameStore.getState().game.runes.speed.level).toBeGreaterThan(1)
  })

  it('buys talismans with offerings and obtainium', () => {
    patchGame((g) => {
      g.resources.offerings = new Decimal(10000)
      g.resources.obtainium = new Decimal(1000)
    })
    useGameStore.getState().buyTalisman('midas')
    const game = useGameStore.getState().game
    expect(game.talismans.midas).toBe(1)
    expect(game.resources.offerings.lt(10000)).toBe(true)
    expect(game.resources.obtainium.lt(1000)).toBe(true)
  })

  it('buys cube upgrades/blessings, forges hepteracts and refines powder', () => {
    patchGame((g) => {
      g.resources.wowCubes = new Decimal(1e6)
      g.resources.tesseracts = new Decimal(1000)
      g.resources.hepteracts = new Decimal(1000)
    })
    useGameStore.getState().buyCubeUpgrade('cube1')
    useGameStore.getState().buyCubeBlessing('tesseract')
    useGameStore.getState().forgeHepteract()
    useGameStore.getState().refinePowder()
    useGameStore.getState().buyHepteractUpgrade('hep1')
    const game = useGameStore.getState().game
    expect(game.cubeUpgrades.cube1).toBe(1)
    expect(game.cubeBlessings.tesseract).toBe(1)
    expect(game.hepteractUpgrades.hep1).toBe(1)
    expect(game.resources.powder.toNumber()).toBe(1)
  })

  it('buys singularity upgrades and completes singularity challenges', () => {
    patchGame((g) => {
      g.counters.ascensionCount = 1
      g.resources.singularityPoints = new Decimal(100)
    })
    useGameStore.getState().buySingularityUpgrade('sing1')
    expect(useGameStore.getState().game.singularityUpgrades.sing1).toBe(1)

    useGameStore.getState().enterSingularityChallenge('noQuarkUpgrades')
    expect(useGameStore.getState().game.activeSingularityChallenge).toBe('noQuarkUpgrades')
    patchGame((g) => {
      g.counters.coinsThisSingularity = getChallengeGoal(g, 15).mul(1e10)
    })
    useGameStore.getState().tick(0.1)
    const game = useGameStore.getState().game
    expect(game.singularityChallengeCompletions.noQuarkUpgrades).toBe(1)
    expect(game.activeSingularityChallenge).toBeNull()
  })

  it('buys ant upgrades and sacrifices ants', () => {
    patchGame((g) => {
      g.resources.offerings = new Decimal(10000)
      g.resources.ants = new Decimal(1000)
      g.antProducers.workers = 5
    })
    useGameStore.getState().buyAntUpgrade('ant1')
    expect(useGameStore.getState().game.antUpgrades.ant1).toBe(1)
    const before = useGameStore.getState().game.resources.offerings
    useGameStore.getState().sacrificeAnts()
    const game = useGameStore.getState().game
    expect(game.antSacrificeCount).toBe(1)
    expect(game.resources.ants.toNumber()).toBe(0)
    expect(game.antProducers.workers).toBe(0)
    expect(game.resources.offerings.gt(before)).toBe(true)
  })

  it('transcends, reincarnates, ascends and resets singularity with proper state changes', () => {
    patchGame((g) => {
      g.counters.coinsThisTranscension = new Decimal(1e100)
      g.resources.coins = new Decimal(1e100)
    })
    useGameStore.getState().transcend()
    let game = useGameStore.getState().game
    expect(game.counters.transcensionCount).toBe(1)
    expect(game.resources.mythos.gte(1)).toBe(true)
    expect(game.resources.diamonds.toNumber()).toBe(0)

    patchGame((g) => {
      g.counters.coinsThisReincarnation = new Decimal(1e300)
    })
    useGameStore.getState().reincarnate()
    game = useGameStore.getState().game
    expect(game.counters.reincarnationCount).toBe(1)
    expect(game.resources.particles.gte(1)).toBe(true)

    patchGame((g) => {
      g.challengeCompletions[10] = 1
      g.counters.coinsThisAscension = new Decimal(1e100)
    })
    useGameStore.getState().ascend()
    game = useGameStore.getState().game
    expect(game.counters.ascensionCount).toBe(1)
    expect(game.resources.obtainium.gte(1)).toBe(true)

    patchGame((g) => {
      g.resources.obtainium = new Decimal(100)
      g.counters.ascensionCount = 1
    })
    useGameStore.getState().singularityReset()
    game = useGameStore.getState().game
    expect(game.counters.singularityCount).toBe(1)
    expect(game.resources.singularityPoints.gte(1)).toBe(true)
  })

  it('applies challenge restrictions while inside a challenge', () => {
    patchGame((g) => {
      g.buildings.workers = 100
      g.accelerators = new Decimal(10)
      g.multipliers = new Decimal(10)
    })
    const withMultipliers = getCoinProductionPerSecond(useGameStore.getState().game).toNumber()
    useGameStore.getState().enterChallenge(1) // No Multipliers
    patchGame((g) => {
      g.buildings.workers = 100
      g.accelerators = new Decimal(10)
      g.multipliers = new Decimal(10)
    })
    const restricted = getCoinProductionPerSecond(useGameStore.getState().game).toNumber()
    expect(restricted).toBeLessThan(withMultipliers)
  })

  it('exports, imports and hard resets saves', () => {
    patchGame((g) => {
      g.resources.diamonds = new Decimal(777)
    })
    const exported = useGameStore.getState().exportSaveText()
    expect(exported).toContain('diamonds')
    useGameStore.getState().hardReset()
    expect(useGameStore.getState().game.resources.diamonds.toNumber()).toBe(0)
    useGameStore.getState().importSaveText(exported)
    expect(useGameStore.getState().game.resources.diamonds.toNumber()).toBe(777)
  })
})
