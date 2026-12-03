import { useEffect, useRef } from 'react'
import { CheckCircle2 } from 'lucide-react'
import shared from '../shared.module.css'
import styles from './RequestSubmitted.module.css'

interface RequestSubmittedProps {
  readonly fullName: string
  readonly accountId: string
  readonly onTrack: () => void
}

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/, 1).join('')
}

export function RequestSubmitted({ fullName, accountId, onTrack }: RequestSubmittedProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <section className={shared.panel} aria-labelledby="request-submitted-title">
      <div className={styles.header}>
        <CheckCircle2 className={styles.icon} aria-hidden="true" />
        <h2 className={shared.title} id="request-submitted-title" ref={headingRef} tabIndex={-1}>
          Demande envoyée, {firstNameOf(fullName)} !
        </h2>
      </div>
      <p className={shared.muted}>
        Le QG va examiner votre demande. Vous pourrez suivre son avancement en temps réel et recevrez des notifications à
        chaque étape.
      </p>
      <p className={shared.muted}>
        Identifiant de suivi : <code className={styles.id}>{accountId}</code>
      </p>
      <div className={shared.row}>
        <button type="button" className={`${shared.button} ${shared.primary}`} onClick={onTrack}>
          Suivre ma demande
        </button>
      </div>
    </section>
  )
}
