import Decimal from 'decimal.js'
import {
  ANT_PRODUCERS,
  ANT_GENERATION_FACTOR,
  BUILDING_BY_ID,
  BUILDING_GENERATION_FACTOR,
  CHALLENGE_BY_ID,
  COIN_BUILDINGS,
  CORRUPTIONS,
  DIAMOND_BUILDINGS,
  MYTHOS_BUILDINGS,
  PARTICLE_BUILDINGS,
  RUNES,
  SAVE_VERSION,
  SINGULARITY_CHALLENGE_BY_ID,
  TALISMANS,
  TESSERACT_BUILDINGS,
} from './data'
import {
  getAcceleratorEffect,
  getEffects,
  getMultiplierEffect,
  getRestrictions,
} from './formulas'
import {
  createDefaultAntProducers,
  createDefaultBuildings,
  createDefaultGeneratedAntProducers,
  createDefaultGeneratedBuildings,
  createDefaultRunes,
  createDefaultTalismans,
  createInitialState,
} from './initial'
import type {
  AntProducerId,
  CoinBuildingId,
  GameState,
  RuneId,
  SettingsState,
  TalismanId,
} from './types'

export const SAVE_STORAGE_KEY = 'synergism-save'

// ---------------------------------------------------------------------------
// Deep clone for Decimal-bearing objects
// ---------------------------------------------------------------------------
export function cloneState<T>(value: T): T {
  if (value instanceof Decimal) {
    return new Decimal(value) as unknown as T
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneState(item)) as unknown as T
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = cloneState(item)
    }
    return out as T
  }
  return value
}

// ---------------------------------------------------------------------------
// Serialization
// ---------------------------------------------------------------------------
export function serializeState(state: GameState): any {
  return {
    saveVersion: SAVE_VERSION,
    lastSave: Date.now(),
    lastTick: Date.now(),
    playTime: state.playTime,
    resources: Object.fromEntries(
      Object.entries(state.resources).map(([k, v]) => [k, v.toString()]),
    ),
    counters: {
      coinsThisPrestige: state.counters.coinsThisPrestige.toString(),
      coinsThisTranscension: state.counters.coinsThisTranscension.toString(),
      coinsThisReincarnation: state.counters.coinsThisReincarnation.toString(),
      coinsThisAscension: state.counters.coinsThisAscension.toString(),
      coinsThisSingularity: state.counters.coinsThisSingularity.toString(),
      coinsThisChallenge: state.counters.coinsThisChallenge.toString(),
      coinsTotal: state.counters.coinsTotal.toString(),
      antsSacrificed: state.counters.antsSacrificed.toString(),
      prestigeCount: state.counters.prestigeCount,
      transcensionCount: state.counters.transcensionCount,
      reincarnationCount: state.counters.reincarnationCount,
      ascensionCount: state.counters.ascensionCount,
      singularityCount: state.counters.singularityCount,
    },
    buildings: { ...state.buildings },
    generatedBuildings: Object.fromEntries(
      Object.entries(state.generatedBuildings).map(([k, v]) => [k, v.toString()]),
    ),
    diamondBuildings: { ...state.diamondBuildings },
    generatedDiamondBuildings: Object.fromEntries(
      Object.entries(state.generatedDiamondBuildings).map(([k, v]) => [k, v.toString()]),
    ),
    mythosBuildings: { ...state.mythosBuildings },
    generatedMythosBuildings: Object.fromEntries(
      Object.entries(state.generatedMythosBuildings).map(([k, v]) => [k, v.toString()]),
    ),
    particleBuildings: { ...state.particleBuildings },
    generatedParticleBuildings: Object.fromEntries(
      Object.entries(state.generatedParticleBuildings).map(([k, v]) => [k, v.toString()]),
    ),
    tesseractBuildings: { ...state.tesseractBuildings },
    generatedTesseractBuildings: Object.fromEntries(
      Object.entries(state.generatedTesseractBuildings).map(([k, v]) => [k, v.toString()]),
    ),
    accelerators: state.accelerators.toString(),
    multipliers: state.multipliers.toString(),
    acceleratorBoosts: state.acceleratorBoosts,
    upgrades: { ...state.upgrades },
    researches: { ...state.researches },
    challengeCompletions: { ...state.challengeCompletions },
    activeChallenge: state.activeChallenge,
    corruptions: { ...state.corruptions },
    nextCorruptions: { ...state.nextCorruptions },
    runes: Object.fromEntries(
      Object.entries(state.runes).map(([k, v]) => [k, { xp: v.xp.toString(), level: v.level }]),
    ),
    runeBlessings: { ...state.runeBlessings },
    runeSpirits: { ...state.runeSpirits },
    talismans: { ...state.talismans },
    talismanRarity: { ...state.talismanRarity },
    ambrosiaUpgrades: { ...state.ambrosiaUpgrades },
    quarkUpgrades: { ...state.quarkUpgrades },
    shopUpgrades: { ...state.shopUpgrades },
    cubeUpgrades: { ...state.cubeUpgrades },
    cubeBlessings: { ...state.cubeBlessings },
    platonicUpgrades: { ...state.platonicUpgrades },
    hepteractUpgrades: { ...state.hepteractUpgrades },
    octeractUpgrades: { ...state.octeractUpgrades },
    singularityUpgrades: { ...state.singularityUpgrades },
    antProducers: { ...state.antProducers },
    generatedAntProducers: Object.fromEntries(
      Object.entries(state.generatedAntProducers).map(([k, v]) => [k, v.toString()]),
    ),
    antUpgrades: { ...state.antUpgrades },
    antSacrificeCount: state.antSacrificeCount,
    activeSingularityChallenge: state.activeSingularityChallenge,
    singularityChallengeCompletions: { ...state.singularityChallengeCompletions },
    automation: { ...state.automation },
    potions: { ...state.potions },
    settings: { ...state.settings },
  }
}

const dec = (value: unknown, fallback: Decimal.Value): Decimal => {
  try {
    if (value === null || value === undefined) return new Decimal(fallback)
    const d = new Decimal(value as Decimal.Value)
    return d.isFinite() ? d : new Decimal(fallback)
  } catch {
    return new Decimal(fallback)
  }
}

const num = (value: unknown, fallback: number): number => {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

const numRecord = (value: unknown): Record<string, number> => {
  const out: Record<string, number> = {}
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
    }
  }
  return out
}


export function deserializeState(raw: any): GameState {
  const base = createInitialState()
  if (!raw || typeof raw !== 'object') return base

  const resources = base.resources
  if (raw.resources && typeof raw.resources === 'object') {
    for (const key of Object.keys(resources) as Array<keyof typeof resources>) {
      resources[key] = dec(raw.resources[key], resources[key])
    }
  }

  const counters = base.counters
  if (raw.counters && typeof raw.counters === 'object') {
    counters.coinsThisPrestige = dec(raw.counters.coinsThisPrestige, counters.coinsThisPrestige)
    counters.coinsThisTranscension = dec(raw.counters.coinsThisTranscension, counters.coinsThisTranscension)
    counters.coinsThisReincarnation = dec(raw.counters.coinsThisReincarnation, counters.coinsThisReincarnation)
    counters.coinsThisAscension = dec(raw.counters.coinsThisAscension, counters.coinsThisAscension)
    counters.coinsThisSingularity = dec(raw.counters.coinsThisSingularity, counters.coinsThisSingularity)
    counters.coinsThisChallenge = dec(raw.counters.coinsThisChallenge, counters.coinsThisChallenge)
    counters.coinsTotal = dec(raw.counters.coinsTotal, counters.coinsTotal)
    counters.antsSacrificed = dec(raw.counters.antsSacrificed, counters.antsSacrificed)
    counters.prestigeCount = Math.max(0, Math.floor(num(raw.counters.prestigeCount, counters.prestigeCount)))
    counters.transcensionCount = Math.max(0, Math.floor(num(raw.counters.transcensionCount, counters.transcensionCount)))
    counters.reincarnationCount = Math.max(0, Math.floor(num(raw.counters.reincarnationCount, counters.reincarnationCount)))
    counters.ascensionCount = Math.max(0, Math.floor(num(raw.counters.ascensionCount, counters.ascensionCount)))
    counters.singularityCount = Math.max(0, Math.floor(num(raw.counters.singularityCount, counters.singularityCount)))
  }

  base.buildings = createDefaultBuildings()
  if (raw.buildings && typeof raw.buildings === 'object') {
    for (const def of COIN_BUILDINGS) {
      base.buildings[def.id as CoinBuildingId] = Math.max(0, Math.floor(num(raw.buildings[def.id], 0)))
    }
  }

  base.generatedBuildings = createDefaultGeneratedBuildings()
  if (raw.generatedBuildings && typeof raw.generatedBuildings === 'object') {
    for (const def of COIN_BUILDINGS) {
      base.generatedBuildings[def.id] = dec(raw.generatedBuildings[def.id], 0)
    }
  } else {
    // Version 1 saves stored the total building count in `buildings` (no generated split).
    // Move the legacy count into generatedBuildings only, so owned stays 0 (no double count).
    if (raw.buildings && typeof raw.buildings === 'object') {
      for (const def of COIN_BUILDINGS) {
        const legacy = dec(raw.buildings[def.id], 0)
        base.generatedBuildings[def.id] = legacy
        base.buildings[def.id] = 0
      }
    }
  }

  base.accelerators = dec(raw.accelerators, 0)
  base.multipliers = dec(raw.multipliers, 0)
  base.acceleratorBoosts = Math.max(0, Math.floor(num(raw.acceleratorBoosts, 0)))

  base.upgrades = numRecord(raw.upgrades)
  base.challengeCompletions = {}
  if (raw.challengeCompletions && typeof raw.challengeCompletions === 'object') {
    for (const [key, value] of Object.entries(raw.challengeCompletions)) {
      const id = Number(key)
      if (CHALLENGE_BY_ID[id] && typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        base.challengeCompletions[id] = Math.min(1000, Math.floor(value))
      }
    }
  }
  base.activeChallenge =
    typeof raw.activeChallenge === 'number' && CHALLENGE_BY_ID[raw.activeChallenge]
      ? raw.activeChallenge
      : null

  base.runes = createDefaultRunes()
  if (raw.runes && typeof raw.runes === 'object') {
    for (const def of RUNES) {
      const entry = raw.runes[def.id] as { xp?: unknown; level?: unknown } | undefined
      base.runes[def.id as RuneId] = {
        xp: dec(entry?.xp, 0),
        level: Math.max(0, Math.floor(num(entry?.level, 0))),
      }
    }
  }

  base.talismans = createDefaultTalismans()
  if (raw.talismans && typeof raw.talismans === 'object') {
    for (const def of TALISMANS) {
      base.talismans[def.id as TalismanId] = Math.max(0, Math.floor(num(raw.talismans[def.id], 0)))
    }
  }

  base.ambrosiaUpgrades = numRecord(raw.ambrosiaUpgrades)
  base.quarkUpgrades = numRecord(raw.quarkUpgrades)
  base.shopUpgrades = numRecord(raw.shopUpgrades)
  base.cubeUpgrades = numRecord(raw.cubeUpgrades)
  base.cubeBlessings = numRecord(raw.cubeBlessings)
  base.platonicUpgrades = numRecord(raw.platonicUpgrades)
  base.hepteractUpgrades = numRecord(raw.hepteractUpgrades)
  base.octeractUpgrades = numRecord(raw.octeractUpgrades)
  base.singularityUpgrades = numRecord(raw.singularityUpgrades)
  base.researches = numRecord(raw.researches)

  if (raw.diamondBuildings && typeof raw.diamondBuildings === 'object') {
    for (const def of DIAMOND_BUILDINGS) {
      base.diamondBuildings[def.id] = Math.max(0, Math.floor(num(raw.diamondBuildings[def.id], 0)))
    }
  }
  if (raw.generatedDiamondBuildings && typeof raw.generatedDiamondBuildings === 'object') {
    for (const def of DIAMOND_BUILDINGS) {
      base.generatedDiamondBuildings[def.id] = dec(raw.generatedDiamondBuildings[def.id], 0)
    }
  }
  if (raw.mythosBuildings && typeof raw.mythosBuildings === 'object') {
    for (const def of MYTHOS_BUILDINGS) {
      base.mythosBuildings[def.id] = Math.max(0, Math.floor(num(raw.mythosBuildings[def.id], 0)))
    }
  }
  if (raw.generatedMythosBuildings && typeof raw.generatedMythosBuildings === 'object') {
    for (const def of MYTHOS_BUILDINGS) {
      base.generatedMythosBuildings[def.id] = dec(raw.generatedMythosBuildings[def.id], 0)
    }
  }
  if (raw.particleBuildings && typeof raw.particleBuildings === 'object') {
    for (const def of PARTICLE_BUILDINGS) {
      base.particleBuildings[def.id] = Math.max(0, Math.floor(num(raw.particleBuildings[def.id], 0)))
    }
  }
  if (raw.generatedParticleBuildings && typeof raw.generatedParticleBuildings === 'object') {
    for (const def of PARTICLE_BUILDINGS) {
      base.generatedParticleBuildings[def.id] = dec(raw.generatedParticleBuildings[def.id], 0)
    }
  }
  if (raw.tesseractBuildings && typeof raw.tesseractBuildings === 'object') {
    for (const def of TESSERACT_BUILDINGS) {
      base.tesseractBuildings[def.id] = Math.max(0, Math.floor(num(raw.tesseractBuildings[def.id], 0)))
    }
  }
  if (raw.generatedTesseractBuildings && typeof raw.generatedTesseractBuildings === 'object') {
    for (const def of TESSERACT_BUILDINGS) {
      base.generatedTesseractBuildings[def.id] = dec(raw.generatedTesseractBuildings[def.id], 0)
    }
  }
  if (raw.corruptions && typeof raw.corruptions === 'object') {
    for (const def of CORRUPTIONS) {
      base.corruptions[def.id] = Math.min(def.maxLevel, Math.max(0, Math.floor(num(raw.corruptions[def.id], 0))))
    }
  }
  if (raw.nextCorruptions && typeof raw.nextCorruptions === 'object') {
    for (const def of CORRUPTIONS) {
      base.nextCorruptions[def.id] = Math.min(def.maxLevel, Math.max(0, Math.floor(num(raw.nextCorruptions[def.id], 0))))
    }
  }
  if (raw.runeBlessings && typeof raw.runeBlessings === 'object') {
    for (const def of RUNES) {
      base.runeBlessings[def.id] = Math.max(0, Math.floor(num(raw.runeBlessings[def.id], 0)))
    }
  }
  if (raw.runeSpirits && typeof raw.runeSpirits === 'object') {
    for (const def of RUNES) {
      base.runeSpirits[def.id] = Math.max(0, Math.floor(num(raw.runeSpirits[def.id], 0)))
    }
  }
  if (raw.talismanRarity && typeof raw.talismanRarity === 'object') {
    for (const def of TALISMANS) {
      base.talismanRarity[def.id] = Math.min(6, Math.max(1, Math.floor(num(raw.talismanRarity[def.id], 1))))
    }
  }
  if (raw.automation && typeof raw.automation === 'object') {
    base.automation = { ...base.automation, ...raw.automation }
  }
  if (raw.potions && typeof raw.potions === 'object') {
    base.potions = {
      offeringSeconds: Math.max(0, num(raw.potions.offeringSeconds, 0)),
      obtainiumSeconds: Math.max(0, num(raw.potions.obtainiumSeconds, 0)),
      offeringOwned: Math.max(0, Math.floor(num(raw.potions.offeringOwned, 0))),
      obtainiumOwned: Math.max(0, Math.floor(num(raw.potions.obtainiumOwned, 0))),
    }
  }

  base.antProducers = createDefaultAntProducers()
  if (raw.antProducers && typeof raw.antProducers === 'object') {
    for (const def of ANT_PRODUCERS) {
      base.antProducers[def.id as AntProducerId] = Math.max(0, Math.floor(num(raw.antProducers[def.id], 0)))
    }
  }
  base.generatedAntProducers = createDefaultGeneratedAntProducers()
  if (raw.generatedAntProducers && typeof raw.generatedAntProducers === 'object') {
    for (const def of ANT_PRODUCERS) {
      base.generatedAntProducers[def.id] = dec(raw.generatedAntProducers[def.id], 0)
    }
  }

  base.antUpgrades = numRecord(raw.antUpgrades)
  base.antSacrificeCount = Math.max(0, Math.floor(num(raw.antSacrificeCount, 0)))
  base.activeSingularityChallenge =
    typeof raw.activeSingularityChallenge === 'string' &&
    SINGULARITY_CHALLENGE_BY_ID[raw.activeSingularityChallenge]
      ? raw.activeSingularityChallenge
      : null
  base.singularityChallengeCompletions = {}
  if (
    raw.singularityChallengeCompletions &&
    typeof raw.singularityChallengeCompletions === 'object'
  ) {
    for (const [key, value] of Object.entries(raw.singularityChallengeCompletions)) {
      if (
        SINGULARITY_CHALLENGE_BY_ID[key] &&
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= 0
      ) {
        base.singularityChallengeCompletions[key] = Math.min(1000, Math.floor(value))
      }
    }
  }

  if (raw.settings && typeof raw.settings === 'object') {
    const s = raw.settings
    const settings: SettingsState = base.settings
    base.settings = {
      language: s.language === 'zh' || s.language === 'ru' ? s.language : 'en',
      theme: s.theme === 'light' ? 'light' : 'dark',
      autosave: typeof s.autosave === 'boolean' ? s.autosave : settings.autosave,
      buyAmount: s.buyAmount === 'max' || s.buyAmount === 10 || s.buyAmount === 100 ? s.buyAmount : 1,
      notation:
        s.notation === 'scientific' || s.notation === 'engineering' ? s.notation : 'standard',
      animations: typeof s.animations === 'boolean' ? s.animations : settings.animations,
      timeWarp: s.timeWarp === 10 || s.timeWarp === 100 ? s.timeWarp : 1,
    }
  }

  base.playTime = Math.max(0, num(raw.playTime, 0))
  base.lastSave = num(raw.lastSave, Date.now())
  base.lastTick = num(raw.lastTick, Date.now())
  base.saveVersion = SAVE_VERSION
  return base
}

export function exportSave(state: GameState): string {
  return JSON.stringify(serializeState(state))
}

export function importSave(text: string): GameState {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Save data is not valid JSON')
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Save data has an invalid structure')
  }
  const data = parsed as { saveVersion?: number }
  if (data.saveVersion !== undefined && data.saveVersion > SAVE_VERSION) {
    throw new Error('Save data is from a newer version')
  }
  return deserializeState(parsed)
}

export function loadFromStorage(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY)
    if (!raw) return null
    return deserializeState(JSON.parse(raw))
  } catch (error) {
    console.error('Failed to load save:', error)
    return null
  }
}

export function saveToStorage(state: GameState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(serializeState(state)))
  } catch (error) {
    console.error('Failed to save game:', error)
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY)
  } catch (error) {
    console.error('Failed to clear save:', error)
  }
}

// ---------------------------------------------------------------------------
// Offline progress simulation
// ---------------------------------------------------------------------------
export function applyOfflineProgress(stateInput: GameState, secondsInput: number): GameState {
  // Do not simulate while inside a challenge, to keep challenge runs interactive.
  if (stateInput.activeChallenge !== null || stateInput.activeSingularityChallenge) {
    return stateInput
  }
  const seconds = Math.min(Math.max(0, secondsInput), 60 * 60 * 12)
  if (seconds <= 0) return stateInput

  const state = cloneState(stateInput)
  const effects = getEffects(state)
  const restrictions = getRestrictions(state)
  const accel = getAcceleratorEffect(state, effects)
  const mult = getMultiplierEffect(state, effects)
  const coinMult = accel.mul(mult).mul(effects.coinMult).mul(effects.allMult).mul(restrictions.productionMult)
  const buildingBaseMult = effects.buildingBaseMult

  const steps = 3600
  const dt = seconds / steps
  const buildingCounts = { ...state.buildings }
  const generated = state.generatedBuildings
  const tierIds: CoinBuildingId[] = ['workers', 'investments', 'printers', 'coinMints', 'alchemies']

  for (let step = 0; step < steps; step++) {
    // Higher tiers generate the tier below.
    for (let i = tierIds.length - 1; i >= 1; i--) {
      const id = tierIds[i]
      const lower = tierIds[i - 1]
      const def = BUILDING_BY_ID[id]
      const effective = new Decimal(buildingCounts[id]).add(generated[id])
      generated[lower] = generated[lower].add(
        effective.mul(def.baseProduction).mul(BUILDING_GENERATION_FACTOR).mul(buildingBaseMult).mul(dt),
      )
    }

    const workers = new Decimal(buildingCounts.workers).add(generated.workers)
    const coinsPerSecond = workers.mul(COIN_BUILDINGS[0].baseProduction).mul(buildingBaseMult).mul(coinMult)
    const gained = coinsPerSecond.mul(dt)
    if (gained.gt(0)) {
      state.resources.coins = state.resources.coins.add(gained)
      state.counters.coinsThisPrestige = state.counters.coinsThisPrestige.add(gained)
      state.counters.coinsThisTranscension = state.counters.coinsThisTranscension.add(gained)
      state.counters.coinsThisReincarnation = state.counters.coinsThisReincarnation.add(gained)
      state.counters.coinsThisAscension = state.counters.coinsThisAscension.add(gained)
      state.counters.coinsThisSingularity = state.counters.coinsThisSingularity.add(gained)
      state.counters.coinsThisChallenge = state.counters.coinsThisChallenge.add(gained)
      state.counters.coinsTotal = state.counters.coinsTotal.add(gained)
    }

    // Ants simulation
    const antTierIds: AntProducerId[] = ANT_PRODUCERS.map((p) => p.id)
    const antCounts = state.antProducers
    const antGen = state.generatedAntProducers
    for (let i = antTierIds.length - 1; i >= 1; i--) {
      const id = antTierIds[i]
      const lower = antTierIds[i - 1]
      const def = ANT_PRODUCERS.find((p) => p.id === id)!
      const effective = new Decimal(antCounts[id]).add(antGen[id])
      antGen[lower] = antGen[lower].add(
        effective.mul(def.baseProduction).mul(ANT_GENERATION_FACTOR).mul(effects.antMult).mul(dt),
      )
    }
    const workerAnts = new Decimal(antCounts.workers).add(antGen.workers)
    const antsPerSecond = workerAnts.mul(ANT_PRODUCERS[0].baseProduction).mul(ANT_GENERATION_FACTOR).mul(effects.antMult)
    state.resources.ants = state.resources.ants.add(antsPerSecond.mul(dt))
  }

  state.playTime += seconds
  state.lastSave = Date.now()
  state.lastTick = Date.now()
  return state
}

export function timeSinceLastSave(state: GameState): number {
  return Math.max(0, (Date.now() - state.lastSave) / 1000)
}
