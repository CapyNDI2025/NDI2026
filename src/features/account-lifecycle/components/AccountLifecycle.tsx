import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import type { LifecycleClient } from '../client.ts'
import { inboxFor } from '../engine.ts'
import { epochToIsoDate } from '../format.ts'
import { clearDraft, readDraft, writeDraft } from '../request-draft.ts'
import type { SavedDraft } from '../request-draft.ts'
import { readSession, writeSession } from '../session.ts'
import type { DemoSession } from '../session.ts'
import type { AccessRequest, Account, LifecycleEvent, LifecycleState, StaffMember } from '../types.ts'
import { useLifecycle } from '../useLifecycle.ts'
import shared from '../shared.module.css'
import { HqSpace } from './HqSpace.tsx'
import { LeadSpace } from './LeadSpace.tsx'
import { LoginPanel } from './LoginPanel.tsx'
import { MemberSpace } from './MemberSpace.tsx'
import { RequestForm } from './RequestForm.tsx'
import { RequestSubmitted } from './RequestSubmitted.tsx'
import styles from './AccountLifecycle.module.css'

type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
/** Lance une action du client et indique si elle a réussi ; l'erreur éventuelle est affichée par la région d'alerte. */
type Run = (action: () => Promise<unknown>) => Promise<boolean>
type SwitchUser = (userId: string | null) => void

interface AccountLifecycleProps {
  readonly client: LifecycleClient
  /** Session de démonstration propre à l'onglet (`sessionStorage` dans l'application). */
  readonly storage: TabStorage
}

interface ViewProps {
  readonly state: LifecycleState
  readonly now: number
  readonly client: LifecycleClient
  /** Stockage de l'onglet : session et brouillon de la demande d'accès. */
  readonly storage: TabStorage
  readonly run: Run
  /** Une action est en cours : ses boutons d'envoi sont désactivés. */
  readonly busy: boolean
  readonly onSwitch: SwitchUser
  /** Étape hors connexion choisie par l'utilisateur (demande d'accès, annulation) : l'alerte précédente est effacée. */
  readonly onNavigate: () => void
  /** Titre de l'écran affiché : il reçoit le focus après une bascule demandée dans cet onglet. */
  readonly titleRef: Ref<HTMLHeadingElement>
}

type GuestStep =
  | { readonly kind: 'login' }
  | { readonly kind: 'request'; readonly initial?: SavedDraft }
  | { readonly kind: 'submitted'; readonly accountId: string; readonly fullName: string }

/** Après un rechargement, un brouillon de demande enregistré dans l'onglet rouvre directement le formulaire. */
function openingStep(storage: TabStorage): GuestStep {
  const initial = readDraft(storage)
  return initial === null ? { kind: 'login' } : { kind: 'request', initial }
}

/** Connexion → demande → confirmation. Le suivi s'ouvre dès que le compte créé arrive dans l'état. */
function GuestFlow({ state, now, client, storage, run, busy, onSwitch, onNavigate, titleRef }: ViewProps) {
  const [step, setStep] = useState<GuestStep>(openingStep(storage))
  const show = (kind: 'login' | 'request') => {
    onNavigate()
    setStep({ kind })
  }
  const saveDraft = useCallback((saved: SavedDraft) => writeDraft(storage, saved), [storage])
  if (step.kind === 'submitted') {
    return <RequestSubmitted fullName={step.fullName} accountId={step.accountId} onTrack={() => onSwitch(step.accountId)} />
  }
  if (step.kind === 'request') {
    const submit = (request: AccessRequest) => {
      void run(async () => {
        const accountId = await client.submitRequest(request)
        clearDraft(storage)
        setStep({ kind: 'submitted', accountId, fullName: request.fullName })
      })
    }
    return (
      <RequestForm titleRef={titleRef} initial={step.initial} today={epochToIsoDate(now)} busy={busy} onSubmit={submit}
        onDraftChange={saveDraft} onCancel={() => {
          clearDraft(storage)
          show('login')
        }} />
    )
  }
  return (
    <LoginPanel titleRef={titleRef} staff={state.staff} accounts={state.accounts} onLogin={onSwitch}
      onRequestAccess={() => show('request')} />
  )
}

interface SignedInProps {
  readonly name: string
  readonly onSwitch: SwitchUser
  readonly children: ReactNode
}

function SignedIn({ name, onSwitch, children }: SignedInProps) {
  return (
    <div className={shared.stack}>
      <div className={`${shared.row} ${styles.session}`}>
        <p className={shared.muted}>
          Connecté·e : <strong className={styles.name}>{name}</strong>
        </p>
        <button type="button" className={shared.button} onClick={() => onSwitch(null)}>
          Changer de compte
        </button>
      </div>
      {children}
    </div>
  )
}

function HqView({ staffMember, state, now, client, run, busy, titleRef }: ViewProps & { readonly staffMember: StaffMember }) {
  const userId = staffMember.id
  return (
    <HqSpace titleRef={titleRef} staffMember={staffMember} accounts={state.accounts} now={now}
      inbox={inboxFor(state, userId)} busy={busy}
      onAction={(accountId, event) => run(() => client.dispatch(userId, accountId, event))}
      onAdvanceClock={(ms) => {
        void run(() => client.advanceClock(userId, ms))
      }}
      onResetClock={() => {
        void run(() => client.resetClock(userId))
      }}
      onResetDemo={() => run(() => client.resetDemo(userId))} />
  )
}

function LeadView({ staffMember, state, now, client, run, busy, titleRef }: ViewProps & { readonly staffMember: StaffMember }) {
  const userId = staffMember.id
  return (
    <LeadSpace titleRef={titleRef} staffMember={staffMember} accounts={state.accounts} now={now}
      inbox={inboxFor(state, userId)} busy={busy}
      onAction={(accountId, event) => {
        void run(() => client.dispatch(userId, accountId, event))
      }} />
  )
}

function MemberView({ account, state, now, client, run, busy, titleRef }: ViewProps & { readonly account: Account }) {
  const userId = account.id
  const send = (event: LifecycleEvent) => {
    void run(() => client.dispatch(userId, userId, event))
  }
  return (
    <MemberSpace titleRef={titleRef} account={account} now={now} inbox={inboxFor(state, userId)} busy={busy}
      onCompleteStep={(stepId) => {
        void run(() => client.completeOnboarding(userId, userId, stepId))
      }}
      onScheduleClosure={(closeAt, retention) => send({ type: 'schedule_closure', closeAt, retention })}
      onCancelClosure={() => send({ type: 'cancel_closure' })} />
  )
}

/** Espace QG ou membre selon la session ; une session inconnue (ou pas encore reçue) garde l'accueil. */
function Screen({ session, ...view }: ViewProps & { readonly session: DemoSession | null }) {
  const userId = session?.userId
  const staffMember = view.state.staff.find((member) => member.id === userId)
  if (staffMember) {
    return (
      <SignedIn name={staffMember.displayName} onSwitch={view.onSwitch}>
        {staffMember.role === 'lead' ? <LeadView {...view} staffMember={staffMember} /> : <HqView {...view} staffMember={staffMember} />}
      </SignedIn>
    )
  }
  const account = view.state.accounts.find((item) => item.id === userId)
  if (account) {
    return (
      <SignedIn name={account.request.fullName} onSwitch={view.onSwitch}>
        <MemberView {...view} account={account} />
      </SignedIn>
    )
  }
  return <GuestFlow {...view} />
}

/**
 * Dernière interaction de l'onglet : souris ou doigt (`true`), clavier (`false`). Le titre focalisé après un clic
 * n'affiche pas d'anneau ; après une validation au clavier, l'anneau `:focus-visible` reste visible.
 */
function usePointerModality() {
  const pointer = useRef(false)
  useEffect(() => {
    const onPointer = () => {
      pointer.current = true
    }
    const onKey = () => {
      pointer.current = false
    }
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [])
  return pointer
}

/**
 * Après une bascule demandée dans cet onglet (connexion, changement de compte, demande d'accès, annulation),
 * le focus passe au titre de l'écran suivant dès qu'il est monté. Le premier rendu et les mises à jour venues
 * d'un autre onglet ne le déplacent pas : seule une action de l'utilisateur arme la demande.
 */
function useScreenTitleFocus() {
  const [title, setTitle] = useState<HTMLHeadingElement | null>(null)
  const requested = useRef(false)
  const pointer = usePointerModality()
  useEffect(() => {
    if (title !== null && requested.current) {
      requested.current = false
      title.toggleAttribute('data-pointer-focus', pointer.current)
      title.focus()
    }
  }, [title, pointer])
  const requestFocus = () => {
    requested.current = true
  }
  return { titleRef: setTitle, requestFocus }
}

/** Conteneur du défi « Jour 1 → Dernier jour » : données via le client, session de démo propre à l'onglet. */
export function AccountLifecycle({ client, storage }: AccountLifecycleProps) {
  const { snapshot, error, busy, perform, clearError } = useLifecycle(client)
  const [session, setSession] = useState(() => readSession(storage))
  const { titleRef, requestFocus } = useScreenTitleFocus()
  const navigate = () => {
    clearError()
    requestFocus()
  }
  const switchUser: SwitchUser = (userId) => {
    const next = userId === null ? null : { userId }
    writeSession(storage, next)
    setSession(next)
    navigate()
  }
  const running = useRef(false)
  /** Une action à la fois : la garde ne dépend pas du rendu, un double-clic n'envoie donc qu'une requête. */
  const run: Run = async (action) => {
    if (running.current) return false
    running.current = true
    try {
      return await perform(action)
    } finally {
      running.current = false
    }
  }
  return (
    <div aria-busy={busy || snapshot === null}>
      <p role="alert" className={`${shared.error} ${styles.alert}`}>
        {error}
      </p>
      {snapshot === null ? (
        <p className={shared.muted}>Chargement de l’expédition…</p>
      ) : (
        <Screen state={snapshot.state} now={snapshot.now} client={client} storage={storage} run={run} busy={busy} onSwitch={switchUser}
          onNavigate={navigate} titleRef={titleRef} session={session} />
      )}
    </div>
  )
}
