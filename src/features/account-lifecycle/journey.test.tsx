import { waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { confirmWithReason, pasteInto } from '../../test/lifecycle-actions.ts'
import { makeRequest } from '../../test/lifecycle-fixtures.ts'
import {
  closeTabs,
  currentStep,
  fillRequest,
  loginAs,
  memberInbox,
  openInQueue,
  openTab,
  requestAccess,
  switchTo,
  trackerOf,
} from '../../test/journey-steps.ts'
import { ONBOARDING_STEPS } from './onboarding.ts'

/** Parcours réel de la page `/acces` : client local, moteur et état de démonstration, sans aucun mock. */

const NEWCOMER = makeRequest({ fullName: 'Zoé Lefèvre', email: 'zoe.lefevre@expedition.example', expeditionRole: 'scientist' })
const PAUSE_REASON = 'Matériel indisponible'
const REFUSAL_REASON = 'Mission complète pour cette saison'

function expectLabelledControls(form: HTMLElement): void {
  const controls = Array.from(form.querySelectorAll('input, select, textarea'))
  expect(controls.length).toBeGreaterThan(0)
  for (const control of controls) {
    expect(control).toHaveAccessibleName()
  }
}

describe('Jour 1 → Dernier jour, through the /acces page', () => {
  afterEach(closeTabs)

  it('takes a newcomer through the three request steps, past a validation error, to a tracking id', async () => {
    const user = userEvent.setup({ delay: null })
    const tab = await openTab('demandeur')
    expect(tab.getByRole('alert')).toBeEmptyDOMElement()
    await user.click(tab.getByRole('button', { name: 'Demander un accès' }))

    await user.click(tab.getByRole('button', { name: 'Suivant' }))
    expect(tab.getByRole('region', { name: '2 erreurs à corriger' })).toHaveFocus()
    expect(tab.getByLabelText(/^Nom complet/)).toHaveAccessibleDescription('Indiquez votre nom (2 caractères minimum).')

    const form = tab.getByRole('form', { name: 'Demande d’accès à l’expédition' })
    await fillRequest(tab, user, NEWCOMER, () => expectLabelledControls(form))
    expect(await tab.findByRole('heading', { name: 'Demande envoyée, Zoé !' })).toBeInTheDocument()
    expect(tab.getByText(/^demandeur-\d+$/)).toBeInTheDocument()
    // Parcours complet de bout en bout : une douzaine de requêtes par rôle (~0,4 s chacune à 0,25 CPU), ~5 s mesurés
    // sur un CPU saturé. Marge locale, comme pour les deux parcours suivants, sans toucher au délai global.
  }, 15_000)

  it('lets HQ pause with a mandatory reason, resume and approve while the requester follows, then onboards them', async () => {
    const user = userEvent.setup({ delay: null })
    const tab = await openTab('demandeur')
    await requestAccess(tab, user, NEWCOMER)
    await user.click(await tab.findByRole('button', { name: 'Suivre ma demande' }))
    expect(currentStep(tab)).toHaveTextContent('Examen par le QG : en attente de prise en charge')

    await switchTo(tab, user, 'Camille Durand')
    await openInQueue(tab, user, 'À traiter', NEWCOMER.fullName)
    await user.click(tab.getByRole('button', { name: 'Prendre en charge' }))
    await user.click(tab.getByRole('button', { name: 'Mettre en pause' }))
    await user.click(tab.getByRole('button', { name: 'Confirmer' }))
    const reason = tab.getByLabelText('Motif de la mise en pause')
    expect(reason).toHaveAccessibleDescription('Indiquez un motif avant de confirmer.')
    await pasteInto(user, reason, PAUSE_REASON)
    await user.click(tab.getByRole('button', { name: 'Confirmer' }))

    await switchTo(tab, user, NEWCOMER.fullName)
    expect(trackerOf(tab).getByText(`Motif : ${PAUSE_REASON}`)).toBeInTheDocument()
    expect(currentStep(tab)).toHaveTextContent('Examen par le QG : en pause, reprise possible')

    await switchTo(tab, user, 'Camille Durand')
    await openInQueue(tab, user, 'En pause', NEWCOMER.fullName)
    await user.click(tab.getByRole('button', { name: 'Reprendre' }))
    await user.click(tab.getByRole('button', { name: 'Valider' }))

    await switchTo(tab, user, NEWCOMER.fullName)
    expect(currentStep(tab)).toHaveTextContent('Prise en main : en cours')
    const recap = within(tab.getByRole('region', { name: 'Votre compte est actif' }))
    for (const detail of ['zoe.lefevre', 'Scientifique', 'Du 10 décembre 2026 au 10 avril 2027', 'Téléphone satellite', 'Balise GPS de détresse']) {
      expect(recap.getByText(detail)).toBeInTheDocument()
    }
    const inbox = memberInbox(tab)
    expect(inbox.getByRole('heading', { name: 'Boîte de réception 5' })).toBeInTheDocument()
    for (const subject of [
      "Récapitulatif d'activation : Zoé Lefèvre",
      'Votre demande reprend',
      'Votre demande est en pause',
      "Votre demande est en cours d'examen",
      'Demande bien reçue',
    ]) {
      expect(inbox.getByText(subject)).toBeInTheDocument()
    }

    // Chaque bouton est désactivé pendant l'enregistrement de l'étape précédente : on attend qu'elle soit faite,
    // sinon, sous charge, le clic suivant tombe sur un bouton désactivé et se perd.
    for (const step of ONBOARDING_STEPS) {
      const name = `Marquer « ${step.title} » comme fait`
      await user.click(tab.getByRole('button', { name }))
      await waitFor(() => expect(tab.queryByRole('button', { name })).not.toBeInTheDocument(), { timeout: 5_000 })
    }
    expect(tab.getByRole('progressbar', { name: '4 étapes sur 4 terminées' })).toHaveAttribute('aria-valuenow', '4')
    expect(trackerOf(tab).getByRole('list', { name: 'Étapes de la demande' })).toHaveTextContent('Prise en main : terminé')
  }, 20_000)

  it('lets HQ refuse a pending request with a reason that the requester reads when signing back in', async () => {
    const user = userEvent.setup({ delay: null })
    const tab = await openTab('qg')
    await loginAs(tab, user, 'Camille Durand')
    await openInQueue(tab, user, 'À traiter', 'Noé Petit')
    await confirmWithReason(user, 'Refuser', 'Motif du refus', REFUSAL_REASON)

    await switchTo(tab, user, 'Noé Petit')
    expect(trackerOf(tab).getByText(`Motif : ${REFUSAL_REASON}`)).toBeInTheDocument()
    expect(currentStep(tab)).toHaveTextContent('Validation du compte : refusée, décision définitive')
    expect(memberInbox(tab).getByText('Votre demande est refusée')).toBeInTheDocument()
  })
})
