import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import { buildAlert } from '../logic.ts'
import { STORAGE_KEY } from '../sync.ts'
import { ExplorerFlow } from './ExplorerFlow.tsx'

const NOW = '2026-12-03T12:00:00.000Z'

describe('ExplorerFlow', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('walks the six cards from health check to raid, with blocking drawer on anomaly', async () => {
    const user = userEvent.setup()
    render(<ExplorerFlow />)

    await user.click(screen.getByRole('button', { name: 'VALIDER LE BILAN' }))
    expect(screen.getByRole('status')).toHaveTextContent('Étape validée')
    await user.click(screen.getByRole('button', { name: 'CONTINUER' }))

    await user.click(screen.getByRole('button', { name: 'VALIDER LE CAMP' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Anomalie bloquante')
    await user.click(screen.getByRole('button', { name: 'CORRIGER MAINTENANT' }))
    await user.click(screen.getByRole('button', { name: /Lancer dépoussiérage/i }))
    await user.click(screen.getByRole('button', { name: 'VALIDER LE CAMP' }))
    await user.click(screen.getByRole('button', { name: 'CONTINUER' }))

    await user.click(screen.getByRole('button', { name: /Raid 4 jours/i }))
    await user.click(screen.getByRole('button', { name: 'CONFIRMER LE PROFIL' }))
    await user.click(screen.getByRole('button', { name: 'CONTINUER' }))

    for (const label of [/Réserve d’eau/, /Vivres/, /Connectique/, /Trousse/]) {
      await user.click(screen.getByRole('button', { name: label }))
    }
    await user.click(screen.getByRole('button', { name: 'VALIDER LE PAQUETAGE' }))
    await user.click(screen.getByRole('button', { name: 'CONTINUER' }))

    await user.click(screen.getByRole('button', { name: 'DÉMARRER LE RAID' }))
    await user.click(screen.getByRole('button', { name: 'CONTINUER' }))
    expect(screen.getByRole('heading', { name: /6\. Cockpit actif/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'TERMINER LE RAID' }))
    expect(screen.getByRole('heading', { name: /1\. Bilan santé matinal/ })).toBeInTheDocument()
  })

  it('recommends postponing the departure on NO-GO', async () => {
    const user = userEvent.setup()
    const seed = { ...createInitialMissionState(NOW), currentCard: 'go-no-go' as const }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
    render(<ExplorerFlow />)

    await user.click(screen.getByRole('button', { name: 'REPORTER LE DÉPART' }))
    expect(screen.getByRole('status')).toHaveTextContent('Départ reporté')
  })

  it('interrupts the flow with a blocking alert pushed from HQ', async () => {
    const user = userEvent.setup()
    render(<ExplorerFlow />)
    const remote = { ...createInitialMissionState(NOW), activeAlert: buildAlert('snake', NOW) }

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: JSON.stringify(remote) }))
    })
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'CONFIRMER MISE EN SÉCURITÉ' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
