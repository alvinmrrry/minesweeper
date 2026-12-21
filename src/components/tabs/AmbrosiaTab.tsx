import { useTranslation } from 'react-i18next'
import { Panel, Card, Button, Chip, LockHint, StatLine, useFormat } from '../ui'
import { useGameStore } from '../../game/store'
import { isAmbrosiaUnlocked, getScalingCost } from '../../game/formulas'
import { AMBROSIA_UPGRADE_BY_ID } from '../../game/data'
import Decimal from 'decimal.js'

export default function AmbrosiaTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { fmt } = useFormat()

  const { ambrosia, redAmbrosia, blueAmbrosia } = game.resources
  const isUnlocked = isAmbrosiaUnlocked(game)

  return (
    <Panel
      title={t('ambrosia.title')}
      subtitle={t('ambrosia.subtitle')}
      right={isUnlocked ? null : <LockHint>{t('ambrosia.lockedHint')}</LockHint>}
    >
      {isUnlocked && (
        <>
          <div className="flex gap-2 mb-4">
            <Chip icon="💚" label={t('ambrosia.green')} value={fmt(ambrosia)} />
            <Chip icon="❤️" label={t('ambrosia.red')} value={fmt(redAmbrosia)} />
            <Chip icon="💙" label={t('ambrosia.blue')} value={fmt(blueAmbrosia)} />
          </div>
          <div className="grid-cards">
            {Object.values(AMBROSIA_UPGRADE_BY_ID).map((def) => {
              const level = game.ambrosiaUpgrades[def.id] ?? 0
              const ambrosiaCost = getScalingCost(def.baseAmbrosiaCost, def.ambrosiaCostGrowth, level)
              const redCost = def.redAmbrosiaBaseCost ? new Decimal(def.redAmbrosiaBaseCost).mul(level + 1) : new Decimal(0)
              const blueCost = def.blueAmbrosiaBaseCost ? new Decimal(def.blueAmbrosiaBaseCost).mul(level + 1) : new Decimal(0)
              const canAfford =
                game.resources.ambrosia.gte(ambrosiaCost) &&
                game.resources.redAmbrosia.gte(def.redAmbrosiaBaseCost ? redCost : 0) &&
                game.resources.blueAmbrosia.gte(def.blueAmbrosiaBaseCost ? blueCost : 0)

              return (
                <Card key={def.id} className="card-group">
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{def.icon}</div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-md mb-1">{def.name}</h3>
                      <p className="text-sm text-muted mb-2">{def.description}</p>
                      <div className="text-sm">
                        <span className="badge badge-success">Level {level}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-sm">
                    <StatLine label={t('common.cost')} value={`${fmt(ambrosiaCost)} ${t('ambrosia.green')}`} />
                    {def.redAmbrosiaBaseCost && <StatLine label={t('ambrosia.red')} value={`${fmt(redCost)} ${t('ambrosia.red')}`} />}
                    {def.blueAmbrosiaBaseCost && <StatLine label={t('ambrosia.blue')} value={`${fmt(blueCost)} ${t('ambrosia.blue')}`} />}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      variant={canAfford ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => useGameStore.getState().buyAmbrosiaUpgrade(def.id)}
                      disabled={!canAfford || !isUnlocked}
                    >
                      {t('common.buy')}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </Panel>
  )
}
