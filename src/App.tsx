import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { useGameStore } from './game/store'
import { saveToStorage } from './game/save'
import type { TabId } from './game/data'
import CurrencyHeader from './components/CurrencyHeader'
import TabNav from './components/TabNav'
import BuildingsTab from './components/tabs/BuildingsTab'
import UpgradesTab from './components/tabs/UpgradesTab'
import ResearchTab from './components/tabs/ResearchTab'
import PrestigeTab from './components/tabs/PrestigeTab'
import ChallengesTab from './components/tabs/ChallengesTab'
import CorruptionTab from './components/tabs/CorruptionTab'
import QuarksTab from './components/tabs/QuarksTab'
import AmbrosiaTab from './components/tabs/AmbrosiaTab'
import RunesTab from './components/tabs/RunesTab'
import TalismanTab from './components/tabs/TalismanTab'
import CubeTab from './components/tabs/CubeTab'
import HepteractTab from './components/tabs/HepteractTab'
import SingularityTab from './components/tabs/SingularityTab'
import AntsTab from './components/tabs/AntsTab'
import AchievementsTab from './components/tabs/AchievementsTab'
import SettingsTab from './components/tabs/SettingsTab'
import { formatNumber, formatTime } from './utils/formatting'

const TAB_MAP: Record<TabId, ComponentType> = {
  buildings: BuildingsTab,
  upgrades: UpgradesTab,
  research: ResearchTab,
  prestige: PrestigeTab,
  challenges: ChallengesTab,
  corruption: CorruptionTab,
  quarks: QuarksTab,
  ambrosia: AmbrosiaTab,
  runes: RunesTab,
  talisman: TalismanTab,
  cube: CubeTab,
  hepteract: HepteractTab,
  singularity: SingularityTab,
  ants: AntsTab,
  achievements: AchievementsTab,
  settings: SettingsTab,
}

export default function App() {
  const { t, i18n } = useTranslation()
  const initialized = useGameStore((s) => s.initialized)
  const language = useGameStore((s) => s.game.settings.language)
  const theme = useGameStore((s) => s.game.settings.theme)
  const animations = useGameStore((s) => s.game.settings.animations)
  const notation = useGameStore((s) => s.game.settings.notation)
  const lastOffline = useGameStore((s) => s.lastOffline)
  const [activeTab, setActiveTab] = useState<TabId>('buildings')
  const offlineReported = useRef(false)

  useEffect(() => {
    useGameStore.getState().init()
  }, [])

  useEffect(() => {
    const tickInterval = window.setInterval(() => {
      useGameStore.getState().tick(0.1)
    }, 100)
    const autosaveInterval = window.setInterval(() => {
      const game = useGameStore.getState().game
      if (game.settings.autosave) {
        saveToStorage({ ...game, lastSave: Date.now() })
      }
    }, 30000)
    const handleBeforeUnload = () => {
      const game = useGameStore.getState().game
      if (game.settings.autosave) {
        saveToStorage({ ...game, lastSave: Date.now() })
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.clearInterval(tickInterval)
      window.clearInterval(autosaveInterval)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.animations = animations ? 'on' : 'off'
  }, [animations])

  useEffect(() => {
    void i18n.changeLanguage(language)
    document.documentElement.lang = language
  }, [i18n, language])

  useEffect(() => {
    if (!initialized || offlineReported.current || !lastOffline) return
    offlineReported.current = true
    if (lastOffline.seconds > 5) {
      toast.success(
        `Offline for ${formatTime(lastOffline.seconds)} — gained ${formatNumber(
          lastOffline.coinsGained,
          notation,
        )} coins`,
      )
    }
  }, [initialized, lastOffline, notation])

  if (!initialized) {
    return (
      <div className="app-shell items-center justify-center">
        <p className="gold-text text-xl font-bold animate-pulse">{t('app.loading')}</p>
      </div>
    )
  }

  const ActiveTab = TAB_MAP[activeTab]

  return (
    <div className="app-shell">
      <CurrencyHeader />
      <TabNav activeTab={activeTab} onChange={setActiveTab} />
      <main className="app-main">
        <ActiveTab />
      </main>
      <footer className="app-footer">{t('app.footer')}</footer>
    </div>
  )
}
