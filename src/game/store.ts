import { create } from 'zustand'
import Decimal from 'decimal.js'
import {
  AMBROSIA_UPGRADE_BY_ID,
  ANT_PRODUCERS,
  ANT_PRODUCER_BY_ID,
  ANT_GENERATION_FACTOR,
  ANT_UPGRADE_BY_ID,
  BUILDING_BY_ID,
  BUILDING_GENERATION_FACTOR,
  CHALLENGE_BY_ID,
  CORRUPTIONS,
  CUBE_BLESSING_BY_ID,
  CUBE_FORGE_COST,
  CUBE_OPEN_COST,
  CUBE_UPGRADE_BY_ID,
  DIAMOND_BUILDINGS,
  HEPTERACT_UPGRADE_BY_ID,
  MYTHOS_BUILDINGS,
  OCTERACT_UPGRADES,
  PARTICLE_BUILDINGS,
  PLATONIC_UPGRADES,
  POTION_DURATION_SECONDS,
  POTION_QUARK_COST,
  POWDER_REFINE_COST,
  QUARK_UPGRADE_BY_ID,
  RESEARCH_BY_ID,
  RUNES,
  SHOP_UPGRADES,
  SINGULARITY_CHALLENGE_BY_ID,
  SINGULARITY_UPGRADE_BY_ID,
  TALISMAN_BY_ID,
  TESSERACT_BUILDINGS,
  UPGRADE_BY_ID,
  UPGRADES,
} from './data'
import {
  canAscend,
  canPrestige,
  canReincarnate,
  canSingularityReset,
  canTranscend,
  getAccelMultBulkCost,
  getAntProducerBulkCost,
  getAntSacrificeRewards,
  getAscensionRewards,
  getBuildingBulkCost,
  getChallengeGoal,
  getChallengeMaxCompletions,
  getBoostBulkCost,
  getCoinProductionWithEffects,
  getCorruptionScoreMultiplier,
  getEffects,
  getPrestigeGain,
  getReincarnationGain,
  getResearchCost,
  getRuneLevelCost,
  getRuneResetXp,
  getScaledCost,
  getScalingCost,
  getSingularityChallengeGoal,
  getSingularityRewards,
  getStartingCoins,
  getTalismanCost,
  getTierBuildingCost,
  getTranscensionGain,
  isChallengeUnlocked,
  maxAffordableAccelMult,
  maxAffordableAntProducers,
  maxAffordableBoosts,
  maxAffordableBuildings,
} from './formulas'
import {
  createDefaultAntProducers,
  createDefaultBuildings,
  createDefaultGeneratedAntProducers,
  createDefaultGeneratedBuildings,
  createInitialState,
} from './initial'
import {
  applyOfflineProgress,
  clearStorage,
  cloneState,
  exportSave,
  importSave,
  loadFromStorage,
  saveToStorage,
} from './save'
import type {
  AntProducerId,
  AutomationState,
  BuildingTier,
  BuyAmount,
  CoinBuildingId,
  CorruptionId,
  GameState,
  RuneId,
  SettingsState,
  TalismanId,
} from './types'
import { notifyError, notifyInfo, notifySuccess } from '../utils/notify'

export interface OfflineReport {
  seconds: number
  coinsGained: Decimal
}

export interface GameActions {
  init: () => void
  tick: (dtSeconds: number) => void

  buyBuilding: (id: CoinBuildingId, amount?: BuyAmount) => void
  buyTierBuilding: (tier: Exclude<BuildingTier, 'coin'>, id: string) => void
  buyAccelerator: (amount?: BuyAmount) => void
  buyMultiplier: (amount?: BuyAmount) => void
  buyAcceleratorBoost: (amount?: number) => void
  buyUpgrade: (id: string) => void
  buyResearch: (id: string) => void

  setNextCorruption: (id: CorruptionId, level: number) => void
  resetCorruptions: () => void

  prestige: () => void
  transcend: () => void
  reincarnate: () => void
  ascend: () => void
  singularityReset: () => void

  enterChallenge: (id: number) => void
  exitChallenge: () => void
  enterSingularityChallenge: (id: string) => void
  exitSingularityChallenge: () => void

  buyQuarkUpgrade: (id: string) => void
  buyShopUpgrade: (id: string) => void
  buyPotion: (kind: 'offering' | 'obtainium') => void
  usePotion: (kind: 'offering' | 'obtainium') => void
  buyAmbrosiaUpgrade: (id: string) => void
  levelRune: (id: string) => void
  levelAllRunes: () => void
  sacrificeOfferingsToRune: (id: RuneId) => void
  upgradeRuneBlessing: (id: RuneId) => void
  upgradeRuneSpirit: (id: RuneId) => void
  buyTalisman: (id: string) => void
  enhanceTalismanRarity: (id: TalismanId) => void

  openCubes: (count: number) => void
  buyCubeUpgrade: (id: string) => void
  buyCubeBlessing: (id: string) => void
  buyPlatonicUpgrade: (id: string) => void
  forgeHepteract: () => void
  refinePowder: () => void
  buyHepteractUpgrade: (id: string) => void
  forgeOcteract: () => void
  buyOcteractUpgrade: (id: string) => void

  buySingularityUpgrade: (id: string) => void

  buyAntProducer: (id: AntProducerId, amount?: BuyAmount) => void
  buyAntUpgrade: (id: string) => void
  sacrificeAnts: () => void

  toggleAutomation: (key: keyof AutomationState) => void
  setSetting: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void

  saveNow: () => void
  loadNow: () => void
  exportSaveText: () => string
  importSaveText: (text: string) => void
  hardReset: () => void
  simulateOffline: (seconds: number) => void
}

export type GameStore = {
  game: GameState
  initialized: boolean
  lastOffline: OfflineReport | null
} & GameActions

const D = (value: Decimal.Value) => new Decimal(value)

const addRuneXp = (draft: GameState, amount: Decimal) => {
  if (amount.lte(0)) return
  for (const def of RUNES) {
    draft.runes[def.id].xp = draft.runes[def.id].xp.add(amount)
  }
}

const resetCoinsRun = (draft: GameState): Decimal => {
  const start = getStartingCoins(draft)
  draft.resources.coins = start
  draft.buildings = createDefaultBuildings()
  draft.generatedBuildings = createDefaultGeneratedBuildings()
  draft.accelerators = new Decimal(0)
  draft.multipliers = new Decimal(0)
  draft.acceleratorBoosts = 0
  for (const def of UPGRADES) {
    if (def.currency === 'coins') delete draft.upgrades[def.id]
  }
  draft.counters.coinsThisPrestige = start
  draft.counters.coinsThisChallenge = start
  draft.activeChallenge = null
  draft.activeSingularityChallenge = null
  return start
}

const completeChallenge = (draft: GameState, id: number) => {
  const def = CHALLENGE_BY_ID[id]
  if (!def) return
  const effects = getEffects(draft)
  const previous = draft.challengeCompletions[id] ?? 0
  const completions = previous + 1
  draft.challengeCompletions[id] = completions

  const quarkGain = Decimal.max(
    1,
    D(def.quarkReward).mul(completions).mul(effects.quarkMult).floor(),
  )
  draft.resources.quarks = draft.resources.quarks.add(quarkGain)

  if (previous === 0) {
    const cubeGain = D(def.cubeReward).mul(effects.cubeMult).floor()
    draft.resources.wowCubes = draft.resources.wowCubes.add(cubeGain)
  }
  if (id === 10 && previous === 0) {
    draft.resources.ambrosia = draft.resources.ambrosia.add(1)
  }
  if (id === 15) {
    draft.resources.hepteracts = draft.resources.hepteracts.add(100 + 50 * previous)
  }

  resetCoinsRun(draft)
  draft.counters.coinsThisChallenge = getStartingCoins(draft)
  notifySuccess(`Challenge ${id} completed (${completions} completions)! +${quarkGain.toString()} Quarks`)
}

const completeSingularityChallenge = (draft: GameState, id: string) => {
  const def = SINGULARITY_CHALLENGE_BY_ID[id]
  if (!def) return
  const completions = (draft.singularityChallengeCompletions[id] ?? 0) + 1
  draft.singularityChallengeCompletions[id] = completions
  draft.resources.singularityPoints = draft.resources.singularityPoints.add(def.rewardSingularityPoints)
  resetCoinsRun(draft)
  draft.counters.coinsThisSingularity = getStartingCoins(draft)
  notifySuccess(
    `Singularity Challenge "${def.name}" completed (${completions})! +${def.rewardSingularityPoints} Singularity Points`,
  )
}

const resolveBuyCount = (state: GameState, amount: BuyAmount | undefined, max: number): number => {
  const wanted = amount ?? state.settings.buyAmount
  if (wanted === 'max') return max
  return Math.min(wanted, max)
}

const OFFLINE_CAP_SECONDS = 12 * 60 * 60

const resumeGame = (loaded: GameState): { game: GameState; lastOffline: OfflineReport | null } => {
  const elapsed = Math.max(0, (Date.now() - loaded.lastSave) / 1000)
  const effects = getEffects(loaded)
  const effective = Math.min(elapsed * effects.offlineSpeedMult.toNumber(), OFFLINE_CAP_SECONDS)
  const coinsBefore = loaded.resources.coins
  const game = effective > 0 ? applyOfflineProgress(loaded, effective) : cloneState(loaded)
  game.lastSave = Date.now()
  game.lastTick = Date.now()
  return {
    game,
    lastOffline:
      effective > 0
        ? { seconds: effective, coinsGained: game.resources.coins.sub(coinsBefore) }
        : null,
  }
}

export const useGameStore = create<GameStore>((set, get) => ({
  game: createInitialState(),
  initialized: false,
  lastOffline: null,

  init: () => {
    if (get().initialized) return
    const loaded = loadFromStorage()
    if (!loaded) {
      set({ game: createInitialState(), initialized: true, lastOffline: null })
      return
    }
    const resumed = resumeGame(loaded)
    set({ game: resumed.game, initialized: true, lastOffline: resumed.lastOffline })
  },

  tick: (dtSeconds: number) => {
    const current = get()
    if (!current.initialized) return
    const dt = dtSeconds * current.game.settings.timeWarp
    if (!(dt > 0)) return

    const draft = cloneState(current.game)
    const effects = getEffects(draft)

    // Coin production
    const production = getCoinProductionWithEffects(draft, effects)
    const gained = production.mul(dt)
    if (gained.gt(0)) {
      draft.resources.coins = draft.resources.coins.add(gained)
      draft.counters.coinsThisPrestige = draft.counters.coinsThisPrestige.add(gained)
      draft.counters.coinsThisTranscension = draft.counters.coinsThisTranscension.add(gained)
      draft.counters.coinsThisReincarnation = draft.counters.coinsThisReincarnation.add(gained)
      draft.counters.coinsThisAscension = draft.counters.coinsThisAscension.add(gained)
      draft.counters.coinsThisSingularity = draft.counters.coinsThisSingularity.add(gained)
      draft.counters.coinsThisChallenge = draft.counters.coinsThisChallenge.add(gained)
      draft.counters.coinsTotal = draft.counters.coinsTotal.add(gained)
    }

    // Building generation (higher tiers generate the tier below)
    const coinTierIds: CoinBuildingId[] = ['workers', 'investments', 'printers', 'coinMints', 'alchemies']
    for (let i = coinTierIds.length - 1; i >= 1; i--) {
      const id = coinTierIds[i]
      const lower = coinTierIds[i - 1]
      const def = BUILDING_BY_ID[id]
      const effective = D(draft.buildings[id]).add(draft.generatedBuildings[id])
      if (effective.lte(0)) continue
      draft.generatedBuildings[lower] = draft.generatedBuildings[lower].add(
        effective.mul(def.baseProduction).mul(BUILDING_GENERATION_FACTOR).mul(effects.buildingBaseMult).mul(dt),
      )
    }

    // Ant production & generation (all 8 tiers)
    const antTierIds: AntProducerId[] = ANT_PRODUCERS.map((p) => p.id)
    for (let i = antTierIds.length - 1; i >= 1; i--) {
      const id = antTierIds[i]
      const lower = antTierIds[i - 1]
      const def = ANT_PRODUCER_BY_ID[id]
      const effective = D(draft.antProducers[id]).add(draft.generatedAntProducers[id])
      if (effective.lte(0)) continue
      draft.generatedAntProducers[lower] = draft.generatedAntProducers[lower].add(
        effective.mul(def.baseProduction).mul(ANT_GENERATION_FACTOR).mul(effects.antMult).mul(dt),
      )
    }
    const workerAnts = D(draft.antProducers.workers).add(draft.generatedAntProducers.workers)
    const antRate = workerAnts
      .mul(ANT_PRODUCER_BY_ID.workers.baseProduction)
      .mul(ANT_GENERATION_FACTOR)
      .mul(effects.antMult)
    if (antRate.gt(0)) {
      draft.resources.ants = draft.resources.ants.add(antRate.mul(dt))
      draft.resources.antCrumbs = draft.resources.antCrumbs.add(antRate.mul(0.5).mul(dt))
    }

    // Multi-tier building generation (Diamond -> Crystals, Mythos -> Shards, Particle -> Atoms, Tesseract -> Constant)
    const simTier = <T extends string>(
      defs: readonly { id: T; baseProduction: number }[],
      owned: Record<T, number>,
      gen: Record<T, Decimal>,
      outputKey: 'crystals' | 'mythosShards' | 'atoms' | 'constant',
    ) => {
      for (let i = defs.length - 1; i >= 1; i--) {
        const cur = defs[i]
        const lower = defs[i - 1]
        const eff = D(owned[cur.id]).add(gen[cur.id])
        if (eff.gt(0)) {
          gen[lower.id] = gen[lower.id].add(eff.mul(cur.baseProduction).mul(dt))
        }
      }
      const baseDef = defs[0]
      const baseEff = D(owned[baseDef.id]).add(gen[baseDef.id])
      if (baseEff.gt(0)) {
        draft.resources[outputKey] = draft.resources[outputKey].add(baseEff.mul(baseDef.baseProduction).mul(dt))
      }
    }
    simTier(DIAMOND_BUILDINGS, draft.diamondBuildings, draft.generatedDiamondBuildings, 'crystals')
    simTier(MYTHOS_BUILDINGS, draft.mythosBuildings, draft.generatedMythosBuildings, 'mythosShards')
    simTier(PARTICLE_BUILDINGS, draft.particleBuildings, draft.generatedParticleBuildings, 'atoms')
    simTier(TESSERACT_BUILDINGS, draft.tesseractBuildings, draft.generatedTesseractBuildings, 'constant')

    // Potion timers
    if (draft.potions.offeringSeconds > 0) {
      draft.potions.offeringSeconds = Math.max(0, draft.potions.offeringSeconds - dtSeconds)
    }
    if (draft.potions.obtainiumSeconds > 0) {
      draft.potions.obtainiumSeconds = Math.max(0, draft.potions.obtainiumSeconds - dtSeconds)
    }

    // Automation (unlocked via Research)
    if (draft.automation.coinBuildings && (draft.researches.resAutoCoin ?? 0) > 0) {
      for (const id of coinTierIds) {
        const cost = getBuildingBulkCost(draft, id, 1)
        if (draft.resources.coins.gte(cost)) {
          draft.resources.coins = draft.resources.coins.sub(cost)
          draft.buildings[id] += 1
        }
      }
    }
    if (draft.automation.runes && (draft.researches.resAutoRune ?? 0) > 0) {
      for (const r of RUNES) {
        const rune = draft.runes[r.id]
        const cost = getRuneLevelCost(rune.level)
        if (rune.xp.gte(cost)) {
          rune.xp = rune.xp.sub(cost)
          rune.level += 1
        }
      }
    }

    // Challenge completion checks
    if (draft.activeChallenge !== null) {
      const id = draft.activeChallenge
      const goal = getChallengeGoal(draft, id)
      if (draft.counters.coinsThisChallenge.gte(goal)) {
        completeChallenge(draft, id)
      }
    } else if (draft.activeSingularityChallenge) {
      const id = draft.activeSingularityChallenge
      const goal = getSingularityChallengeGoal(draft, id)
      if (draft.counters.coinsThisSingularity.gte(goal)) {
        completeSingularityChallenge(draft, id)
      }
    }

    draft.playTime += dtSeconds
    draft.lastTick = Date.now()
    set({ game: draft })
  },

  // -------------------------------------------------------------------------
  // Buildings & basic purchases
  // -------------------------------------------------------------------------
  buyBuilding: (id: CoinBuildingId, amount?: BuyAmount) => {
    const { game } = get()
    const maxCount = maxAffordableBuildings(game, id, game.resources.coins)
    const count = resolveBuyCount(game, amount, maxCount)
    if (count <= 0) {
      notifyError('Not enough coins.')
      return
    }
    const cost = getBuildingBulkCost(game, id, count)
    if (game.resources.coins.lt(cost)) {
      notifyError('Not enough coins.')
      return
    }
    const draft = cloneState(game)
    draft.resources.coins = draft.resources.coins.sub(cost)
    draft.buildings[id] = draft.buildings[id] + count
    set({ game: draft })
  },

  buyAccelerator: (amount?: BuyAmount) => {
    const { game } = get()
    const maxCount = maxAffordableAccelMult(game, 'accelerator', game.resources.coins)
    const count = resolveBuyCount(game, amount, maxCount)
    if (count <= 0) {
      notifyError('Not enough coins.')
      return
    }
    const cost = getAccelMultBulkCost(game, 'accelerator', count)
    if (game.resources.coins.lt(cost)) {
      notifyError('Not enough coins.')
      return
    }
    const draft = cloneState(game)
    draft.resources.coins = draft.resources.coins.sub(cost)
    draft.accelerators = draft.accelerators.add(count)
    set({ game: draft })
  },

  buyMultiplier: (amount?: BuyAmount) => {
    const { game } = get()
    const maxCount = maxAffordableAccelMult(game, 'multiplier', game.resources.coins)
    const count = resolveBuyCount(game, amount, maxCount)
    if (count <= 0) {
      notifyError('Not enough coins.')
      return
    }
    const cost = getAccelMultBulkCost(game, 'multiplier', count)
    if (game.resources.coins.lt(cost)) {
      notifyError('Not enough coins.')
      return
    }
    const draft = cloneState(game)
    draft.resources.coins = draft.resources.coins.sub(cost)
    draft.multipliers = draft.multipliers.add(count)
    set({ game: draft })
  },

  buyAcceleratorBoost: (amount?: number) => {
    const { game } = get()
    const maxCount = maxAffordableBoosts(game)
    const count = amount === undefined ? Math.min(game.settings.buyAmount === 'max' ? maxCount : game.settings.buyAmount, maxCount) : Math.min(amount, maxCount)
    if (count <= 0) {
      notifyError('Not enough Diamonds.')
      return
    }
    const cost = getBoostBulkCost(game, count)
    if (game.resources.diamonds.lt(cost)) {
      notifyError('Not enough Diamonds.')
      return
    }
    const draft = cloneState(game)
    draft.resources.diamonds = draft.resources.diamonds.sub(cost)
    draft.acceleratorBoosts += count
    set({ game: draft })
  },

  buyUpgrade: (id: string) => {
    const { game } = get()
    const def = UPGRADE_BY_ID[id]
    if (!def) return
    if (game.upgrades[id]) {
      notifyInfo('Upgrade already owned.')
      return
    }
    if (def.requires) {
      const current = game.counters[def.requires.key]
      if (current < def.requires.amount) {
        notifyError('Requirement not met yet.')
        return
      }
    }
    const balance = game.resources[def.currency]
    const cost = D(def.cost)
    if (balance.lt(cost)) {
      notifyError('Not enough ' + def.currency + '.')
      return
    }
    const draft = cloneState(game)
    draft.resources[def.currency] = draft.resources[def.currency].sub(cost)
    draft.upgrades[id] = 1
    set({ game: draft })
    notifySuccess(`Purchased ${def.name}`)
  },

  // -------------------------------------------------------------------------
  // Prestige tiers
  // -------------------------------------------------------------------------
  prestige: () => {
    const { game } = get()
    if (!canPrestige(game)) {
      notifyError('You need at least 1 trillion (1e12) coins this Prestige.')
      return
    }
    const draft = cloneState(game)
    const gain = getPrestigeGain(draft)
    const xp = getRuneResetXp(draft, draft.counters.coinsThisPrestige, 1)
    addRuneXp(draft, xp)
    draft.resources.diamonds = draft.resources.diamonds.add(gain)
    draft.counters.prestigeCount += 1
    resetCoinsRun(draft)
    draft.counters.coinsThisPrestige = getStartingCoins(draft)
    set({ game: draft })
    notifySuccess(`Prestige! +${gain.toString()} Diamonds`)
  },

  transcend: () => {
    const { game } = get()
    if (!canTranscend(game)) {
      notifyError('You need at least 1e100 coins this Transcension.')
      return
    }
    const draft = cloneState(game)
    const gain = getTranscensionGain(draft)
    const xp = getRuneResetXp(draft, draft.counters.coinsThisTranscension, 3)
    addRuneXp(draft, xp)
    draft.resources.mythos = draft.resources.mythos.add(gain)
    draft.counters.transcensionCount += 1
    const start = resetCoinsRun(draft)
    draft.resources.diamonds = new Decimal(0)
    for (const def of UPGRADES) {
      if (def.currency === 'coins' || def.currency === 'diamonds') delete draft.upgrades[def.id]
    }
    draft.counters.coinsThisTranscension = start
    set({ game: draft })
    notifySuccess(`Transcension! +${gain.toString()} Mythos`)
  },

  reincarnate: () => {
    const { game } = get()
    if (!canReincarnate(game)) {
      notifyError('You need at least 1e300 coins this Reincarnation.')
      return
    }
    const draft = cloneState(game)
    const gain = getReincarnationGain(draft)
    const xp = getRuneResetXp(draft, draft.counters.coinsThisReincarnation, 10)
    addRuneXp(draft, xp)
    draft.resources.particles = draft.resources.particles.add(gain)
    draft.counters.reincarnationCount += 1
    const start = resetCoinsRun(draft)
    draft.resources.diamonds = new Decimal(0)
    draft.resources.mythos = new Decimal(0)
    for (const def of UPGRADES) {
      if (def.currency === 'coins' || def.currency === 'diamonds' || def.currency === 'mythos') {
        delete draft.upgrades[def.id]
      }
    }
    draft.counters.coinsThisTranscension = start
    draft.counters.coinsThisReincarnation = start
    set({ game: draft })
    notifySuccess(`Reincarnation! +${gain.toString()} Particles`)
  },

  ascend: () => {
    const { game } = get()
    if (!canAscend(game)) {
      notifyError('Complete Sadistic Challenge I and reach 1e100 coins this Ascension.')
      return
    }
    const draft = cloneState(game)
    const corrMult = getCorruptionScoreMultiplier(draft)
    const rewards = getAscensionRewards(draft)
    const xp = getRuneResetXp(draft, draft.counters.coinsThisAscension, 25)
    addRuneXp(draft, xp)
    draft.resources.obtainium = draft.resources.obtainium.add(rewards.obtainium.mul(corrMult).floor())
    draft.resources.offerings = draft.resources.offerings.add(rewards.offerings.mul(corrMult).floor())
    draft.resources.wowCubes = draft.resources.wowCubes.add(rewards.wowCubes.mul(corrMult).floor())
    draft.resources.ambrosia = draft.resources.ambrosia.add(rewards.ambrosia)
    draft.resources.redAmbrosia = draft.resources.redAmbrosia.add(rewards.redAmbrosia)
    draft.resources.talismanShards = draft.resources.talismanShards.add(D(5).mul(corrMult).floor())
    if (corrMult.gt(draft.counters.highestAscensionScore)) {
      draft.counters.highestAscensionScore = corrMult
    }
    // Apply queued Corruptions for the next Ascension
    draft.corruptions = { ...draft.nextCorruptions }
    draft.counters.ascensionCount += 1
    const start = resetCoinsRun(draft)
    draft.resources.diamonds = new Decimal(0)
    draft.resources.mythos = new Decimal(0)
    draft.resources.particles = new Decimal(0)
    for (const def of UPGRADES) {
      if (def.currency !== 'obtainium' && def.currency !== 'offerings') {
        delete draft.upgrades[def.id]
      }
    }
    draft.counters.coinsThisTranscension = start
    draft.counters.coinsThisReincarnation = start
    draft.counters.coinsThisAscension = start
    set({ game: draft })
    notifySuccess(`Ascension! +${rewards.obtainium.toString()} Obtainium`)
  },

  singularityReset: () => {
    const { game } = get()
    if (!canSingularityReset(game)) {
      notifyError('You need at least 100 Obtainium and at least 1 Ascension.')
      return
    }
    const draft = cloneState(game)
    const rewards = getSingularityRewards(draft)
    draft.resources.singularityPoints = draft.resources.singularityPoints.add(rewards.points)
    draft.resources.blueAmbrosia = draft.resources.blueAmbrosia.add(rewards.blueAmbrosia)
    draft.resources.hepteracts = draft.resources.hepteracts.add(rewards.hepteracts)
    draft.resources.wowCubes = draft.resources.wowCubes.add(rewards.wowCubes)
    draft.resources.goldenQuarks = draft.resources.goldenQuarks.add(rewards.goldenQuarks)
    draft.counters.singularityCount += 1
    const start = resetCoinsRun(draft)
    draft.resources.diamonds = new Decimal(0)
    draft.resources.mythos = new Decimal(0)
    draft.resources.particles = new Decimal(0)
    draft.resources.obtainium = new Decimal(0)
    draft.resources.offerings = new Decimal(0)
    for (const def of UPGRADES) {
      if (def.currency === 'coins' || def.currency === 'diamonds' || def.currency === 'mythos' || def.currency === 'particles') {
        delete draft.upgrades[def.id]
      }
    }
    draft.counters.coinsThisTranscension = start
    draft.counters.coinsThisReincarnation = start
    draft.counters.coinsThisAscension = start
    draft.counters.coinsThisSingularity = start
    set({ game: draft })
    notifySuccess(`Singularity reset! +${rewards.points.toString()} Singularity Points`)
  },

  // -------------------------------------------------------------------------
  // Challenges
  // -------------------------------------------------------------------------
  enterChallenge: (id: number) => {
    const { game } = get()
    const def = CHALLENGE_BY_ID[id]
    if (!def) return
    if (!isChallengeUnlocked(game, id)) {
      notifyError('Complete the previous challenge first.')
      return
    }
    if (game.activeChallenge !== null || game.activeSingularityChallenge) {
      notifyError('Leave your current challenge first.')
      return
    }
    const max = getChallengeMaxCompletions(game)
    if ((game.challengeCompletions[id] ?? 0) >= max) {
      notifyError('Challenge already at maximum completions.')
      return
    }
    const draft = cloneState(game)
    resetCoinsRun(draft)
    draft.activeChallenge = id
    draft.counters.coinsThisChallenge = getStartingCoins(draft)
    set({ game: draft })
    notifyInfo(`Entered ${def.name}`)
  },

  exitChallenge: () => {
    const { game } = get()
    if (game.activeChallenge === null) return
    const draft = cloneState(game)
    resetCoinsRun(draft)
    draft.activeChallenge = null
    draft.counters.coinsThisChallenge = getStartingCoins(draft)
    set({ game: draft })
    notifyInfo('Left the challenge.')
  },

  enterSingularityChallenge: (id: string) => {
    const { game } = get()
    const def = SINGULARITY_CHALLENGE_BY_ID[id]
    if (!def) return
    if (game.counters.ascensionCount < 1) {
      notifyError('Ascend at least once to unlock Singularity Challenges.')
      return
    }
    if (game.activeChallenge !== null || game.activeSingularityChallenge) {
      notifyError('Leave your current challenge first.')
      return
    }
    const max = getChallengeMaxCompletions(game)
    if ((game.singularityChallengeCompletions[id] ?? 0) >= max) {
      notifyError('Singularity challenge already at maximum completions.')
      return
    }
    const draft = cloneState(game)
    resetCoinsRun(draft)
    draft.activeSingularityChallenge = id
    draft.counters.coinsThisSingularity = getStartingCoins(draft)
    set({ game: draft })
    notifyInfo(`Entered ${def.name}`)
  },

  exitSingularityChallenge: () => {
    const { game } = get()
    if (!game.activeSingularityChallenge) return
    const draft = cloneState(game)
    resetCoinsRun(draft)
    draft.activeSingularityChallenge = null
    draft.counters.coinsThisSingularity = getStartingCoins(draft)
    set({ game: draft })
    notifyInfo('Left the Singularity Challenge.')
  },

  // -------------------------------------------------------------------------
  // Quark / Ambrosia / Runes / Talismans
  // -------------------------------------------------------------------------
  buyQuarkUpgrade: (id: string) => {
    const { game } = get()
    const def = QUARK_UPGRADE_BY_ID[id]
    if (!def) return
    const level = game.quarkUpgrades[id] ?? 0
    const cost = getScalingCost(def.baseCost, def.costGrowth, level)
    if (game.resources.quarks.lt(cost)) {
      notifyError('Not enough Quarks.')
      return
    }
    const draft = cloneState(game)
    draft.resources.quarks = draft.resources.quarks.sub(cost)
    draft.quarkUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  buyAmbrosiaUpgrade: (id: string) => {
    const { game } = get()
    const def = AMBROSIA_UPGRADE_BY_ID[id]
    if (!def) return
    const level = game.ambrosiaUpgrades[id] ?? 0
    const ambrosiaCost = getScalingCost(def.baseAmbrosiaCost, def.ambrosiaCostGrowth, level)
    const redCost = D(def.redAmbrosiaBaseCost ? def.redAmbrosiaBaseCost * (level + 1) : 0)
    const blueCost = D(def.blueAmbrosiaBaseCost ? def.blueAmbrosiaBaseCost * (level + 1) : 0)
    if (
      game.resources.ambrosia.lt(ambrosiaCost) ||
      game.resources.redAmbrosia.lt(redCost) ||
      game.resources.blueAmbrosia.lt(blueCost)
    ) {
      notifyError('Not enough Ambrosia.')
      return
    }
    const draft = cloneState(game)
    draft.resources.ambrosia = draft.resources.ambrosia.sub(ambrosiaCost)
    draft.resources.redAmbrosia = draft.resources.redAmbrosia.sub(redCost)
    draft.resources.blueAmbrosia = draft.resources.blueAmbrosia.sub(blueCost)
    draft.ambrosiaUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  levelRune: (id: string) => {
    const { game } = get()
    const rune = game.runes[id as keyof typeof game.runes]
    if (!rune) return
    const cost = getRuneLevelCost(rune.level)
    if (rune.xp.lt(cost)) {
      notifyError('Not enough Rune XP.')
      return
    }
    const draft = cloneState(game)
    const target = draft.runes[id as keyof typeof draft.runes]
    target.xp = target.xp.sub(cost)
    target.level += 1
    set({ game: draft })
  },

  levelAllRunes: () => {
    const { game } = get()
    const draft = cloneState(game)
    let leveled = 0
    for (const def of RUNES) {
      const rune = draft.runes[def.id]
      let guard = 0
      while (guard < 1000) {
        const cost = getRuneLevelCost(rune.level)
        if (rune.xp.lt(cost)) break
        rune.xp = rune.xp.sub(cost)
        rune.level += 1
        leveled += 1
        guard += 1
      }
    }
    if (leveled === 0) {
      notifyError('No Rune levels affordable.')
      return
    }
    set({ game: draft })
    notifySuccess(`Leveled up Runes ${leveled} times!`)
  },

  buyTalisman: (id: string) => {
    const { game } = get()
    const def = TALISMAN_BY_ID[id as keyof typeof TALISMAN_BY_ID]
    if (!def) return
    const cost = getTalismanCost(game, def.id)
    if (game.resources.offerings.lt(cost.offerings) || game.resources.obtainium.lt(cost.obtainium)) {
      notifyError('Not enough Offerings or Obtainium.')
      return
    }
    const draft = cloneState(game)
    draft.resources.offerings = draft.resources.offerings.sub(cost.offerings)
    draft.resources.obtainium = draft.resources.obtainium.sub(cost.obtainium)
    draft.talismans[def.id] += 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${draft.talismans[def.id]}`)
  },

  // -------------------------------------------------------------------------
  // Cubes / Hepteracts
  // -------------------------------------------------------------------------
  openCubes: (count: number) => {
    const { game } = get()
    const n = Math.max(1, Math.floor(count))
    const cost = D(CUBE_OPEN_COST).mul(n)
    if (game.resources.wowCubes.lt(cost)) {
      notifyError('Not enough Wow Cubes.')
      return
    }
    const draft = cloneState(game)
    draft.resources.wowCubes = draft.resources.wowCubes.sub(cost)
    let tesseracts = 0
    let hypercubes = 0
    let platonic = 0
    for (let i = 0; i < n; i++) {
      const r = Math.random()
      if (r < 0.5) {
        tesseracts += 1 + Math.floor(Math.random() * 3)
      } else if (r < 0.75) {
        hypercubes += 1
      } else if (r < 0.82) {
        platonic += 1
      }
    }
    draft.resources.tesseracts = draft.resources.tesseracts.add(tesseracts)
    draft.resources.hypercubes = draft.resources.hypercubes.add(hypercubes)
    draft.resources.platonicCubes = draft.resources.platonicCubes.add(platonic)
    set({ game: draft })
    notifySuccess(
      `Opened ${n} cube${n > 1 ? 's' : ''}: +${tesseracts} Tesseracts, +${hypercubes} Hypercubes, +${platonic} Platonic Cubes`,
    )
  },

  buyCubeUpgrade: (id: string) => {
    const { game } = get()
    const def = CUBE_UPGRADE_BY_ID[id]
    if (!def) return
    const level = game.cubeUpgrades[id] ?? 0
    const cost = getScalingCost(def.baseCost, def.costGrowth, level)
    if (game.resources.wowCubes.lt(cost)) {
      notifyError('Not enough Wow Cubes.')
      return
    }
    const draft = cloneState(game)
    draft.resources.wowCubes = draft.resources.wowCubes.sub(cost)
    draft.cubeUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  buyCubeBlessing: (id: string) => {
    const { game } = get()
    const def = CUBE_BLESSING_BY_ID[id]
    if (!def) return
    const level = game.cubeBlessings[id] ?? 0
    const cost = getScalingCost(def.baseCost, def.costGrowth, level)
    const balance = game.resources[def.resource]
    if (balance.lt(cost)) {
      notifyError(`Not enough ${def.resource}.`)
      return
    }
    const draft = cloneState(game)
    draft.resources[def.resource] = draft.resources[def.resource].sub(cost)
    draft.cubeBlessings[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  forgeHepteract: () => {
    const { game } = get()
    const cost = D(CUBE_FORGE_COST)
    if (game.resources.wowCubes.lt(cost)) {
      notifyError('Not enough Wow Cubes.')
      return
    }
    const draft = cloneState(game)
    draft.resources.wowCubes = draft.resources.wowCubes.sub(cost)
    draft.resources.hepteracts = draft.resources.hepteracts.add(1)
    set({ game: draft })
    notifySuccess('Forged 1 Hepteract!')
  },

  refinePowder: () => {
    const { game } = get()
    const cost = D(POWDER_REFINE_COST)
    if (game.resources.hepteracts.lt(cost)) {
      notifyError('Not enough Hepteracts.')
      return
    }
    const draft = cloneState(game)
    draft.resources.hepteracts = draft.resources.hepteracts.sub(cost)
    draft.resources.powder = draft.resources.powder.add(1)
    set({ game: draft })
    notifySuccess('Refined 1 Powder!')
  },

  buyHepteractUpgrade: (id: string) => {
    const { game } = get()
    const def = HEPTERACT_UPGRADE_BY_ID[id]
    if (!def) return
    const level = game.hepteractUpgrades[id] ?? 0
    const cost = getScalingCost(def.baseCost, def.costGrowth, level)
    if (game.resources.hepteracts.lt(cost)) {
      notifyError('Not enough Hepteracts.')
      return
    }
    const draft = cloneState(game)
    draft.resources.hepteracts = draft.resources.hepteracts.sub(cost)
    draft.hepteractUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  // -------------------------------------------------------------------------
  // Singularity
  // -------------------------------------------------------------------------
  buySingularityUpgrade: (id: string) => {
    const { game } = get()
    const def = SINGULARITY_UPGRADE_BY_ID[id]
    if (!def) return
    const level = game.singularityUpgrades[id] ?? 0
    const cost = getScalingCost(def.baseCost, def.costGrowth, level)
    if (game.resources.singularityPoints.lt(cost)) {
      notifyError('Not enough Singularity Points.')
      return
    }
    const draft = cloneState(game)
    draft.resources.singularityPoints = draft.resources.singularityPoints.sub(cost)
    draft.singularityUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  // -------------------------------------------------------------------------
  // Ants
  // -------------------------------------------------------------------------
  buyAntProducer: (id: AntProducerId, amount?: BuyAmount) => {
    const { game } = get()
    const maxCount = maxAffordableAntProducers(game, id, game.resources.ants)
    const count = resolveBuyCount(game, amount, maxCount)
    if (count <= 0) {
      notifyError('Not enough Ants.')
      return
    }
    const cost = getAntProducerBulkCost(game, id, count)
    if (game.resources.ants.lt(cost)) {
      notifyError('Not enough Ants.')
      return
    }
    const draft = cloneState(game)
    draft.resources.ants = draft.resources.ants.sub(cost)
    draft.antProducers[id] = draft.antProducers[id] + count
    set({ game: draft })
  },

  buyAntUpgrade: (id: string) => {
    const { game } = get()
    const def = ANT_UPGRADE_BY_ID[id]
    if (!def) return
    const level = game.antUpgrades[id] ?? 0
    const cost = getScalingCost(def.baseCost, def.costGrowth, level)
    if (game.resources.offerings.lt(cost)) {
      notifyError('Not enough Offerings.')
      return
    }
    const draft = cloneState(game)
    draft.resources.offerings = draft.resources.offerings.sub(cost)
    draft.antUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`${def.name} upgraded to level ${level + 1}`)
  },

  sacrificeAnts: () => {
    const { game } = get()
    const rewards = getAntSacrificeRewards(game)
    if (!rewards) {
      notifyError('You need at least 100 Ants to sacrifice.')
      return
    }
    const draft = cloneState(game)
    draft.resources.offerings = draft.resources.offerings.add(rewards.offerings)
    draft.resources.wowCubes = draft.resources.wowCubes.add(rewards.wowCubes)
    draft.counters.antsSacrificed = draft.counters.antsSacrificed.add(draft.resources.ants)
    draft.antSacrificeCount += 1
    draft.resources.ants = new Decimal(0)
    draft.antProducers = createDefaultAntProducers()
    draft.generatedAntProducers = createDefaultGeneratedAntProducers()
    set({ game: draft })
    notifySuccess(
      `Sacrificed Ants! +${rewards.offerings.toString()} Offerings, +${rewards.wowCubes.toString()} Wow Cubes`,
    )
  },

  // -------------------------------------------------------------------------
  // Settings & persistence
  // -------------------------------------------------------------------------
  setSetting: (key, value) => {
    const draft = cloneState(get().game)
    draft.settings[key] = value
    set({ game: draft })
  },

  saveNow: () => {
    const { game } = get()
    saveToStorage({ ...game, lastSave: Date.now() })
    set({ game: { ...game, lastSave: Date.now() } })
    notifySuccess('Game saved.')
  },

  loadNow: () => {
    const loaded = loadFromStorage()
    if (!loaded) {
      notifyError('No saved game found.')
      return
    }
    const resumed = resumeGame(loaded)
    set({ game: resumed.game, initialized: true, lastOffline: resumed.lastOffline })
    notifySuccess('Game loaded.')
  },

  exportSaveText: () => {
    return exportSave(get().game)
  },

  importSaveText: (text: string) => {
    try {
      const imported = importSave(text)
      set({ game: imported })
      notifySuccess('Save imported.')
    } catch (error) {
      notifyError(error instanceof Error ? error.message : 'Failed to import save.')
    }
  },

  hardReset: () => {
    clearStorage()
    set({ game: createInitialState(), lastOffline: null })
    notifySuccess('Save reset. Starting a new game.')
  },

  simulateOffline: (seconds: number) => {
    const { game } = get()
    const effects = getEffects(game)
    const effective = seconds * effects.offlineSpeedMult.toNumber()
    const coinsBefore = game.resources.coins
    const next = applyOfflineProgress(game, effective)
    next.lastSave = Date.now()
    next.lastTick = Date.now()
    set({
      game: next,
      lastOffline: {
        seconds: effective,
        coinsGained: next.resources.coins.sub(coinsBefore),
      },
    })
    notifySuccess(`Simulated ${Math.round(effective)} seconds of offline progress.`)
  },

  buyTierBuilding: (tier, id) => {
    const { game } = get()
    const draft = cloneState(game)
    const map = {
      diamond: { defs: DIAMOND_BUILDINGS, owned: draft.diamondBuildings, currency: 'diamonds' as const },
      mythos: { defs: MYTHOS_BUILDINGS, owned: draft.mythosBuildings, currency: 'mythos' as const },
      particle: { defs: PARTICLE_BUILDINGS, owned: draft.particleBuildings, currency: 'particles' as const },
      tesseract: { defs: TESSERACT_BUILDINGS, owned: draft.tesseractBuildings, currency: 'tesseracts' as const },
    }[tier]
    const def = map.defs.find((d) => d.id === id)
    if (!def) return
    const currentOwned = (map.owned as Record<string, number>)[id] ?? 0
    const cost = getTierBuildingCost(def, currentOwned)
    if (draft.resources[map.currency].lt(cost)) {
      notifyError(`Not enough ${map.currency}.`)
      return
    }
    draft.resources[map.currency] = draft.resources[map.currency].sub(cost)
    ;(map.owned as Record<string, number>)[id] = currentOwned + 1
    set({ game: draft })
  },

  buyResearch: (id) => {
    const { game } = get()
    const def = RESEARCH_BY_ID[id]
    if (!def) return
    const level = game.researches[id] ?? 0
    if (level >= def.maxLevel) return
    const cost = getResearchCost(def.baseCost, def.costGrowth, level)
    if (game.resources.obtainium.lt(cost)) {
      notifyError('Not enough Obtainium.')
      return
    }
    const draft = cloneState(game)
    draft.resources.obtainium = draft.resources.obtainium.sub(cost)
    draft.researches[id] = level + 1
    set({ game: draft })
    notifySuccess(`Researched ${def.name} (Lv. ${level + 1})!`)
  },

  setNextCorruption: (id, level) => {
    const { game } = get()
    const def = CORRUPTIONS.find((c) => c.id === id)
    if (!def) return
    const clamped = Math.min(def.maxLevel, Math.max(0, Math.floor(level)))
    const draft = cloneState(game)
    draft.nextCorruptions[id] = clamped
    set({ game: draft })
  },

  resetCorruptions: () => {
    const { game } = get()
    const draft = cloneState(game)
    for (const def of CORRUPTIONS) {
      draft.nextCorruptions[def.id] = 0
    }
    set({ game: draft })
    notifyInfo('Next Ascension Corruptions reset to 0.')
  },

  sacrificeOfferingsToRune: (id) => {
    const { game } = get()
    if (game.resources.offerings.lt(1)) {
      notifyError('You need at least 1 Offering to sacrifice.')
      return
    }
    const draft = cloneState(game)
    const effects = getEffects(draft)
    const spent = draft.resources.offerings
    draft.resources.offerings = new Decimal(0)
    const xpGain = spent.mul(10).mul(effects.runeXpMult)
    draft.runes[id].xp = draft.runes[id].xp.add(xpGain)
    set({ game: draft })
    notifySuccess(`Sacrificed Offerings for +${xpGain.floor().toString()} Rune XP!`)
  },

  upgradeRuneBlessing: (id) => {
    const { game } = get()
    const level = game.runeBlessings[id] ?? 0
    const cost = getScaledCost(10, 2, level)
    if (game.resources.offerings.lt(cost)) {
      notifyError('Not enough Offerings.')
      return
    }
    const draft = cloneState(game)
    draft.resources.offerings = draft.resources.offerings.sub(cost)
    draft.runeBlessings[id] = level + 1
    set({ game: draft })
  },

  upgradeRuneSpirit: (id) => {
    const { game } = get()
    const level = game.runeSpirits[id] ?? 0
    const cost = getScaledCost(25, 2.5, level)
    if (game.resources.offerings.lt(cost)) {
      notifyError('Not enough Offerings.')
      return
    }
    const draft = cloneState(game)
    draft.resources.offerings = draft.resources.offerings.sub(cost)
    draft.runeSpirits[id] = level + 1
    set({ game: draft })
  },

  enhanceTalismanRarity: (id) => {
    const { game } = get()
    const current = game.talismanRarity[id] ?? 1
    if (current >= 6) return
    const cost = getScaledCost(10, 4, current - 1)
    if (game.resources.talismanShards.lt(cost)) {
      notifyError('Not enough Talisman Shards.')
      return
    }
    const draft = cloneState(game)
    draft.resources.talismanShards = draft.resources.talismanShards.sub(cost)
    draft.talismanRarity[id] = current + 1
    set({ game: draft })
    notifySuccess('Talisman Rarity enhanced!')
  },

  buyShopUpgrade: (id) => {
    const { game } = get()
    const def = SHOP_UPGRADES.find((u) => u.id === id)
    if (!def) return
    const level = game.shopUpgrades[id] ?? 0
    if (level >= def.maxLevel) return
    const cost = getScaledCost(def.baseCost, def.costGrowth, level)
    if (game.resources.quarks.lt(cost)) {
      notifyError('Not enough Quarks.')
      return
    }
    const draft = cloneState(game)
    draft.resources.quarks = draft.resources.quarks.sub(cost)
    draft.shopUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`Purchased ${def.name} (Lv. ${level + 1})!`)
  },

  buyPotion: (kind) => {
    const { game } = get()
    if (game.resources.quarks.lt(POTION_QUARK_COST)) {
      notifyError('Not enough Quarks.')
      return
    }
    const draft = cloneState(game)
    draft.resources.quarks = draft.resources.quarks.sub(POTION_QUARK_COST)
    if (kind === 'offering') draft.potions.offeringOwned += 1
    else draft.potions.obtainiumOwned += 1
    set({ game: draft })
    notifySuccess(`Bought 1 ${kind === 'offering' ? 'Offering' : 'Obtainium'} Potion!`)
  },

  usePotion: (kind) => {
    const { game } = get()
    const draft = cloneState(game)
    if (kind === 'offering') {
      if (draft.potions.offeringOwned <= 0) return
      draft.potions.offeringOwned -= 1
      draft.potions.offeringSeconds += POTION_DURATION_SECONDS
    } else {
      if (draft.potions.obtainiumOwned <= 0) return
      draft.potions.obtainiumOwned -= 1
      draft.potions.obtainiumSeconds += POTION_DURATION_SECONDS
    }
    set({ game: draft })
    notifySuccess(`Activated 2x ${kind === 'offering' ? 'Offering' : 'Obtainium'} Potion for 5 minutes!`)
  },

  buyPlatonicUpgrade: (id) => {
    const { game } = get()
    const def = PLATONIC_UPGRADES.find((u) => u.id === id)
    if (!def) return
    const level = game.platonicUpgrades[id] ?? 0
    if (level >= def.maxLevel) return
    const cost = getScaledCost(def.baseCost, def.costGrowth, level)
    if (game.resources.platonicCubes.lt(cost)) {
      notifyError('Not enough Platonic Cubes.')
      return
    }
    const draft = cloneState(game)
    draft.resources.platonicCubes = draft.resources.platonicCubes.sub(cost)
    draft.platonicUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`Purchased ${def.name} (Lv. ${level + 1})!`)
  },

  forgeOcteract: () => {
    const { game } = get()
    if (game.resources.hepteracts.lt(100)) {
      notifyError('Need 100 Hepteracts to forge an Octeract.')
      return
    }
    const draft = cloneState(game)
    draft.resources.hepteracts = draft.resources.hepteracts.sub(100)
    draft.resources.octeracts = draft.resources.octeracts.add(1)
    set({ game: draft })
    notifySuccess('Forged 1 Octeract!')
  },

  buyOcteractUpgrade: (id) => {
    const { game } = get()
    const def = OCTERACT_UPGRADES.find((u) => u.id === id)
    if (!def) return
    const level = game.octeractUpgrades[id] ?? 0
    if (level >= def.maxLevel) return
    const cost = getScaledCost(def.baseCost, def.costGrowth, level)
    if (game.resources.octeracts.lt(cost)) {
      notifyError('Not enough Octeracts.')
      return
    }
    const draft = cloneState(game)
    draft.resources.octeracts = draft.resources.octeracts.sub(cost)
    draft.octeractUpgrades[id] = level + 1
    set({ game: draft })
    notifySuccess(`Purchased ${def.name} (Lv. ${level + 1})!`)
  },

  toggleAutomation: (key) => {
    const { game } = get()
    const draft = cloneState(game)
    draft.automation[key] = !draft.automation[key]
    set({ game: draft })
  },
}))

