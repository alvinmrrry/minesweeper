import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGameStore } from '../../game/store'
import { useFormat, Panel, Card, Button, StatLine, BuyAmountSelector } from '../ui'
import {
  getCoinProductionPerSecond,
  getEffects,
  getAcceleratorEffect,
  getMultiplierEffect,
  getBoostEffect,
  getEffectiveBuildingCount,
  getBuildingBulkCost,
  getBuildingNextCost,
  getTierBuildingCost,
  maxAffordableBuildings,
  getAccelMultBulkCost,
  maxAffordableAccelMult,
  getBoostBulkCost,
  maxAffordableBoosts,
  resolvePurchaseCount,
} from '../../game/formulas'
import {
  COIN_BUILDINGS,
  DIAMOND_BUILDINGS,
  MYTHOS_BUILDINGS,
  PARTICLE_BUILDINGS,
  TESSERACT_BUILDINGS,
  ACCELERATOR_DEF,
  MULTIPLIER_DEF,
  ACCELERATOR_BOOST_DEF,
  BUILDING_GENERATION_FACTOR,
} from '../../game/data'

export default function BuildingsTab() {
  const { t } = useTranslation()
  const [tierTab, setTierTab] = useState<'diamond' | 'mythos' | 'particle' | 'tesseract'>('diamond')
  const game = useGameStore((s) => s.game)
  const store = useGameStore.getState()
  const { fmt, whole } = useFormat()

  const effects = getEffects(game)
  const coinsPerSecond = getCoinProductionPerSecond(game)
  const totalBuildings = Object.values(game.buildings).reduce((a, b) => a + b, 0)

  const accelMax = maxAffordableAccelMult(game, 'accelerator', game.resources.coins)
  const accelCount = resolvePurchaseCount(game.settings.buyAmount, accelMax)
  const accelCost =
    accelCount > 0
      ? getAccelMultBulkCost(game, 'accelerator', accelCount)
      : getAccelMultBulkCost(game, 'accelerator', 1)

  const multMax = maxAffordableAccelMult(game, 'multiplier', game.resources.coins)
  const multCount = resolvePurchaseCount(game.settings.buyAmount, multMax)
  const multCost =
    multCount > 0
      ? getAccelMultBulkCost(game, 'multiplier', multCount)
      : getAccelMultBulkCost(game, 'multiplier', 1)

  const boostMax = maxAffordableBoosts(game)
  const boostCount = resolvePurchaseCount(game.settings.buyAmount, boostMax)
  const boostCost =
    boostCount > 0 ? getBoostBulkCost(game, boostCount) : getBoostBulkCost(game, 1)

  return (
    <Panel
      title={t('buildings.title')}
      subtitle={t('buildings.subtitle')}
      right={<BuyAmountSelector label={t('common.buyAmount')} />}
    >
      <Card className="mb-4">
        <div className="row-wrap">
          <div className="chip">
            <span aria-hidden>🪙</span>
            <span className="muted">{t('header.coinsPerSecond')}</span>
            <span className="chip-value mono">{fmt(coinsPerSecond)} /s</span>
          </div>
          <div className="chip">
            <span aria-hidden>🏠</span>
            <span className="muted">{t('buildings.totalBuildings')}</span>
            <span className="chip-value mono">{whole(totalBuildings)}</span>
          </div>
        </div>
        <div className="mt-3">
          <StatLine
            label={t('buildings.acceleratorEffect')}
            value={`${fmt(getAcceleratorEffect(game, effects))}x`}
          />
          <StatLine
            label={t('buildings.multiplierEffect')}
            value={`${fmt(getMultiplierEffect(game, effects))}x`}
          />
          <StatLine
            label={t('buildings.boostEffect')}
            value={`${fmt(getBoostEffect(game, effects))}x`}
          />
          <StatLine label={t('buildings.globalCostMultiplier')} value={`${fmt(effects.costMult)}x`} />
        </div>
      </Card>

      <h3 className="font-semibold mb-2">{t('buildings.producers')}</h3>
      <div className="grid-cards mb-4">
        {COIN_BUILDINGS.map((b) => {
          const owned = game.buildings[b.id]
          const generated = game.generatedBuildings[b.id]
          const effectiveCount = getEffectiveBuildingCount(game, b.id)
          const maxCount = maxAffordableBuildings(game, b.id, game.resources.coins)
          const count = resolvePurchaseCount(game.settings.buyAmount, maxCount)
          const cost =
            count > 0 ? getBuildingBulkCost(game, b.id, count) : getBuildingNextCost(game, b.id)
          const canBuy = count > 0 && game.resources.coins.gte(cost)

          return (
            <Card key={b.id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{b.icon}</span>
                <div>
                  <div className="font-semibold">{b.name}</div>
                  <div className="muted text-xs">{b.description}</div>
                </div>
              </div>
              <StatLine label={t('buildings.baseProduction')} value={`${fmt(b.baseProduction)} /s`} />
              <StatLine label={t('common.owned')} value={whole(owned)} />
              {generated.gt(0) && (
                <StatLine label={t('common.generated')} value={fmt(generated)} />
              )}
              <StatLine label={t('buildings.effectiveCount')} value={fmt(effectiveCount)} />
              {b.growth > 1 && (
                <StatLine
                  label={t('buildings.generationFactor')}
                  value={`${fmt(BUILDING_GENERATION_FACTOR)}x /s`}
                />
              )}
              <StatLine
                label={t('buildings.nextCost')}
                value={`${fmt(cost)} Coins${count > 1 ? ` (x${count})` : ''}`}
              />
              <div className="mt-3">
                <Button size="sm" disabled={!canBuy} onClick={() => store.buyBuilding(b.id)}>
                  {t('common.buy')}
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      <h3 className="font-semibold mb-2">{t('buildings.multipliers')}</h3>
      <div className="grid-cards">
        <Card>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">{ACCELERATOR_DEF.icon}</span>
            <div>
              <div className="font-semibold">{ACCELERATOR_DEF.name}</div>
              <div className="muted text-xs">{ACCELERATOR_DEF.description}</div>
            </div>
          </div>
          <StatLine label={t('common.owned')} value={fmt(game.accelerators)} />
          <StatLine
            label={t('buildings.effect')}
            value={`${fmt(getAcceleratorEffect(game, effects))}x`}
          />
          <StatLine
            label={t('buildings.nextCost')}
            value={`${fmt(accelCost)} Coins${accelCount > 1 ? ` (x${accelCount})` : ''}`}
          />
          <div className="mt-3">
            <Button
              size="sm"
              disabled={accelCount <= 0 || game.resources.coins.lt(accelCost)}
              onClick={() => store.buyAccelerator()}
            >
              {t('common.buy')}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">{MULTIPLIER_DEF.icon}</span>
            <div>
              <div className="font-semibold">{MULTIPLIER_DEF.name}</div>
              <div className="muted text-xs">{MULTIPLIER_DEF.description}</div>
            </div>
          </div>
          <StatLine label={t('common.owned')} value={fmt(game.multipliers)} />
          <StatLine
            label={t('buildings.effect')}
            value={`${fmt(getMultiplierEffect(game, effects))}x`}
          />
          <StatLine
            label={t('buildings.nextCost')}
            value={`${fmt(multCost)} Coins${multCount > 1 ? ` (x${multCount})` : ''}`}
          />
          <div className="mt-3">
            <Button
              size="sm"
              disabled={multCount <= 0 || game.resources.coins.lt(multCost)}
              onClick={() => store.buyMultiplier()}
            >
              {t('common.buy')}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">{ACCELERATOR_BOOST_DEF.icon}</span>
            <div>
              <div className="font-semibold">{ACCELERATOR_BOOST_DEF.name}</div>
              <div className="muted text-xs">{ACCELERATOR_BOOST_DEF.description}</div>
            </div>
          </div>
          <StatLine label={t('common.owned')} value={String(game.acceleratorBoosts)} />
          <StatLine
            label={t('buildings.effect')}
            value={`${fmt(getBoostEffect(game, effects))}x`}
          />
          <StatLine
            label={t('buildings.nextCost')}
            value={`${fmt(boostCost)} Diamonds${boostCount > 1 ? ` (x${boostCount})` : ''}`}
          />
          <StatLine label={t('common.diamonds')} value={fmt(game.resources.diamonds)} />
          <div className="mt-3">
            <Button
              variant="gold"
              size="sm"
              disabled={boostCount <= 0 || game.resources.diamonds.lt(boostCost)}
              onClick={() => store.buyAcceleratorBoost()}
            >
              {t('common.buy')}
            </Button>
          </div>
        </Card>
      </div>

      <h3 className="font-semibold mt-6 mb-2">🏛️ Prestige & Higher-Tier Buildings</h3>
      <div className="row-wrap mb-3">
        {(
          [
            ['diamond', `💎 Diamond (Crystals: ${fmt(game.resources.crystals)})`],
            ['mythos', `⭐ Mythos (Shards: ${fmt(game.resources.mythosShards)})`],
            ['particle', `⚛️ Particle (Atoms: ${fmt(game.resources.atoms)})`],
            ['tesseract', `🧊 Tesseract (Constant: ${fmt(game.resources.constant)})`],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tierTab === id ? 'primary' : 'ghost'}
            onClick={() => setTierTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="grid-cards">
        {(() => {
          const cfg = {
            diamond: { defs: DIAMOND_BUILDINGS, owned: game.diamondBuildings, gen: game.generatedDiamondBuildings, currency: 'diamonds' as const, label: 'Diamonds' },
            mythos: { defs: MYTHOS_BUILDINGS, owned: game.mythosBuildings, gen: game.generatedMythosBuildings, currency: 'mythos' as const, label: 'Mythos' },
            particle: { defs: PARTICLE_BUILDINGS, owned: game.particleBuildings, gen: game.generatedParticleBuildings, currency: 'particles' as const, label: 'Particles' },
            tesseract: { defs: TESSERACT_BUILDINGS, owned: game.tesseractBuildings, gen: game.generatedTesseractBuildings, currency: 'tesseracts' as const, label: 'Tesseracts' },
          }[tierTab]
          return cfg.defs.map((def) => {
            const owned = (cfg.owned as Record<string, number>)[def.id] ?? 0
            const generated = (cfg.gen as Record<string, typeof game.resources.coins>)[def.id]
            const cost = getTierBuildingCost(def, owned)
            const canAfford = game.resources[cfg.currency].gte(cost)
            return (
              <Card key={def.id}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">{def.icon}</span>
                  <div>
                    <div className="font-semibold">{def.name}</div>
                    <div className="muted text-xs">{def.description}</div>
                  </div>
                </div>
                <StatLine label={t('common.owned')} value={`${owned} (+${fmt(generated)})`} />
                <StatLine label={t('common.cost')} value={`${fmt(cost)} ${cfg.label}`} />
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant={canAfford ? 'primary' : 'ghost'}
                    disabled={!canAfford}
                    onClick={() => store.buyTierBuilding(tierTab, def.id)}
                  >
                    {t('common.buy')}
                  </Button>
                </div>
              </Card>
            )
          })
        })()}
      </div>
    </Panel>
  )
}
