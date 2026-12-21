import { useTranslation } from 'react-i18next'
import { useGameStore } from '../game/store'
import { getCoinProductionPerSecond } from '../game/formulas'
import { useFormat } from './ui'
import type { ResourceKey } from '../game/types'

interface ResourceMeta {
  key: ResourceKey
  icon: string
  labelKey: string
}

const EXTRA_RESOURCES: ResourceMeta[] = [
  { key: 'diamonds', icon: '💎', labelKey: 'common.diamonds' },
  { key: 'mythos', icon: '🌟', labelKey: 'common.mythos' },
  { key: 'particles', icon: '⚛️', labelKey: 'common.particles' },
  { key: 'obtainium', icon: '💫', labelKey: 'common.obtainium' },
  { key: 'offerings', icon: '🎁', labelKey: 'common.offerings' },
  { key: 'quarks', icon: '🧲', labelKey: 'common.quarks' },
  { key: 'goldenQuarks', icon: '🥇', labelKey: 'common.goldenQuarks' },
  { key: 'ambrosia', icon: '🌸', labelKey: 'common.ambrosia' },
  { key: 'redAmbrosia', icon: '🔴', labelKey: 'common.redAmbrosia' },
  { key: 'blueAmbrosia', icon: '🔵', labelKey: 'common.blueAmbrosia' },
  { key: 'wowCubes', icon: '🧊', labelKey: 'common.wowCubes' },
  { key: 'tesseracts', icon: '🔳', labelKey: 'common.tesseracts' },
  { key: 'hypercubes', icon: '🔲', labelKey: 'common.hypercubes' },
  { key: 'platonicCubes', icon: '🔷', labelKey: 'common.platonicCubes' },
  { key: 'hepteracts', icon: '🔺', labelKey: 'common.hepteracts' },
  { key: 'powder', icon: '✨', labelKey: 'common.powder' },
  { key: 'singularityPoints', icon: '🌀', labelKey: 'common.singularityPoints' },
  { key: 'ants', icon: '🐜', labelKey: 'common.ants' },
]

export default function CurrencyHeader() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const saveNow = useGameStore((s) => s.saveNow)
  const loadNow = useGameStore((s) => s.loadNow)
  const { fmt } = useFormat()
  const coinsPerSecond = getCoinProductionPerSecond(game)

  const showResource = (key: ResourceKey): boolean => {
    if (key === 'ants') return true
    if (game.resources[key].gt(0)) return true
    switch (key) {
      case 'diamonds':
        return game.counters.prestigeCount > 0
      case 'mythos':
        return game.counters.transcensionCount > 0
      case 'particles':
        return game.counters.reincarnationCount > 0
      case 'obtainium':
      case 'ambrosia':
      case 'redAmbrosia':
      case 'blueAmbrosia':
        return game.counters.ascensionCount > 0
      case 'offerings':
        return game.counters.ascensionCount > 0 || game.antSacrificeCount > 0
      case 'singularityPoints':
        return game.counters.singularityCount > 0
      case 'wowCubes':
        return Object.values(game.challengeCompletions).some((c) => c > 0)
      case 'quarks':
        return Object.values(game.challengeCompletions).some((c) => c > 0)
      default:
        return false
    }
  }

  return (
    <header className="app-header">
      <div className="row-wrap items-center justify-between w-full">
        <div className="row-wrap items-center">
          <div className="text-2xl font-extrabold gold-text">{t('app.title')}</div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={saveNow}>
            {t('settings.saveGame')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadNow}>
            {t('settings.loadGame')}
          </button>
        </div>

        <div className="row-wrap items-center">
          <span className="chip" title={t('header.coins')}>
            <span aria-hidden>🪙</span>
            <span className="muted">{t('header.coins')}</span>
            <span className="chip-value mono">{fmt(game.resources.coins)}</span>
          </span>
          <span className="chip" title={t('header.coinsPerSecond')}>
            <span aria-hidden>📈</span>
            <span className="chip-value mono">{fmt(coinsPerSecond)} /s</span>
          </span>
          {EXTRA_RESOURCES.filter((r) => showResource(r.key)).map((r) => {
            const label = t(r.labelKey)
            return (
              <span key={r.key} className="chip" title={label}>
                <span aria-hidden>{r.icon}</span>
                <span className="muted">{label}</span>
                <span className="chip-value mono">{fmt(game.resources[r.key])}</span>
              </span>
            )
          })}
        </div>
      </div>
    </header>
  )
}
