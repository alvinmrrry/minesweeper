import type {
  AntProducerId,
  CoinBuildingId,
  CorruptionId,
  DiamondBuildingId,
  MythosBuildingId,
  ParticleBuildingId,
  RuneId,
  TalismanId,
  TesseractBuildingId,
  UpgradeCurrency,
} from './types'

export const GAME_VERSION = '2.5.0'
export const SAVE_VERSION = 3

// ---------------------------------------------------------------------------
// Coin buildings (official Synergism names / base values)
// ---------------------------------------------------------------------------
export interface BuildingDef {
  id: CoinBuildingId
  name: string
  icon: string
  description: string
  baseCost: number
  growth: number
  baseProduction: number
}

export const COIN_BUILDINGS: readonly BuildingDef[] = [
  {
    id: 'workers',
    name: 'Workers',
    icon: '👷',
    description: 'Tier I coin producer. Each Worker produces coins every second.',
    baseCost: 100,
    growth: 1,
    baseProduction: 2,
  },
  {
    id: 'investments',
    name: 'Investments',
    icon: '💹',
    description: 'Tier II producer. Generates Workers over time.',
    baseCost: 1_000,
    growth: 2,
    baseProduction: 2.5,
  },
  {
    id: 'printers',
    name: 'Printers',
    icon: '🖨️',
    description: 'Tier III producer. Generates Investments over time.',
    baseCost: 20_000,
    growth: 3,
    baseProduction: 25,
  },
  {
    id: 'coinMints',
    name: 'Coin Mints',
    icon: '🏭',
    description: 'Tier IV producer. Generates Printers over time.',
    baseCost: 400_000,
    growth: 4,
    baseProduction: 250,
  },
  {
    id: 'alchemies',
    name: 'Alchemies',
    icon: '⚗️',
    description: 'Tier V producer. Generates Coin Mints over time.',
    baseCost: 8_000_000,
    growth: 5,
    baseProduction: 2_500,
  },
]

export const BUILDING_BY_ID: Record<CoinBuildingId, BuildingDef> = Object.fromEntries(
  COIN_BUILDINGS.map((b) => [b.id, b]),
) as Record<CoinBuildingId, BuildingDef>

// Higher tiers generate the tier below at baseProduction * BUILDING_GENERATION_FACTOR per second.
export const BUILDING_GENERATION_FACTOR = 4

export const ACCELERATOR_DEF = {
  name: 'Accelerator',
  icon: '⚡',
  description: 'Each Accelerator multiplies coin production by 1.02x (multiplicative).',
  baseCost: 500,
  growth: 4,
  effectPerLevel: 1.02,
}

export const MULTIPLIER_DEF = {
  name: 'Multiplier',
  icon: '✖️',
  description: 'Each Multiplier multiplies coin production by 1.05x (multiplicative).',
  baseCost: 10_000,
  growth: 10,
  effectPerLevel: 1.05,
}

export const ACCELERATOR_BOOST_DEF = {
  name: 'Accelerator Boost',
  icon: '🚀',
  description: 'Bought with Diamonds. Multiplies the effective amount of Accelerators by +10% per Boost.',
  baseCost: 1_000,
  growth: 9.5,
  effectPerLevel: 0.1,
}

// ---------------------------------------------------------------------------
// Upgrades
// ---------------------------------------------------------------------------
export type UpgradeEffectKind =
  | 'coinMult'
  | 'allMult'
  | 'acceleratorMult'
  | 'multiplierMult'
  | 'buildingBaseMult'
  | 'diamondMult'
  | 'mythosMult'
  | 'particleMult'
  | 'obtainiumMult'
  | 'offeringMult'
  | 'quarkMult'
  | 'cubeMult'
  | 'costReduction'
  | 'runeXpMult'

export interface UpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  currency: UpgradeCurrency
  cost: number
  effectKind: UpgradeEffectKind
  value: number
  /** Minimum reset count required before it can be purchased */
  requires?: { key: 'prestigeCount' | 'transcensionCount' | 'reincarnationCount' | 'ascensionCount'; amount: number }
}

export const UPGRADES: readonly UpgradeDef[] = [
  // Coin upgrades
  { id: 'coin1', name: 'Worker Efficiency', icon: '💪', description: 'Coin production x1.5', currency: 'coins', cost: 1e6, effectKind: 'coinMult', value: 1.5 },
  { id: 'coin2', name: 'Investment Strategy', icon: '📈', description: 'Coin production x1.5', currency: 'coins', cost: 1e7, effectKind: 'coinMult', value: 1.5 },
  { id: 'coin3', name: 'Printer Ink', icon: '🖋️', description: 'Coin production x2', currency: 'coins', cost: 1e8, effectKind: 'coinMult', value: 2 },
  { id: 'coin4', name: 'Mint Condition', icon: '🪙', description: 'Coin production x2', currency: 'coins', cost: 1e10, effectKind: 'coinMult', value: 2 },
  { id: 'coin5', name: 'Alchemical Gold', icon: '🧪', description: 'Coin production x2.5', currency: 'coins', cost: 1e12, effectKind: 'coinMult', value: 2.5 },
  { id: 'coin6', name: 'Accelerated Startup', icon: '⚡', description: 'Accelerator effect x1.25', currency: 'coins', cost: 1e20, effectKind: 'acceleratorMult', value: 1.25 },
  { id: 'coin7', name: 'Multiplicative Insight', icon: '🧠', description: 'Multiplier effect x1.25', currency: 'coins', cost: 1e25, effectKind: 'multiplierMult', value: 1.25 },
  { id: 'coin8', name: 'Prismatic Economy', icon: '🔷', description: 'Coin production x4', currency: 'coins', cost: 1e35, effectKind: 'coinMult', value: 4 },
  { id: 'coin9', name: 'Transcendent Wealth', icon: '💎', description: 'Coin production x5', currency: 'coins', cost: 1e50, effectKind: 'coinMult', value: 5 },
  { id: 'coin10', name: 'Cosmic Expansion', icon: '🌌', description: 'All production x2', currency: 'coins', cost: 1e75, effectKind: 'allMult', value: 2 },
  { id: 'coin11', name: 'Eternal Abundance', icon: '🌠', description: 'All production x3', currency: 'coins', cost: 1e100, effectKind: 'allMult', value: 3 },
  { id: 'coin12', name: 'Infinite Minting', icon: '♾️', description: 'All production x5', currency: 'coins', cost: 1e200, effectKind: 'allMult', value: 5 },

  // Diamond upgrades
  { id: 'dia1', name: 'Diamond Polishing', icon: '💠', description: 'Coin production x2', currency: 'diamonds', cost: 5, effectKind: 'coinMult', value: 2 },
  { id: 'dia2', name: 'Crystal Focus', icon: '🔮', description: 'Accelerator effect x1.25', currency: 'diamonds', cost: 15, effectKind: 'acceleratorMult', value: 1.25 },
  { id: 'dia3', name: "Fortune's Favor", icon: '🍀', description: 'Coin production x2.5', currency: 'diamonds', cost: 25, effectKind: 'coinMult', value: 2.5 },
  { id: 'dia4', name: 'Diamond Edge', icon: '⚔️', description: 'Multiplier effect x1.25', currency: 'diamonds', cost: 40, effectKind: 'multiplierMult', value: 1.25 },
  { id: 'dia5', name: 'Deep Cuts', icon: '⛏️', description: 'Coin production x3', currency: 'diamonds', cost: 60, effectKind: 'coinMult', value: 3 },
  { id: 'dia6', name: 'Prestige Mastery', icon: '🏆', description: 'Diamond gain x1.25', currency: 'diamonds', cost: 100, effectKind: 'diamondMult', value: 1.25 },
  { id: 'dia7', name: 'Diamond Era', icon: '👑', description: 'All production x2', currency: 'diamonds', cost: 150, effectKind: 'allMult', value: 2 },

  // Mythos upgrades
  { id: 'myth1', name: 'Mythic Power', icon: '⭐', description: 'All production x2', currency: 'mythos', cost: 5, effectKind: 'allMult', value: 2, requires: { key: 'transcensionCount', amount: 1 } },
  { id: 'myth2', name: 'Ancient Wisdom', icon: '📜', description: 'All production x2', currency: 'mythos', cost: 15, effectKind: 'allMult', value: 2, requires: { key: 'transcensionCount', amount: 1 } },
  { id: 'myth3', name: "Titan's Grip", icon: '🏔️', description: 'Building base production x1.5', currency: 'mythos', cost: 25, effectKind: 'buildingBaseMult', value: 1.5, requires: { key: 'transcensionCount', amount: 1 } },
  { id: 'myth4', name: 'Mythos Ascendant', icon: '🌟', description: 'All production x3', currency: 'mythos', cost: 40, effectKind: 'allMult', value: 3, requires: { key: 'transcensionCount', amount: 1 } },
  { id: 'myth5', name: 'Legendary Fortune', icon: '🍾', description: 'Mythos gain x1.25', currency: 'mythos', cost: 75, effectKind: 'mythosMult', value: 1.25, requires: { key: 'transcensionCount', amount: 1 } },

  // Particle upgrades
  { id: 'part1', name: 'Particle Surge', icon: '⚛️', description: 'All production x3', currency: 'particles', cost: 5, effectKind: 'allMult', value: 3, requires: { key: 'reincarnationCount', amount: 1 } },
  { id: 'part2', name: 'Cosmic Resonance', icon: '🌐', description: 'All production x3', currency: 'particles', cost: 15, effectKind: 'allMult', value: 3, requires: { key: 'reincarnationCount', amount: 1 } },
  { id: 'part3', name: 'Matter Mastery', icon: '🧱', description: 'Coin production x5', currency: 'particles', cost: 25, effectKind: 'coinMult', value: 5, requires: { key: 'reincarnationCount', amount: 1 } },
  { id: 'part4', name: 'Eternal Rebirth', icon: '♻️', description: 'All production x5', currency: 'particles', cost: 40, effectKind: 'allMult', value: 5, requires: { key: 'reincarnationCount', amount: 1 } },
  { id: 'part5', name: 'Particle Mastery', icon: '🔬', description: 'Particle gain x1.25', currency: 'particles', cost: 75, effectKind: 'particleMult', value: 1.25, requires: { key: 'reincarnationCount', amount: 1 } },

  // Obtainium upgrades
  { id: 'asc1', name: 'Celestial Forge', icon: '🔨', description: 'All production x5', currency: 'obtainium', cost: 10, effectKind: 'allMult', value: 5, requires: { key: 'ascensionCount', amount: 1 } },
  { id: 'asc2', name: 'Ascendant Glory', icon: '🏅', description: 'All production x10', currency: 'obtainium', cost: 25, effectKind: 'allMult', value: 10, requires: { key: 'ascensionCount', amount: 1 } },
  { id: 'asc3', name: 'Void Mastery', icon: '🕳️', description: 'All production x10', currency: 'obtainium', cost: 50, effectKind: 'allMult', value: 10, requires: { key: 'ascensionCount', amount: 1 } },
  { id: 'asc4', name: 'Offering Overflow', icon: '🎁', description: 'Offerings gain x1.5', currency: 'obtainium', cost: 100, effectKind: 'offeringMult', value: 1.5, requires: { key: 'ascensionCount', amount: 1 } },
  { id: 'asc5', name: 'Obtainium Ascendant', icon: '💫', description: 'Obtainium gain x1.5', currency: 'obtainium', cost: 150, effectKind: 'obtainiumMult', value: 1.5, requires: { key: 'ascensionCount', amount: 1 } },
]

export const UPGRADE_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(
  UPGRADES.map((u) => [u.id, u]),
)

// ---------------------------------------------------------------------------
// Challenges
// ---------------------------------------------------------------------------
export interface ChallengeRestriction {
  productionMult: number
  costMult?: number
  disableAccelerators?: boolean
  disableMultipliers?: boolean
  disableUpgrades?: boolean
  disableRunes?: boolean
  antMult?: number
}

export interface ChallengeDef {
  id: number
  name: string
  flavor: string
  description: string
  goalExponent: number
  goalGrowth: number
  restriction: ChallengeRestriction
  quarkReward: number
  cubeReward: number
}

export const CHALLENGES: readonly ChallengeDef[] = [
  {
    id: 1,
    name: 'No Multipliers Challenge',
    flavor: 'Multipliers make the game a little too fast. Let\'s take them out!',
    description: 'Your Multipliers have no effect.',
    goalExponent: 8,
    goalGrowth: 3,
    restriction: { productionMult: 1, disableMultipliers: true },
    quarkReward: 10,
    cubeReward: 25,
  },
  {
    id: 2,
    name: 'No Accelerators Challenge',
    flavor: 'Who needs accelerators? They do basically nothing now.',
    description: 'Your Accelerators have no effect.',
    goalExponent: 10,
    goalGrowth: 3,
    restriction: { productionMult: 1, disableAccelerators: true },
    quarkReward: 15,
    cubeReward: 30,
  },
  {
    id: 3,
    name: 'No Shards Challenge',
    flavor: 'Alright, now you\'re thinking, how else can I make the game harder?',
    description: 'Building costs are doubled.',
    goalExponent: 12,
    goalGrowth: 3,
    restriction: { productionMult: 1, costMult: 2 },
    quarkReward: 20,
    cubeReward: 35,
  },
  {
    id: 4,
    name: 'Cost+ Challenge',
    flavor: 'You\'re getting rich now, but inflation hasn\'t happened yet? I don\'t think so!',
    description: 'Building costs are multiplied by 5.',
    goalExponent: 14,
    goalGrowth: 3,
    restriction: { productionMult: 1, costMult: 5 },
    quarkReward: 25,
    cubeReward: 40,
  },
  {
    id: 5,
    name: 'Reduced Diamonds Challenge',
    flavor: 'You ever wonder how you get so many diamonds?',
    description: 'Coin production is halved and Diamond gain is reduced.',
    goalExponent: 16,
    goalGrowth: 3,
    restriction: { productionMult: 0.5, disableAccelerators: true },
    quarkReward: 30,
    cubeReward: 45,
  },
  {
    id: 6,
    name: 'Higher Tax Challenge',
    flavor: 'The tax man caught wind that you reincarnated recently...',
    description: 'Coin production is halved.',
    goalExponent: 18,
    goalGrowth: 3,
    restriction: { productionMult: 0.5 },
    quarkReward: 40,
    cubeReward: 50,
  },
  {
    id: 7,
    name: 'No Multipliers/Accelerators Challenge',
    flavor: 'You\'re really going to hate this one.',
    description: 'Both Multipliers and Accelerators have no effect.',
    goalExponent: 20,
    goalGrowth: 3,
    restriction: { productionMult: 1, disableMultipliers: true, disableAccelerators: true },
    quarkReward: 50,
    cubeReward: 60,
  },
  {
    id: 8,
    name: 'Cost++ Challenge',
    flavor: 'You thought you could outgrow inflation by Reincarnating?',
    description: 'Building costs are multiplied by 10.',
    goalExponent: 22,
    goalGrowth: 3,
    restriction: { productionMult: 1, costMult: 10 },
    quarkReward: 60,
    cubeReward: 70,
  },
  {
    id: 9,
    name: 'No Runes Challenge',
    flavor: 'Bet you won\'t even notice Prism Rune\'s disappearance.',
    description: 'Rune effects are disabled.',
    goalExponent: 24,
    goalGrowth: 3,
    restriction: { productionMult: 1, disableRunes: true },
    quarkReward: 75,
    cubeReward: 85,
  },
  {
    id: 10,
    name: 'Sadistic Challenge I',
    flavor: 'I\'m sorry for what I\'ve unleashed onto the world.',
    description: 'Coin production is quartered and costs are multiplied by 5. Completing this unlocks Ascension.',
    goalExponent: 26,
    goalGrowth: 3,
    restriction: { productionMult: 0.25, costMult: 5 },
    quarkReward: 100,
    cubeReward: 100,
  },
  {
    id: 11,
    name: 'Reduced Ants Challenge',
    flavor: 'The great Ant War of \'21 wiped off all of the skilled ants.',
    description: 'Ant production is halved and coin production is reduced.',
    goalExponent: 28,
    goalGrowth: 3,
    restriction: { productionMult: 0.75, antMult: 0.5 },
    quarkReward: 120,
    cubeReward: 120,
  },
  {
    id: 12,
    name: 'No Reincarnation Challenge',
    flavor: 'For some reason, you just can\'t do it.',
    description: 'Coin production is halved and reset gains are reduced.',
    goalExponent: 30,
    goalGrowth: 3,
    restriction: { productionMult: 0.5 },
    quarkReward: 150,
    cubeReward: 150,
  },
  {
    id: 13,
    name: 'Tax+++ Challenge',
    flavor: 'Good luck with the IRS, buddy.',
    description: 'Coin production is reduced to 10%.',
    goalExponent: 32,
    goalGrowth: 3,
    restriction: { productionMult: 0.1 },
    quarkReward: 200,
    cubeReward: 200,
  },
  {
    id: 14,
    name: 'No Research Challenge',
    flavor: 'The dimension that never progressed past the dark ages. Many fear to even step foot.',
    description: 'All upgrades have no effect.',
    goalExponent: 34,
    goalGrowth: 3,
    restriction: { productionMult: 1, disableUpgrades: true },
    quarkReward: 250,
    cubeReward: 250,
  },
  {
    id: 15,
    name: 'SADISTIC CHALLENGE II',
    flavor: 'The worst atrocity a man can commit is witnessing, without anguish, the suffering of others.',
    description: 'Coin production is reduced to 1% and costs are multiplied by 100.',
    goalExponent: 40,
    goalGrowth: 4,
    restriction: { productionMult: 0.01, costMult: 100 },
    quarkReward: 500,
    cubeReward: 500,
  },
]

export const CHALLENGE_BY_ID: Record<number, ChallengeDef> = Object.fromEntries(
  CHALLENGES.map((c) => [c.id, c]),
)

export const MAX_CHALLENGE_COMPLETIONS_BASE = 5

// ---------------------------------------------------------------------------
// Runes
// ---------------------------------------------------------------------------
export interface RuneDef {
  id: RuneId
  name: string
  icon: string
  description: string
  color: string
}

export const RUNES: readonly RuneDef[] = [
  { id: 'speed', name: 'Speed Rune', icon: '💨', description: 'Accelerator effect +2% per level.', color: '#f97316' },
  { id: 'duplication', name: 'Duplication Rune', icon: '👥', description: 'Multiplier effect +2% per level.', color: '#a855f7' },
  { id: 'prism', name: 'Prism Rune', icon: '🔺', description: 'Coin production x1.15 per level.', color: '#22d3ee' },
  { id: 'thrift', name: 'Thrift Rune', icon: '🪙', description: 'All costs reduced by 2% per level (minimum 10%).', color: '#facc15' },
  { id: 'superiorIntellect', name: 'Superior Intellect Rune', icon: '🧠', description: 'All production +5% and Quark gain +10% per level.', color: '#38bdf8' },
  { id: 'infiniteAscent', name: 'Infinite Ascent Rune', icon: '🪜', description: 'All production x1.10 per level.', color: '#4ade80' },
  { id: 'antiquities', name: 'Antiquities Rune', icon: '🏺', description: 'Offering & Obtainium gain +15% and Cube gain +10% per level.', color: '#f43f5e' },
]

export const RUNE_BY_ID: Record<RuneId, RuneDef> = Object.fromEntries(
  RUNES.map((r) => [r.id, r]),
) as Record<RuneId, RuneDef>

export const RUNE_LEVEL_COST_BASE = 25
export const RUNE_LEVEL_COST_GROWTH = 1.5

// ---------------------------------------------------------------------------
// Talismans
// ---------------------------------------------------------------------------
export interface TalismanDef {
  id: TalismanId
  name: string
  icon: string
  description: string
  baseOfferingCost: number
  offeringCostGrowth: number
  baseObtainiumCost: number
  obtainiumCostGrowth: number
}

export const TALISMANS: readonly TalismanDef[] = [
  {
    id: 'chronos',
    name: 'Talisman of Chronology',
    icon: '⏳',
    description: 'All production +10% per level.',
    baseOfferingCost: 100,
    offeringCostGrowth: 4,
    baseObtainiumCost: 5,
    obtainiumCostGrowth: 2,
  },
  {
    id: 'midas',
    name: 'Midas Necklace',
    icon: '💰',
    description: 'Coin production +15% per level.',
    baseOfferingCost: 100,
    offeringCostGrowth: 4,
    baseObtainiumCost: 5,
    obtainiumCostGrowth: 2,
  },
  {
    id: 'metaphysics',
    name: 'Metaphysical Gem',
    icon: '🔮',
    description: 'Diamond, Mythos, Particle and Obtainium gains +10% per level.',
    baseOfferingCost: 100,
    offeringCostGrowth: 4,
    baseObtainiumCost: 5,
    obtainiumCostGrowth: 2,
  },
  {
    id: 'polymath',
    name: 'Trinket of the Polymath',
    icon: '📚',
    description: 'Rune XP gain +25% per level and all production +5% per level.',
    baseOfferingCost: 100,
    offeringCostGrowth: 4,
    baseObtainiumCost: 5,
    obtainiumCostGrowth: 2,
  },
  {
    id: 'mortuus',
    name: 'Mortuus Est Talisman',
    icon: '💀',
    description: 'Ant production +25% per level and Cube gain +8% per level.',
    baseOfferingCost: 500,
    offeringCostGrowth: 4,
    baseObtainiumCost: 25,
    obtainiumCostGrowth: 2,
  },
  {
    id: 'plastic',
    name: 'Plastic Talisman',
    icon: '🧴',
    description: 'All production +12% per level and Obtainium gain +10% per level.',
    baseOfferingCost: 2_500,
    offeringCostGrowth: 4,
    baseObtainiumCost: 100,
    obtainiumCostGrowth: 2,
  },
  {
    id: 'exemption',
    name: 'Talisman of Exemption',
    icon: '🛡️',
    description: 'Reduces Corruption penalties by 3% per level and boosts Quarks +8% per level.',
    baseOfferingCost: 10_000,
    offeringCostGrowth: 4,
    baseObtainiumCost: 500,
    obtainiumCostGrowth: 2,
  },
]

export const TALISMAN_RARITY_NAMES = [
  'Common',
  'Uncommon',
  'Rare',
  'Epic',
  'Legendary',
  'Mythical',
] as const

export const TALISMAN_BY_ID: Record<TalismanId, TalismanDef> = Object.fromEntries(
  TALISMANS.map((t) => [t.id, t]),
) as Record<TalismanId, TalismanDef>

// ---------------------------------------------------------------------------
// Quark upgrades
// ---------------------------------------------------------------------------
export interface QuarkUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  effectKind: 'allMult' | 'coinMult' | 'diamondMult' | 'mythosMult' | 'particleMult' | 'obtainiumMult' | 'quarkMult' | 'offlineSpeed' | 'startCoins'
  valuePerLevel: number
  baseCost: number
  costGrowth: number
}

export const QUARK_UPGRADES: readonly QuarkUpgradeDef[] = [
  { id: 'quarkAmplifier', name: 'Quark Amplifier', icon: '📡', description: 'Coin production +10% per level.', effectKind: 'coinMult', valuePerLevel: 0.1, baseCost: 50, costGrowth: 2 },
  { id: 'diamondFinder', name: 'Diamond Finder', icon: '💎', description: 'Diamond gain +10% per level.', effectKind: 'diamondMult', valuePerLevel: 0.1, baseCost: 100, costGrowth: 2 },
  { id: 'mythosScholar', name: 'Mythos Scholar', icon: '📖', description: 'Mythos gain +10% per level.', effectKind: 'mythosMult', valuePerLevel: 0.1, baseCost: 200, costGrowth: 2 },
  { id: 'particleAccelerator', name: 'Particle Accelerator', icon: '🔬', description: 'Particle gain +10% per level.', effectKind: 'particleMult', valuePerLevel: 0.1, baseCost: 400, costGrowth: 2 },
  { id: 'luckyStart', name: 'Lucky Start', icon: '🍀', description: 'Start every reset with 10x more coins per level.', effectKind: 'startCoins', valuePerLevel: 1, baseCost: 150, costGrowth: 2 },
  { id: 'offlineMastery', name: 'Offline Mastery', icon: '🌙', description: 'Offline and Time Warp progress +25% per level.', effectKind: 'offlineSpeed', valuePerLevel: 0.25, baseCost: 250, costGrowth: 2 },
  { id: 'challengeChampion', name: 'Challenge Champion', icon: '🏅', description: 'All production +5% per level.', effectKind: 'allMult', valuePerLevel: 0.05, baseCost: 500, costGrowth: 2 },
  { id: 'quarkGain', name: 'Quark Magnet', icon: '🧲', description: 'Quark gain +10% per level.', effectKind: 'quarkMult', valuePerLevel: 0.1, baseCost: 1000, costGrowth: 2 },
]

export const QUARK_UPGRADE_BY_ID: Record<string, QuarkUpgradeDef> = Object.fromEntries(
  QUARK_UPGRADES.map((u) => [u.id, u]),
)

// ---------------------------------------------------------------------------
// Ambrosia upgrades
// ---------------------------------------------------------------------------
export interface AmbrosiaUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  effectKind: 'allMult' | 'cubeMult' | 'quarkMult' | 'obtainiumMult' | 'offeringMult' | 'runeXpMult'
  valuePerLevel: number
  baseAmbrosiaCost: number
  ambrosiaCostGrowth: number
  redAmbrosiaBaseCost?: number
  blueAmbrosiaBaseCost?: number
}

export const AMBROSIA_UPGRADES: readonly AmbrosiaUpgradeDef[] = [
  { id: 'ambrosiaLuck1', name: 'Ambrosia Luck Module I', icon: '🍀', description: 'All production x1.20 per level.', effectKind: 'allMult', valuePerLevel: 1.2, baseAmbrosiaCost: 5, ambrosiaCostGrowth: 2 },
  { id: 'ambrosiaCubes1', name: 'Ambrosia Cube Module I', icon: '🧊', description: 'Cube gain +25% per level.', effectKind: 'cubeMult', valuePerLevel: 0.25, baseAmbrosiaCost: 10, ambrosiaCostGrowth: 2 },
  { id: 'ambrosiaQuarks1', name: 'Ambrosia Quark Module I', icon: '⚛️', description: 'Quark gain +25% per level.', effectKind: 'quarkMult', valuePerLevel: 0.25, baseAmbrosiaCost: 15, ambrosiaCostGrowth: 2 },
  { id: 'ambrosiaLuck2', name: 'Ambrosia Luck Module II', icon: '🍀', description: 'All production x1.50 per level.', effectKind: 'allMult', valuePerLevel: 1.5, baseAmbrosiaCost: 25, ambrosiaCostGrowth: 2, redAmbrosiaBaseCost: 1 },
  { id: 'ambrosiaObtainium1', name: 'RNG-based Obtainium Booster', icon: '🎲', description: 'Obtainium gain +25% per level.', effectKind: 'obtainiumMult', valuePerLevel: 0.25, baseAmbrosiaCost: 40, ambrosiaCostGrowth: 2, redAmbrosiaBaseCost: 2 },
  { id: 'ambrosiaOffering1', name: 'RNG-based Offerings Booster', icon: '🎁', description: 'Offerings gain +25% per level.', effectKind: 'offeringMult', valuePerLevel: 0.25, baseAmbrosiaCost: 60, ambrosiaCostGrowth: 2, redAmbrosiaBaseCost: 3 },
  { id: 'ambrosiaRuneOOMBonus', name: 'Rune Coefficient Module', icon: '📐', description: 'Rune XP gain +10% per level.', effectKind: 'runeXpMult', valuePerLevel: 0.1, baseAmbrosiaCost: 80, ambrosiaCostGrowth: 2, blueAmbrosiaBaseCost: 5 },
  { id: 'ambrosiaLuck3', name: 'Ambrosia Luck Module III', icon: '🍀', description: 'All production x2 per level.', effectKind: 'allMult', valuePerLevel: 2, baseAmbrosiaCost: 100, ambrosiaCostGrowth: 2, redAmbrosiaBaseCost: 5, blueAmbrosiaBaseCost: 10 },
]

export const AMBROSIA_UPGRADE_BY_ID: Record<string, AmbrosiaUpgradeDef> = Object.fromEntries(
  AMBROSIA_UPGRADES.map((u) => [u.id, u]),
)

// ---------------------------------------------------------------------------
// Cube upgrades and blessings
// ---------------------------------------------------------------------------
export interface CubeUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  effectKind: 'allMult' | 'diamondMult' | 'mythosMult' | 'particleMult' | 'obtainiumMult' | 'quarkMult' | 'costReduction'
  valuePerLevel: number
  baseCost: number
  costGrowth: number
}

export const CUBE_UPGRADES: readonly CubeUpgradeDef[] = [
  { id: 'cube1', name: 'Cube Upgrade I', icon: '🧊', description: 'All production +10% per level.', effectKind: 'allMult', valuePerLevel: 0.1, baseCost: 100, costGrowth: 2 },
  { id: 'cube2', name: 'Cube Upgrade II', icon: '💎', description: 'Diamond gain +10% per level.', effectKind: 'diamondMult', valuePerLevel: 0.1, baseCost: 250, costGrowth: 2 },
  { id: 'cube3', name: 'Cube Upgrade III', icon: '⭐', description: 'Mythos gain +10% per level.', effectKind: 'mythosMult', valuePerLevel: 0.1, baseCost: 500, costGrowth: 2 },
  { id: 'cube4', name: 'Cube Upgrade IV', icon: '⚛️', description: 'Quark gain +10% per level.', effectKind: 'quarkMult', valuePerLevel: 0.1, baseCost: 1000, costGrowth: 2 },
  { id: 'cube5', name: 'Cube Upgrade V', icon: '💫', description: 'Obtainium gain +10% per level.', effectKind: 'obtainiumMult', valuePerLevel: 0.1, baseCost: 2500, costGrowth: 2 },
  { id: 'cube6', name: 'Cube Upgrade VI', icon: '🪙', description: 'All costs reduced by 2% per level (minimum 10%).', effectKind: 'costReduction', valuePerLevel: 0.02, baseCost: 5000, costGrowth: 2 },
]

export const CUBE_UPGRADE_BY_ID: Record<string, CubeUpgradeDef> = Object.fromEntries(
  CUBE_UPGRADES.map((u) => [u.id, u]),
)

export interface CubeBlessingDef {
  id: 'tesseract' | 'hypercube' | 'platonic'
  name: string
  icon: string
  resource: 'tesseracts' | 'hypercubes' | 'platonicCubes'
  description: string
  valuePerLevel: number
  baseCost: number
  costGrowth: number
}

export const CUBE_BLESSINGS: readonly CubeBlessingDef[] = [
  { id: 'tesseract', name: 'Tesseract Blessing', icon: '🔳', resource: 'tesseracts', description: 'All production +5% per level.', valuePerLevel: 0.05, baseCost: 5, costGrowth: 2 },
  { id: 'hypercube', name: 'Hypercube Blessing', icon: '🔲', resource: 'hypercubes', description: 'All production +10% per level.', valuePerLevel: 0.1, baseCost: 10, costGrowth: 2 },
  { id: 'platonic', name: 'Platonic Blessing', icon: '🔷', resource: 'platonicCubes', description: 'All production +25% per level.', valuePerLevel: 0.25, baseCost: 25, costGrowth: 2 },
]

export const CUBE_BLESSING_BY_ID: Record<string, CubeBlessingDef> = Object.fromEntries(
  CUBE_BLESSINGS.map((b) => [b.id, b]),
)

export const CUBE_OPEN_COST = 100
export const CUBE_FORGE_COST = 500

// ---------------------------------------------------------------------------
// Hepteracts
// ---------------------------------------------------------------------------
export interface HepteractUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  effectKind: 'allMult' | 'acceleratorMult' | 'multiplierMult' | 'boostMult' | 'quarkMult' | 'cubeMult'
  valuePerLevel: number
  baseCost: number
  costGrowth: number
}

export const HEPTERACT_UPGRADES: readonly HepteractUpgradeDef[] = [
  { id: 'hep1', name: 'Abyss Hepteract', icon: '🕳️', description: 'All production +10% per level.', effectKind: 'allMult', valuePerLevel: 0.1, baseCost: 1, costGrowth: 2 },
  { id: 'hep2', name: 'Accelerator Hepteract', icon: '⚡', description: 'Accelerator effect +5% per level.', effectKind: 'acceleratorMult', valuePerLevel: 0.05, baseCost: 2, costGrowth: 2 },
  { id: 'hep3', name: 'Multiplier Hepteract', icon: '✖️', description: 'Multiplier effect +5% per level.', effectKind: 'multiplierMult', valuePerLevel: 0.05, baseCost: 3, costGrowth: 2 },
  { id: 'hep4', name: 'Boost Hepteract', icon: '🚀', description: 'Accelerator Boost effect +10% per level.', effectKind: 'boostMult', valuePerLevel: 0.1, baseCost: 5, costGrowth: 2 },
  { id: 'hep5', name: 'Quark Hepteract', icon: '🧲', description: 'Quark gain +10% per level.', effectKind: 'quarkMult', valuePerLevel: 0.1, baseCost: 10, costGrowth: 2 },
  { id: 'hep6', name: 'Cube Hepteract', icon: '🧊', description: 'Cube gain +10% per level.', effectKind: 'cubeMult', valuePerLevel: 0.1, baseCost: 15, costGrowth: 2 },
]

export const HEPTERACT_UPGRADE_BY_ID: Record<string, HepteractUpgradeDef> = Object.fromEntries(
  HEPTERACT_UPGRADES.map((u) => [u.id, u]),
)

export const POWDER_REFINE_COST = 10

// ---------------------------------------------------------------------------
// Singularity upgrades and challenges
// ---------------------------------------------------------------------------
export interface SingularityUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  effectKind: 'allMult' | 'obtainiumMult' | 'offeringMult' | 'cubeMult' | 'quarkMult' | 'challengeCap' | 'goldenQuarkGain'
  valuePerLevel: number
  baseCost: number
  costGrowth: number
}

export const SINGULARITY_UPGRADES: readonly SingularityUpgradeDef[] = [
  { id: 'sing1', name: 'Improved Ascension Gain', icon: '📈', description: 'Obtainium gain +25% per level.', effectKind: 'obtainiumMult', valuePerLevel: 0.25, baseCost: 1, costGrowth: 2 },
  { id: 'sing2', name: 'Offering Tempest', icon: '🌪️', description: 'Offerings gain +25% per level.', effectKind: 'offeringMult', valuePerLevel: 0.25, baseCost: 2, costGrowth: 2 },
  { id: 'sing3', name: 'Cube Inferno', icon: '🔥', description: 'Cube gain +25% per level.', effectKind: 'cubeMult', valuePerLevel: 0.25, baseCost: 2, costGrowth: 2 },
  { id: 'sing4', name: 'Marginal Quark Gain', icon: '🧲', description: 'Quark gain +25% per level.', effectKind: 'quarkMult', valuePerLevel: 0.25, baseCost: 3, costGrowth: 2 },
  { id: 'sing5', name: 'Citadel of Singularity', icon: '🏰', description: 'All production x2 per level.', effectKind: 'allMult', valuePerLevel: 2, baseCost: 5, costGrowth: 2 },
  { id: 'sing6', name: 'Bigger Challenge Caps', icon: '📊', description: 'Challenge completion cap +1 per level.', effectKind: 'challengeCap', valuePerLevel: 1, baseCost: 4, costGrowth: 2 },
  { id: 'sing7', name: 'Golden Quarks I', icon: '🥇', description: 'Gain +1 Golden Quark per Singularity reset per level.', effectKind: 'goldenQuarkGain', valuePerLevel: 1, baseCost: 10, costGrowth: 2 },
]

export const SINGULARITY_UPGRADE_BY_ID: Record<string, SingularityUpgradeDef> = Object.fromEntries(
  SINGULARITY_UPGRADES.map((u) => [u.id, u]),
)

export interface SingularityChallengeDef {
  id: string
  name: string
  description: string
  goalExponent: number
  goalGrowth: number
  restriction: ChallengeRestriction & { disableQuarkUpgrades?: boolean }
  rewardSingularityPoints: number
}

export const SINGULARITY_CHALLENGES: readonly SingularityChallengeDef[] = [
  {
    id: 'noQuarkUpgrades',
    name: 'Disappearance of a Salesman',
    description: 'Quark upgrades are disabled. Reach the goal to earn Singularity Points.',
    goalExponent: 20,
    goalGrowth: 3,
    restriction: { productionMult: 1, disableQuarkUpgrades: true },
    rewardSingularityPoints: 2,
  },
  {
    id: 'barDependence',
    name: 'Bar Charging',
    description: 'Building costs are doubled. Reach the goal to earn Singularity Points.',
    goalExponent: 25,
    goalGrowth: 3,
    restriction: { productionMult: 1, costMult: 2 },
    rewardSingularityPoints: 3,
  },
  {
    id: 'taxmanLastStand',
    name: "The Taxman's Last Stand",
    description: 'Coin production is reduced to 25%. Reach the goal to earn Singularity Points.',
    goalExponent: 30,
    goalGrowth: 3,
    restriction: { productionMult: 0.25 },
    rewardSingularityPoints: 5,
  },
]

export const SINGULARITY_CHALLENGE_BY_ID: Record<string, SingularityChallengeDef> = Object.fromEntries(
  SINGULARITY_CHALLENGES.map((c) => [c.id, c]),
)

// ---------------------------------------------------------------------------
// Ants
// ---------------------------------------------------------------------------
export interface AntProducerDef {
  id: AntProducerId
  name: string
  icon: string
  description: string
  baseCost: number
  costIncrease: number
  baseProduction: number
  generates?: AntProducerId
}

export const ANT_PRODUCERS: readonly AntProducerDef[] = [
  { id: 'workers', name: 'Worker Ants - Tier I', icon: '🐜', description: 'Produces Ants & Ant Crumbs over time.', baseCost: 1, costIncrease: 3, baseProduction: 0.01 },
  { id: 'breeders', name: 'Breeder Ants - Tier II', icon: '🐜', description: 'Generates Worker Ants over time.', baseCost: 10, costIncrease: 10, baseProduction: 1.5e-4, generates: 'workers' },
  { id: 'metaBreeders', name: 'Meta-Breeder Ants - Tier III', icon: '🐜', description: 'Generates Breeder Ants over time.', baseCost: 1e5, costIncrease: 100, baseProduction: 5e-6, generates: 'breeders' },
  { id: 'megaBreeders', name: 'Mega-Breeder Ants - Tier IV', icon: '🐜', description: 'Generates Meta-Breeder Ants over time.', baseCost: 1e12, costIncrease: 1e4, baseProduction: 3e-5, generates: 'metaBreeders' },
  { id: 'queens', name: 'Queen Ants - Tier V', icon: '👑', description: 'Generates Mega-Breeder Ants over time.', baseCost: 1e24, costIncrease: 1e6, baseProduction: 1e-4, generates: 'megaBreeders' },
  { id: 'lordRoyals', name: 'Lord Royal Ants - Tier VI', icon: '⚜️', description: 'Generates Queen Ants over time.', baseCost: 1e42, costIncrease: 1e8, baseProduction: 5e-4, generates: 'queens' },
  { id: 'almighties', name: 'Almighty Ants - Tier VII', icon: '🌟', description: 'Generates Lord Royal Ants over time.', baseCost: 1e68, costIncrease: 1e10, baseProduction: 2e-3, generates: 'lordRoyals' },
  { id: 'disciples', name: 'Disciples of Ant God - Tier VIII', icon: '👁️', description: 'Generates Almighty Ants over time.', baseCost: 1e100, costIncrease: 1e12, baseProduction: 1e-2, generates: 'almighties' },
]

export const ANT_PRODUCER_BY_ID: Record<AntProducerId, AntProducerDef> = Object.fromEntries(
  ANT_PRODUCERS.map((p) => [p.id, p]),
) as Record<AntProducerId, AntProducerDef>

export const ANT_GENERATION_FACTOR = 1 / 0.025

export interface AntUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  effectKind: 'antMult' | 'coinMult' | 'offeringMult' | 'obtainiumMult' | 'cubeMult' | 'antSacrificeMult'
  valuePerLevel: number
  baseCost: number
  costGrowth: number
}

export const ANT_UPGRADES: readonly AntUpgradeDef[] = [
  { id: 'ant1', name: 'Inceptus Formicidae', icon: '🐜', description: 'Ant production +25% per level.', effectKind: 'antMult', valuePerLevel: 0.25, baseCost: 10, costGrowth: 2 },
  { id: 'ant2', name: 'Fortunae Formicidae', icon: '🪙', description: 'Coin production +10% per level.', effectKind: 'coinMult', valuePerLevel: 0.1, baseCost: 25, costGrowth: 2 },
  { id: 'ant3', name: 'Sacrificium Formicidae', icon: '🎁', description: 'Offering gain +10% per level.', effectKind: 'offeringMult', valuePerLevel: 0.1, baseCost: 50, costGrowth: 2 },
  { id: 'ant4', name: 'Experientia Formicidae', icon: '💫', description: 'Obtainium gain +10% per level.', effectKind: 'obtainiumMult', valuePerLevel: 0.1, baseCost: 100, costGrowth: 2 },
  { id: 'ant5', name: 'Cubus Admirabilis Formicidae', icon: '🧊', description: 'Cube gain +10% per level.', effectKind: 'cubeMult', valuePerLevel: 0.1, baseCost: 200, costGrowth: 2 },
  { id: 'ant6', name: 'Phylacterium Formicidae', icon: '🔮', description: 'Ant sacrifice rewards +25% per level.', effectKind: 'antSacrificeMult', valuePerLevel: 0.25, baseCost: 150, costGrowth: 2 },
]

export const ANT_UPGRADE_BY_ID: Record<string, AntUpgradeDef> = Object.fromEntries(
  ANT_UPGRADES.map((u) => [u.id, u]),
)

export const ANT_SACRIFICE_MIN = 100

// ---------------------------------------------------------------------------
// Multi-Tier Buildings (Diamond, Mythos, Particle, Tesseract)
// ---------------------------------------------------------------------------
export interface TierBuildingDef<T extends string = string> {
  id: T
  name: string
  icon: string
  description: string
  baseCost: number
  growth: number
  baseProduction: number
}

export const DIAMOND_BUILDINGS: readonly TierBuildingDef<DiamondBuildingId>[] = [
  { id: 'refineries', name: 'Refineries', icon: '💎', description: 'Produces Crystals every second. Crystals boost Coin production.', baseCost: 1, growth: 1.5, baseProduction: 1 },
  { id: 'coalPlants', name: 'Coal Plants', icon: '🏭', description: 'Generates Refineries over time.', baseCost: 10, growth: 2, baseProduction: 1.5 },
  { id: 'coalRigs', name: 'Coal Rigs', icon: '🏗️', description: 'Generates Coal Plants over time.', baseCost: 100, growth: 2.5, baseProduction: 5 },
  { id: 'pickaxes', name: 'Pickaxes', icon: '⛏️', description: 'Generates Coal Rigs over time.', baseCost: 1_000, growth: 3, baseProduction: 20 },
  { id: 'pandorasBoxes', name: "Pandora's Boxes", icon: '📦', description: 'Generates Pickaxes over time.', baseCost: 10_000, growth: 3.5, baseProduction: 100 },
]

export const MYTHOS_BUILDINGS: readonly TierBuildingDef<MythosBuildingId>[] = [
  { id: 'augments', name: 'Augments', icon: '🔮', description: 'Produces Mythos Shards every second. Shards boost all production.', baseCost: 1, growth: 1.5, baseProduction: 1 },
  { id: 'enchantments', name: 'Enchantments', icon: '✨', description: 'Generates Augments over time.', baseCost: 10, growth: 2, baseProduction: 1.5 },
  { id: 'wizards', name: 'Wizards', icon: '🧙', description: 'Generates Enchantments over time.', baseCost: 100, growth: 2.5, baseProduction: 5 },
  { id: 'oracles', name: 'Oracles', icon: '👁️', description: 'Generates Wizards over time.', baseCost: 1_000, growth: 3, baseProduction: 20 },
  { id: 'grandmasters', name: 'Grandmasters', icon: '👑', description: 'Generates Oracles over time.', baseCost: 10_000, growth: 3.5, baseProduction: 100 },
]

export const PARTICLE_BUILDINGS: readonly TierBuildingDef<ParticleBuildingId>[] = [
  { id: 'protons', name: 'Protons', icon: '⚛️', description: 'Produces Atoms every second. Atoms boost all production & Obtainium.', baseCost: 1, growth: 1.5, baseProduction: 1 },
  { id: 'elements', name: 'Elements', icon: '🧪', description: 'Generates Protons over time.', baseCost: 10, growth: 2, baseProduction: 1.5 },
  { id: 'pulsars', name: 'Pulsars', icon: '💫', description: 'Generates Elements over time.', baseCost: 100, growth: 2.5, baseProduction: 5 },
  { id: 'quasars', name: 'Quasars', icon: '🌌', description: 'Generates Pulsars over time.', baseCost: 1_000, growth: 3, baseProduction: 20 },
  { id: 'galacticNuclei', name: 'Galactic Nuclei', icon: '🌀', description: 'Generates Quasars over time.', baseCost: 10_000, growth: 3.5, baseProduction: 100 },
]

export const TESSERACT_BUILDINGS: readonly TierBuildingDef<TesseractBuildingId>[] = [
  { id: 'dot', name: 'Dot', icon: '•', description: 'Produces Constant every second. Constant boosts Ascension & Cube gains.', baseCost: 1, growth: 1.5, baseProduction: 1 },
  { id: 'vector', name: 'Vector', icon: '➡️', description: 'Generates Dots over time.', baseCost: 10, growth: 2, baseProduction: 1.5 },
  { id: 'threeSpace', name: 'Three-Space', icon: '🧊', description: 'Generates Vectors over time.', baseCost: 100, growth: 2.5, baseProduction: 5 },
  { id: 'bentTime', name: 'Bent Time', icon: '⏳', description: 'Generates Three-Space over time.', baseCost: 1_000, growth: 3, baseProduction: 20 },
  { id: 'hilbertSpace', name: 'Hilbert Space', icon: '♾️', description: 'Generates Bent Time over time.', baseCost: 10_000, growth: 3.5, baseProduction: 100 },
]

// ---------------------------------------------------------------------------
// Research Tree (Obtainium-funded)
// ---------------------------------------------------------------------------
export interface ResearchDef {
  id: string
  name: string
  icon: string
  category: 'production' | 'runes' | 'ants' | 'cubes' | 'automation'
  description: string
  baseCost: number
  costGrowth: number
  maxLevel: number
  effectKind:
    | 'allMult'
    | 'obtainiumMult'
    | 'offeringMult'
    | 'runeXpMult'
    | 'antMult'
    | 'cubeMult'
    | 'quarkMult'
    | 'autoUnlock'
  valuePerLevel: number
}

export const RESEARCHES: readonly ResearchDef[] = [
  { id: 'resProd1', name: 'Coinage Mastery', icon: '🪙', category: 'production', description: 'All production x1.5 per level.', baseCost: 5, costGrowth: 2.5, maxLevel: 20, effectKind: 'allMult', valuePerLevel: 1.5 },
  { id: 'resProd2', name: 'Crystal Lattice', icon: '💎', category: 'production', description: 'All production x2 per level.', baseCost: 50, costGrowth: 3, maxLevel: 15, effectKind: 'allMult', valuePerLevel: 2 },
  { id: 'resObt1', name: 'Obtainium Extraction', icon: '💫', category: 'production', description: 'Obtainium gain +25% per level.', baseCost: 10, costGrowth: 2.2, maxLevel: 25, effectKind: 'obtainiumMult', valuePerLevel: 0.25 },
  { id: 'resOff1', name: 'Offering Rituals', icon: '🎁', category: 'production', description: 'Offering gain +25% per level.', baseCost: 10, costGrowth: 2.2, maxLevel: 25, effectKind: 'offeringMult', valuePerLevel: 0.25 },
  { id: 'resRune1', name: 'Rune Inscription', icon: '⚔️', category: 'runes', description: 'Rune XP gain +30% per level.', baseCost: 20, costGrowth: 2.5, maxLevel: 20, effectKind: 'runeXpMult', valuePerLevel: 0.3 },
  { id: 'resRune2', name: 'Spirit Channeling', icon: '👻', category: 'runes', description: 'Rune XP & Blessing power +20% per level.', baseCost: 100, costGrowth: 3, maxLevel: 15, effectKind: 'runeXpMult', valuePerLevel: 0.2 },
  { id: 'resAnt1', name: 'Entomology', icon: '🐜', category: 'ants', description: 'Ant production +50% per level.', baseCost: 25, costGrowth: 2.5, maxLevel: 20, effectKind: 'antMult', valuePerLevel: 0.5 },
  { id: 'resAnt2', name: 'Ant Colony Synergy', icon: '👑', category: 'ants', description: 'All production x1.4 per level.', baseCost: 200, costGrowth: 3, maxLevel: 15, effectKind: 'allMult', valuePerLevel: 1.4 },
  { id: 'resCube1', name: 'Cube Geometry', icon: '🧊', category: 'cubes', description: 'Wow! Cube gain +25% per level.', baseCost: 40, costGrowth: 2.5, maxLevel: 20, effectKind: 'cubeMult', valuePerLevel: 0.25 },
  { id: 'resCube2', name: 'Quark Resonance', icon: '⚛️', category: 'cubes', description: 'Quark gain +15% per level.', baseCost: 150, costGrowth: 3, maxLevel: 15, effectKind: 'quarkMult', valuePerLevel: 0.15 },
  { id: 'resAutoCoin', name: 'Auto-Buy Coin Buildings', icon: '🤖', category: 'automation', description: 'Unlocks automatic buying of Coin Buildings.', baseCost: 15, costGrowth: 1, maxLevel: 1, effectKind: 'autoUnlock', valuePerLevel: 1 },
  { id: 'resAutoTier', name: 'Auto-Buy Tier Buildings', icon: '⚙️', category: 'automation', description: 'Unlocks automatic buying of Diamond, Mythos, Particle & Tesseract Buildings.', baseCost: 100, costGrowth: 1, maxLevel: 1, effectKind: 'autoUnlock', valuePerLevel: 1 },
  { id: 'resAutoAnt', name: 'Auto-Buy Ant Producers', icon: '🐜', category: 'automation', description: 'Unlocks automatic buying of Ant Producers.', baseCost: 250, costGrowth: 1, maxLevel: 1, effectKind: 'autoUnlock', valuePerLevel: 1 },
  { id: 'resAutoRune', name: 'Auto-Level Runes', icon: '✨', category: 'automation', description: 'Automatically levels up Runes when XP is sufficient.', baseCost: 500, costGrowth: 1, maxLevel: 1, effectKind: 'autoUnlock', valuePerLevel: 1 },
]

export const RESEARCH_BY_ID: Record<string, ResearchDef> = Object.fromEntries(
  RESEARCHES.map((r) => [r.id, r]),
)

// ---------------------------------------------------------------------------
// Corruptions (Ascension score multipliers with real debuffs)
// ---------------------------------------------------------------------------
export interface CorruptionDef {
  id: CorruptionId
  name: string
  icon: string
  description: string
  debuffPerLevel: string
  scoreMultPerLevel: number
  maxLevel: number
}

export const CORRUPTIONS: readonly CorruptionDef[] = [
  { id: 'viscosity', name: 'Viscosity', icon: '🍯', description: 'Slows down Accelerator & Multiplier effectiveness.', debuffPerLevel: '-5% prod exponent per level', scoreMultPerLevel: 0.25, maxLevel: 14 },
  { id: 'dilation', name: 'Spacial Dilation', icon: '🌀', description: 'Reduces all coin production.', debuffPerLevel: '÷2 production per level', scoreMultPerLevel: 0.3, maxLevel: 14 },
  { id: 'hyperchallenge', name: 'Hyperchallenged', icon: '🔥', description: 'Increases building cost scaling.', debuffPerLevel: '+20% building cost per level', scoreMultPerLevel: 0.25, maxLevel: 14 },
  { id: 'illiteracy', name: 'Scientific Illiteracy', icon: '📉', description: 'Reduces Obtainium gain during the run.', debuffPerLevel: '-6% Obtainium per level', scoreMultPerLevel: 0.2, maxLevel: 14 },
  { id: 'deflation', name: 'Market Deflation', icon: '💸', description: 'Reduces Diamond & Mythos gains.', debuffPerLevel: '-6% Prestige/Transcend gain per level', scoreMultPerLevel: 0.2, maxLevel: 14 },
  { id: 'extinction', name: 'Extinction', icon: '☄️', description: 'Reduces Ant production.', debuffPerLevel: '÷1.5 Ant production per level', scoreMultPerLevel: 0.25, maxLevel: 14 },
  { id: 'drought', name: 'Drought', icon: '🏜️', description: 'Reduces Offering gain during the run.', debuffPerLevel: '-6% Offerings per level', scoreMultPerLevel: 0.2, maxLevel: 14 },
  { id: 'recession', name: 'Financial Recession', icon: '📊', description: 'Heavily taxes coin production.', debuffPerLevel: '÷3 coin production per level', scoreMultPerLevel: 0.35, maxLevel: 14 },
]

// ---------------------------------------------------------------------------
// Quark Shop (Consumable Potions & Permanent Shop Upgrades)
// ---------------------------------------------------------------------------
export interface ShopUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  baseCost: number
  costGrowth: number
  maxLevel: number
  effectKind: 'offeringMult' | 'obtainiumMult' | 'allMult' | 'cubeMult' | 'antMult'
  valuePerLevel: number
}

export const SHOP_UPGRADES: readonly ShopUpgradeDef[] = [
  { id: 'shopOffering', name: 'Offering EX', icon: '🎁', description: 'Permanent +20% Offering gain per level.', baseCost: 100, costGrowth: 1.8, maxLevel: 25, effectKind: 'offeringMult', valuePerLevel: 0.2 },
  { id: 'shopObtainium', name: 'Obtainium EX', icon: '💫', description: 'Permanent +20% Obtainium gain per level.', baseCost: 100, costGrowth: 1.8, maxLevel: 25, effectKind: 'obtainiumMult', valuePerLevel: 0.2 },
  { id: 'shopChronometer', name: 'Chronometer', icon: '⏱️', description: 'Permanent +15% all production per level.', baseCost: 250, costGrowth: 2, maxLevel: 25, effectKind: 'allMult', valuePerLevel: 0.15 },
  { id: 'shopCube', name: 'Cube Booster', icon: '🧊', description: 'Permanent +20% Wow! Cube gain per level.', baseCost: 300, costGrowth: 2, maxLevel: 25, effectKind: 'cubeMult', valuePerLevel: 0.2 },
  { id: 'shopAnt', name: 'Ant Speed', icon: '🐜', description: 'Permanent +25% Ant production per level.', baseCost: 200, costGrowth: 1.8, maxLevel: 25, effectKind: 'antMult', valuePerLevel: 0.25 },
]

export const POTION_QUARK_COST = 50
export const POTION_DURATION_SECONDS = 300

// ---------------------------------------------------------------------------
// Platonic Upgrades (bought with Platonic Cubes)
// ---------------------------------------------------------------------------
export interface PlatonicUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  baseCost: number
  costGrowth: number
  maxLevel: number
  effectKind: 'allMult' | 'cubeMult' | 'obtainiumMult' | 'offeringMult' | 'quarkMult'
  valuePerLevel: number
}

export const PLATONIC_UPGRADES: readonly PlatonicUpgradeDef[] = [
  { id: 'platAlpha', name: 'Platonic ALPHA', icon: 'α', description: 'All production x3 per level.', baseCost: 5, costGrowth: 3, maxLevel: 10, effectKind: 'allMult', valuePerLevel: 3 },
  { id: 'platBeta', name: 'Platonic BETA', icon: 'β', description: 'Cube gain +30% per level.', baseCost: 10, costGrowth: 3, maxLevel: 10, effectKind: 'cubeMult', valuePerLevel: 0.3 },
  { id: 'platOmega', name: 'Platonic OMEGA', icon: 'Ω', description: 'Obtainium & Offering gain +30% per level.', baseCost: 25, costGrowth: 3, maxLevel: 10, effectKind: 'obtainiumMult', valuePerLevel: 0.3 },
  { id: 'platDelta', name: 'Platonic DELTA', icon: 'Δ', description: 'Quark gain +20% per level.', baseCost: 50, costGrowth: 3, maxLevel: 10, effectKind: 'quarkMult', valuePerLevel: 0.2 },
]

// ---------------------------------------------------------------------------
// Octeract Upgrades (bought with Octeracts in Singularity)
// ---------------------------------------------------------------------------
export interface OcteractUpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  baseCost: number
  costGrowth: number
  maxLevel: number
  effectKind: 'allMult' | 'quarkMult' | 'cubeMult' | 'ambrosiaMult'
  valuePerLevel: number
}

export const OCTERACT_UPGRADES: readonly OcteractUpgradeDef[] = [
  { id: 'octStarter', name: 'Octeract Starter', icon: '🔷', description: 'All production x5 per level.', baseCost: 1, costGrowth: 3, maxLevel: 10, effectKind: 'allMult', valuePerLevel: 5 },
  { id: 'octQuark', name: 'Octeract Quark Boost', icon: '⚛️', description: 'Quark gain +35% per level.', baseCost: 3, costGrowth: 3, maxLevel: 10, effectKind: 'quarkMult', valuePerLevel: 0.35 },
  { id: 'octCube', name: 'Octeract Cube Boost', icon: '🧊', description: 'Wow! Cube gain +50% per level.', baseCost: 5, costGrowth: 3, maxLevel: 10, effectKind: 'cubeMult', valuePerLevel: 0.5 },
  { id: 'octAmbrosia', name: 'Octeract Ambrosia', icon: '🌸', description: 'All production x4 per level.', baseCost: 10, costGrowth: 3, maxLevel: 10, effectKind: 'allMult', valuePerLevel: 4 },
]

// ---------------------------------------------------------------------------
// Notations / tabs
// ---------------------------------------------------------------------------
export const TAB_IDS = [
  'buildings',
  'upgrades',
  'research',
  'prestige',
  'challenges',
  'corruption',
  'quarks',
  'ambrosia',
  'runes',
  'talisman',
  'cube',
  'hepteract',
  'singularity',
  'ants',
  'achievements',
  'settings',
] as const

export type TabId = (typeof TAB_IDS)[number]
