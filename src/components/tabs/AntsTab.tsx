import { useTranslation } from 'react-i18next'
import { useGameStore } from '../../game/store'
import { useFormat, Panel, Card, Button, Chip, LockHint, StatLine, BuyAmountSelector } from '../ui'
import { getAntElo, getAntProductionPerSecond, getAntProducerBulkCost, getAntProducerNextCost, maxAffordableAntProducers, getAntSacrificeRewards, getScalingCost, resolvePurchaseCount } from '../../game/formulas'
import { ANT_PRODUCERS, ANT_UPGRADES } from '../../game/data'

export default function AntsTab() {
    const { t } = useTranslation()
    const { game, buyAntProducer, buyAntUpgrade, sacrificeAnts } = useGameStore()
    const { fmt } = useFormat()

    const gameResources = game.resources
    const gameAntProducers = game.antProducers
    const gameGeneratedAntProducers = game.generatedAntProducers
    const gameAntUpgrades = game.antUpgrades
    const gameAntSacrificeCount = game.antSacrificeCount

    const antProductionPerSecond = getAntProductionPerSecond(game)

    const renderProducerCard = (p: (typeof ANT_PRODUCERS)[0]) => {
        const owned = gameAntProducers[p.id] ?? 0
        const generated = gameGeneratedAntProducers[p.id]
        const maxCount = maxAffordableAntProducers(game, p.id, gameResources.ants)
        const count = resolvePurchaseCount(game.settings.buyAmount, maxCount)
        const nextCost = count > 0 ? getAntProducerBulkCost(game, p.id, count) : getAntProducerNextCost(game, p.id)
        const generatorName = p.generates ? (ANT_PRODUCERS.find((x) => x.id === p.generates)?.name ?? p.generates) : null
        const producesText = generatorName ? (
            <div className="mt-2 badge badge-success">{t('ants.generates', { name: generatorName })}</div>
        ) : null

        return (
            <Card key={p.id} className="card">
                <div className="row-wrap">
                    <div className="p-icon">{p.icon}</div>
                    <div className="p-name">{p.name}</div>
                </div>
                <div className="mt-2 mb-2">{p.description}</div>
                <StatLine label={t('common.owned')} value={String(owned)} />
                {generated.gt(0) && (
                    <StatLine label={t('ants.generated')} value={fmt(generated)} />
                )}
                {producesText}
                <StatLine label={t('common.cost')} value={`${fmt(nextCost)} ${t('common.ants')}${count > 1 ? ` (x${count})` : ''}`} />
                <Button size="sm" variant="primary" disabled={count <= 0 || gameResources.ants.lt(nextCost)} onClick={() => buyAntProducer(p.id)}>
                    {t('common.buy')}
                </Button>
            </Card>
        )
    }

    const renderUpgradeCard = (u: (typeof ANT_UPGRADES)[0]) => {
        const level = gameAntUpgrades[u.id] ?? 0
        const cost = getScalingCost(u.baseCost, u.costGrowth, level)

        return (
            <Card key={u.id} className="card">
                <div className="row-wrap">
                    <div className="u-icon">{u.icon}</div>
                    <div className="u-name">{u.name}</div>
                </div>
                <div className="mt-2 mb-2">{u.description}</div>
                <StatLine label={t('common.level')} value={String(level)} />
                <StatLine label={t('common.cost')} value={fmt(cost) + ' ' + t('common.offerings')} />
                <Button size="sm" variant="gold" disabled={gameResources.offerings.lt(cost)} onClick={() => buyAntUpgrade(u.id)}>
                    {t('common.buy')}
                </Button>
            </Card>
        )
    }

    const rewards = getAntSacrificeRewards(game)
    const sacrificeCard = (
        <Card className="card">
            <div className="row-wrap">
                <div className="font-semibold text-lg">{t('ants.sacrifice')}</div>
                <LockHint>{t('ants.sacrificeWarning')}</LockHint>
            </div>
            {rewards ? (
                <>
                    <div className="mt-2">{t('ants.sacrificeRewards')}</div>
                    <StatLine label="Ant ELO" value={String(getAntElo(game))} />
                    <StatLine label="Ant Crumbs" value={fmt(game.resources.antCrumbs)} />
                    <StatLine label={t('common.offerings')} value={fmt(rewards.offerings)} />
                    <StatLine label={t('common.wowCubes')} value={fmt(rewards.wowCubes)} />
                </>
            ) : (
                <>
                    <StatLine label="Ant ELO" value={String(getAntElo(game))} />
                    <StatLine label="Ant Crumbs" value={fmt(game.resources.antCrumbs)} />
                    <div className="mt-2">{t('ants.minHint')}</div>
                </>
            )}
            <Button variant="danger" size="sm" disabled={!rewards} onClick={() => sacrificeAnts()}>
                {t('ants.sacrifice')}
            </Button>
        </Card>
    )

    return (
        <Panel
                title={t('ants.title')}
                subtitle={t('ants.subtitle')}
                right={<BuyAmountSelector label={t('common.buyAmount')} />}
            >
                <Card className="card">
                    <div className="row-wrap">
                        <Chip icon="🐜" label={t('ants.title')} value={fmt(gameResources.ants)} />
                        <StatLine label={t('ants.antRate')} value={fmt(antProductionPerSecond)} />
                        <StatLine label={t('ants.sacrifices')} value={String(gameAntSacrificeCount)} />
                    </div>
                </Card>

                <div className="mt-4">
                    <h3>{t('ants.producers')}</h3>
                    <div className="grid-cards">
                        {ANT_PRODUCERS.map(p => renderProducerCard(p))}
                    </div>
                </div>

                <div className="mt-4">
                    <h3>{t('ants.upgrades')}</h3>
                    <div className="grid-cards">
                        {ANT_UPGRADES.map(u => renderUpgradeCard(u))}
                    </div>
                </div>

                {sacrificeCard}
        </Panel>
    )
}