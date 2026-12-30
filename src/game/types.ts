import type Decimal from 'decimal.js'

export type BuyAmount = 1 | 10 | 100 | 'max'
export type Notation = 'standard' | 'scientific' | 'engineering'
export type Language = 'en' | 'zh' | 'ru'
export type Theme = 'dark' | 'light'
export type TimeWarp = 1 | 10 | 100

export type CoinBuildingId =
  | 'workers'
  | 'investments'
  | 'printers'
  | 'coinMints'
  | 'alchemies'

export type DiamondBuildingId =
  | 'refineries'
  | 'coalPlants'
  | 'coalRigs'
  | 'pickaxes'
  | 'pandorasBoxes'

export type MythosBuildingId =
  | 'augments'
  | 'enchantments'
  | 'wizards'
  | 'oracles'
  | 'grandmasters'

export type ParticleBuildingId =
  | 'protons'
  | 'elements'
  | 'pulsars'
  | 'quasars'
  | 'galacticNuclei'

export type TesseractBuildingId =
  | 'dot'
  | 'vector'
  | 'threeSpace'
  | 'bentTime'
  | 'hilbertSpace'

export type BuildingTier = 'coin' | 'diamond' | 'mythos' | 'particle' | 'tesseract'

export type RuneId =
  | 'speed'
  | 'duplication'
  | 'prism'
  | 'thrift'
  | 'superiorIntellect'
  | 'infiniteAscent'
  | 'antiquities'

export type TalismanId =
  | 'chronos'
  | 'midas'
  | 'metaphysics'
  | 'polymath'
  | 'mortuus'
  | 'plastic'
  | 'exemption'

export type AntProducerId =
  | 'workers'
  | 'breeders'
  | 'metaBreeders'
  | 'megaBreeders'
  | 'queens'
  | 'lordRoyals'
  | 'almighties'
  | 'disciples'

export type CorruptionId =
  | 'viscosity'
  | 'dilation'
  | 'hyperchallenge'
  | 'illiteracy'
  | 'deflation'
  | 'extinction'
  | 'drought'
  | 'recession'

export type UpgradeCurrency =
  | 'coins'
  | 'diamonds'
  | 'mythos'
  | 'particles'
  | 'obtainium'
  | 'offerings'

export interface ResourceState {
  coins: Decimal
  diamonds: Decimal
  crystals: Decimal
  mythos: Decimal
  mythosShards: Decimal
  particles: Decimal
  atoms: Decimal
  obtainium: Decimal
  offerings: Decimal
  quarks: Decimal
  goldenQuarks: Decimal
  ambrosia: Decimal
  redAmbrosia: Decimal
  blueAmbrosia: Decimal
  wowCubes: Decimal
  tesseracts: Decimal
  constant: Decimal
  hypercubes: Decimal
  platonicCubes: Decimal
  hepteracts: Decimal
  octeracts: Decimal
  powder: Decimal
  singularityPoints: Decimal
  ants: Decimal
  antCrumbs: Decimal
  talismanShards: Decimal
  commonFragments: Decimal
  uncommonFragments: Decimal
  rareFragments: Decimal
  epicFragments: Decimal
  legendaryFragments: Decimal
  mythicalFragments: Decimal
}

export type ResourceKey = keyof ResourceState

export interface CounterState {
  coinsThisPrestige: Decimal
  coinsThisTranscension: Decimal
  coinsThisReincarnation: Decimal
  coinsThisAscension: Decimal
  coinsThisSingularity: Decimal
  coinsThisChallenge: Decimal
  coinsTotal: Decimal
  prestigeCount: number
  transcensionCount: number
  reincarnationCount: number
  ascensionCount: number
  singularityCount: number
  antsSacrificed: Decimal
  highestAscensionScore: Decimal
}

export interface RuneState {
  xp: Decimal
  level: number
}

export interface AutomationState {
  coinBuildings: boolean
  diamondBuildings: boolean
  mythosBuildings: boolean
  particleBuildings: boolean
  tesseractBuildings: boolean
  research: boolean
  runes: boolean
  ants: boolean
}

export interface ActivePotionsState {
  offeringSeconds: number
  obtainiumSeconds: number
  offeringOwned: number
  obtainiumOwned: number
}

export interface SettingsState {
  language: Language
  theme: Theme
  autosave: boolean
  buyAmount: BuyAmount
  notation: Notation
  animations: boolean
  timeWarp: TimeWarp
}

export interface GameState {
  saveVersion: number
  lastSave: number
  lastTick: number
  playTime: number

  resources: ResourceState
  counters: CounterState

  buildings: Record<CoinBuildingId, number>
  generatedBuildings: Record<CoinBuildingId, Decimal>
  diamondBuildings: Record<DiamondBuildingId, number>
  generatedDiamondBuildings: Record<DiamondBuildingId, Decimal>
  mythosBuildings: Record<MythosBuildingId, number>
  generatedMythosBuildings: Record<MythosBuildingId, Decimal>
  particleBuildings: Record<ParticleBuildingId, number>
  generatedParticleBuildings: Record<ParticleBuildingId, Decimal>
  tesseractBuildings: Record<TesseractBuildingId, number>
  generatedTesseractBuildings: Record<TesseractBuildingId, Decimal>

  accelerators: Decimal
  multipliers: Decimal
  acceleratorBoosts: number

  upgrades: Record<string, number>
  researches: Record<string, number>

  challengeCompletions: Record<number, number>
  activeChallenge: number | null

  corruptions: Record<CorruptionId, number>
  nextCorruptions: Record<CorruptionId, number>

  runes: Record<RuneId, RuneState>
  runeBlessings: Record<RuneId, number>
  runeSpirits: Record<RuneId, number>

  talismans: Record<TalismanId, number>
  talismanRarity: Record<TalismanId, number>

  ambrosiaUpgrades: Record<string, number>
  quarkUpgrades: Record<string, number>
  shopUpgrades: Record<string, number>
  cubeUpgrades: Record<string, number>
  cubeBlessings: Record<string, number>
  platonicUpgrades: Record<string, number>
  hepteractUpgrades: Record<string, number>
  octeractUpgrades: Record<string, number>
  singularityUpgrades: Record<string, number>

  antProducers: Record<AntProducerId, number>
  generatedAntProducers: Record<AntProducerId, Decimal>
  antUpgrades: Record<string, number>
  antSacrificeCount: number

  activeSingularityChallenge: string | null
  singularityChallengeCompletions: Record<string, number>

  automation: AutomationState
  potions: ActivePotionsState
  settings: SettingsState
}

export interface ProductionBreakdown {
  baseWorkers: Decimal
  acceleratorEffect: Decimal
  multiplierEffect: Decimal
  upgradeMult: Decimal
  researchMult: Decimal
  prestigeMult: Decimal
  tierResourceMult: Decimal
  runeMult: Decimal
  talismanMult: Decimal
  quarkMult: Decimal
  cubeMult: Decimal
  hepteractMult: Decimal
  octeractMult: Decimal
  singularityMult: Decimal
  ambrosiaMult: Decimal
  challengeMult: Decimal
  corruptionPenalty: Decimal
  antMult: Decimal
  achievementMult: Decimal
  totalMult: Decimal
  coinsPerSecond: Decimal
}
