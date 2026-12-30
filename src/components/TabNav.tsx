import { useTranslation } from 'react-i18next'
import { TAB_IDS, type TabId } from '../game/data'

const TAB_ICONS: Record<TabId, string> = {
  buildings: '🏠',
  upgrades: '⚡',
  research: '🔬',
  prestige: '🌟',
  challenges: '🏆',
  corruption: '☣️',
  quarks: '⚛️',
  ambrosia: '🌸',
  runes: '⚔️',
  talisman: '🧿',
  cube: '🔷',
  hepteract: '🔺',
  singularity: '✨',
  ants: '🐜',
  achievements: '🎖️',
  settings: '⚙️',
}

export interface TabNavProps {
  activeTab: TabId
  onChange: (tab: TabId) => void
}

export default function TabNav({ activeTab, onChange }: TabNavProps) {
  const { t } = useTranslation()
  return (
    <nav className="tab-nav">
      <div className="row-wrap">
        {TAB_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={`tab-btn ${activeTab === id ? 'tab-btn-active' : ''}`}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => onChange(id)}
          >
            <span aria-hidden>{TAB_ICONS[id]}</span>
            <span>{t(`tabs.${id}`)}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
