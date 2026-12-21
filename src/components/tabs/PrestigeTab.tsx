import { useTranslation } from 'react-i18next'
import { useGameStore } from '../../game/store'
import { useFormat, Panel, Card, Button, StatLine } from '../ui'
import {
  canPrestige,
  getPrestigeGain,
  canTranscend,
  getTranscensionGain,
  canReincarnate,
  getReincarnationGain,
  canAscend,
  getAscensionRewards,
  canSingularityReset,
  getSingularityRewards,
} from '../../game/formulas'

export default function PrestigeTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const store = useGameStore.getState()
  const { fmt } = useFormat()

  const ascensionRewards = getAscensionRewards(game)
  const singularityRewards = getSingularityRewards(game)

  return (
    <Panel title={t('prestige.title')} subtitle={t('prestige.subtitle')}>
      <Card className="mb-4">
        <h3 className="font-semibold mb-2">{t('prestige.currentRunTotals')}</h3>
        <StatLine label={t('prestige.coinsThisPrestige')} value={fmt(game.counters.coinsThisPrestige)} />
        <StatLine label={t('prestige.coinsThisTranscension')} value={fmt(game.counters.coinsThisTranscension)} />
        <StatLine label={t('prestige.coinsThisReincarnation')} value={fmt(game.counters.coinsThisReincarnation)} />
        <StatLine label={t('prestige.coinsThisAscension')} value={fmt(game.counters.coinsThisAscension)} />
        <StatLine label={t('prestige.coinsThisSingularity')} value={fmt(game.counters.coinsThisSingularity)} />
        <StatLine label={t('prestige.totalCoinsEarned')} value={fmt(game.counters.coinsTotal)} />
        <StatLine label={t('prestige.prestiges')} value={String(game.counters.prestigeCount)} />
        <StatLine label={t('prestige.transcensions')} value={String(game.counters.transcensionCount)} />
        <StatLine label={t('prestige.reincarnations')} value={String(game.counters.reincarnationCount)} />
        <StatLine label={t('prestige.ascensions')} value={String(game.counters.ascensionCount)} />
        <StatLine label={t('prestige.singularities')} value={String(game.counters.singularityCount)} />
        <StatLine label={t('common.diamonds')} value={fmt(game.resources.diamonds)} />
        <StatLine label={t('common.mythos')} value={fmt(game.resources.mythos)} />
        <StatLine label={t('common.particles')} value={fmt(game.resources.particles)} />
        <StatLine label={t('common.obtainium')} value={fmt(game.resources.obtainium)} />
        <StatLine label={t('common.offerings')} value={fmt(game.resources.offerings)} />
        <StatLine label={t('common.singularityPoints')} value={fmt(game.resources.singularityPoints)} />
      </Card>

      <div className="grid-cards">
        <Card>
          <h3 className="font-semibold mb-1">{t('prestige.tierPrestige')}</h3>
          <p className="muted text-sm mb-2">{t('prestige.prestigeDesc')}</p>
          <StatLine
            label={t('prestige.requirement')}
            value={t('prestige.reqPrestige', { current: fmt(game.counters.coinsThisPrestige) })}
          />
          <StatLine
            label={t('prestige.gain')}
            value={t('prestige.rewardDiamonds', { amount: fmt(getPrestigeGain(game)) })}
          />
          <StatLine
            label={t('prestige.passiveBonus')}
            value={t('prestige.passivePrestige', { current: fmt(game.resources.diamonds) })}
          />
          <StatLine label={t('prestige.times')} value={String(game.counters.prestigeCount)} />
          <div className="mt-3">
            <Button
              variant="gold"
              size="sm"
              disabled={!canPrestige(game)}
              onClick={() => store.prestige()}
            >
              {t('prestige.reset')}
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold mb-1">{t('prestige.tierTranscension')}</h3>
          <p className="muted text-sm mb-2">{t('prestige.transcendDesc')}</p>
          <StatLine
            label={t('prestige.requirement')}
            value={t('prestige.reqTranscension', { current: fmt(game.counters.coinsThisTranscension) })}
          />
          <StatLine
            label={t('prestige.gain')}
            value={t('prestige.rewardMythos', { amount: fmt(getTranscensionGain(game)) })}
          />
          <StatLine label={t('prestige.passiveBonus')} value={t('prestige.passiveTranscension')} />
          <StatLine label={t('prestige.times')} value={String(game.counters.transcensionCount)} />
          <div className="mt-3">
            <Button
              variant="primary"
              size="sm"
              disabled={!canTranscend(game)}
              onClick={() => store.transcend()}
            >
              {t('prestige.btnTranscend')}
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold mb-1">{t('prestige.tierReincarnation')}</h3>
          <p className="muted text-sm mb-2">{t('prestige.reincarnateDesc')}</p>
          <StatLine
            label={t('prestige.requirement')}
            value={t('prestige.reqReincarnation', { current: fmt(game.counters.coinsThisReincarnation) })}
          />
          <StatLine
            label={t('prestige.gain')}
            value={t('prestige.rewardParticles', { amount: fmt(getReincarnationGain(game)) })}
          />
          <StatLine label={t('prestige.passiveBonus')} value={t('prestige.passiveReincarnation')} />
          <StatLine label={t('prestige.times')} value={String(game.counters.reincarnationCount)} />
          <div className="mt-3">
            <Button
              variant="primary"
              size="sm"
              disabled={!canReincarnate(game)}
              onClick={() => store.reincarnate()}
            >
              {t('prestige.btnReincarnate')}
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold mb-1">{t('prestige.tierAscension')}</h3>
          <p className="muted text-sm mb-2">{t('prestige.ascendDesc')}</p>
          <StatLine
            label={t('prestige.requirement')}
            value={t('prestige.reqAscension', { current: fmt(game.counters.coinsThisAscension) })}
          />
          <StatLine label={t('prestige.gain')} value={`${fmt(ascensionRewards.obtainium)} Obtainium`} />
          <StatLine label={t('common.offerings')} value={fmt(ascensionRewards.offerings)} />
          <StatLine label={t('common.wowCubes')} value={fmt(ascensionRewards.wowCubes)} />
          <StatLine label={t('common.ambrosia')} value={fmt(ascensionRewards.ambrosia)} />
          <StatLine label={t('common.redAmbrosia')} value={fmt(ascensionRewards.redAmbrosia)} />
          <StatLine label={t('prestige.passiveBonus')} value={t('prestige.passiveAscension')} />
          <StatLine label={t('prestige.times')} value={String(game.counters.ascensionCount)} />
          <div className="mt-3">
            <Button
              variant="danger"
              size="sm"
              disabled={!canAscend(game)}
              onClick={() => store.ascend()}
            >
              {t('prestige.btnAscend')}
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold mb-1">{t('prestige.tierSingularity')}</h3>
          <p className="muted text-sm mb-2">{t('prestige.singularityDesc')}</p>
          <StatLine
            label={t('prestige.requirement')}
            value={t('prestige.reqSingularity', { current: fmt(game.resources.obtainium) })}
          />
          <StatLine label={t('prestige.gain')} value={t('prestige.rewardSingularityPoints', { amount: fmt(singularityRewards.points) })} />
          <StatLine label={t('common.blueAmbrosia')} value={fmt(singularityRewards.blueAmbrosia)} />
          <StatLine label={t('common.hepteracts')} value={fmt(singularityRewards.hepteracts)} />
          <StatLine label={t('common.wowCubes')} value={fmt(singularityRewards.wowCubes)} />
          <StatLine label={t('common.goldenQuarks')} value={fmt(singularityRewards.goldenQuarks)} />
          <StatLine label={t('prestige.passiveBonus')} value={t('prestige.passiveSingularity')} />
          <StatLine label={t('prestige.times')} value={String(game.counters.singularityCount)} />
          <div className="mt-3">
            <Button
              variant="danger"
              size="sm"
              disabled={!canSingularityReset(game)}
              onClick={() => store.singularityReset()}
            >
              {t('prestige.btnSingularity')}
            </Button>
          </div>
        </Card>
      </div>
    </Panel>
  )
}
