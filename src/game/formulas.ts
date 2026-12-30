import Decimal from 'decimal.js'
import {
  ACCELERATOR_BOOST_DEF,
  ACCELERATOR_DEF,
  AMBROSIA_UPGRADES,
  ANT_PRODUCER_BY_ID,
  ANT_UPGRADES,
  ANT_GENERATION_FACTOR,
  ANT_SACRIFICE_MIN,
  BUILDING_BY_ID,
  CHALLENGE_BY_ID,
  COIN_BUILDINGS,
  CORRUPTIONS,
  CUBE_BLESSINGS,
  CUBE_UPGRADES,
  HEPTERACT_UPGRADES,
  MAX_CHALLENGE_COMPLETIONS_BASE,
  MULTIPLIER_DEF,
  OCTERACT_UPGRADES,
  PLATONIC_UPGRADES,
  QUARK_UPGRADES,
  RESEARCHES,
  RUNE_BY_ID,
  RUNE_LEVEL_COST_BASE,
  RUNE_LEVEL_COST_GROWTH,
  SHOP_UPGRADES,
  SINGULARITY_CHALLENGE_BY_ID,
  SINGULARITY_UPGRADES,
  TALISMAN_BY_ID,
  TALISMANS,
  UPGRADES,
} from './data'
import type { ChallengeRestriction, TierBuildingDef } from './data'
import type { AntProducerId, CoinBuildingId, GameState, TalismanId } from './types'

const D = (value: Decimal.Value) => new Decimal(value)

const MAX_PASSIVE_EXPONENT = 1000

/** Compute pow(base, exponent) but cap the result at 1e1000 to keep saves finite. */
const safePow = (base: Decimal.Value, exponent: Decimal.Value): Decimal => {
  const b = D(base)
  const e = D(exponent)
  if (b.lte(1) || e.lte(0)) return b.pow(e)
  if (Decimal.log10(b).mul(e).gte(MAX_PASSIVE_EXPONENT)) return new Decimal('1e1000')
  return b.pow(e)
}

// ---------------------------------------------------------------------------
// Combined challenge restrictions
// ---------------------------------------------------------------------------
export interface CombinedRestriction {
  productionMult: number
  costMult: number
  disableAccelerators: boolean
  disableMultipliers: boolean
  disableUpgrades: boolean
  disableRunes: boolean
  disableQuarkUpgrades: boolean
  antMult: number
}

const mergeRestriction = (into: CombinedRestriction, r: ChallengeRestriction & { disableQuarkUpgrades?: boolean }) => {
  into.productionMult *= r.productionMult
  into.costMult *= r.costMult ?? 1
  into.disableAccelerators = into.disableAccelerators || !!r.disableAccelerators
  into.disableMultipliers = into.disableMultipliers || !!r.disableMultipliers
  into.disableUpgrades = into.disableUpgrades || !!r.disableUpgrades
  into.disableRunes = into.disableRunes || !!r.disableRunes
  into.disableQuarkUpgrades = into.disableQuarkUpgrades || !!r.disableQuarkUpgrades
  into.antMult *= r.antMult ?? 1
}

export const getRestrictions = (state: GameState): CombinedRestriction => {
  const out: CombinedRestriction = {
    productionMult: 1,
    costMult: 1,
    disableAccelerators: false,
    disableMultipliers: false,
    disableUpgrades: false,
    disableRunes: false,
    disableQuarkUpgrades: false,
    antMult: 1,
  }
  if (state.activeChallenge !== null) {
    const def = CHALLENGE_BY_ID[state.activeChallenge]
    if (def) mergeRestriction(out, def.restriction)
  }
  if (state.activeSingularityChallenge) {
    const def = SINGULARITY_CHALLENGE_BY_ID[state.activeSingularityChallenge]
    if (def) mergeRestriction(out, def.restriction)
  }
  return out
}

// ---------------------------------------------------------------------------
// Aggregated effects
// ---------------------------------------------------------------------------
export interface EffectTotals {
  coinMult: Decimal
  allMult: Decimal
  acceleratorMult: Decimal
  multiplierMult: Decimal
  buildingBaseMult: Decimal
  diamondMult: Decimal
  mythosMult: Decimal
  particleMult: Decimal
  obtainiumMult: Decimal
  offeringMult: Decimal
  quarkMult: Decimal
  cubeMult: Decimal
  costMult: Decimal
  runeXpMult: Decimal
  antMult: Decimal
  antSacrificeMult: Decimal
  boostMult: Decimal
  offlineSpeedMult: Decimal
  startCoinsLog10: number
  challengeCap: number
  goldenQuarksPerReset: number
}

const emptyEffects = (): EffectTotals => ({
  coinMult: D(1),
  allMult: D(1),
  acceleratorMult: D(1),
  multiplierMult: D(1),
  buildingBaseMult: D(1),
  diamondMult: D(1),
  mythosMult: D(1),
  particleMult: D(1),
  obtainiumMult: D(1),
  offeringMult: D(1),
  quarkMult: D(1),
  cubeMult: D(1),
  costMult: D(1),
  runeXpMult: D(1),
  antMult: D(1),
  antSacrificeMult: D(1),
  boostMult: D(1),
  offlineSpeedMult: D(1),
  startCoinsLog10: 0,
  challengeCap: 0,
  goldenQuarksPerReset: 0,
})

const addFactor = (effects: EffectTotals, kind: string, factor: Decimal) => {
  switch (kind) {
    case 'coinMult':
      effects.coinMult = effects.coinMult.mul(factor)
      break
    case 'allMult':
      effects.allMult = effects.allMult.mul(factor)
      break
    case 'acceleratorMult':
      effects.acceleratorMult = effects.acceleratorMult.mul(factor)
      break
    case 'multiplierMult':
      effects.multiplierMult = effects.multiplierMult.mul(factor)
      break
    case 'buildingBaseMult':
      effects.buildingBaseMult = effects.buildingBaseMult.mul(factor)
      break
    case 'diamondMult':
      effects.diamondMult = effects.diamondMult.mul(factor)
      break
    case 'mythosMult':
      effects.mythosMult = effects.mythosMult.mul(factor)
      break
    case 'particleMult':
      effects.particleMult = effects.particleMult.mul(factor)
      break
    case 'obtainiumMult':
      effects.obtainiumMult = effects.obtainiumMult.mul(factor)
      break
    case 'offeringMult':
      effects.offeringMult = effects.offeringMult.mul(factor)
      break
    case 'quarkMult':
      effects.quarkMult = effects.quarkMult.mul(factor)
      break
    case 'cubeMult':
      effects.cubeMult = effects.cubeMult.mul(factor)
      break
    case 'costReduction':
      effects.costMult = effects.costMult.mul(factor)
      break
    case 'runeXpMult':
      effects.runeXpMult = effects.runeXpMult.mul(factor)
      break
    case 'antMult':
      effects.antMult = effects.antMult.mul(factor)
      break
    case 'antSacrificeMult':
      effects.antSacrificeMult = effects.antSacrificeMult.mul(factor)
      break
    case 'boostMult':
      effects.boostMult = effects.boostMult.mul(factor)
      break
    case 'offlineSpeed':
      effects.offlineSpeedMult = effects.offlineSpeedMult.mul(factor)
      break
  }
}

export const getEffects = (state: GameState): EffectTotals => {
  const effects = emptyEffects()
  const restrictions = getRestrictions(state)

  // Research / upgrades
  if (!restrictions.disableUpgrades) {
    for (const def of UPGRADES) {
      if (!state.upgrades[def.id]) continue
      addFactor(effects, def.effectKind, D(def.value))
    }
  }

  // Quark upgrades
  if (!restrictions.disableQuarkUpgrades) {
    for (const def of QUARK_UPGRADES) {
      const level = state.quarkUpgrades[def.id] ?? 0
      if (level <= 0) continue
      if (def.effectKind === 'startCoins') {
        effects.startCoinsLog10 += def.valuePerLevel * level
        continue
      }
      addFactor(effects, def.effectKind, D(1).add(D(def.valuePerLevel).mul(level)))
    }
  }

  // Ambrosia upgrades
  for (const def of AMBROSIA_UPGRADES) {
    const level = state.ambrosiaUpgrades[def.id] ?? 0
    if (level <= 0) continue
    const factor =
      def.effectKind === 'allMult' && def.valuePerLevel > 1
        ? D(def.valuePerLevel).pow(level)
        : D(1).add(D(def.valuePerLevel).mul(level))
    addFactor(effects, def.effectKind, factor)
  }

  // Cube upgrades
  for (const def of CUBE_UPGRADES) {
    const level = state.cubeUpgrades[def.id] ?? 0
    if (level <= 0) continue
    const factor =
      def.effectKind === 'costReduction'
        ? Decimal.max(0.1, 1 - def.valuePerLevel * level)
        : D(1).add(D(def.valuePerLevel).mul(level))
    addFactor(effects, def.effectKind, D(factor))
  }

  // Cube blessings
  for (const def of CUBE_BLESSINGS) {
    const level = state.cubeBlessings[def.id] ?? 0
    if (level <= 0) continue
    addFactor(effects, 'allMult', D(1).add(D(def.valuePerLevel).mul(level)))
  }

  // Hepteract upgrades
  for (const def of HEPTERACT_UPGRADES) {
    const level = state.hepteractUpgrades[def.id] ?? 0
    if (level <= 0) continue
    addFactor(effects, def.effectKind, D(1).add(D(def.valuePerLevel).mul(level)))
  }

  // Singularity upgrades
  for (const def of SINGULARITY_UPGRADES) {
    const level = state.singularityUpgrades[def.id] ?? 0
    if (level <= 0) continue
    if (def.effectKind === 'challengeCap') {
      effects.challengeCap += def.valuePerLevel * level
    } else if (def.effectKind === 'goldenQuarkGain') {
      effects.goldenQuarksPerReset += def.valuePerLevel * level
    } else if (def.effectKind === 'allMult' && def.valuePerLevel > 1) {
      addFactor(effects, 'allMult', D(def.valuePerLevel).pow(level))
    } else {
      addFactor(effects, def.effectKind, D(1).add(D(def.valuePerLevel).mul(level)))
    }
  }

  // Ant upgrades
  for (const def of ANT_UPGRADES) {
    const level = state.antUpgrades[def.id] ?? 0
    if (level <= 0) continue
    addFactor(effects, def.effectKind, D(1).add(D(def.valuePerLevel).mul(level)))
  }

  // Runes
  if (!restrictions.disableRunes) {
    const speed = state.runes.speed.level
    if (speed > 0) {
      effects.acceleratorMult = effects.acceleratorMult.mul(D(1).add(D(0.02).mul(speed)))
    }
    const dup = state.runes.duplication.level
    if (dup > 0) {
      effects.multiplierMult = effects.multiplierMult.mul(D(1).add(D(0.02).mul(dup)))
    }
    const prism = state.runes.prism.level
    if (prism > 0) {
      effects.coinMult = effects.coinMult.mul(safePow(1.15, prism))
    }
    const thrift = state.runes.thrift.level
    if (thrift > 0) {
      effects.costMult = effects.costMult.mul(Decimal.max(0.1, D(0.98).pow(thrift)))
    }
    const si = state.runes.superiorIntellect.level
    if (si > 0) {
      effects.allMult = effects.allMult.mul(safePow(1.05, si))
      effects.quarkMult = effects.quarkMult.mul(D(1).add(D(0.1).mul(si)))
    }
    const ia = state.runes.infiniteAscent.level
    if (ia > 0) {
      effects.allMult = effects.allMult.mul(safePow(1.1, ia))
    }
    const antq = state.runes.antiquities?.level ?? 0
    if (antq > 0) {
      effects.offeringMult = effects.offeringMult.mul(D(1).add(D(0.15).mul(antq)))
      effects.obtainiumMult = effects.obtainiumMult.mul(D(1).add(D(0.15).mul(antq)))
      effects.cubeMult = effects.cubeMult.mul(D(1).add(D(0.1).mul(antq)))
    }
    // Rune Blessings & Spirits
    let totalBlessings = 0
    let totalSpirits = 0
    for (const v of Object.values(state.runeBlessings ?? {})) totalBlessings += v
    for (const v of Object.values(state.runeSpirits ?? {})) totalSpirits += v
    if (totalBlessings > 0) {
      effects.allMult = effects.allMult.mul(D(1).add(D(0.05).mul(totalBlessings)))
    }
    if (totalSpirits > 0) {
      effects.allMult = effects.allMult.mul(D(1).add(D(0.08).mul(totalSpirits)))
    }
  }

  // Talismans (scaled by Rarity)
  for (const def of TALISMANS) {
    const level = state.talismans[def.id] ?? 0
    if (level <= 0) continue
    const rarity = state.talismanRarity?.[def.id] ?? 1
    const rarityMult = 1 + (rarity - 1) * 0.25
    const effLevel = level * rarityMult
    switch (def.id) {
      case 'chronos':
        effects.allMult = effects.allMult.mul(D(1).add(D(0.1).mul(effLevel)))
        break
      case 'midas':
        effects.coinMult = effects.coinMult.mul(D(1).add(D(0.15).mul(effLevel)))
        break
      case 'metaphysics': {
        const factor = D(1).add(D(0.1).mul(effLevel))
        effects.diamondMult = effects.diamondMult.mul(factor)
        effects.mythosMult = effects.mythosMult.mul(factor)
        effects.particleMult = effects.particleMult.mul(factor)
        effects.obtainiumMult = effects.obtainiumMult.mul(factor)
        break
      }
      case 'polymath':
        effects.runeXpMult = effects.runeXpMult.mul(D(1).add(D(0.25).mul(effLevel)))
        effects.allMult = effects.allMult.mul(D(1).add(D(0.05).mul(effLevel)))
        break
      case 'mortuus':
        effects.antMult = effects.antMult.mul(D(1).add(D(0.25).mul(effLevel)))
        effects.cubeMult = effects.cubeMult.mul(D(1).add(D(0.08).mul(effLevel)))
        break
      case 'plastic':
        effects.allMult = effects.allMult.mul(D(1).add(D(0.12).mul(effLevel)))
        effects.obtainiumMult = effects.obtainiumMult.mul(D(1).add(D(0.1).mul(effLevel)))
        break
      case 'exemption':
        effects.quarkMult = effects.quarkMult.mul(D(1).add(D(0.08).mul(effLevel)))
        break
    }
  }

  // Researches
  for (const def of RESEARCHES) {
    const level = state.researches?.[def.id] ?? 0
    if (level <= 0 || def.effectKind === 'autoUnlock') continue
    const factor = def.effectKind === 'allMult' ? safePow(def.valuePerLevel, level) : D(1).add(D(def.valuePerLevel).mul(level))
    addFactor(effects, def.effectKind, factor)
  }

  // Shop upgrades
  for (const def of SHOP_UPGRADES) {
    const level = state.shopUpgrades?.[def.id] ?? 0
    if (level <= 0) continue
    addFactor(effects, def.effectKind, D(1).add(D(def.valuePerLevel).mul(level)))
  }

  // Active Potions
  if ((state.potions?.offeringSeconds ?? 0) > 0) {
    effects.offeringMult = effects.offeringMult.mul(2)
  }
  if ((state.potions?.obtainiumSeconds ?? 0) > 0) {
    effects.obtainiumMult = effects.obtainiumMult.mul(2)
  }

  // Platonic upgrades
  for (const def of PLATONIC_UPGRADES) {
    const level = state.platonicUpgrades?.[def.id] ?? 0
    if (level <= 0) continue
    const factor = def.effectKind === 'allMult' ? safePow(def.valuePerLevel, level) : D(1).add(D(def.valuePerLevel).mul(level))
    addFactor(effects, def.effectKind, factor)
  }

  // Octeract upgrades
  for (const def of OCTERACT_UPGRADES) {
    const level = state.octeractUpgrades?.[def.id] ?? 0
    if (level <= 0) continue
    const factor = def.effectKind === 'allMult' ? safePow(def.valuePerLevel, level) : D(1).add(D(def.valuePerLevel).mul(level))
    addFactor(effects, def.effectKind, factor)
  }

  // Multi-tier building generated resources passive boosts
  if (state.resources.crystals?.gt(0)) {
    effects.coinMult = effects.coinMult.mul(D(1).add(Decimal.log10(state.resources.crystals.add(1)).mul(0.5)))
  }
  if (state.resources.mythosShards?.gt(0)) {
    effects.allMult = effects.allMult.mul(D(1).add(Decimal.log10(state.resources.mythosShards.add(1)).mul(0.75)))
  }
  if (state.resources.atoms?.gt(0)) {
    effects.allMult = effects.allMult.mul(D(1).add(Decimal.log10(state.resources.atoms.add(1))))
    effects.obtainiumMult = effects.obtainiumMult.mul(D(1).add(Decimal.log10(state.resources.atoms.add(1)).mul(0.1)))
  }
  if (state.resources.constant?.gt(0)) {
    effects.cubeMult = effects.cubeMult.mul(D(1).add(Decimal.log10(state.resources.constant.add(1)).mul(0.25)))
  }
  if (state.resources.antCrumbs?.gt(0)) {
    effects.allMult = effects.allMult.mul(D(1).add(Decimal.log10(state.resources.antCrumbs.add(1)).mul(0.2)))
  }

  // Corruptions debuffs (mitigated by Exemption talisman)
  const exemptionReduction = Math.min(0.75, (state.talismans.exemption ?? 0) * 0.03)
  const corrScale = 1 - exemptionReduction
  const corr = state.corruptions
  if (corr) {
    if (corr.dilation > 0) {
      effects.allMult = effects.allMult.div(safePow(2, corr.dilation * corrScale))
    }
    if (corr.recession > 0) {
      effects.coinMult = effects.coinMult.div(safePow(3, corr.recession * corrScale))
    }
    if (corr.hyperchallenge > 0) {
      effects.costMult = effects.costMult.mul(D(1).add(D(0.2 * corrScale).mul(corr.hyperchallenge)))
    }
    if (corr.illiteracy > 0) {
      effects.obtainiumMult = effects.obtainiumMult.mul(Math.max(0.1, 1 - 0.06 * corr.illiteracy * corrScale))
    }
    if (corr.deflation > 0) {
      const f = Math.max(0.1, 1 - 0.06 * corr.deflation * corrScale)
      effects.diamondMult = effects.diamondMult.mul(f)
      effects.mythosMult = effects.mythosMult.mul(f)
    }
    if (corr.extinction > 0) {
      effects.antMult = effects.antMult.div(safePow(1.5, corr.extinction * corrScale))
    }
    if (corr.drought > 0) {
      effects.offeringMult = effects.offeringMult.mul(Math.max(0.1, 1 - 0.06 * corr.drought * corrScale))
    }
  }

  // Powder
  if (state.resources.powder.gt(0)) {
    effects.allMult = effects.allMult.mul(D(1).add(state.resources.powder.mul(0.01)))
  }

  // Challenge completion bonuses
  let totalCompletions = 0
  for (const count of Object.values(state.challengeCompletions)) totalCompletions += count
  if (totalCompletions > 0) {
    effects.allMult = effects.allMult.mul(D(1).add(D(0.05).mul(totalCompletions)))
  }
  let singCompletions = 0
  for (const count of Object.values(state.singularityChallengeCompletions)) singCompletions += count
  if (singCompletions > 0) {
    effects.allMult = effects.allMult.mul(safePow(1.25, singCompletions))
  }

  // Passive prestige multipliers
  if (state.resources.diamonds.gt(0)) {
    effects.allMult = effects.allMult.mul(safePow(1.1, state.resources.diamonds))
  }
  if (state.resources.mythos.gt(0)) {
    effects.allMult = effects.allMult.mul(safePow(2, state.resources.mythos))
  }
  if (state.resources.particles.gt(0)) {
    effects.allMult = effects.allMult.mul(safePow(3, state.resources.particles))
  }
  if (state.resources.obtainium.gt(0)) {
    effects.allMult = effects.allMult.mul(safePow(5, state.resources.obtainium))
  }
  if (state.resources.goldenQuarks.gt(0)) {
    effects.allMult = effects.allMult.mul(safePow(2, state.resources.goldenQuarks))
  }
  if (state.resources.quarks.gt(0)) {
    effects.allMult = effects.allMult.mul(safePow(1.01, state.resources.quarks))
  }
  if (state.counters.singularityCount > 0) {
    effects.allMult = effects.allMult.mul(safePow(2, state.counters.singularityCount))
  }

  // Final clamp on cost multiplier
  effects.costMult = Decimal.max(0.1, effects.costMult)
  return effects
}

// ---------------------------------------------------------------------------
// Accelerator / multiplier effects
// ---------------------------------------------------------------------------
export const getBoostEffect = (state: GameState, effects: EffectTotals): Decimal => {
  return D(1).add(D(ACCELERATOR_BOOST_DEF.effectPerLevel).mul(state.acceleratorBoosts).mul(effects.boostMult))
}

export const getAcceleratorEffect = (state: GameState, effects = getEffects(state)): Decimal => {
  const restrictions = getRestrictions(state)
  if (restrictions.disableAccelerators) return D(1)
  const effective = state.accelerators.mul(getBoostEffect(state, effects))
  if (effective.lte(0)) return D(1)
  return safePow(ACCELERATOR_DEF.effectPerLevel, effective).mul(effects.acceleratorMult)
}

export const getMultiplierEffect = (state: GameState, effects = getEffects(state)): Decimal => {
  const restrictions = getRestrictions(state)
  if (restrictions.disableMultipliers) return D(1)
  if (state.multipliers.lte(0)) return D(1)
  return safePow(MULTIPLIER_DEF.effectPerLevel, state.multipliers).mul(effects.multiplierMult)
}

export const getEffectiveBuildingCount = (state: GameState, id: CoinBuildingId): Decimal => {
  return D(state.buildings[id]).add(state.generatedBuildings[id])
}

export const getCoinProductionWithEffects = (state: GameState, effects: EffectTotals): Decimal => {
  const restrictions = getRestrictions(state)
  const workers = getEffectiveBuildingCount(state, 'workers')
  const base = workers.mul(COIN_BUILDINGS[0].baseProduction).mul(effects.buildingBaseMult)
  const accel = getAcceleratorEffect(state, effects)
  const mult = getMultiplierEffect(state, effects)
  const total = base
    .mul(accel)
    .mul(mult)
    .mul(effects.coinMult)
    .mul(effects.allMult)
    .mul(restrictions.productionMult)
  // Guard against NaN / negative
  return total.isFinite() && total.gt(0) ? total : D(0)
}

export const getCoinProductionPerSecond = (state: GameState): Decimal => {
  return getCoinProductionWithEffects(state, getEffects(state))
}

// ---------------------------------------------------------------------------
// Building costs & purchasing
// ---------------------------------------------------------------------------
export const getCostMultiplier = (state: GameState, effects = getEffects(state)): Decimal => {
  const restrictions = getRestrictions(state)
  return effects.costMult.mul(restrictions.costMult)
}

const buildingGrowth = (id: CoinBuildingId): Decimal => {
  const def = BUILDING_BY_ID[id]
  return D(1.15).pow(def.growth)
}

export const getBuildingBulkCost = (state: GameState, id: CoinBuildingId, count: number): Decimal => {
  if (count <= 0) return D(0)
  const def = BUILDING_BY_ID[id]
  const growth = buildingGrowth(id)
  const owned = state.buildings[id]
  const start = growth.pow(owned)
  const end = growth.pow(owned + count)
  const costMultiplier = getCostMultiplier(state)
  return D(def.baseCost)
    .mul(end.sub(start))
    .div(growth.sub(1))
    .mul(costMultiplier)
    .floor()
}

export const getBuildingNextCost = (state: GameState, id: CoinBuildingId): Decimal => {
  return getBuildingBulkCost(state, id, 1)
}

export const maxAffordableBuildings = (state: GameState, id: CoinBuildingId, budget: Decimal): number => {
  const def = BUILDING_BY_ID[id]
  const growth = buildingGrowth(id)
  const owned = state.buildings[id]
  const costMultiplier = getCostMultiplier(state)
  const scale = D(def.baseCost).mul(costMultiplier)
  if (scale.lte(0)) return 0
  const basePow = growth.pow(owned)
  const spendable = budget.div(scale).mul(growth.sub(1))
  const rhs = basePow.add(spendable)
  if (rhs.lte(basePow)) return 0
  const count = rhs.ln().div(growth.ln()).sub(owned).floor().toNumber()
  if (!Number.isFinite(count) || count <= 0) return 0
  return Math.min(count, 100_000)
}

// Accelerators / multipliers / boosts
export interface AcceleratorCostInfo {
  growth: Decimal
  baseCost: number
  owned: Decimal
}

export const getAcceleratorCostInfo = (state: GameState): AcceleratorCostInfo => ({
  growth: D(1.15).pow(ACCELERATOR_DEF.growth),
  baseCost: ACCELERATOR_DEF.baseCost,
  owned: state.accelerators,
})

export const getMultiplierCostInfo = (state: GameState): AcceleratorCostInfo => ({
  growth: D(1.15).pow(MULTIPLIER_DEF.growth),
  baseCost: MULTIPLIER_DEF.baseCost,
  owned: state.multipliers,
})

export const getBoostCost = (state: GameState): Decimal => {
  const growth = D(1.15).pow(ACCELERATOR_BOOST_DEF.growth)
  return D(ACCELERATOR_BOOST_DEF.baseCost)
    .mul(growth.pow(state.acceleratorBoosts))
    .mul(getCostMultiplier(state))
    .floor()
}

export const getBoostBulkCost = (state: GameState, count: number): Decimal => {
  if (count <= 0) return D(0)
  const growth = D(1.15).pow(ACCELERATOR_BOOST_DEF.growth)
  const start = growth.pow(state.acceleratorBoosts)
  const end = growth.pow(state.acceleratorBoosts + count)
  return D(ACCELERATOR_BOOST_DEF.baseCost)
    .mul(end.sub(start))
    .div(growth.sub(1))
    .mul(getCostMultiplier(state))
    .floor()
}

export const maxAffordableBoosts = (state: GameState): number => {
  const budget = state.resources.diamonds
  const growth = D(1.15).pow(ACCELERATOR_BOOST_DEF.growth)
  const scale = D(ACCELERATOR_BOOST_DEF.baseCost).mul(getCostMultiplier(state))
  const basePow = growth.pow(state.acceleratorBoosts)
  const rhs = basePow.add(budget.div(scale).mul(growth.sub(1)))
  if (rhs.lte(basePow)) return 0
  const count = rhs.ln().div(growth.ln()).sub(state.acceleratorBoosts).floor().toNumber()
  if (!Number.isFinite(count) || count <= 0) return 0
  return Math.min(count, 1000)
}

export const getAccelMultBulkCost = (
  state: GameState,
  kind: 'accelerator' | 'multiplier',
  count: number,
): Decimal => {
  if (count <= 0) return D(0)
  const info = kind === 'accelerator' ? getAcceleratorCostInfo(state) : getMultiplierCostInfo(state)
  const start = info.growth.pow(info.owned)
  const end = info.growth.pow(info.owned.add(count))
  return D(info.baseCost)
    .mul(end.sub(start))
    .div(info.growth.sub(1))
    .mul(getCostMultiplier(state))
    .floor()
}

export const maxAffordableAccelMult = (
  state: GameState,
  kind: 'accelerator' | 'multiplier',
  budget: Decimal,
): number => {
  const info = kind === 'accelerator' ? getAcceleratorCostInfo(state) : getMultiplierCostInfo(state)
  const costMultiplier = getCostMultiplier(state)
  const scale = D(info.baseCost).mul(costMultiplier)
  if (scale.lte(0)) return 0
  const basePow = info.growth.pow(info.owned)
  const spendable = budget.div(scale).mul(info.growth.sub(1))
  const rhs = basePow.add(spendable)
  if (rhs.lte(basePow)) return 0
  const count = rhs.ln().div(info.growth.ln()).sub(info.owned).floor().toNumber()
  if (!Number.isFinite(count) || count <= 0) return 0
  return Math.min(count, 100_000)
}

// ---------------------------------------------------------------------------
// Upgrade / scaling upgrade costs
// ---------------------------------------------------------------------------
export const getScalingCost = (baseCost: number, growth: number, level: number): Decimal => {
  return D(baseCost).mul(D(growth).pow(level)).floor()
}

export const getTalismanCost = (state: GameState, id: TalismanId): { offerings: Decimal; obtainium: Decimal } => {
  const def = TALISMAN_BY_ID[id]
  const level = state.talismans[id]
  return {
    offerings: D(def.baseOfferingCost).mul(D(def.offeringCostGrowth).pow(level)).floor(),
    obtainium: D(def.baseObtainiumCost).mul(D(def.obtainiumCostGrowth).pow(level)).floor(),
  }
}

export const getRuneLevelCost = (level: number): Decimal => {
  return D(RUNE_LEVEL_COST_BASE).mul(D(RUNE_LEVEL_COST_GROWTH).pow(level)).floor()
}

export const getRuneResetXp = (state: GameState, coins: Decimal, multiplier: number): Decimal => {
  const effects = getEffects(state)
  const log = coins.add(1).log(10)
  if (!log.isFinite() || log.lte(0)) return D(0)
  return log.mul(5).mul(multiplier).mul(effects.runeXpMult).floor()
}

export const getAntProducerBulkCost = (state: GameState, id: AntProducerId, count: number): Decimal => {
  if (count <= 0) return D(0)
  const def = ANT_PRODUCER_BY_ID[id]
  const growth = D(def.costIncrease)
  const owned = state.antProducers[id]
  const start = growth.pow(owned)
  const end = growth.pow(owned + count)
  return D(def.baseCost).mul(end.sub(start)).div(growth.sub(1)).floor()
}

export const getAntProducerNextCost = (state: GameState, id: AntProducerId): Decimal => {
  const def = ANT_PRODUCER_BY_ID[id]
  return D(def.baseCost).mul(D(def.costIncrease).pow(state.antProducers[id])).floor()
}

export const maxAffordableAntProducers = (state: GameState, id: AntProducerId, budget: Decimal): number => {
  const def = ANT_PRODUCER_BY_ID[id]
  const growth = D(def.costIncrease)
  const owned = state.antProducers[id]
  const scale = D(def.baseCost)
  const basePow = growth.pow(owned)
  const rhs = basePow.add(budget.div(scale).mul(growth.sub(1)))
  if (rhs.lte(basePow)) return 0
  const count = rhs.ln().div(growth.ln()).sub(owned).floor().toNumber()
  if (!Number.isFinite(count) || count <= 0) return 0
  return Math.min(count, 100_000)
}

// Ant production
export const getAntProductionPerSecond = (state: GameState): Decimal => {
  const effects = getEffects(state)
  const workers = D(state.antProducers.workers).add(state.generatedAntProducers.workers)
  const base = workers.mul(ANT_PRODUCER_BY_ID.workers.baseProduction).mul(ANT_GENERATION_FACTOR)
  return base.mul(effects.antMult)
}

export const getAntSacrificeRewards = (
  state: GameState,
): { offerings: Decimal; wowCubes: Decimal } | null => {
  const ants = state.resources.ants
  if (ants.lt(ANT_SACRIFICE_MIN)) return null
  const effects = getEffects(state)
  const root = ants.pow(0.5)
  const sacrificeMult = effects.antSacrificeMult
  return {
    offerings: root.mul(5).mul(effects.offeringMult).mul(sacrificeMult).floor(),
    wowCubes: root.div(10).mul(effects.cubeMult).mul(sacrificeMult).floor(),
  }
}

// ---------------------------------------------------------------------------
// Challenge helpers
// ---------------------------------------------------------------------------
export const getChallengeMaxCompletions = (state: GameState): number => {
  const effects = getEffects(state)
  return MAX_CHALLENGE_COMPLETIONS_BASE + effects.challengeCap
}

export const isChallengeUnlocked = (state: GameState, id: number): boolean => {
  if (id <= 1) return true
  return (state.challengeCompletions[id - 1] ?? 0) >= 1
}

export const getChallengeGoal = (state: GameState, id: number): Decimal => {
  const def = CHALLENGE_BY_ID[id]
  const completions = state.challengeCompletions[id] ?? 0
  const exponent = def.goalExponent + completions * def.goalGrowth
  return D(10).pow(exponent)
}

export const getSingularityChallengeGoal = (state: GameState, id: string): Decimal => {
  const def = SINGULARITY_CHALLENGE_BY_ID[id]
  const completions = state.singularityChallengeCompletions[id] ?? 0
  const exponent = def.goalExponent + completions * def.goalGrowth
  return D(10).pow(exponent)
}

// ---------------------------------------------------------------------------
// Reset gains & requirements
// ---------------------------------------------------------------------------
export const getPrestigeGain = (state: GameState): Decimal => {
  const effects = getEffects(state)
  const base = state.counters.coinsThisPrestige.div(1e12)
  if (base.lt(1)) return D(0)
  const c5 = state.challengeCompletions[5] ?? 0
  const gain = base.pow(0.5 + 0.01 * c5).floor().mul(effects.diamondMult).floor()
  let out = gain
  if (state.activeChallenge !== null) {
    const def = CHALLENGE_BY_ID[state.activeChallenge]
    if (def && def.id === 5) out = out.floor().div(2).floor()
  }
  return out
}

export const canPrestige = (state: GameState): boolean => {
  if (state.activeChallenge !== null) return false
  if (state.activeSingularityChallenge) return false
  return state.counters.coinsThisPrestige.gte(1e12) && getPrestigeGain(state).gte(1)
}

export const getTranscensionGain = (state: GameState): Decimal => {
  const effects = getEffects(state)
  const base = state.counters.coinsThisTranscension.div(1e100)
  if (base.lt(1)) return D(0)
  const bonus = D(1).add(D(0.01).mul(state.counters.transcensionCount))
  return base.pow(0.03).floor().mul(bonus).mul(effects.mythosMult).floor()
}

export const canTranscend = (state: GameState): boolean => {
  if (state.activeChallenge !== null) return false
  if (state.activeSingularityChallenge) return false
  return state.counters.coinsThisTranscension.gte(1e100) && getTranscensionGain(state).gte(1)
}

export const getReincarnationGain = (state: GameState): Decimal => {
  const effects = getEffects(state)
  const base = state.counters.coinsThisReincarnation.div(1e300)
  if (base.lt(1)) return D(0)
  return base.pow(0.01).floor().mul(effects.particleMult).floor()
}

export const canReincarnate = (state: GameState): boolean => {
  if (state.activeChallenge !== null) return false
  if (state.activeSingularityChallenge) return false
  return state.counters.coinsThisReincarnation.gte(1e300) && getReincarnationGain(state).gte(1)
}

export interface AscensionRewards {
  obtainium: Decimal
  offerings: Decimal
  wowCubes: Decimal
  ambrosia: Decimal
  redAmbrosia: Decimal
}

export const getAscensionRewards = (state: GameState): AscensionRewards => {
  const effects = getEffects(state)
  const zero: AscensionRewards = {
    obtainium: D(0),
    offerings: D(0),
    wowCubes: D(0),
    ambrosia: D(0),
    redAmbrosia: D(0),
  }
  if ((state.challengeCompletions[10] ?? 0) < 1) return zero
  const base = state.counters.coinsThisAscension.div(1e100)
  if (base.lt(1)) return zero
  const obtainium = base.pow(0.05).floor().mul(effects.obtainiumMult).floor()
  if (obtainium.lt(1)) return zero
  return {
    obtainium,
    offerings: obtainium.mul(10).mul(effects.offeringMult).floor(),
    wowCubes: D(10).add(D(10).mul(state.counters.ascensionCount)).add(obtainium.pow(0.5)).floor(),
    ambrosia: D(5).add(state.counters.ascensionCount),
    redAmbrosia: D(1),
  }
}

export const canAscend = (state: GameState): boolean => {
  if (state.activeChallenge !== null) return false
  if (state.activeSingularityChallenge) return false
  if ((state.challengeCompletions[10] ?? 0) < 1) return false
  return getAscensionRewards(state).obtainium.gte(1)
}

export const SINGULARITY_REQUIREMENT = 100

export interface SingularityRewards {
  points: Decimal
  blueAmbrosia: Decimal
  hepteracts: Decimal
  wowCubes: Decimal
  goldenQuarks: Decimal
}

export const getSingularityRewards = (state: GameState): SingularityRewards => {
  const effects = getEffects(state)
  const zero: SingularityRewards = {
    points: D(0),
    blueAmbrosia: D(0),
    hepteracts: D(0),
    wowCubes: D(0),
    goldenQuarks: D(0),
  }
  if (state.counters.ascensionCount < 1) return zero
  if (state.resources.obtainium.lt(SINGULARITY_REQUIREMENT)) return zero
  const points = D(1).add(state.resources.obtainium.div(SINGULARITY_REQUIREMENT).log(10).floor())
  const count = state.counters.singularityCount
  return {
    points: Decimal.max(1, points).floor(),
    blueAmbrosia: D(1).add(count),
    hepteracts: D(10).add(D(5).mul(count)),
    wowCubes: D(50).mul(1 + count),
    goldenQuarks: D(1).add(effects.goldenQuarksPerReset),
  }
}

export const canSingularityReset = (state: GameState): boolean => {
  if (state.activeChallenge !== null) return false
  if (state.activeSingularityChallenge) return false
  if (state.counters.ascensionCount < 1) return false
  return state.resources.obtainium.gte(SINGULARITY_REQUIREMENT)
}

// ---------------------------------------------------------------------------
// Starting coins after resets
// ---------------------------------------------------------------------------
export const getStartingCoins = (state: GameState): Decimal => {
  const effects = getEffects(state)
  return D(100).mul(D(10).pow(effects.startCoinsLog10)).floor()
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------
export interface AchievementView {
  id: string
  name: string
  description: string
  unlocked: boolean
}

export const getAchievements = (state: GameState): AchievementView[] => {
  const totalBuildings = COIN_BUILDINGS.reduce((sum, b) => sum + state.buildings[b.id], 0)
  const totalChallenges = Object.values(state.challengeCompletions).reduce((a, b) => a + b, 0)
  const totalUpgrades = Object.values(state.upgrades).reduce((a, b) => a + b, 0)
  return [
    { id: 'firstBuilding', name: 'First Hired', description: 'Buy your first building.', unlocked: totalBuildings >= 1 },
    { id: 'tenBuildings', name: 'Construction Crew', description: 'Own 10 buildings.', unlocked: totalBuildings >= 10 },
    { id: 'rich', name: 'Getting Rich', description: 'Reach 1e6 coins.', unlocked: state.counters.coinsTotal.gte(1e6) },
    { id: 'tycoon', name: 'Tycoon', description: 'Reach 1e12 coins.', unlocked: state.counters.coinsTotal.gte(1e12) },
    { id: 'firstPrestige', name: 'Prestige!', description: 'Prestige for the first time.', unlocked: state.counters.prestigeCount >= 1 },
    { id: 'firstTranscend', name: 'Transcended', description: 'Transcend for the first time.', unlocked: state.counters.transcensionCount >= 1 },
    { id: 'firstReincarnation', name: 'Reborn', description: 'Reincarnate for the first time.', unlocked: state.counters.reincarnationCount >= 1 },
    { id: 'firstAscension', name: 'Ascended', description: 'Ascend for the first time.', unlocked: state.counters.ascensionCount >= 1 },
    { id: 'firstSingularity', name: 'Singular', description: 'Perform a Singularity reset.', unlocked: state.counters.singularityCount >= 1 },
    { id: 'firstChallenge', name: 'Challenger', description: 'Complete a challenge.', unlocked: totalChallenges >= 1 },
    { id: 'challengeMaster', name: 'Challenge Master', description: 'Complete 25 challenge runs.', unlocked: totalChallenges >= 25 },
    { id: 'upgradeCollector', name: 'Upgrade Collector', description: 'Buy 10 upgrades.', unlocked: totalUpgrades >= 10 },
    { id: 'antFarmer', name: 'Ant Farmer', description: 'Sacrifice ants once.', unlocked: state.antSacrificeCount >= 1 },
    { id: 'cubeOpener', name: 'Cube Opener', description: 'Open your first cubes.', unlocked: state.resources.tesseracts.gt(0) || state.resources.hypercubes.gt(0) || state.resources.platonicCubes.gt(0) },
  ]
}

// ---------------------------------------------------------------------------
// Unlock checks for UI convenience
// ---------------------------------------------------------------------------
export const isRuneUnlocked = (state: GameState): boolean => {
  return state.counters.prestigeCount >= 1
}

export const isTalismanUnlocked = (state: GameState): boolean => {
  return state.counters.ascensionCount >= 1 || state.resources.obtainium.gt(0)
}

export const getSingularityPassiveMult = (state: GameState): Decimal => {
  return safePow(2, state.counters.singularityCount)
}

export const isCubeUnlocked = (state: GameState): boolean => {
  return state.resources.wowCubes.gt(0) || state.counters.ascensionCount >= 1 || (state.challengeCompletions[1] ?? 0) >= 1
}

export const isHepteractUnlocked = (state: GameState): boolean => {
  return state.resources.hepteracts.gt(0) || state.counters.ascensionCount >= 1
}

export const isSingularityUnlocked = (state: GameState): boolean => {
  return state.counters.ascensionCount >= 1
}

export const isAmbrosiaUnlocked = (state: GameState): boolean => {
  return state.resources.ambrosia.gt(0) || state.counters.ascensionCount >= 1
}

export const isQuarksUnlocked = (state: GameState): boolean => {
  return state.resources.quarks.gt(0) || Object.values(state.challengeCompletions).some((c) => c > 0)
}

export { RUNE_BY_ID }

// Helper for UI display of purchase amounts
export const resolvePurchaseCount = (
  buyAmount: 1 | 10 | 100 | 'max',
  maxAffordable: number,
): number => {
  if (buyAmount === 'max') return Math.max(0, maxAffordable)
  return Math.min(buyAmount, Math.max(0, maxAffordable))
}

// ---------------------------------------------------------------------------
// Multi-tier building costs
// ---------------------------------------------------------------------------
export const getTierBuildingCost = (def: TierBuildingDef, owned: number): Decimal => {
  return D(def.baseCost).mul(D(def.growth).pow(owned)).floor()
}

// ---------------------------------------------------------------------------
// Research, Shop, Platonic, Octeract costs
// ---------------------------------------------------------------------------
export const getResearchCost = (baseCost: number, costGrowth: number, level: number): Decimal => {
  return D(baseCost).mul(D(costGrowth).pow(level)).floor()
}

export const getScaledCost = (baseCost: number, costGrowth: number, level: number): Decimal => {
  return D(baseCost).mul(D(costGrowth).pow(level)).floor()
}

// ---------------------------------------------------------------------------
// Corruption score multiplier
// ---------------------------------------------------------------------------
export const getCorruptionScoreMultiplier = (state: GameState): Decimal => {
  let mult = D(1)
  for (const def of CORRUPTIONS) {
    const level = state.corruptions?.[def.id] ?? 0
    if (level > 0) {
      mult = mult.mul(D(1).add(D(def.scoreMultPerLevel).mul(level)))
    }
  }
  return mult
}

export const getNextCorruptionScoreMultiplier = (state: GameState): Decimal => {
  let mult = D(1)
  for (const def of CORRUPTIONS) {
    const level = state.nextCorruptions?.[def.id] ?? 0
    if (level > 0) {
      mult = mult.mul(D(1).add(D(def.scoreMultPerLevel).mul(level)))
    }
  }
  return mult
}

// ---------------------------------------------------------------------------
// Ant ELO
// ---------------------------------------------------------------------------
export const getAntElo = (state: GameState): number => {
  let totalUpgrades = 0
  for (const v of Object.values(state.antUpgrades ?? {})) totalUpgrades += v
  const crumbLog = state.resources.antCrumbs?.gt(1) ? Decimal.log10(state.resources.antCrumbs).toNumber() : 0
  const antLog = state.resources.ants.gt(1) ? Decimal.log10(state.resources.ants).toNumber() : 0
  return Math.floor(totalUpgrades * 10 + crumbLog * 5 + antLog * 3 + state.antSacrificeCount * 2)
}
