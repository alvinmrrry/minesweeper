import { useTranslation } from 'react-i18next'
import { useGameStore } from '../../game/store'
import { useFormat, Card, ProgressBar, LockHint } from '../ui'
import {
  getChallengeGoal,
  getChallengeMaxCompletions,
  isChallengeUnlocked,
} from '../../game/formulas'
import { CHALLENGES } from '../../game/data'

export default function ChallengesTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { fmt } = useFormat()
  const store = useGameStore.getState()

  // Header with active challenge indicator
  const header = (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <span className="text-xl">🎯</span>
        <div className="flex items-center gap-2">
          <span className="text-lg font-medium">{t('common.active')}</span>
          <span className="badge badge-success">
            {game.activeChallenge !== null ? `#${game.activeChallenge}` : t('common.none')}
          </span>
        </div>
      </div>
      {game.activeChallenge !== null && (
        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={() => store.exitChallenge()}
        >
          {t('common.exit')}
        </button>
      )}
    </div>
  )

  // Challenge cards
  const challengeCards = (
    <div className="grid-cards">
      {CHALLENGES.map((c) => {
        const isUnlocked = isChallengeUnlocked(game, c.id)
        const isMaxed = (game.challengeCompletions[c.id] ?? 0) >= getChallengeMaxCompletions(game)
        const isActive = game.activeChallenge === c.id
        const goal = getChallengeGoal(game, c.id)
        const canEnter = isUnlocked && !isMaxed && !isActive && !game.activeSingularityChallenge && game.activeChallenge === null

        return (
          <Card key={c.id} className={`card challenge-card ${isActive ? 'active-challenge' : ''}`}>
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-muted">#</span>
              <span className="badge badge-muted">{c.id}</span>
            </div>
            <div className="font-medium mb-1">{c.name}</div>
            <div className="text-muted text-xs mb-2">{c.flavor}</div>
            <div className="text-muted text-sm space-y-1">
              <div>{t('challenges.restriction')}: {c.description}</div>
              <div className="flex items-center gap-4">
                <span>{t('common.goal')}: {fmt(goal)}</span>
                <span>{t('common.completions')}: {fmt(game.challengeCompletions[c.id] ?? 0)} / {fmt(getChallengeMaxCompletions(game))}</span>
              </div>
            </div>
            <div className="text-muted text-sm mt-2">
              {t('common.rewards')}: {c.quarkReward} {t('challenges.quarkReward')}, {c.cubeReward} {t('challenges.cubeReward')}
            </div>
            <div className="mt-2">
              {isActive && (
                <ProgressBar value={game.counters.coinsThisChallenge} max={goal} />
              )}
              {!isUnlocked && (
                <LockHint>{t('challenges.unlockHint')}</LockHint>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              {!isActive && canEnter && !isMaxed && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => store.enterChallenge(c.id)}
                  disabled={game.activeSingularityChallenge !== null}
                >
                  {t('challenges.enter')}
                </button>
              )}
              {isActive && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => store.exitChallenge()}
                >
                  {t('challenges.exit')}
                </button>
              )}
              {isMaxed && (
                <span className="badge badge-success">{t('challenges.maxed')}</span>
              )}
            </div>
          </Card>
        )
      })}
    </div>
  )

  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{t('challenges.title')}</h2>
        <p className="panel-subtitle">{t('challenges.subtitle')}</p>
      </div>
      {header}
      {challengeCards}
    </section>
  )
}