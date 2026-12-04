import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, LEAD, makeAccount, makeRequest, makeState, NOW } from '../../../test/lifecycle-fixtures.ts'
import { confirmWithReason, deferred, pasteInto } from '../../../test/lifecycle-actions.ts'
import { ClientError } from '../client.ts'
import type { LifecycleClient, LifecycleSnapshot } from '../client.ts'
import { DAY_MS } from '../config.ts'
import { formatDateTime, isoDateToEpoch } from '../format.ts'
import { readDraft, writeDraft } from '../request-draft.ts'
import { readSession, writeSession } from '../session.ts'
import type { Notification } from '../types.ts'
import { EMPTY_DRAFT } from '../validation.ts'
import type { LifecycleView } from '../useLifecycle.ts'
import { AccountLifecycle } from './AccountLifecycle.tsx'

/** Un test peut remplacer `perform` du vrai hook : `busy` ne bouge plus, seule la garde du conteneur protège. */
const hook = vi.hoisted((): { perform: LifecycleView['perform'] | null } => ({ perform: null }))

vi.mock('../useLifecycle.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../useLifecycle.ts')>()
  return {
    ...actual,
    useLifecycle: (client: LifecycleClient) => {
      const view = actual.useLifecycle(client)
      return hook.perform === null ? view : { ...view, perform: hook.perform }
    },
  }
})

const PENDING = makeAccount({ id: 'account-pending', request: makeRequest({ fullName: 'Noé Petit' }) })
const ACTIVE = makeAccount({ id: 'account-active', status: 'active', login: 'lea.martin' })
const LEAVING = makeAccount({
  id: 'account-leaving',
  status: 'closure_scheduled',
  request: makeRequest({ fullName: 'Iris Blanc' }),
  closure: { closeAt: NOW + 10 * DAY_MS, retention: 'standard', reminderSentAt: null },
})
const STATE = makeState({ accounts: [PENDING, ACTIVE, LEAVING] })
const NEWCOMER = makeRequest({
  fullName: 'Noa Lemaire',
  email: 'noa@expedition.example',
  expeditionRole: 'scientist',
  missionEnd: '2026-12-20',
  equipment: [],
  motivation: 'Relevés climatiques du Namib.',
})

type User = ReturnType<typeof userEvent.setup>

const mail = (id: string, to: string, subject: string): Notification => ({
  id, at: NOW, kind: 'closure_reminder', accountId: ACTIVE.id, to: [to], subject, lines: [],
})
/** Messages déjà reçus au chargement : ils ne font apparaître aucun toast. */
const MAILED = { ...STATE, notifications: [mail('old', ACTIVE.id, 'Message déjà lu'), mail('hq', ADMIN.id, 'Note du QG')] }
const withMail = (...added: readonly Notification[]) => ({ state: { ...MAILED, notifications: [...MAILED.notifications, ...added] }, now: NOW })
const toasts = () => screen.queryByRole('list', { name: 'Nouveaux messages' })

const refuse = () => {
  throw new Error('Accès au stockage refusé')
}

interface SetupOptions {
  readonly load?: () => Promise<LifecycleSnapshot>
  readonly userId?: string
  readonly storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
}

function setup({ load = () => Promise.resolve({ state: STATE, now: NOW }), userId, storage = sessionStorage }: SetupOptions = {}) {
  const listeners: Array<(snapshot: LifecycleSnapshot) => void> = []
  const client = {
    load: vi.fn<LifecycleClient['load']>(load),
    subscribe: vi.fn<LifecycleClient['subscribe']>((listener) => {
      listeners.push(listener)
      return () => undefined
    }),
    submitRequest: vi.fn<LifecycleClient['submitRequest']>(() => Promise.resolve('account-new')),
    dispatch: vi.fn<LifecycleClient['dispatch']>(() => Promise.resolve()),
    completeOnboarding: vi.fn<LifecycleClient['completeOnboarding']>(() => Promise.resolve()),
    advanceClock: vi.fn<LifecycleClient['advanceClock']>(() => Promise.resolve()),
    resetClock: vi.fn<LifecycleClient['resetClock']>(() => Promise.resolve()),
    resetDemo: vi.fn<LifecycleClient['resetDemo']>(() => Promise.resolve()),
    exportMyData: vi.fn<LifecycleClient['exportMyData']>(),
  } satisfies LifecycleClient
  if (userId !== undefined) writeSession(sessionStorage, { userId })
  // delay: null: no setTimeout between keystrokes, so a CPU-starved CI worker cannot stretch the long flows past 5 s.
  const user = userEvent.setup({ delay: null })
  const { unmount } = render(<AccountLifecycle client={client} storage={storage} />)
  const push = (snapshot: LifecycleSnapshot) => act(() => listeners.forEach((listener) => listener(snapshot)))
  return { client, user, push, unmount }
}

/** Le compte du nouveau venu arrive dans l'état publié. */
function pushNewcomer(push: ReturnType<typeof setup>['push']) {
  push({ state: { ...STATE, accounts: [...STATE.accounts, makeAccount({ id: 'account-new', request: NEWCOMER })] }, now: NOW })
}

async function submitNewcomerRequest(user: User) {
  await user.click(screen.getByLabelText(/^Nom complet/))
  await user.keyboard(`${NEWCOMER.fullName}{Tab}${NEWCOMER.email}{Enter}`)
  await user.selectOptions(screen.getByLabelText(/^Rôle/), NEWCOMER.expeditionRole)
  await pasteInto(user, screen.getByLabelText(/^Début de mission/), NEWCOMER.missionStart)
  await pasteInto(user, screen.getByLabelText(/^Fin de mission/), NEWCOMER.missionEnd)
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await pasteInto(user, screen.getByLabelText(/^Motivation/), NEWCOMER.motivation)
  await user.click(screen.getByRole('button', { name: 'Envoyer la demande' }))
}

describe('AccountLifecycle', () => {
  afterEach(() => {
    sessionStorage.clear()
    hook.perform = null
  })

  it('shows a loading message, then the demo accounts with an empty alert region', async () => {
    setup()
    expect(screen.getByText('Chargement de l’expédition…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('opens the HQ space for a staff member, follows the demo clock and sends their actions', async () => {
    const { client, user, push } = setup()
    await user.click(await screen.findByRole('button', { name: /Camille Durand/ }))
    expect(screen.getByRole('heading', { name: 'Espace QG' })).toHaveFocus()
    expect(readSession(sessionStorage)).toEqual({ userId: ADMIN.id })

    push({ state: { ...STATE, clockOffsetMs: DAY_MS }, now: NOW + DAY_MS })
    expect(screen.getByText(formatDateTime(NOW + DAY_MS))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Prendre en charge' }))
    await user.click(screen.getByRole('button', { name: '+1 jour' }))
    await user.click(screen.getByRole('button', { name: 'Revenir au présent' }))
    expect(client.dispatch).toHaveBeenCalledWith(ADMIN.id, PENDING.id, { type: 'start_review' })
    expect(client.advanceClock).toHaveBeenCalledWith(ADMIN.id, DAY_MS)
    expect(client.resetClock).toHaveBeenCalledWith(ADMIN.id)
  })

  it('opens the lead space for a mission lead, title focused, and sends their closure actions', async () => {
    const { client, user } = setup()
    await user.click(await screen.findByRole('button', { name: /Sacha Morel/ }))
    expect(screen.getByRole('heading', { name: 'Espace de mission' })).toHaveFocus()
    expect(screen.queryByRole('heading', { name: 'Espace QG' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gérer le départ (Iris Blanc)' }))
    await user.click(screen.getByRole('button', { name: 'Annuler la fermeture' }))
    expect(client.dispatch).toHaveBeenCalledWith(LEAD.id, LEAVING.id, { type: 'cancel_closure' })
  })

  it('resets the demo once confirmed, keeping the confirmation open after a refusal, then focuses the clock title', async () => {
    const { client, user } = setup({ userId: ADMIN.id })
    client.resetDemo.mockRejectedValueOnce(new ClientError(403, 'forbidden'))
    await user.click(await screen.findByRole('button', { name: 'Réinitialiser la démo' }))
    const confirm = screen.getByRole('button', { name: 'Confirmer la réinitialisation' })

    await user.click(confirm)
    expect(await screen.findByText("Vous n'avez pas le droit d'effectuer cette action.")).toBeInTheDocument()
    expect(confirm).toHaveFocus()

    await user.click(confirm)
    expect(client.resetDemo).toHaveBeenNthCalledWith(2, ADMIN.id)
    expect(screen.getByRole('heading', { name: 'Horloge de démonstration' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Confirmer la réinitialisation' })).not.toBeInTheDocument()
  })

  it('lets a member complete an onboarding step and schedule the closure', async () => {
    const { client, user } = setup()
    await user.click(await screen.findByRole('button', { name: /Léa Martin/ }))
    expect(screen.getByRole('heading', { name: 'Bonjour Léa' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Marquer « Compléter mon profil » comme fait' }))
    await pasteInto(user, screen.getByLabelText('Date de fermeture'), '2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(client.completeOnboarding).toHaveBeenCalledWith(ACTIVE.id, ACTIVE.id, 'profile')
    expect(client.dispatch).toHaveBeenCalledWith(ACTIVE.id, ACTIVE.id, {
      type: 'schedule_closure',
      closeAt: isoDateToEpoch('2026-12-20'),
      retention: 'standard',
    })
  })

  it('restores the tab session and lets the member cancel a scheduled closure', async () => {
    const { client, user } = setup({ userId: LEAVING.id })
    await user.click(await screen.findByRole('button', { name: 'Annuler la fermeture' }))
    expect(client.dispatch).toHaveBeenCalledWith(LEAVING.id, LEAVING.id, { type: 'cancel_closure' })
  })

  it('walks a newcomer from the access request to the live tracking of their file', async () => {
    const { client, user, push } = setup()
    await user.click(await screen.findByRole('button', { name: 'Demander un accès' }))
    expect(screen.getByRole('heading', { name: 'Demande d’accès à l’expédition' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(screen.getByRole('heading', { name: 'Connexion' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Demander un accès' }))
    await submitNewcomerRequest(user)
    expect(client.submitRequest).toHaveBeenCalledWith(NEWCOMER)

    await user.click(await screen.findByRole('button', { name: 'Suivre ma demande' }))
    expect(readSession(sessionStorage)).toEqual({ userId: 'account-new' })
    expect(screen.getByRole('heading', { name: 'Demande envoyée, Noa !' })).toBeInTheDocument()

    pushNewcomer(push)
    expect(screen.getByRole('heading', { name: 'Bonjour Noa' })).toHaveFocus()
  })

  it('leaves the focus alone on the first render and on an update from another tab', async () => {
    const { push } = setup({ userId: 'account-new' })
    expect(await screen.findByRole('heading', { name: 'Connexion' })).not.toHaveFocus()

    pushNewcomer(push)
    expect(screen.getByRole('heading', { name: 'Bonjour Noa' })).not.toHaveFocus()
  })

  it('spends the focus request on the next screen only, not on a later update from another tab', async () => {
    const { user, push } = setup()
    await user.click(await screen.findByRole('button', { name: /Léa Martin/ }))
    expect(screen.getByRole('heading', { name: 'Bonjour Léa' })).toHaveFocus()

    push({ state: { ...STATE, accounts: [PENDING] }, now: NOW })
    expect(screen.getByRole('heading', { name: 'Connexion' })).not.toHaveFocus()
  })

  it('reports a refused action in the alert region, then clears it when switching account', async () => {
    const { client, user } = setup({ userId: ADMIN.id })
    client.dispatch.mockRejectedValueOnce(new ClientError(403, 'forbidden'))
    await user.click(await screen.findByRole('button', { name: 'Prendre en charge' }))
    expect(await screen.findByText("Vous n'avez pas le droit d'effectuer cette action.")).toHaveAttribute('role', 'alert')

    await user.click(screen.getByRole('button', { name: 'Changer de compte' }))
    expect(screen.getByRole('heading', { name: 'Connexion' })).toHaveFocus()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(readSession(sessionStorage)).toBeNull()
  })

  it('keeps the reason form and the typed reason when the refusal fails', async () => {
    const { client, user } = setup({ userId: ADMIN.id })
    client.dispatch.mockRejectedValueOnce(new ClientError(409, 'invalid_transition'))
    await screen.findByRole('heading', { name: 'Espace QG' })

    await confirmWithReason(user, 'Refuser', 'Motif du refus', 'Hors périmètre')

    expect(screen.getByRole('alert')).toHaveTextContent("Cette action n'est pas possible dans l'état actuel du dossier.")
    expect(screen.getByLabelText('Motif du refus')).toHaveValue('Hors périmètre')
  })

  it('sends a double-clicked action once, then accepts the next one', async () => {
    const action = deferred<boolean>()
    const perform = vi.fn<LifecycleView['perform']>(() => action.promise)
    hook.perform = perform
    const { user } = setup({ userId: ADMIN.id })
    const approve = await screen.findByRole('button', { name: 'Valider' })

    await user.dblClick(approve)
    expect(perform).toHaveBeenCalledOnce()

    await act(async () => action.resolve(true))
    await user.click(approve)
    expect(perform).toHaveBeenCalledTimes(2)
  })

  it.each([
    [ADMIN.id, 'dispatch', 'Prendre en charge', 'Valider'],
    [ACTIVE.id, 'completeOnboarding', 'Marquer « Compléter mon profil » comme fait', 'Programmer la fermeture'],
  ] as const)('disables the actions of %s while one is running', async (userId, method, name, other) => {
    const { client, user } = setup({ userId })
    const action = deferred<undefined>()
    client[method].mockReturnValueOnce(action.promise)
    const button = await screen.findByRole('button', { name })

    await user.click(button)
    expect(button).toBeDisabled()
    expect(screen.getByRole('button', { name: other })).toBeDisabled()
    expect(screen.getByRole('alert').parentElement).toHaveAttribute('aria-busy', 'true')

    await act(async () => action.resolve(undefined))
    expect(button).toBeEnabled()
  })

  it('keeps the fields and the step in the tab while the request is being filled in', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Demander un accès' }))
    await user.click(screen.getByLabelText(/^Nom complet/))
    await user.keyboard(`${NEWCOMER.fullName}{Tab}${NEWCOMER.email}{Enter}`)
    expect(readDraft(sessionStorage)).toEqual({
      draft: { ...EMPTY_DRAFT, fullName: NEWCOMER.fullName, email: NEWCOMER.email },
      step: 1,
    })
  })

  it('reopens the form at the same step with the same values after a reload', async () => {
    const first = setup()
    await first.user.click(await screen.findByRole('button', { name: 'Demander un accès' }))
    await first.user.click(screen.getByLabelText(/^Nom complet/))
    await first.user.keyboard(`${NEWCOMER.fullName}{Tab}${NEWCOMER.email}{Enter}`)
    await first.user.selectOptions(screen.getByLabelText(/^Rôle/), NEWCOMER.expeditionRole)
    await pasteInto(first.user, screen.getByLabelText(/^Début de mission/), NEWCOMER.missionStart)
    await pasteInto(first.user, screen.getByLabelText(/^Fin de mission/), NEWCOMER.missionEnd)
    await first.user.click(screen.getByRole('button', { name: 'Suivant' }))
    first.unmount()

    const { user } = setup()
    expect(await screen.findByText('Étape 3 sur 3 : Équipement et motivation')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByLabelText(/^Rôle/)).toHaveValue(NEWCOMER.expeditionRole)
    expect(screen.getByLabelText(/^Fin de mission/)).toHaveValue(NEWCOMER.missionEnd)
    await user.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByLabelText(/^Nom complet/)).toHaveValue(NEWCOMER.fullName)
  })

  it('forgets the draft once the request is sent, and when it is cancelled', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Demander un accès' }))
    await user.click(screen.getByLabelText(/^Nom complet/))
    await user.paste('Noa')
    expect(readDraft(sessionStorage)).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    await user.click(screen.getByRole('button', { name: 'Continuer la saisie' }))
    expect(readDraft(sessionStorage)).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    await user.click(screen.getByRole('button', { name: 'Oui, abandonner' }))
    expect(readDraft(sessionStorage)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Demander un accès' }))
    expect(screen.getByLabelText(/^Nom complet/)).toHaveValue('')
    await submitNewcomerRequest(user)
    expect(await screen.findByRole('heading', { name: 'Demande envoyée, Noa !' })).toBeInTheDocument()
    expect(readDraft(sessionStorage)).toBeNull()
  })

  it('ignores an invalid draft and starts on the login screen', async () => {
    sessionStorage.setItem('ndi2026.account-lifecycle.request-draft', '{"draft":1,"step":0}')
    setup()
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })

  it('shows the session rather than the draft when someone is signed in', async () => {
    writeDraft(sessionStorage, { draft: { ...EMPTY_DRAFT, fullName: 'Noa' }, step: 0 })
    setup({ userId: ADMIN.id })
    expect(await screen.findByRole('heading', { name: 'Espace QG' })).toBeInTheDocument()
  })

  it('still lets the visitor fill in the request when the tab storage refuses everything', async () => {
    const { client, user } = setup({ storage: { getItem: refuse, setItem: refuse, removeItem: refuse } })
    await user.click(await screen.findByRole('button', { name: 'Demander un accès' }))
    await submitNewcomerRequest(user)
    expect(client.submitRequest).toHaveBeenCalledWith(NEWCOMER)
  })

  it('clears the alert when the access request is cancelled', async () => {
    const { client, user } = setup()
    client.submitRequest.mockRejectedValueOnce(new ClientError(400, 'invalid_request'))
    await user.click(await screen.findByRole('button', { name: 'Demander un accès' }))
    await submitNewcomerRequest(user)
    expect(screen.getByRole('alert')).toHaveTextContent('Les informations envoyées sont invalides.')

    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    await user.click(screen.getByRole('button', { name: 'Oui, abandonner' }))
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('marks the page busy until the first snapshot arrives', async () => {
    setup()
    const root = screen.getByRole('alert').parentElement
    expect(root).toHaveAttribute('aria-busy', 'true')

    await screen.findByRole('heading', { name: 'Connexion' })
    expect(root).toHaveAttribute('aria-busy', 'false')
  })

  it('keeps the loading message and explains why the state could not be loaded', async () => {
    setup({ load: () => Promise.reject(new ClientError(0, 'network_error')) })
    expect(await screen.findByText(/Connexion au serveur impossible/)).toHaveAttribute('role', 'alert')
    expect(screen.getByText('Chargement de l’expédition…')).toBeInTheDocument()
  })

  it('raises a toast for a new message to the signed-in member only, and opens it in the inbox', async () => {
    const { user, push } = setup({ userId: ACTIVE.id, load: () => Promise.resolve({ state: MAILED, now: NOW }) })
    expect(await screen.findByRole('heading', { name: 'Bonjour Léa' })).toBeInTheDocument()
    expect(toasts()).not.toBeInTheDocument()

    push(withMail(mail('other', ADMIN.id, 'Pour le QG'), mail('fresh', ACTIVE.id, 'Rappel de départ')))
    expect(toasts()).toHaveTextContent('Rappel de départ')
    expect(toasts()).not.toHaveTextContent('Pour le QG')

    await user.click(screen.getByRole('button', { name: 'Voir' }))
    expect(toasts()).not.toBeInTheDocument()
    expect(screen.getByText('Rappel de départ', { selector: 'span' }).closest('summary')).toHaveFocus()
  })

  it('clears the toasts when switching account, without replaying the messages already there', async () => {
    const { user, push } = setup({ userId: ACTIVE.id, load: () => Promise.resolve({ state: MAILED, now: NOW }) })
    await screen.findByRole('heading', { name: 'Bonjour Léa' })
    push(withMail(mail('fresh', ACTIVE.id, 'Rappel de départ')))
    await user.click(screen.getByRole('button', { name: 'Changer de compte' }))
    expect(toasts()).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Camille Durand/ }))
    expect(toasts()).not.toBeInTheDocument()
    push(withMail(mail('fresh', ACTIVE.id, 'Rappel de départ'), mail('hq-new', ADMIN.id, 'Nouvelle note du QG')))
    expect(toasts()).toHaveTextContent('Nouvelle note du QG')
  })

  it('shows the login panel for an unknown session without forgetting it', async () => {
    setup({ userId: 'ghost' })
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(readSession(sessionStorage)).toEqual({ userId: 'ghost' })
  })
})
