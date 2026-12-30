import Decimal from 'decimal.js'
import { useTranslation } from 'react-i18next'
import { Panel, Card, Button, StatLine, LockHint, useFormat } from '../ui'
import { useGameStore } from '../../game/store'
import { getEffects, isQuarksUnlocked, getScalingCost, getScaledCost } from '../../game/formulas'
import { POTION_QUARK_COST, QUARK_UPGRADE_BY_ID, SHOP_UPGRADES } from '../../game/data'

export default function QuarksTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { fmt } = useFormat()
  const formatEffect = (kind: string, valuePerLevel: number, level: number): string => {
    if (kind === 'startCoins') {
      return t('quarks.startCoins', { amount: fmt(new Decimal(10).pow(level).mul(100)) })
    }
    if (kind === 'offlineSpeed') {
      return t('quarks.offlineSpeed', { value: fmt(valuePerLevel * level * 100, 1) })
    }
    return `+${fmt(valuePerLevel * level * 100, 1)}%`
  }

  const { quarkMult } = getEffects(game)
  const quarkUpgrades = game.quarkUpgrades
  const isUnlocked = isQuarksUnlocked(game)

  return (
    <Panel
      title={t('quarks.title')}
      subtitle={t('quarks.subtitle')}
      right={isUnlocked ? null : <LockHint>{t('quarks.lockedHint')}</LockHint>}
    >
      {isUnlocked && (
        <>
          <Card className="mb-4">
            <StatLine label={t('quarks.quarkMult')} value={`${fmt(quarkMult)}x`} />
          </Card>
          <div className="grid-cards">
            {Object.values(QUARK_UPGRADE_BY_ID).map((def) => {
              const level = quarkUpgrades[def.id] ?? 0
              const cost = getScalingCost(def.baseCost, def.costGrowth, level)
              const canAfford = game.resources.quarks.gte(cost)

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
                    <StatLine label={t('common.effect')} value={formatEffect(def.effectKind, def.valuePerLevel, level)} />
                    <StatLine label={t('common.cost')} value={t('quarks.cost', { amount: fmt(cost) })} />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      variant={canAfford ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => useGameStore.getState().buyQuarkUpgrade(def.id)}
                      disabled={!canAfford || !isUnlocked}
                    >
                      {t('common.buy')}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>

          <h3 className="font-semibold mt-6 mb-2">🧪 Quark Shop — Potions</h3>
          <div className="grid-cards mb-6">
            <Card>
              <div className="font-semibold">🎁 Offering Potion (2x Offerings for 5m)</div>
              <StatLine label="Owned" value={String(game.potions.offeringOwned)} />
              <StatLine label="Active" value={`${Math.ceil(game.potions.offeringSeconds)}s`} />
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  disabled={game.resources.quarks.lt(POTION_QUARK_COST)}
                  onClick={() => useGameStore.getState().buyPotion('offering')}
                >
                  Buy ({POTION_QUARK_COST} Quarks)
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  disabled={game.potions.offeringOwned <= 0}
                  onClick={() => useGameStore.getState().usePotion('offering')}
                >
                  Use
                </Button>
              </div>
            </Card>
            <Card>
              <div className="font-semibold">💫 Obtainium Potion (2x Obtainium for 5m)</div>
              <StatLine label="Owned" value={String(game.potions.obtainiumOwned)} />
              <StatLine label="Active" value={`${Math.ceil(game.potions.obtainiumSeconds)}s`} />
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  disabled={game.resources.quarks.lt(POTION_QUARK_COST)}
                  onClick={() => useGameStore.getState().buyPotion('obtainium')}
                >
                  Buy ({POTION_QUARK_COST} Quarks)
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  disabled={game.potions.obtainiumOwned <= 0}
                  onClick={() => useGameStore.getState().usePotion('obtainium')}
                >
                  Use
                </Button>
              </div>
            </Card>
          </div>

          <h3 className="font-semibold mb-2">🛒 Quark Shop — Permanent Upgrades</h3>
          <div className="grid-cards">
            {SHOP_UPGRADES.map((def) => {
              const level = game.shopUpgrades[def.id] ?? 0
              const maxed = level >= def.maxLevel
              const cost = getScaledCost(def.baseCost, def.costGrowth, level)
              const canAfford = !maxed && game.resources.quarks.gte(cost)
              return (
                <Card key={def.id}>
                  <div className="font-semibold">
                    {def.icon} {def.name} (Lv. {level}/{def.maxLevel})
                  </div>
                  <p className="text-xs muted mt-1">{def.description}</p>
                  <StatLine label="Cost" value={maxed ? 'Maxed' : `${fmt(cost)} Quarks`} />
                  <div className="mt-3">
                    <Button
                      size="sm"
                      variant={canAfford ? 'primary' : 'ghost'}
                      disabled={!canAfford}
                      onClick={() => useGameStore.getState().buyShopUpgrade(def.id)}
                    >
                      {maxed ? 'Maxed' : t('common.buy')}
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
