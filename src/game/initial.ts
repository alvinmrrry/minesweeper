import Decimal from 'decimal.js'
import { ANT_PRODUCERS, RUNES, SAVE_VERSION } from './data'
import type { AntProducerId, CoinBuildingId, GameState, RuneId, RuneState, TalismanId } from './types'

export const createDefaultRunes = (): Record<RuneId, RuneState> => {
  const runes = {} as Record<RuneId, RuneState>
  for (const r of RUNES) {
    runes[r.id] = { xp: new Decimal(0), level: 0 }
  }
  return runes
}

export const createDefaultBuildings = (): Record<CoinBuildingId, number> => ({
  workers: 0,
  investments: 0,
  printers: 0,
  coinMints: 0,
  alchemies: 0,
})

export const createDefaultGeneratedBuildings = (): Record<CoinBuildingId, Decimal> => ({
  workers: new Decimal(0),
  investments: new Decimal(0),
  printers: new Decimal(0),
  coinMints: new Decimal(0),
  alchemies: new Decimal(0),
})

export const createDefaultAntProducers = (): Record<AntProducerId, number> => {
  const out = {} as Record<AntProducerId, number>
  for (const p of ANT_PRODUCERS) {
    out[p.id] = 0
  }
  return out
}

export const createDefaultGeneratedAntProducers = (): Record<AntProducerId, Decimal> => {
  const out = {} as Record<AntProducerId, Decimal>
  for (const p of ANT_PRODUCERS) {
    out[p.id] = new Decimal(0)
  }
  return out
}

export const createDefaultTalismans = (): Record<TalismanId, number> => ({
  chronos: 0,
  midas: 0,
  metaphysics: 0,
  polymath: 0,
})

export const createInitialState = (): GameState => ({
  saveVersion: SAVE_VERSION,
  lastSave: Date.now(),
  lastTick: Date.now(),
  playTime: 0,

  resources: {
    coins: new Decimal(100),
    diamonds: new Decimal(0),
    mythos: new Decimal(0),
    particles: new Decimal(0),
    obtainium: new Decimal(0),
    offerings: new Decimal(0),
    quarks: new Decimal(0),
    goldenQuarks: new Decimal(0),
    ambrosia: new Decimal(0),
    redAmbrosia: new Decimal(0),
    blueAmbrosia: new Decimal(0),
    wowCubes: new Decimal(0),
    tesseracts: new Decimal(0),
    hypercubes: new Decimal(0),
    platonicCubes: new Decimal(0),
    hepteracts: new Decimal(0),
    powder: new Decimal(0),
    singularityPoints: new Decimal(0),
    ants: new Decimal(10),
  },

  counters: {
    coinsThisPrestige: new Decimal(100),
    coinsThisTranscension: new Decimal(100),
    coinsThisReincarnation: new Decimal(100),
    coinsThisAscension: new Decimal(100),
    coinsThisSingularity: new Decimal(100),
    coinsThisChallenge: new Decimal(100),
    coinsTotal: new Decimal(100),
    prestigeCount: 0,
    transcensionCount: 0,
    reincarnationCount: 0,
    ascensionCount: 0,
    singularityCount: 0,
    antsSacrificed: new Decimal(0),
  },

  buildings: createDefaultBuildings(),
  generatedBuildings: createDefaultGeneratedBuildings(),
  accelerators: new Decimal(0),
  multipliers: new Decimal(0),
  acceleratorBoosts: 0,

  upgrades: {},

  challengeCompletions: {},
  activeChallenge: null,

  runes: createDefaultRunes(),
  talismans: createDefaultTalismans(),

  ambrosiaUpgrades: {},
  quarkUpgrades: {},
  cubeUpgrades: {},
  cubeBlessings: {},
  hepteractUpgrades: {},
  singularityUpgrades: {},

  antProducers: createDefaultAntProducers(),
  generatedAntProducers: createDefaultGeneratedAntProducers(),
  antUpgrades: {},
  antSacrificeCount: 0,

  activeSingularityChallenge: null,
  singularityChallengeCompletions: {},

  settings: {
    language: 'en',
    theme: 'dark',
    autosave: true,
    buyAmount: 1,
    notation: 'standard',
    animations: true,
    timeWarp: 1,
  },
})
