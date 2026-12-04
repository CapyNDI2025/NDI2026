import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WatchTwinView } from './WatchTwinView.tsx'

function renderWatch() {
  const onNavigate = vi.fn<(path: string) => void>()
  render(<WatchTwinView onNavigate={onNavigate} />)
  return { user: userEvent.setup(), onNavigate }
}

describe('WatchTwinView', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('shows the watch face and its legend inside the shared cockpit shell, Montre being the current page', () => {
    renderWatch()

    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Montre')
    expect(within(screen.getByRole('main')).getByRole('heading', { level: 1, name: 'NamibPulse X1' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Pouls 74 BPM, eau 78 %/ })).toBeInTheDocument()
    expect(screen.getByText('Vigilance').nextElementSibling).toHaveTextContent('97 %')
  })

  it('introduces the watch under the Ctrl+Alt+Lab challenge with its identity card: what it measures, where it is worn, what it is for', () => {
    renderWatch()

    expect(screen.getByText('Cockpit numérique portable — Ctrl+Alt+Lab')).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Fiche de la montre' })
    expect(within(card).getByText('Ce qu’elle mesure').nextElementSibling).toHaveTextContent(/pouls.+eau.+énergie.+vigilance.+température de l’air/)
    expect(within(card).getByText('Où on la porte').nextElementSibling).toHaveTextContent(/poignet de Léa/)
    expect(within(card).getByText('À quoi elle sert').nextElementSibling).toHaveTextContent(/prévient le QG sans intervention humaine/)
  })

  it('leads from the alerts sent by the watch to Star Command', async () => {
    const { user, onNavigate } = renderWatch()

    await user.click(screen.getByRole('button', { name: 'Suivre ces alertes au QG' }))
    expect(onNavigate).toHaveBeenCalledWith('/hq')
  })

  it('simulates a breach in a single tap, explains what to do and tells Star Command', async () => {
    const { user } = renderWatch()
    const sent = screen.getByRole('region', { name: 'Alertes transmises au QG' })
    expect(within(sent).getByRole('status')).toHaveTextContent('Aucune alerte transmise pour l’instant.')

    expect(screen.getByRole('heading', { level: 2, name: 'Simuler un dépassement' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Gourde vide/ }))

    const water = screen.getByText('Eau').nextElementSibling
    expect(water).toHaveTextContent('22 %')
    expect(water).toHaveAttribute('data-tone', 'danger')
    expect(screen.getByRole('alert')).toHaveTextContent('Hydratation critique (< 30 %)')
    const log = screen.getByRole('region', { name: 'Journal de la montre' })
    expect(within(log).getAllByRole('listitem')[0]).toHaveAttribute('data-severity', 'critical')
    expect(await within(sent).findByRole('listitem')).toHaveTextContent('Eau 22 %, seuil 30 %simulé')
    expect(within(sent).getByRole('status')).toHaveTextContent(/^Alerte transmise au QG à .+ : Eau 22 %, seuil 30 % \(simulée\)\.$/)
  })

  it('has a main « Simuler un dépassement » button that makes the pulse race and tells Star Command', async () => {
    const { user } = renderWatch()

    await user.click(screen.getByRole('button', { name: 'Simuler un dépassement' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Pouls critique (> 130 BPM)')
    const sent = screen.getByRole('region', { name: 'Alertes transmises au QG' })
    expect(await within(sent).findByRole('listitem')).toHaveTextContent('Pouls 144 BPM, seuil 130 BPMsimulé')
  })

  it('opens the dead man switch on the watch page itself', async () => {
    const { user } = renderWatch()

    await user.click(screen.getByRole('button', { name: /Plus de mouvement/ }))

    expect(screen.getByRole('alertdialog', { name: 'Télé-assistance vie' })).toBeInTheDocument()
  })
})
