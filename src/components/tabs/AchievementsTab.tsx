import { useGameStore } from '../../game/store'
import { getAchievements } from '../../game/formulas'
import { Card, Chip, Panel } from '../ui'

export default function AchievementsTab() {
  const game = useGameStore((s) => s.game)
  const achievements = getAchievements(game)
  const unlockedCount = achievements.filter((a) => a.unlocked).length

  return (
    <div className="space-y-4">
      <Panel
        title="Achievements"
        subtitle="Complete milestones across all tiers of Synergism."
        right={<Chip icon="🏆" label="Unlocked" value={`${unlockedCount} / ${achievements.length}`} />}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {achievements.map((ach) => (
            <Card
              key={ach.id}
              className={ach.unlocked ? 'border-emerald-500/60' : 'opacity-65'}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  {ach.unlocked ? '🏆' : '🔒'} {ach.name}
                </span>
                <span className={`badge ${ach.unlocked ? 'badge-success' : ''}`}>
                  {ach.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <p className="text-xs muted mt-1">{ach.description}</p>
            </Card>
          ))}
        </div>
      </Panel>
    </div>
  )
}
