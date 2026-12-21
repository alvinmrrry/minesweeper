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

export type RuneId =
  | 'speed'
  | 'duplication'
  | 'prism'
  | 'thrift'
  | 'superiorIntellect'
  | 'infiniteAscent'

export type TalismanId = 'chronos' | 'midas' | 'metaphysics' | 'polymath'

export type AntProducerId = 'workers' | 'breeders' | 'metaBreeders' | 'megaBreeders'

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
  mythos: Decimal
  particles: Decimal
  obtainium: Decimal
  offerings: Decimal
  quarks: Decimal
  goldenQuarks: Decimal
  ambrosia: Decimal
  redAmbrosia: Decimal
  blueAmbrosia: Decimal
  wowCubes: Decimal
  tesseracts: Decimal
  hypercubes: Decimal
  platonicCubes: Decimal
  hepteracts: Decimal
  powder: Decimal
  singularityPoints: Decimal
  ants: Decimal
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
}

export interface RuneState {
  xp: Decimal
  level: number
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
  accelerators: Decimal
  multipliers: Decimal
  acceleratorBoosts: number

  upgrades: Record<string, number>

  challengeCompletions: Record<number, number>
  activeChallenge: number | null

  runes: Record<RuneId, RuneState>
  talismans: Record<TalismanId, number>

  ambrosiaUpgrades: Record<string, number>
  quarkUpgrades: Record<string, number>
  cubeUpgrades: Record<string, number>
  cubeBlessings: Record<string, number>
  hepteractUpgrades: Record<string, number>
  singularityUpgrades: Record<string, number>

  antProducers: Record<AntProducerId, number>
  generatedAntProducers: Record<AntProducerId, Decimal>
  antUpgrades: Record<string, number>
  antSacrificeCount: number

  activeSingularityChallenge: string | null
  singularityChallengeCompletions: Record<string, number>

  settings: SettingsState
}

export interface ProductionBreakdown {
  baseWorkers: Decimal
  acceleratorEffect: Decimal
  multiplierEffect: Decimal
  upgradeMult: Decimal
  prestigeMult: Decimal
  runeMult: Decimal
  talismanMult: Decimal
  quarkMult: Decimal
  cubeMult: Decimal
  hepteractMult: Decimal
  singularityMult: Decimal
  ambrosiaMult: Decimal
  challengeMult: Decimal
  antMult: Decimal
  totalMult: Decimal
  coinsPerSecond: Decimal
}
