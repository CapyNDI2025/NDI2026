import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AppLink } from '../../components/AppLink.tsx'
import { navigateTo } from '../../lib/navigation.ts'
import { tabStorage } from '../account-lifecycle/celebration/memory.ts'
import { useCurrentAccount } from '../account-lifecycle/identity/useCurrentAccount.ts'
import type { CurrentAccount } from '../account-lifecycle/identity/useCurrentAccount.ts'
import { toCockpitVisitor } from '../account-lifecycle/identity/visitor.ts'
import type { CockpitVisitor } from '../account-lifecycle/identity/visitor.ts'
import { writeSession } from '../account-lifecycle/session.ts'
import { MISSION_MEMBER_ID } from '../account-lifecycle/team-roster.ts'
import { PulseShell } from '../namib-pulse/components/PulseShell.tsx'
import styles from './VoyageGate.module.css'

/** Pas de session, ou un compte qui n'ouvre pas (encore, ou plus) de traversée. */
type Blocked = 'guest' | Extract<CockpitVisitor['kind'], 'pending' | 'paused' | 'closed'>

interface Notice {
  readonly title: string
  readonly message: string
  readonly link: string
}

const NOTICES: Readonly<Record<Blocked, Notice>> = {
  guest: {
    title: "Un compte d'expédition pour partir",
    message: "Pour préparer une traversée, il faut un compte d'expédition validé par le QG.",
    link: "Créer mon compte d'expédition",
  },
  pending: {
    title: 'Demande en cours',
    message: "Ta demande est en cours d'examen par le QG : ta traversée s'ouvrira dès sa validation.",
    link: 'Suivre ma demande',
  },
  paused: {
    title: 'Compte en pause',
    message: "Ton compte d'expédition est en pause : ta traversée reprendra quand le QG le réactivera.",
    link: 'Voir mon dossier',
  },
  closed: {
    title: 'Compte fermé',
    message: "Ton compte d'expédition a été refusé ou fermé : il n'ouvre plus de traversée.",
    link: 'Voir mon dossier',
  },
}

/** Pendant le chargement, rien ne bloque : le parcours reste affiché, jamais d'écran blanc ni de clignotement. */
function blockedBy({ account, loading }: CurrentAccount): Blocked | null {
  if (loading) return null
  if (account === null) return 'guest'
  const { kind } = toCockpitVisitor(account)
  return kind === 'pending' || kind === 'paused' || kind === 'closed' ? kind : null
}

/** Route `/voyage` : il faut un compte d'expédition actif (membre, chef ou admin) pour préparer et faire une traversée. */
export function VoyageGate({ children }: { readonly children: ReactNode }) {
  const blocked = blockedBy(useCurrentAccount())
  const [exploring, setExploring] = useState(false)

  useEffect(() => {
    if (exploring && blocked === null) document.getElementById('contenu')?.focus()
  }, [exploring, blocked])

  if (blocked === null) return children

  /** Connecte l'onglet sur Léa Martin : `writeSession` prévient le badge de l'en-tête et cette garde. */
  const exploreDemo = (): void => {
    writeSession(tabStorage, { userId: MISSION_MEMBER_ID })
    setExploring(true)
  }

  const notice = NOTICES[blocked]
  return (
    <PulseShell current="voyage">
      <section className={styles.gate} aria-labelledby="voyage-gate-title">
        <p className={styles.kicker}>Voyage · Jour 1 → Dernier jour</p>
        <h1 id="voyage-gate-title" className={styles.title}>
          {notice.title}
        </h1>
        <output className={styles.message}>{notice.message}</output>
        <div className={styles.actions}>
          <AppLink className={styles.primary} href="/acces" onNavigate={navigateTo}>
            {notice.link}
          </AppLink>
          {blocked === 'guest' ? (
            <button type="button" className={styles.secondary} onClick={exploreDemo}>
              Explorer en démo avec Léa Martin
            </button>
          ) : null}
        </div>
      </section>
    </PulseShell>
  )
}
