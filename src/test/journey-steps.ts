import { render, within } from '@testing-library/react'
import type { BoundFunctions, queries } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import { AccessPage } from '../features/account-lifecycle/components/AccessPage.tsx'
import { createClient } from '../features/account-lifecycle/create-client.ts'
import { EQUIPMENT_LABELS } from '../features/account-lifecycle/labels.ts'
import type { AccessRequest } from '../features/account-lifecycle/types.ts'
import { pasteInto } from './lifecycle-actions.ts'
import { NOW } from './lifecycle-fixtures.ts'

/**
 * Étapes du parcours « Jour 1 → Dernier jour », jouées uniquement par l'interface.
 * Chaque onglet est une page `/acces` réelle : client local, moteur et état de démonstration.
 */

export type User = ReturnType<typeof userEvent.setup>
export type Tab = BoundFunctions<typeof queries>
type StepFiller = (tab: Tab, user: User, request: AccessRequest) => Promise<void>

const openChannels: BroadcastChannel[] = []

const startingWith = (prefix: string) => (name: string) => name.startsWith(prefix)

/**
 * Ouvre un onglet : son propre client local (identifiants `<name>-1`, `<name>-2`…, heure figée à `NOW`),
 * avec le `localStorage` et le canal `BroadcastChannel` (celui de Node) partagés par tous les onglets.
 * Sous jsdom, `sessionStorage` est commun aux onglets mais lu au montage seulement : ouvrir les onglets avant de se connecter.
 */
export async function openTab(name: string): Promise<Tab> {
  let count = 0
  const connect = () =>
    createClient({
      baseUrl: 'http://localhost',
      fetchFn: () => Promise.reject(new Error('Aucun serveur : démonstration locale')),
      openEventSource: () => {
        throw new Error('Flux SSE inutilisé en démonstration locale')
      },
      storage: () => localStorage,
      openChannel: (channelName) => {
        const channel = new BroadcastChannel(channelName)
        openChannels.push(channel)
        return channel
      },
      ids: { next: () => `${name}-${++count}` },
      realNow: () => NOW,
    })
  const tab = within(render(createElement(AccessPage, { connect })).container)
  // findByText, pas findByRole : le calcul d'accessibilité de findByRole épuisait le délai de 1 s d'un findBy sur un CPU saturé.
  await tab.findByText('Connexion', { selector: 'h1, h2, h3' })
  return tab
}

/** Ferme les canaux et vide les stockages : le test suivant repart de l'état de démonstration. */
export function closeTabs(): void {
  openChannels.splice(0).forEach((channel) => channel.close())
  localStorage.clear()
  sessionStorage.clear()
}

/** Ouvre la session d'un compte de démonstration depuis l'écran d'accueil (sans mot de passe). */
export async function loginAs(tab: Tab, user: User, name: string): Promise<void> {
  await user.click(tab.getByRole('button', { name: startingWith(name) }))
}

export async function switchTo(tab: Tab, user: User, name: string): Promise<void> {
  await user.click(tab.getByRole('button', { name: 'Changer de compte' }))
  await loginAs(tab, user, name)
}

/** Ouvre la fiche de `name` dans une section de la file du QG (« À traiter », « En pause »…). */
export async function openInQueue(tab: Tab, user: User, section: string, name: string): Promise<void> {
  const queue = within(tab.getByRole('region', { name: startingWith(section) }))
  await user.click(queue.getByRole('button', { name: startingWith(name) }))
}

/** Chaque champ est atteint par son libellé : un champ sans libellé associé fait échouer la saisie. */
const REQUEST_STEPS: readonly StepFiller[] = [
  async (tab, user, request) => {
    await pasteInto(user, tab.getByLabelText(/^Nom complet/), request.fullName)
    await pasteInto(user, tab.getByLabelText(/^Adresse e-mail/), request.email)
  },
  async (tab, user, request) => {
    await user.selectOptions(tab.getByLabelText(/^Rôle/), request.expeditionRole)
    await pasteInto(user, tab.getByLabelText(/^Début de mission/), request.missionStart)
    await pasteInto(user, tab.getByLabelText(/^Fin de mission/), request.missionEnd)
  },
  async (tab, user, request) => {
    for (const id of request.equipment) await user.click(tab.getByRole('checkbox', { name: EQUIPMENT_LABELS[id] }))
    await pasteInto(user, tab.getByLabelText(/^Motivation/), request.motivation)
  },
]

/** Remplit les trois étapes du formulaire ouvert puis l'envoie ; `inspect` est appelé au début de chaque étape. */
export async function fillRequest(
  tab: Tab,
  user: User,
  request: AccessRequest,
  inspect: () => void = () => undefined,
): Promise<void> {
  for (const fill of REQUEST_STEPS) {
    inspect()
    await fill(tab, user, request)
    await user.click(tab.getByRole('button', { name: /^(Suivant|Envoyer la demande)$/ }))
  }
}

export async function requestAccess(tab: Tab, user: User, request: AccessRequest): Promise<void> {
  await user.click(tab.getByRole('button', { name: 'Demander un accès' }))
  await fillRequest(tab, user, request)
}

/** Programme la fermeture depuis le panneau « Départ maîtrisé » ; la date remplace toute saisie précédente. */
export async function scheduleClosure(tab: Tab, user: User, isoDate: string, retention = 'Standard : 30 jours'): Promise<void> {
  const date = tab.getByLabelText('Date de fermeture')
  await user.clear(date)
  await pasteInto(user, date, isoDate)
  await user.click(tab.getByRole('radio', { name: retention }))
  await user.click(tab.getByRole('button', { name: 'Programmer la fermeture' }))
}

/** Frise de suivi du demandeur, et son étape courante (`aria-current="step"`). */
export function trackerOf(tab: Tab): Tab {
  return within(tab.getByRole('region', { name: 'Suivi de ma demande' }))
}

export function currentStep(tab: Tab): HTMLElement {
  return trackerOf(tab).getByRole('listitem', { current: 'step' })
}

/** Boîte de réception de l'espace membre. */
export function memberInbox(tab: Tab): Tab {
  return within(tab.getByRole('complementary', { name: 'Notifications' }))
}
