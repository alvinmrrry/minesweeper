import Decimal from 'decimal.js'
import {
  ANT_PRODUCERS,
  CORRUPTIONS,
  DIAMOND_BUILDINGS,
  MYTHOS_BUILDINGS,
  PARTICLE_BUILDINGS,
  RUNES,
  SAVE_VERSION,
  TALISMANS,
  TESSERACT_BUILDINGS,
} from './data'
import type {
  AntProducerId,
  CoinBuildingId,
  CorruptionId,
  DiamondBuildingId,
  GameState,
  MythosBuildingId,
  ParticleBuildingId,
  RuneId,
  RuneState,
  TalismanId,
  TesseractBuildingId,
} from './types'

export const createDefaultRunes = (): Record<RuneId, RuneState> => {
  const runes = {} as Record<RuneId, RuneState>
  for (const r of RUNES) {
    runes[r.id] = { xp: new Decimal(0), level: 0 }
  }
  return runes
}

export const createDefaultRuneLevels = (): Record<RuneId, number> => {
  const out = {} as Record<RuneId, number>
  for (const r of RUNES) {
    out[r.id] = 0
  }
  return out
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

export const createDefaultDiamondBuildings = (): Record<DiamondBuildingId, number> =>
  Object.fromEntries(DIAMOND_BUILDINGS.map((b) => [b.id, 0])) as Record<DiamondBuildingId, number>

export const createDefaultGeneratedDiamondBuildings = (): Record<DiamondBuildingId, Decimal> =>
  Object.fromEntries(DIAMOND_BUILDINGS.map((b) => [b.id, new Decimal(0)])) as Record<DiamondBuildingId, Decimal>

export const createDefaultMythosBuildings = (): Record<MythosBuildingId, number> =>
  Object.fromEntries(MYTHOS_BUILDINGS.map((b) => [b.id, 0])) as Record<MythosBuildingId, number>

export const createDefaultGeneratedMythosBuildings = (): Record<MythosBuildingId, Decimal> =>
  Object.fromEntries(MYTHOS_BUILDINGS.map((b) => [b.id, new Decimal(0)])) as Record<MythosBuildingId, Decimal>

export const createDefaultParticleBuildings = (): Record<ParticleBuildingId, number> =>
  Object.fromEntries(PARTICLE_BUILDINGS.map((b) => [b.id, 0])) as Record<ParticleBuildingId, number>

export const createDefaultGeneratedParticleBuildings = (): Record<ParticleBuildingId, Decimal> =>
  Object.fromEntries(PARTICLE_BUILDINGS.map((b) => [b.id, new Decimal(0)])) as Record<ParticleBuildingId, Decimal>

export const createDefaultTesseractBuildings = (): Record<TesseractBuildingId, number> =>
  Object.fromEntries(TESSERACT_BUILDINGS.map((b) => [b.id, 0])) as Record<TesseractBuildingId, number>

export const createDefaultGeneratedTesseractBuildings = (): Record<TesseractBuildingId, Decimal> =>
  Object.fromEntries(TESSERACT_BUILDINGS.map((b) => [b.id, new Decimal(0)])) as Record<TesseractBuildingId, Decimal>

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

export const createDefaultTalismans = (): Record<TalismanId, number> =>
  Object.fromEntries(TALISMANS.map((t) => [t.id, 0])) as Record<TalismanId, number>

export const createDefaultTalismanRarity = (): Record<TalismanId, number> =>
  Object.fromEntries(TALISMANS.map((t) => [t.id, 1])) as Record<TalismanId, number>

export const createDefaultCorruptions = (): Record<CorruptionId, number> =>
  Object.fromEntries(CORRUPTIONS.map((c) => [c.id, 0])) as Record<CorruptionId, number>

export const createInitialState = (): GameState => ({
  saveVersion: SAVE_VERSION,
  lastSave: Date.now(),
  lastTick: Date.now(),
  playTime: 0,

  resources: {
    coins: new Decimal(100),
    diamonds: new Decimal(0),
    crystals: new Decimal(0),
    mythos: new Decimal(0),
    mythosShards: new Decimal(0),
    particles: new Decimal(0),
    atoms: new Decimal(0),
    obtainium: new Decimal(0),
    offerings: new Decimal(0),
    quarks: new Decimal(0),
    goldenQuarks: new Decimal(0),
    ambrosia: new Decimal(0),
    redAmbrosia: new Decimal(0),
    blueAmbrosia: new Decimal(0),
    wowCubes: new Decimal(0),
    tesseracts: new Decimal(0),
    constant: new Decimal(0),
    hypercubes: new Decimal(0),
    platonicCubes: new Decimal(0),
    hepteracts: new Decimal(0),
    octeracts: new Decimal(0),
    powder: new Decimal(0),
    singularityPoints: new Decimal(0),
    ants: new Decimal(10),
    antCrumbs: new Decimal(0),
    talismanShards: new Decimal(0),
    commonFragments: new Decimal(0),
    uncommonFragments: new Decimal(0),
    rareFragments: new Decimal(0),
    epicFragments: new Decimal(0),
    legendaryFragments: new Decimal(0),
    mythicalFragments: new Decimal(0),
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
    highestAscensionScore: new Decimal(0),
  },

  buildings: createDefaultBuildings(),
  generatedBuildings: createDefaultGeneratedBuildings(),
  diamondBuildings: createDefaultDiamondBuildings(),
  generatedDiamondBuildings: createDefaultGeneratedDiamondBuildings(),
  mythosBuildings: createDefaultMythosBuildings(),
  generatedMythosBuildings: createDefaultGeneratedMythosBuildings(),
  particleBuildings: createDefaultParticleBuildings(),
  generatedParticleBuildings: createDefaultGeneratedParticleBuildings(),
  tesseractBuildings: createDefaultTesseractBuildings(),
  generatedTesseractBuildings: createDefaultGeneratedTesseractBuildings(),

  accelerators: new Decimal(0),
  multipliers: new Decimal(0),
  acceleratorBoosts: 0,

  upgrades: {},
  researches: {},

  challengeCompletions: {},
  activeChallenge: null,

  corruptions: createDefaultCorruptions(),
  nextCorruptions: createDefaultCorruptions(),

  runes: createDefaultRunes(),
  runeBlessings: createDefaultRuneLevels(),
  runeSpirits: createDefaultRuneLevels(),

  talismans: createDefaultTalismans(),
  talismanRarity: createDefaultTalismanRarity(),

  ambrosiaUpgrades: {},
  quarkUpgrades: {},
  shopUpgrades: {},
  cubeUpgrades: {},
  cubeBlessings: {},
  platonicUpgrades: {},
  hepteractUpgrades: {},
  octeractUpgrades: {},
  singularityUpgrades: {},

  antProducers: createDefaultAntProducers(),
  generatedAntProducers: createDefaultGeneratedAntProducers(),
  antUpgrades: {},
  antSacrificeCount: 0,

  activeSingularityChallenge: null,
  singularityChallengeCompletions: {},

  automation: {
    coinBuildings: false,
    diamondBuildings: false,
    mythosBuildings: false,
    particleBuildings: false,
    tesseractBuildings: false,
    research: false,
    runes: false,
    ants: false,
  },

  potions: {
    offeringSeconds: 0,
    obtainiumSeconds: 0,
    offeringOwned: 0,
    obtainiumOwned: 0,
  },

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
