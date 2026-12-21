import { useTranslation } from 'react-i18next'
import Decimal from 'decimal.js'
import { useGameStore } from '../../game/store'
import { useFormat, Card, LockHint } from '../ui'
import { UPGRADES } from '../../game/data'

export default function UpgradesTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { fmt } = useFormat()
  const store = useGameStore.getState()

  const currencyResources: Record<string, Decimal> = {
    coins: game.resources.coins,
    diamonds: game.resources.diamonds,
    mythos: game.resources.mythos,
    particles: game.resources.particles,
    obtainium: game.resources.obtainium,
  }

  type UpgradeDef = import('../../game/data').UpgradeDef

  // Group upgrades by currency
  const upgradesByCurrency: Record<string, UpgradeDef[]> = {
    coins: [],
    diamonds: [],
    mythos: [],
    particles: [],
    obtainium: [],
  }

  UPGRADES.forEach((u) => {
    if (u.currency in upgradesByCurrency) {
      upgradesByCurrency[u.currency].push(u)
    }
  })

  const currencyKeys: string[] = ['coins', 'diamonds', 'mythos', 'particles', 'obtainium']

  const currencySections = (
    <div className="grid-cards">
      {currencyKeys.map((currency) => {
        const currencyUpgrades = upgradesByCurrency[currency] ?? []
        const balance = currencyResources[currency]
        return (
          <section key={currency} className="mb-4">
            <h3 className="text-lg font-medium mb-2 flex items-center gap-2">
              <span className={currency === 'coins' ? 'text-gold' : ''}>
                {currency === 'coins' ? '🪙' : currency === 'diamonds' ? '💎' : currency === 'mythos' ? '⭐' : currency === 'particles' ? '⚛️' : '💫'}
              </span>
              <span className="uppercase tracking-wide">{currency}</span>
              <span className="mono">{fmt(balance)} {currency}</span>
            </h3>
            <div className="grid-cards">
              {currencyUpgrades.map((upgrade) => {
                const owned = game.upgrades[upgrade.id] ?? 0
                const affordable = game.resources[upgrade.currency].gte(upgrade.cost)
                const requirementMet = !upgrade.requires || game.counters[upgrade.requires.key] >= upgrade.requires.amount

                return (
                  <Card key={upgrade.id} className="card upgrade-card">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg">{upgrade.icon}</span>
                      <div>
                        <div className="font-medium">{upgrade.name}</div>
                        <div className="text-muted text-xs">{upgrade.description}</div>
                      </div>
                      {owned > 0 && (
                        <span className="badge badge-success">{t('common.owned')} {owned}</span>
                      )}
                    </div>
                    <div className="text-muted text-sm space-y-1">
                      <div>{t('common.cost')}: {fmt(upgrade.cost)} {currency}</div>
                      <div>{t('common.effect')}: {upgrade.effectKind} {fmt(upgrade.value)}x</div>
                      {upgrade.requires && (
                        <div>
                          {t('common.requires')}: {game.counters[upgrade.requires.key].toString()} &gt;= {upgrade.requires.amount}
                        </div>
                      )}
                    </div>
                    {requirementMet ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm mt-2"
                        onClick={() => store.buyUpgrade(upgrade.id)}
                        disabled={!affordable}
                      >
                        {t('common.buy')}
                      </button>
                    ) : (
                      <LockHint>
                        {upgrade.requires && (
                          <div className="space-y-1">
                            <span>{t('common.requires')}: {t('common.prestigeCount')}</span>
                            <span className="ml-1">{game.counters[upgrade.requires.key].toString()}</span>
                            <span className="mx-1">&gt;=</span>
                            <span>{upgrade.requires.amount}</span>
                            
                          </div>
                        )}
                        {!upgrade.requires && !affordable && t('common.notEnough')}
                      </LockHint>
                    )}
                  </Card>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )

  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{t('upgrades.title')}</h2>
        <p className="panel-subtitle">{t('upgrades.subtitle')}</p>
      </div>
      {currencySections}
    </section>
  )
}

// Upgrade definition type
export interface UpgradeDef {
  id: string
  name: string
  icon: string
  description: string
  currency: 'coins' | 'diamonds' | 'mythos' | 'particles' | 'obtainium' | 'offerings'
  cost: number
  effectKind: string
  value: number
  requires?: { key: 'prestigeCount' | 'transcensionCount' | 'reincarnationCount' | 'ascensionCount'; amount: number }
}