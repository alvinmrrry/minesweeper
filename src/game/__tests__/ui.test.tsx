import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '../../i18n'
import App from '../../App'
import { useGameStore } from '../store'
import { createInitialState } from '../initial'

describe('App smoke test', () => {
  beforeEach(() => {
    localStorage.clear()
    useGameStore.setState({ game: createInitialState(), initialized: true, lastOffline: null })
  })

  it('renders the shell and all tabs', () => {
    render(<App />)
    expect(screen.getByText('Synergism')).toBeTruthy()
    for (const tab of ['Buildings', 'Upgrades', 'Prestige', 'Challenges', 'Quarks', 'Ambrosia', 'Runes', 'Talisman', 'Cube', 'Hepteract', 'Singularity', 'Ants', 'Settings']) {
      expect(screen.getByRole('button', { name: new RegExp(tab) })).toBeTruthy()
    }
  })

  it('buys a Worker from the Buildings tab', () => {
    render(<App />)
    const buyButtons = screen.getAllByRole('button', { name: 'Buy' })
    fireEvent.click(buyButtons[0])
    const state = useGameStore.getState().game
    expect(state.buildings.workers).toBe(1)
    expect(state.resources.coins.toNumber()).toBe(0)
  })

  it('switches to the Upgrades tab and shows upgrades', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Upgrades/ }))
    expect(screen.getByText('Worker Efficiency')).toBeTruthy()
  })

  it('renders primary Buy buttons with the btn-primary class', () => {
    render(<App />)
    const buyButtons = screen.getAllByRole('button', { name: 'Buy' })
    expect(buyButtons[0].className).toContain('btn-primary')
  })

  it('buys bulk with selected buy amount through the UI', () => {
    useGameStore.setState({ game: { ...createInitialState(), settings: { ...createInitialState().settings, buyAmount: 10 } }, initialized: true, lastOffline: null })
    const game = useGameStore.getState().game
    game.resources.coins = game.resources.coins.mul(1e6)
    useGameStore.setState({ game })
    render(<App />)
    const buyButtons = screen.getAllByRole('button', { name: 'Buy' })
    fireEvent.click(buyButtons[0])
    expect(useGameStore.getState().game.buildings.workers).toBe(10)
  })

  it('applies theme and animations settings to the document', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    const themeSelect = screen.getByLabelText('Theme')
    fireEvent.change(themeSelect, { target: { value: 'light' } })
    expect(useGameStore.getState().game.settings.theme).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    const animCheckbox = screen.getByLabelText('Animations')
    fireEvent.click(animCheckbox)
    expect(document.documentElement.dataset.animations).toBe('off')
  })

  it('exports save data from the Settings tab', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Export Save' }))
    const textarea = screen.getByLabelText('Exported Save Data') as HTMLTextAreaElement
    expect(textarea.value).toContain('resources')
  })

  it('renders every tab without crashing', () => {
    render(<App />)
    for (const tab of ['Upgrades', 'Prestige', 'Challenges', 'Quarks', 'Ambrosia', 'Runes', 'Talisman', 'Cube', 'Hepteract', 'Singularity', 'Ants', 'Settings', 'Buildings']) {
      const button = screen.getByRole('button', { name: new RegExp('^.*' + tab + '$') })
      fireEvent.click(button)
      expect(button.className).toContain('tab-btn-active')
    }
  })
})
