import { useTranslation } from 'react-i18next'
import { Panel, Card, Button, StatLine, LockHint, useFormat } from '../ui'
import { useGameStore } from '../../game/store'
import { isTalismanUnlocked, getTalismanCost } from '../../game/formulas'
import { TALISMAN_BY_ID, TALISMAN_RARITY_NAMES } from '../../game/data'

export default function TalismanTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { fmt } = useFormat()

  const { offerings, obtainium } = game.resources
  const talismans = game.talismans
  const isUnlocked = isTalismanUnlocked(game)

  return (
    <Panel
      title={t('talisman.title')}
      subtitle={t('talisman.subtitle')}
      right={isUnlocked ? null : <LockHint>{t('talisman.lockedHint')}</LockHint>}
    >
      {isUnlocked && (
        <>
          <div className="grid-cards">
            {Object.values(TALISMAN_BY_ID).map((def) => {
              const level = talismans[def.id] ?? 0
              const cost = getTalismanCost(game, def.id)
              const canAfford = offerings.gte(cost.offerings) && obtainium.gte(cost.obtainium)

              return (
                <Card key={def.id} className="card-group">
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{def.icon}</div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-md mb-1">{def.name}</h3>
                      <p className="text-sm text-muted mb-2">{def.description}</p>
                      <div className="text-sm">
                        <span className="badge badge-success bg-green-500/20 text-green-400">Level {level}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-sm">
                    <StatLine label={t('common.offerings')} value={fmt(cost.offerings)} />
                    <StatLine label={t('common.obtainium')} value={fmt(cost.obtainium)} />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      variant={canAfford ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => useGameStore.getState().buyTalisman(def.id)}
                      disabled={!canAfford || !isUnlocked}
                    >
                      {t('talisman.upgrade')}
                    </Button>
                    <Button
                      variant="gold"
                      size="sm"
                      onClick={() => useGameStore.getState().enhanceTalismanRarity(def.id)}
                      disabled={(game.talismanRarity[def.id] ?? 1) >= 6}
                    >
                      {TALISMAN_RARITY_NAMES[(game.talismanRarity[def.id] ?? 1) - 1]} ↑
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
