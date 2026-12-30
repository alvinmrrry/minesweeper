import { useTranslation } from 'react-i18next'
import { CUBE_BLESSINGS, CUBE_OPEN_COST, CUBE_UPGRADES, PLATONIC_UPGRADES } from '../../game/data'
import { useGameStore } from '../../game/store'
import { getEffects, getScaledCost, getScalingCost, isCubeUnlocked } from '../../game/formulas'
import { Button, Card, Chip, LockHint, Panel, StatLine, useFormat } from '../ui'

export default function CubeTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const store = useGameStore.getState()
  const { fmt } = useFormat()
  const effects = getEffects(game)
  const unlocked = isCubeUnlocked(game)
  const { wowCubes, tesseracts, hypercubes, platonicCubes } = game.resources

  const resourceBalance = (resource: string) => {
    switch (resource) {
      case 'tesseracts':
        return tesseracts
      case 'hypercubes':
        return hypercubes
      case 'platonicCubes':
        return platonicCubes
      default:
        return wowCubes
    }
  }

  return (
    <Panel title={t('cube.title')} subtitle={t('cube.subtitle')}>
      {!unlocked && <LockHint>{t('cube.lockedHint')}</LockHint>}

      <Card className="mb-4">
        <div className="row-wrap">
          <Chip icon="🧊" label="Wow Cubes" value={fmt(wowCubes)} />
          <Chip icon="🔳" label="Tesseracts" value={fmt(tesseracts)} />
          <Chip icon="🔲" label="Hypercubes" value={fmt(hypercubes)} />
          <Chip icon="🔷" label="Platonic Cubes" value={fmt(platonicCubes)} />
        </div>
        <div className="mt-3">
          <StatLine label="Cube Multiplier" value={`${fmt(effects.cubeMult)}x`} />
          <StatLine label={t('cube.openCost')} value={`${fmt(CUBE_OPEN_COST)} Wow Cubes`} />
        </div>
      </Card>

      <Card className="mb-4">
        <h3 className="font-semibold mb-3">Open Cubes</h3>
        <p className="muted text-sm mb-3">
          Open Wow Cubes for a chance at Tesseracts, Hypercubes and Platonic Cubes.
        </p>
        <div className="row-wrap">
          <Button onClick={() => store.openCubes(1)} disabled={wowCubes.lt(CUBE_OPEN_COST)}>
            {t('cube.open1')}
          </Button>
          <Button
            variant="gold"
            onClick={() => store.openCubes(10)}
            disabled={wowCubes.lt(CUBE_OPEN_COST * 10)}
          >
            {t('cube.open10')}
          </Button>
        </div>
      </Card>

      <h3 className="font-semibold mb-2 mt-4">{t('cube.blessings')}</h3>
      <div className="grid-cards mb-4">
        {CUBE_BLESSINGS.map((blessing) => {
          const level = game.cubeBlessings[blessing.id] ?? 0
          const cost = getScalingCost(blessing.baseCost, blessing.costGrowth, level)
          const balance = resourceBalance(blessing.resource)
          const bonus = level * blessing.valuePerLevel * 100
          return (
            <Card key={blessing.id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{blessing.icon}</span>
                <div>
                  <div className="font-semibold">{blessing.name}</div>
                  <div className="muted text-xs">{blessing.description}</div>
                </div>
              </div>
              <StatLine label={t('common.level')} value={level} />
              <StatLine label={t('common.effect')} value={`+${fmt(bonus, 1)}%`} />
              <StatLine label={t('common.cost')} value={`${fmt(cost)} ${blessing.resource}`} />
              <div className="mt-3">
                <Button
                  variant="gold"
                  size="sm"
                  disabled={balance.lt(cost)}
                  onClick={() => store.buyCubeBlessing(blessing.id)}
                >
                  {t('common.buy')}
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      <h3 className="font-semibold mb-2 mt-4">{t('cube.upgrades')}</h3>
      <div className="grid-cards">
        {CUBE_UPGRADES.map((upgrade) => {
          const level = game.cubeUpgrades[upgrade.id] ?? 0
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
              <StatLine label={t('common.cost')} value={`${fmt(cost)} Wow Cubes`} />
              <div className="mt-3">
                <Button
                  size="sm"
                  disabled={wowCubes.lt(cost)}
                  onClick={() => store.buyCubeUpgrade(upgrade.id)}
                >
                  {t('common.buy')}
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      <h3 className="font-semibold mt-6 mb-2">🔷 Platonic Upgrades</h3>
      <div className="grid-cards">
        {PLATONIC_UPGRADES.map((u) => {
          const level = game.platonicUpgrades[u.id] ?? 0
          const maxed = level >= u.maxLevel
          const cost = getScaledCost(u.baseCost, u.costGrowth, level)
          return (
            <Card key={u.id}>
              <div className="font-semibold">
                {u.icon} {u.name} (Lv. {level}/{u.maxLevel})
              </div>
              <div className="muted text-xs mt-1">{u.description}</div>
              <StatLine label={t('common.cost')} value={maxed ? 'Maxed' : `${fmt(cost)} Platonic Cubes`} />
              <div className="mt-3">
                <Button
                  size="sm"
                  disabled={maxed || game.resources.platonicCubes.lt(cost)}
                  onClick={() => store.buyPlatonicUpgrade(u.id)}
                >
                  {maxed ? 'Maxed' : t('common.buy')}
                </Button>
              </div>
            </Card>
          )
        })}
      </div>
    </Panel>
  )
}
