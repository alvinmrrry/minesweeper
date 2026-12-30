import { useTranslation } from 'react-i18next'
import { OCTERACT_UPGRADES, SINGULARITY_CHALLENGES, SINGULARITY_UPGRADES } from '../../game/data'
import { useGameStore } from '../../game/store'
import {
  SINGULARITY_REQUIREMENT,
  canSingularityReset,
  getSingularityPassiveMult,
  getChallengeMaxCompletions,
  getScaledCost,
  getScalingCost,
  getSingularityChallengeGoal,
  getSingularityRewards,
  isSingularityUnlocked,
} from '../../game/formulas'
import { Button, Card, Chip, LockHint, Panel, ProgressBar, StatLine, useFormat } from '../ui'

export default function SingularityTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const store = useGameStore.getState()
  const { fmt } = useFormat()
  const unlocked = isSingularityUnlocked(game)
  const canReset = canSingularityReset(game)
  const rewards = getSingularityRewards(game)
  const maxCompletions = getChallengeMaxCompletions(game)
  const activeChallenge = game.activeSingularityChallenge

  return (
    <Panel title={t('singularity.title')} subtitle={t('singularity.subtitle')}>
      {!unlocked && <LockHint>{t('singularity.lockedHint')}</LockHint>}

      <Card className="mb-4">
        <div className="row-wrap mb-3">
          <Chip icon="🌀" label={t('singularity.count')} value={String(game.counters.singularityCount)} />
          <Chip icon="💠" label={t('singularity.points')} value={fmt(game.resources.singularityPoints)} />
          <Chip icon="🥇" label={t('common.goldenQuarks')} value={fmt(game.resources.goldenQuarks)} />
          <Chip icon="🔵" label={t('common.blueAmbrosia')} value={fmt(game.resources.blueAmbrosia)} />
          <Chip icon="💫" label={t('common.obtainium')} value={fmt(game.resources.obtainium)} />
        </div>
        <StatLine label={t('singularity.productionMult')} value={`${fmt(getSingularityPassiveMult(game))}x`} />
        <StatLine label={t('singularity.challengeCap')} value={maxCompletions} />
      </Card>

      <Card className="mb-4">
        <h3 className="font-semibold mb-2">{t('singularity.reset')}</h3>
        <p className="muted text-sm mb-2">
          {t('singularity.resetReqNote', { requirement: SINGULARITY_REQUIREMENT })}
        </p>
        <div className="grid-cards mb-3">
          <StatLine label={t('singularity.points')} value={fmt(rewards.points)} />
          <StatLine label={t('common.blueAmbrosia')} value={fmt(rewards.blueAmbrosia)} />
          <StatLine label={t('common.hepteracts')} value={fmt(rewards.hepteracts)} />
          <StatLine label={t('common.wowCubes')} value={fmt(rewards.wowCubes)} />
          <StatLine label={t('common.goldenQuarks')} value={fmt(rewards.goldenQuarks)} />
        </div>
        <Button variant="danger" disabled={!canReset} onClick={() => store.singularityReset()}>
          {t('singularity.reset')}
        </Button>
      </Card>

      <h3 className="font-semibold mb-2 mt-4">{t('singularity.challenges')}</h3>
      {activeChallenge && (
        <Card className="mb-3">
          <div className="row-wrap">
            <Chip icon="🔥" label={t('common.active')} value={activeChallenge} />
            <Button variant="danger" size="sm" onClick={() => store.exitSingularityChallenge()}>
              {t('common.exit')}
            </Button>
          </div>
        </Card>
      )}
      <div className="grid-cards mb-4">
        {SINGULARITY_CHALLENGES.map((challenge) => {
          const completions = game.singularityChallengeCompletions[challenge.id] ?? 0
          const goal = getSingularityChallengeGoal(game, challenge.id)
          const isActive = activeChallenge === challenge.id
          const canEnter =
            !activeChallenge &&
            game.activeChallenge === null &&
            completions < maxCompletions
          return (
            <Card key={challenge.id}>
              <div className="font-semibold mb-1">{challenge.name}</div>
              <div className="muted text-xs mb-2">{challenge.description}</div>
              <StatLine label={t('common.goal')} value={fmt(goal)} />
              <StatLine label={t('common.completions')} value={`${completions} / ${maxCompletions}`} />
              <StatLine
                label={t('common.rewards')}
                value={`${challenge.rewardSingularityPoints} ${t('common.singularityPoints')}`}
              />
              {isActive && (
                <div className="mt-2">
                  <ProgressBar value={game.counters.coinsThisSingularity} max={goal} />
                </div>
              )}
              <div className="mt-3">
                {isActive ? (
                  <Button variant="danger" size="sm" onClick={() => store.exitSingularityChallenge()}>
                    {t('common.exit')}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={!canEnter}
                    onClick={() => store.enterSingularityChallenge(challenge.id)}
                  >
                    {t('common.enter')}
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </div>

      <h3 className="font-semibold mb-2 mt-4">{t('singularity.upgrades')}</h3>
      <div className="grid-cards">
        {SINGULARITY_UPGRADES.map((upgrade) => {
          const level = game.singularityUpgrades[upgrade.id] ?? 0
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
              <StatLine label={t('common.cost')} value={`${fmt(cost)} ${t('common.singularityPoints')}`} />
              <div className="mt-3">
                <Button
                  size="sm"
                  disabled={game.resources.singularityPoints.lt(cost)}
                  onClick={() => store.buySingularityUpgrade(upgrade.id)}
                >
                  {t('common.buy')}
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      <h3 className="font-semibold mb-2 mt-6">🔷 Octeracts ({fmt(game.resources.octeracts)})</h3>
      <div className="mb-3">
        <Button
          size="sm"
          variant="gold"
          disabled={game.resources.hepteracts.lt(100)}
          onClick={() => store.forgeOcteract()}
        >
          Forge 1 Octeract (100 Hepteracts)
        </Button>
      </div>
      <div className="grid-cards">
        {OCTERACT_UPGRADES.map((u) => {
          const level = game.octeractUpgrades[u.id] ?? 0
          const maxed = level >= u.maxLevel
          const cost = getScaledCost(u.baseCost, u.costGrowth, level)
          return (
            <Card key={u.id}>
              <div className="font-semibold">
                {u.icon} {u.name} (Lv. {level}/{u.maxLevel})
              </div>
              <div className="muted text-xs mt-1">{u.description}</div>
              <StatLine label={t('common.cost')} value={maxed ? 'Maxed' : `${fmt(cost)} Octeracts`} />
              <div className="mt-3">
                <Button
                  size="sm"
                  disabled={maxed || game.resources.octeracts.lt(cost)}
                  onClick={() => store.buyOcteractUpgrade(u.id)}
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
