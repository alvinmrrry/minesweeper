import { useTranslation } from 'react-i18next'
import { Panel, Card, Button, StatLine, ProgressBar, LockHint, useFormat } from '../ui'
import { useGameStore } from '../../game/store'
import { isRuneUnlocked, getRuneLevelCost } from '../../game/formulas'
import { RUNES } from '../../game/data'
import Decimal from 'decimal.js'

export default function RunesTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { fmt } = useFormat()

  const runes = game.runes
  const isUnlocked = isRuneUnlocked(game)

  return (
    <Panel
      title={t('runes.title')}
      subtitle={t('runes.subtitle')}
      right={
        isUnlocked && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => useGameStore.getState().levelAllRunes()}
          >
            {t('runes.levelUpAll')}
          </Button>
        )
      }
    >
      {!isUnlocked && <LockHint>{t('runes.lockedHint')}</LockHint>}
      {isUnlocked && (
        <div className="grid-cards">
          {RUNES.map((def) => {
            const currentRune = runes[def.id]
            const currentLevel = currentRune?.level ?? 0
            const currentXp = currentRune?.xp ?? new Decimal(0)
            const nextCost = getRuneLevelCost(currentLevel)
            const canAfford = currentXp.gte(nextCost)

            return (
              <Card key={def.id} className="card-group">
                <div className="flex items-start gap-3">
                  <span
                    className="text-2xl"
                    style={{ color: def.color }}
                  >
                    {def.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-md mb-1">{def.name}</h3>
                    <p className="text-sm text-muted mb-2">{def.description}</p>
                    <div className="text-sm">
                      <span className="badge badge-success bg-green-500/20 text-green-400">Level {currentLevel}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <StatLine label={t('runes.xp')} value={fmt(currentXp)} />
                </div>
                <ProgressBar value={currentXp} max={nextCost} />
                <div className="mt-2 text-sm text-muted">
                  <span className="mono">{fmt(nextCost)} {t('runes.xp')}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    variant={canAfford ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => useGameStore.getState().levelRune(def.id)}
                    disabled={!canAfford || !isUnlocked}
                  >
                    {t('runes.levelUp')}
                  </Button>
                  <Button
                    variant="gold"
                    size="sm"
                    onClick={() => useGameStore.getState().sacrificeOfferingsToRune(def.id)}
                    disabled={game.resources.offerings.lt(1)}
                  >
                    Sacrifice Offerings
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => useGameStore.getState().upgradeRuneBlessing(def.id)}
                  >
                    Blessing Lv.{game.runeBlessings[def.id] ?? 0}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => useGameStore.getState().upgradeRuneSpirit(def.id)}
                  >
                    Spirit Lv.{game.runeSpirits[def.id] ?? 0}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </Panel>
  )
}
