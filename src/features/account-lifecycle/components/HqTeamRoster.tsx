import { useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { useComfortMode } from '../../comfort/useComfortMode.ts'
import { useNamibPulse } from '../../namib-pulse/useNamibPulse.ts'
import type { LifecycleClient } from '../client.ts'
import { ACTOR_ROLE_LABELS } from '../labels.ts'
import { formatRequestCount, hqStats } from '../stats.ts'
import { rosterMembers } from '../team-roster.ts'
import type { RosterMember } from '../team-roster.ts'
import { useLifecycle } from '../useLifecycle.ts'
import styles from './HqTeamRoster.module.css'

type Navigate = (path: string) => void

interface Navigation {
  /** Navigation interne de l'application : un clic simple sur un lien l'appelle au lieu de recharger la page. */
  readonly onNavigate?: Navigate
}

interface HqTeamRosterProps extends Navigation {
  /**
   * Ouvre le client du cycle de vie : `connectBrowserClient` dans l'application, un client local en test.
   * Appelé une seule fois par montage, comme sur `/acces`, car la connexion sonde d'abord l'API.
   */
  readonly connect: () => Promise<LifecycleClient>
}

interface LinkProps extends Navigation {
  readonly href: string
  readonly children: ReactNode
}

/** Clic gauche sans touche de modification : nouvel onglet, nouvelle fenêtre… restent au navigateur. */
const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** Vrai lien `<a href>` : il s'ouvre aussi dans un nouvel onglet, au clavier comme à la souris. */
function AppLink({ href, onNavigate, children }: LinkProps) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (onNavigate === undefined || !isPlainClick(event)) return
    event.preventDefault()
    onNavigate(href)
  }
  return <a className={styles.link} href={href} onClick={follow}>{children}</a>
}

/** Jour de mission et pouls de Léa, lus dans la simulation NamibPulse X1 partagée entre onglets. */
function MissionPulse({ onNavigate }: Navigation) {
  const { state } = useNamibPulse({ audible: false, simulating: false })
  return (
    <div className={styles.mission}>
      <p className={styles.journal}>En mission — jour {state.dayNumber}</p>
      <p className={styles.vital}>
        <span className={styles.beat} aria-hidden="true" />
        Signe de vie : {state.watch.bpm} BPM
      </p>
      <AppLink href="/montre" onNavigate={onNavigate}>Voir sa montre NamibPulse X1</AppLink>
    </div>
  )
}

function MemberItem({ member, onNavigate }: Navigation & { readonly member: RosterMember }) {
  return (
    <li className={styles.entry} data-mission={member.onMission || undefined}>
      <span className={styles.name}>{member.name}</span>
      <span className={styles.role}>{member.role}</span>
      <span className={styles.pill} data-status={member.status}>{member.statusLabel}</span>
      {member.onMission && <MissionPulse onNavigate={onNavigate} />}
    </li>
  )
}

/** Équipe en direct : `useLifecycle` charge l'état puis suit chaque état publié par le client. */
function LiveRoster({ client, onNavigate }: Navigation & { readonly client: LifecycleClient }) {
  const { snapshot, error } = useLifecycle(client)
  const membersId = useId()
  const staffId = useId()
  if (snapshot === null) {
    return error === null ? <p className={styles.muted}>Chargement de l’équipe…</p> : <p role="alert" className={styles.error}>{error}</p>
  }
  const { state, now } = snapshot
  return (
    <>
      <div className={styles.pending}>
        <output className={styles.count}>{formatRequestCount(hqStats(state, now).toProcess)} en attente</output>
        <AppLink href="/acces" onNavigate={onNavigate}>Traiter dans l'espace QG</AppLink>
      </div>
      <h3 id={membersId} className={styles.subtitle}>Membres d'expédition</h3>
      <ul className={styles.list} aria-labelledby={membersId}>
        {rosterMembers(state.accounts).map((member) => (
          <MemberItem key={member.id} member={member} onNavigate={onNavigate} />
        ))}
      </ul>
      <h3 id={staffId} className={styles.subtitle}>Équipe du QG</h3>
      <ul className={styles.list} aria-labelledby={staffId}>
        {state.staff.map((member) => (
          <li key={member.id} className={styles.entry}>
            <span className={styles.name}>{member.displayName}</span>
            <span className={styles.pill} data-status="staff">{ACTOR_ROLE_LABELS[member.role]}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

type Connection = LifecycleClient | 'failed' | null

/** Un seul appel à `connect` par montage : le second effet de StrictMode trouve la connexion déjà lancée. */
function useConnection(connect: () => Promise<LifecycleClient>): Connection {
  const [connection, setConnection] = useState<Connection>(null)
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    connect().then(setConnection, () => setConnection('failed'))
  }, [connect])
  return connection
}

function RosterBody({ connection, onNavigate }: Navigation & { readonly connection: Connection }) {
  if (connection === null) return <output className={styles.muted}>Connexion au QG…</output>
  if (connection === 'failed') return <p role="alert" className={styles.error}>Connexion au QG impossible : rechargez la page.</p>
  return <LiveRoster client={connection} onNavigate={onNavigate} />
}

/**
 * « L'équipe de l'expédition » pour Star Command (`/hq`) : les comptes du cycle de vie (membres et QG), leur
 * statut en direct, Léa mise en avant et les demandes à traiter, avec un lien vers l'espace QG de `/acces`.
 */
export function HqTeamRoster({ connect, onNavigate }: HqTeamRosterProps) {
  const titleId = useId()
  const comfort = useComfortMode()
  const connection = useConnection(connect)
  return (
    <section className={styles.roster} aria-labelledby={titleId} data-calm={comfort.enabled || undefined}>
      <h2 id={titleId} className={styles.title}>L'équipe de l'expédition</h2>
      <div className={styles.body}>
        <RosterBody connection={connection} onNavigate={onNavigate} />
      </div>
    </section>
  )
}
