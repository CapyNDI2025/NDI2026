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

  it('shows the watch face, its legend and the way back to the path', async () => {
    const { user, onNavigate } = renderWatch()

    expect(screen.getByRole('heading', { level: 1, name: 'NamibPulse X1' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Pouls 74 BPM, eau 78 %/ })).toBeInTheDocument()
    expect(screen.getByText('Vigilance').nextElementSibling).toHaveTextContent('97 %')

    await user.click(screen.getByRole('button', { name: 'Retour au parcours' }))
    expect(onNavigate).toHaveBeenCalledWith('/')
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
