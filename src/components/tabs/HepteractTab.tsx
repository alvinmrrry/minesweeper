import { useTranslation } from 'react-i18next'
import {
  CUBE_FORGE_COST,
  HEPTERACT_UPGRADES,
  POWDER_REFINE_COST,
} from '../../game/data'
import { useGameStore } from '../../game/store'
import { getEffects, getScalingCost, isHepteractUnlocked } from '../../game/formulas'
import { Button, Card, Chip, LockHint, Panel, StatLine, useFormat } from '../ui'

export default function HepteractTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const store = useGameStore.getState()
  const { fmt } = useFormat()
  const effects = getEffects(game)
  const unlocked = isHepteractUnlocked(game)
  const { hepteracts, powder, wowCubes } = game.resources

  return (
    <Panel title={t('hepteract.title')} subtitle={t('hepteract.subtitle')}>
      {!unlocked && <LockHint>{t('hepteract.lockedHint')}</LockHint>}

      <Card className="mb-4">
        <div className="row-wrap">
          <Chip icon="🔺" label="Hepteracts" value={fmt(hepteracts)} />
          <Chip icon="✨" label="Powder" value={fmt(powder)} />
          <Chip icon="🧊" label="Wow Cubes" value={fmt(wowCubes)} />
        </div>
        <div className="mt-3">
          <StatLine label={t('hepteract.powderBonus')} value={`+${fmt(powder, 2)}%`} />
          <StatLine label="All Production Multiplier" value={`${fmt(effects.allMult)}x`} />
        </div>
      </Card>

      <div className="grid-cards mb-4">
        <Card>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">⚔️</span>
            <div className="font-semibold">{t('hepteract.forge')}</div>
          </div>
          <p className="muted text-sm mb-2">Spend Wow Cubes to forge a Hepteract.</p>
          <StatLine label={t('common.cost')} value={`${fmt(CUBE_FORGE_COST)} Wow Cubes`} />
          <div className="mt-3">
            <Button
              variant="gold"
              size="sm"
              disabled={wowCubes.lt(CUBE_FORGE_COST)}
              onClick={() => store.forgeHepteract()}
            >
              {t('hepteract.forge')}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">🔬</span>
            <div className="font-semibold">{t('hepteract.refine')}</div>
          </div>
          <p className="muted text-sm mb-2">
            Refine Hepteracts into Powder. Each Powder grants +1% all production.
          </p>
          <StatLine label={t('common.cost')} value={`${fmt(POWDER_REFINE_COST)} Hepteracts`} />
          <div className="mt-3">
            <Button
              variant="gold"
              size="sm"
              disabled={hepteracts.lt(POWDER_REFINE_COST)}
              onClick={() => store.refinePowder()}
            >
              {t('hepteract.refine')}
            </Button>
          </div>
        </Card>
      </div>

      <h3 className="font-semibold mb-2 mt-4">{t('hepteract.upgrades')}</h3>
      <div className="grid-cards">
        {HEPTERACT_UPGRADES.map((upgrade) => {
          const level = game.hepteractUpgrades[upgrade.id] ?? 0
          const cost = getScalingCost(upgrade.baseCost, upgrade.costGrowth, level)
          return (
            <Card key={upgrade.id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{upgrade.icon}</span>
                <div>
                  <div className="font-semibold">{upgrade.name}</div>
                  <div className="muted text-xs">{upgrade.description}</div>
                </div>
              </div>
              <StatLine label={t('common.level')} value={level} />
              <StatLine label={t('common.cost')} value={`${fmt(cost)} Hepteracts`} />
              <div className="mt-3">
                <Button
                  size="sm"
                  disabled={hepteracts.lt(cost)}
                  onClick={() => store.buyHepteractUpgrade(upgrade.id)}
                >
                  {t('common.buy')}
                </Button>
              </div>
            </Card>
          )
        })}
      </div>
    </Panel>
  )
}
