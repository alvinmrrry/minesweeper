import { useGameStore } from '../../game/store'
import { CORRUPTIONS } from '../../game/data'
import { getCorruptionScoreMultiplier, getNextCorruptionScoreMultiplier } from '../../game/formulas'
import { formatNumber } from '../../utils/formatting'
import { Button, Card, Chip, Panel } from '../ui'

export default function CorruptionTab() {
  const game = useGameStore((s) => s.game)
  const setNextCorruption = useGameStore((s) => s.setNextCorruption)
  const resetCorruptions = useGameStore((s) => s.resetCorruptions)
  const notation = game.settings.notation

  const currentMult = getCorruptionScoreMultiplier(game)
  const nextMult = getNextCorruptionScoreMultiplier(game)

  return (
    <div className="space-y-4">
      <Panel
        title="Corruptions"
        subtitle="Configure Corruptions for your next Ascension to multiply Obtainium, Offerings, Wow! Cubes, and Talisman Shards."
        right={
          <div className="row-wrap">
            <Chip icon="☣️" label="Active Score" value={`${formatNumber(currentMult, notation)}x`} />
            <Chip icon="✨" label="Next Score" value={`${formatNumber(nextMult, notation)}x`} />
            <Button variant="ghost" onClick={resetCorruptions}>
              Reset All
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CORRUPTIONS.map((def) => {
            const active = game.corruptions[def.id] ?? 0
            const next = game.nextCorruptions[def.id] ?? 0
            return (
              <Card key={def.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {def.icon} {def.name}
                  </span>
                  <div className="flex gap-2 text-xs">
                    <span className="badge">Active: {active}</span>
                    <span className="badge badge-success">Next: {next}/{def.maxLevel}</span>
                  </div>
                </div>
                <p className="text-xs muted">{def.description}</p>
                <p className="text-xs text-rose-400">Debuff: {def.debuffPerLevel}</p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    variant="ghost"
                    disabled={next <= 0}
                    onClick={() => setNextCorruption(def.id, next - 1)}
                  >
                    -1
                  </Button>
                  <input
                    type="range"
                    min={0}
                    max={def.maxLevel}
                    value={next}
                    onChange={(e) => setNextCorruption(def.id, Number(e.target.value))}
                    className="flex-1"
                  />
                  <Button
                    variant="ghost"
                    disabled={next >= def.maxLevel}
                    onClick={() => setNextCorruption(def.id, next + 1)}
                  >
                    +1
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </Panel>
    </div>
  )
}
