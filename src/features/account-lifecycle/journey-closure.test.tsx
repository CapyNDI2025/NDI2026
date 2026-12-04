import { within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { closeTabs, loginAs, memberInbox, openTab, scheduleClosure } from '../../test/journey-steps.ts'
import type { Tab } from '../../test/journey-steps.ts'

/**
 * Dernier jour, sur le compte de démonstration de Léa Martin (actif). L'heure réelle est figée au
 * 4 décembre 2026, 02:00 UTC : la première date de fermeture acceptée est le 8 décembre.
 */

const REMINDER = 'Rappel : fermeture de Léa Martin le 8 décembre 2026'

/** En-tête de l'espace membre : prénom et badge du statut du compte. */
const memberHeader = (tab: Tab) => within(tab.getByRole('region', { name: 'Bonjour Léa' }))

describe('Jour 1 → Dernier jour, scheduled departure', () => {
  afterEach(closeTabs)

  it('refuses a too close date, then the HQ demo clock sends the reminder and closes the account live in the member tab', async () => {
    const user = userEvent.setup({ delay: null })
    const hq = await openTab('qg')
    const member = await openTab('membre')
    await loginAs(hq, user, 'Camille Durand')
    await loginAs(member, user, 'Léa Martin')

    await scheduleClosure(member, user, '2026-12-06')
    expect(member.getByText('La fermeture se programme au plus tôt le 8 décembre 2026.')).toHaveAttribute('role', 'alert')
    await scheduleClosure(member, user, '2026-12-08', 'Longue : 1 an')
    const plan = within(member.getByRole('region', { name: 'Fermeture programmée' }))
    expect(plan.getByText('Longue : 1 an')).toBeInTheDocument()
    expect(plan.getByRole('status')).toHaveTextContent('3 j 22 h')

    const hqTools = within(hq.getByRole('region', { name: 'Outils du QG' }))
    await hqTools.findByText('Fermeture programmée : Léa Martin')
    await user.click(hqTools.getByRole('button', { name: '+3 jours' }))
    expect(await plan.findByText('Rappel envoyé le 7 décembre 2026')).toBeInTheDocument()
    expect(memberInbox(member).getByText(REMINDER)).toBeInTheDocument()
    expect(hqTools.getByText(REMINDER)).toBeInTheDocument()

    await user.click(hqTools.getByRole('button', { name: '+1 jour' }))
    const closed = within(await member.findByRole('region', { name: 'Compte fermé' }))
    expect(closed.getByText('8 décembre 2026')).toBeInTheDocument()
    expect(closed.getByText('8 décembre 2027')).toBeInTheDocument()
    expect(memberHeader(member).getByText('Compte fermé')).toBeInTheDocument()
  }, 15_000)

  it('cancels a scheduled closure and keeps the account active', async () => {
    const user = userEvent.setup({ delay: null })
    const tab = await openTab('membre')
    await loginAs(tab, user, 'Léa Martin')
    await scheduleClosure(tab, user, '2026-12-10')
    await user.click(tab.getByRole('button', { name: 'Annuler la fermeture' }))

    expect(memberHeader(tab).getByText('Compte actif')).toBeInTheDocument()
    expect(tab.getByRole('button', { name: 'Programmer la fermeture' })).toBeInTheDocument()
    expect(memberInbox(tab).getByText('Fermeture annulée : Léa Martin')).toBeInTheDocument()
  })
})
