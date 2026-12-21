# Synergism — Modern Fan Recreation

A complete, browser-playable recreation of the incremental game **Synergism** ([synergism.cc](https://synergism.cc/)), built with React 18, TypeScript 5, Zustand, Tailwind CSS and Vite.

The original game is created by Platonic (Kevin Bunn) and maintained by the Synergism team; its source is available at [Pseudo-Corp/SynergismOfficial](https://github.com/Pseudo-Corp/SynergismOfficial). This project is a faithful fan rebuild that reuses the official naming, currencies, building/upgrade structure and reset progression, with a tuned early-game pacing so the entire game can be experienced in a single sitting.

## Features

All 13 classic tabs are implemented and fully functional:

| Tab | What you can do |
| --- | --- |
| **Buildings** | Buy 5 tiers of Coin Buildings (Workers, Investments, Printers, Coin Mints, Alchemies) that generate the tier below, plus Accelerators, Multipliers and Accelerator Boosts. Supports buy amount 1 / 10 / 100 / Max. |
| **Upgrades** | 34 permanent upgrades across Coins, Diamonds, Mythos, Particles and Obtainium, including tier requirements. |
| **Prestige** | 5 reset tiers: Prestige (Diamonds), Transcension (Mythos), Reincarnation (Particles), Ascension (Obtainium / Offerings / Cubes / Ambrosia) and Singularity Reset. Each shows requirements, rewards, reset counts and passive bonuses. |
| **Challenges** | 15 official-inspired Challenges (No Multipliers, No Accelerators, Cost+, Sadistic Challenge I/II, …) with increasing goals, production/cost restrictions, Quark and Wow Cube rewards and completion caps. Completing Challenge 10 unlocks Ascension. |
| **Quarks** | Quark balance and 8 persistent Quark upgrades (production, reset currency gains, offline mastery, starting coins, quark gain). |
| **Ambrosia** | Ambrosia, Red Ambrosia and Blue Ambrosia plus 8 Ambrosia Modules with green/red/blue costs and production/cube/quark/offering bonuses. |
| **Runes** | 6 Runes (Speed, Duplication, Prism, Thrift, Superior Intellect, Infinite Ascent) with XP earned from resets, current bonuses and level-up + level-all buttons. |
| **Talisman** | 4 Talismans (Chronology, Midas, Metaphysics, Polymath) upgraded with Offerings and Obtainium. |
| **Cube** | Open Wow Cubes for Tesseracts / Hypercubes / Platonic Cubes, 3 Cube Blessings and 6 permanent Cube Upgrades. |
| **Hepteract** | Forge Hepteracts from Wow Cubes, refine Powder (+1% all production each) and buy 6 Hepteract Upgrades. |
| **Singularity** | Singularity reset (converts 100 Obtainium into Singularity Points, Golden Quarks, Blue Ambrosia and Hepteracts), 7 Singularity Upgrades, and 3 Singularity Challenges. |
| **Ants** | 4 Ant Producers (tiered producers generating lower tiers), 6 Ant Upgrades, ant production and Ant Sacrifice for Offerings and Wow Cubes. |
| **Settings** | Language (English / 中文 / Русский), Dark/Light theme, number notation (Standard / Scientific / Engineering), buy amount, autosave, animations, Time Warp speed (1x/10x/100x), Save/Load, Export/Import JSON saves, Hard Reset, Offline/Time Warp simulation, Statistics and Achievements. |

Additional systems:
- **Game loop**: 10 Hz production tick with Decimal.js arbitrary-precision numbers (handles numbers like `1e300+` cleanly).
- **Offline progress**: time since last save is simulated on startup (capped at 12 hours), boosted by the Offline Mastery Quark upgrade. Autosave runs every 30 seconds and on tab close.
- **Persistence**: localStorage autosave every 30 s, manual Save/Load, export/import JSON, hard reset.
- **Achievements**: 14 derived achievements shown in Settings.
- **Themes**: dark and light themes via CSS variables.
- **Localization**: UI chrome (navigation, buttons, settings controls, resource names, Prestige tier text, descriptions, hints) is localized in English, Simplified Chinese and Russian via i18next. Item/upgrade proper names and store toast notifications use English (toast keys would require an async translation layer in the store).

## Getting Started

```bash
npm install
npm run dev        # start Vite dev server (http://localhost:3000)
npm run build      # typecheck + production build
npm run preview    # preview production build
npm test           # run the Vitest test suite (38 tests)
npm run lint       # run ESLint over src
npm run typecheck  # tsc --noEmit
```

## Project Structure

```
src/
├── main.tsx                  React entry (Toaster + App)
├── App.tsx                   App shell, game loop interval, autosave, theme/i18n effects
├── index.css                 Tailwind + theme variables and component classes
├── i18n.ts                   i18next setup with en / zh / ru resources
├── game/
│   ├── types.ts              GameState, resources, counters, settings types
│   ├── data.ts               Official-inspired static data: buildings, upgrades,
│   │                         challenges, runes, talismans, quark/ambrosia/cube/
│   │                         hepteract/singularity/ant upgrades
│   ├── initial.ts            Initial state factory
│   ├── formulas.ts           Cost curves, production, reset gains, challenge goals,
│   │                         rune/talisman/upgrade effects, achievements
│   ├── save.ts               Serialization, localStorage, export/import, offline simulation
│   ├── store.ts              Zustand store + all game actions
│   └── __tests__/            Vitest unit, store and UI tests
├── components/
│   ├── ui.tsx                Shared UI primitives (Panel, Card, Button, Chip, …)
│   ├── CurrencyHeader.tsx    Resource bar with coin/s and earned currencies
│   ├── TabNav.tsx            13-tab navigation
│   └── tabs/                 One component per tab
└── utils/
    ├── formatting.ts         Decimal-aware number/time formatting
    └── notify.ts             Toast helpers
```

## Gameplay Notes

- You start with **100 Coins** and **10 Ants**.
- **Coin Buildings** form a generation chain: Alchemies generate Coin Mints → Printers → Investments → Workers, and Workers produce coins. Higher tiers are dramatically stronger.
- **Prestige**, **Transcension**, **Reincarnation**, **Ascension** and **Singularity** each grant a reset currency that gives a passive production multiplier and unlocks new upgrades/tabs.
- Use **Settings → Offline / Time Warp Simulation** (Simulate 1 Hour / 1 Day) or set **Time Warp** to 10x/100x to test late-game content quickly.
- Challenge 10 must be completed once to unlock Ascension; Ascension is required for Singularity and provides the Obtainium needed for Talisman upgrades.

## Testing

The Vitest suite (38 tests across 4 files) covers:
- Building cost curves and affordability math
- Production multipliers (accelerators, multipliers, upgrades)
- Prestige gain and requirements
- Challenge goals and scaling upgrade costs
- Offline progress simulation
- Save serialization/deserialization (including legacy fields)
- Store actions: buying, ticking, saving/loading, prestige, challenge completion, ants, cube opening
- Store actions for every tab: buildings, upgrades, prestige tiers, challenges, quarks, ambrosia, runes, talismans, cubes, hepteracts, singularity, ants, save export/import and hard reset
- Save migration/validation: legacy building counts are not double counted, invalid challenge IDs are sanitized
- Progression simulation: normal play reaches Prestige and Transcension with finite numbers (each exponent-based multiplier is individually capped at 1e1000)
- React smoke tests: shell renders all tabs, buying a Worker works, all tabs render without crashing (jsdom)

## Attribution

Inspired by [Synergism](https://synergism.cc/) by Platonic (Kevin Bunn) and the [Pseudo-Corp/SynergismOfficial](https://github.com/Pseudo-Corp/SynergismOfficial) repository. This is a non-commercial fan project and is not affiliated with the original authors.

## Known Scope / Simplifications

This is a fan recreation focused on the core incremental loop and all 13 classic Synergism tabs. It reproduces the official naming, currencies, building generation chains, reset hierarchy, challenges, runes, talismans, cubes, hepteracts, singularity and ants systems, but intentionally simplifies some deep subsystems of the full original game (e.g. Research tree, Corruption, Octeracts, Purple Reactor, Shop, Steam/Android packaging, online accounts) and tunes early-game pacing so a full playthrough is feasible in a single session. Use Settings → Time Warp / Offline simulation to explore late-game content quickly.
