import { useGameStore } from '../../game/store'
import { RESEARCHES } from '../../game/data'
import { getResearchCost } from '../../game/formulas'
import { formatNumber } from '../../utils/formatting'
import { Button, Card, Chip, Panel } from '../ui'

export default function ResearchTab() {
  const game = useGameStore((s) => s.game)
  const buyResearch = useGameStore((s) => s.buyResearch)
  const toggleAutomation = useGameStore((s) => s.toggleAutomation)
  const notation = game.settings.notation

  return (
    <div className="space-y-4">
      <Panel
        title="Obtainium Research Tree"
        subtitle="Spend Obtainium to unlock permanent multipliers and automation."
        right={<Chip icon="💫" label="Obtainium" value={formatNumber(game.resources.obtainium, notation)} />}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {RESEARCHES.map((def) => {
            const level = game.researches[def.id] ?? 0
            const maxed = level >= def.maxLevel
            const cost = getResearchCost(def.baseCost, def.costGrowth, level)
            const affordable = !maxed && game.resources.obtainium.gte(cost)
            return (
              <Card key={def.id} className="flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {def.icon} {def.name}
                    </span>
                    <span className="badge badge-success">
                      Lv. {level}/{def.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs muted mt-1">{def.description}</p>
                </div>
                <Button
                  variant={affordable ? 'primary' : 'ghost'}
                  disabled={!affordable}
                  onClick={() => buyResearch(def.id)}
                >
                  {maxed ? 'Maxed' : `Research (${formatNumber(cost, notation)} Obt)`}
                </Button>
              </Card>
            )
          })}
        </div>
      </Panel>

      <Panel title="Automation Controls" subtitle="Toggle unlocked automations from the Research Tree.">
        <div className="row-wrap">
          <Button
            variant={game.automation.coinBuildings ? 'gold' : 'ghost'}
            disabled={(game.researches.resAutoCoin ?? 0) === 0}
            onClick={() => toggleAutomation('coinBuildings')}
          >
            Auto-Buy Coin Buildings: {game.automation.coinBuildings ? 'ON' : 'OFF'}
          </Button>
          <Button
            variant={game.automation.runes ? 'gold' : 'ghost'}
            disabled={(game.researches.resAutoRune ?? 0) === 0}
            onClick={() => toggleAutomation('runes')}
          >
            Auto-Level Runes: {game.automation.runes ? 'ON' : 'OFF'}
          </Button>
        </div>
      </Panel>
    </div>
  )
}
