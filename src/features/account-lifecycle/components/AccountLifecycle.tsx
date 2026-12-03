import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { LifecycleClient } from '../client.ts'
import { inboxFor } from '../engine.ts'
import { epochToIsoDate } from '../format.ts'
import { readSession, writeSession } from '../session.ts'
import type { DemoSession } from '../session.ts'
import type { AccessRequest, Account, LifecycleEvent, LifecycleState, StaffMember } from '../types.ts'
import { useLifecycle } from '../useLifecycle.ts'
import shared from '../shared.module.css'
import { HqSpace } from './HqSpace.tsx'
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
  readonly run: Run
  /** Une action est en cours : ses boutons d'envoi sont désactivés. */
  readonly busy: boolean
  readonly onSwitch: SwitchUser
  /** Étape hors connexion choisie par l'utilisateur (demande d'accès, annulation) : l'alerte précédente est effacée. */
  readonly onNavigate: () => void
}

type GuestStep =
  | { readonly kind: 'login' | 'request' }
  | { readonly kind: 'submitted'; readonly accountId: string; readonly fullName: string }

/** Connexion → demande → confirmation. Le suivi s'ouvre dès que le compte créé arrive dans l'état. */
function GuestFlow({ state, now, client, run, busy, onSwitch, onNavigate }: ViewProps) {
  const [step, setStep] = useState<GuestStep>({ kind: 'login' })
  const show = (kind: 'login' | 'request') => {
    onNavigate()
    setStep({ kind })
  }
  if (step.kind === 'submitted') {
    return <RequestSubmitted fullName={step.fullName} accountId={step.accountId} onTrack={() => onSwitch(step.accountId)} />
  }
  if (step.kind === 'request') {
    const submit = (request: AccessRequest) => {
      void run(async () => {
        const accountId = await client.submitRequest(request)
        setStep({ kind: 'submitted', accountId, fullName: request.fullName })
      })
    }
    return <RequestForm today={epochToIsoDate(now)} busy={busy} onSubmit={submit} onCancel={() => show('login')} />
  }
  return (
    <LoginPanel staff={state.staff} accounts={state.accounts} onLogin={onSwitch}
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

function HqView({ staffMember, state, now, client, run, busy }: ViewProps & { readonly staffMember: StaffMember }) {
  const userId = staffMember.id
  return (
    <HqSpace staffMember={staffMember} accounts={state.accounts} now={now} inbox={inboxFor(state, userId)} busy={busy}
      onAction={(accountId, event) => run(() => client.dispatch(userId, accountId, event))}
      onAdvanceClock={(ms) => {
        void run(() => client.advanceClock(userId, ms))
      }}
      onResetClock={() => {
        void run(() => client.resetClock(userId))
      }} />
  )
}

function MemberView({ account, state, now, client, run, busy }: ViewProps & { readonly account: Account }) {
  const userId = account.id
  const send = (event: LifecycleEvent) => {
    void run(() => client.dispatch(userId, userId, event))
  }
  return (
    <MemberSpace account={account} now={now} inbox={inboxFor(state, userId)} busy={busy}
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
        <HqView {...view} staffMember={staffMember} />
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

/** Conteneur du défi « Jour 1 → Dernier jour » : données via le client, session de démo propre à l'onglet. */
export function AccountLifecycle({ client, storage }: AccountLifecycleProps) {
  const { snapshot, error, busy, perform, clearError } = useLifecycle(client)
  const [session, setSession] = useState(() => readSession(storage))
  const switchUser: SwitchUser = (userId) => {
    const next = userId === null ? null : { userId }
    writeSession(storage, next)
    setSession(next)
    clearError()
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
        <Screen state={snapshot.state} now={snapshot.now} client={client} run={run} busy={busy} onSwitch={switchUser}
          onNavigate={clearError} session={session} />
      )}
    </div>
  )
}
