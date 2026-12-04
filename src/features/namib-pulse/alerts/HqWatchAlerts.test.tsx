import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { publishWatchAlert } from './channel.ts'
import { HqWatchAlerts } from './HqWatchAlerts.tsx'

describe('HqWatchAlerts', () => {
  afterEach(() => window.localStorage.clear())

  it('shows the alerts of Léa as they arrive and opens her watch in another tab', async () => {
    render(<HqWatchAlerts />)
    const panel = screen.getByRole('region', { name: 'Alertes de Léa' })
    expect(within(panel).getByRole('status')).toHaveTextContent('Aucune alerte reçue de la montre.')
    expect(within(panel).getByRole('link', { name: /Ouvrir sa montre/ })).toHaveAttribute('href', '/montre')

    publishWatchAlert({ id: 'al-1', metric: 'energyPct', value: 19, threshold: 25, at: Date.now(), simulated: false })

    expect(await within(panel).findByRole('listitem')).toHaveTextContent('Énergie 19 %, seuil 25 %')
    expect(within(panel).getByRole('status')).toHaveTextContent(/^Alerte reçue de la NamibPulse X1 à /)
  })
})
