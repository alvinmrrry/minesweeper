import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGameStore } from '../../game/store'
import { useFormat, Panel, Card, Button, StatLine } from '../ui'
import { getAchievements } from '../../game/formulas'
import { formatTime } from '../../utils/formatting'

export default function SettingsTab() {
  const { t } = useTranslation()
  const { setSetting, saveNow, loadNow, exportSaveText, importSaveText, hardReset, simulateOffline } = useGameStore()
  const game = useGameStore((s) => s.game)
  const lastOffline = useGameStore((s) => s.lastOffline)
  const { fmt } = useFormat()
  const [exportText, setExportText] = useState('')
  const [importText, setImportText] = useState('')
  const achievements = getAchievements(game)

  const handleSave = () => {
    saveNow()
  }

  const handleLoad = () => {
    loadNow()
  }

  const handleExport = () => {
    const text = exportSaveText()
    setExportText(text)
    navigator.clipboard?.writeText(text).catch(() => {})
  }

  const handleCopy = () => {
    navigator.clipboard?.writeText(exportText).catch(() => {})
  }

  const handleImport = () => {
    importSaveText(importText)
    setImportText('')
  }

  const handleReset = () => {
    if (window.confirm(t('settings.confirmReset'))) {
      hardReset()
    }
  }

  return (
    <Panel className="panel" title={t('settings.title')} subtitle={t('settings.subtitle')}>
      <div className="card">
        <h2>{t('settings.gameOptions')}</h2>
        <div className="row-wrap">
          <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.language')}</div>
            <select
              aria-label={t('settings.language')}
              className="select"
              value={game.settings.language}
              onChange={(e) => setSetting('language', e.target.value as 'en' | 'zh' | 'ru')}
            >
              <option value="en">English</option>
              <option value="zh">中文</option>
              <option value="ru">Русский</option>
            </select>
          </Card>
          <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.theme')}</div>
            <select
              aria-label={t('settings.theme')}
              className="select"
              value={game.settings.theme}
              onChange={(e) => setSetting('theme', e.target.value as 'dark' | 'light')}
            >
              <option value="dark">{t('settings.dark')}</option>
              <option value="light">{t('settings.light')}</option>
            </select>
          </Card>
        </div>
        <div className="row-wrap">
          <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.notation')}</div>
            <select
              aria-label={t('settings.notation')}
              className="select"
              value={game.settings.notation}
              onChange={(e) => setSetting('notation', e.target.value as 'standard' | 'scientific' | 'engineering')}
            >
              <option value="standard">{t('settings.standard')}</option>
              <option value="scientific">{t('settings.scientific')}</option>
              <option value="engineering">{t('settings.engineering')}</option>
            </select>
          </Card>
          <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.buyAmount')}</div>
            <select
              aria-label={t('settings.buyAmount')}
              className="select"
              value={String(game.settings.buyAmount)}
              onChange={(e) => setSetting('buyAmount', e.target.value === 'max' ? 'max' : (Number(e.target.value) as 1 | 10 | 100))}
            >
              <option value="1">1</option>
              <option value="10">10</option>
              <option value="100">100</option>
              <option value="max">Max</option>
            </select>
          </Card>
        </div>
        <div className="row-wrap">
          <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.autosave')}</div>
            <input
              type="checkbox"
              aria-label={t('settings.autosave')}
              className="checkbox"
              checked={game.settings.autosave}
              onChange={(e) => setSetting('autosave', e.target.checked)}
            />
          </Card>
          <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.animations')}</div>
            <input
              type="checkbox"
              aria-label={t('settings.animations')}
              className="checkbox"
              checked={game.settings.animations}
              onChange={(e) => setSetting('animations', e.target.checked)}
            />
          </Card>
        </div>
        <Card className="card">
            <div className="muted text-xs mb-1">{t('settings.timeWarp')}</div>
          <select
            aria-label={t('settings.timeWarp')}
            className="select"
            value={String(game.settings.timeWarp)}
            onChange={(e) => setSetting('timeWarp', Number(e.target.value) as 1 | 10 | 100)}
          >
            <option value="1">1x</option>
            <option value="10">10x</option>
            <option value="100">100x</option>
          </select>
        </Card>
      </div>

      <div className="card">
        <h2>{t('settings.saveGame')}</h2>
        <div className="row-wrap">
          <Button className="btn btn-primary btn-sm" onClick={handleSave}>{t('settings.saveGame')}</Button>
          <Button className="btn btn-secondary btn-sm" onClick={handleLoad}>{t('settings.loadGame')}</Button>
          <Button className="btn btn-gold btn-sm" onClick={handleExport}>{t('settings.exportSave')}</Button>
        </div>
        {exportText && (
          <div className="mb-2">
            <label className="label" htmlFor="export-save-area">{t('settings.exportArea')}</label>
            <textarea id="export-save-area" aria-label={t('settings.exportArea')} className="textarea" readOnly value={exportText} rows={5} />
            <Button className="btn btn-secondary btn-sm mt-2" onClick={handleCopy}>{t('settings.copy')}</Button>
          </div>
        )}
        <div className="mt-2">
          <textarea aria-label={t('settings.importSave')} className="textarea" rows={4} placeholder={t('settings.importPlaceholder')} value={importText} onChange={(e) => setImportText(e.target.value)} />
          <Button className="btn btn-secondary btn-sm" disabled={!importText.trim()} onClick={handleImport}>{t('settings.importSave')}</Button>
        </div>
        <Button className="btn btn-danger btn-sm mt-2" onClick={handleReset}>{t('settings.hardReset')}</Button>
      </div>

      <div className="card">
        <h2>{t('settings.simulation')}</h2>
        <p className="muted">{t('settings.simulationHint')}</p>
        <div className="row-wrap">
          <Button className="btn btn-gold btn-sm" onClick={() => simulateOffline(3600)}>{t('settings.simulate1h')}</Button>
          <Button className="btn btn-secondary btn-sm" onClick={() => simulateOffline(86400)}>{t('settings.simulate1d')}</Button>
        </div>
        {lastOffline && (
          <div className="mt-2">
            <StatLine label={t('settings.offlineReport')} value={`${formatTime(lastOffline.seconds)} → +${fmt(lastOffline.coinsGained)} coins`} />
          </div>
        )}
      </div>

      <div className="card">
        <h2>{t('settings.statistics')}</h2>
        <div className="stat-line">
          <StatLine label={t('settings.playTime')} value={formatTime(game.playTime)} />
          <StatLine label={t('settings.totalCoins')} value={fmt(game.counters.coinsTotal)} />
          <StatLine label={t('prestige.prestiges')} value={String(game.counters.prestigeCount)} />
          <StatLine label={t('prestige.transcensions')} value={String(game.counters.transcensionCount)} />
          <StatLine label={t('prestige.reincarnations')} value={String(game.counters.reincarnationCount)} />
          <StatLine label={t('prestige.ascensions')} value={String(game.counters.ascensionCount)} />
          <StatLine label={t('prestige.singularities')} value={String(game.counters.singularityCount)} />
          <StatLine label={t('settings.antSacrifices')} value={String(game.antSacrificeCount)} />
        </div>
      </div>

      <div className="card">
        <h2>{t('settings.achievements')}</h2>
        <p className="muted">
          {achievements.filter((a) => a.unlocked).length} / {achievements.length} {t('settings.unlockedCount')}
        </p>
        <div className="row-wrap">
          {achievements.map((achievement) => (
            <span
              key={achievement.id}
              className={`badge ${achievement.unlocked ? 'badge-success' : 'badge-muted'}`}
              title={achievement.description}
            >
              {achievement.unlocked ? '🏆' : '🔒'} {achievement.name}
            </span>
          ))}
        </div>
      </div>
    </Panel>
  )
}