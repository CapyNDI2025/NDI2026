import { useEffect, useId, useRef, useState, type ChangeEvent, type RefObject, type SyntheticEvent } from 'react'
import { flushSync } from 'react-dom'
import { closedMilestones, plannedMilestones, ringView } from '../closure-timeline.ts'
import { RETENTION_DAYS } from '../config.ts'
import { formatDate, isoDateToEpoch } from '../format.ts'
import { EVENT_LABELS, RETENTION_LABELS } from '../labels.ts'
import shared from '../shared.module.css'
import type { Account, RetentionPolicy } from '../types.ts'
import styles from './ClosurePanel.module.css'
import { CountdownRing } from './CountdownRing.tsx'
import { RetentionTimeline } from './RetentionTimeline.tsx'

interface ClosurePanelProps {
  readonly account: Account
  /** Instant courant, horloge de démonstration comprise : anneau et jalon « aujourd'hui ». */
  readonly now: number
  readonly earliestDate: string
  readonly countdown: string | null
  readonly canManage: boolean
  /** Une action est en cours : les boutons sont désactivés. */
  readonly busy?: boolean
  readonly onSchedule: (closeAt: number, retention: RetentionPolicy) => void
  readonly onCancel: () => void
}

const RETENTION_POLICIES: readonly RetentionPolicy[] = ['standard', 'extended']

function validateDate(value: string, earliestDate: string): { readonly closeAt: number } | { readonly error: string } {
  const closeAt = isoDateToEpoch(value)
  if (closeAt === null) {
    return { error: 'Choisissez une date de fermeture.' }
  }
  const earliest = isoDateToEpoch(earliestDate)
  if (earliest !== null && closeAt < earliest) {
    return { error: `La fermeture se programme au plus tôt le ${formatDate(earliest)}.` }
  }
  return { closeAt }
}

/** Aperçu de la frise : la date saisie si elle est acceptable, sinon la première date possible. */
function previewCloseAt(value: string, earliestDate: string): number | null {
  const result = validateDate(value, earliestDate)
  return 'closeAt' in result ? result.closeAt : isoDateToEpoch(earliestDate)
}

/**
 * Après une action faite dans ce panneau (programmer, annuler), le bloc est remplacé :
 * le focus passe au titre du nouvel état. Un changement venu d'ailleurs ne vole pas le focus.
 */
function useFocusOnOwnAction(account: Account) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const acted = useRef(false)
  const previous = useRef({ id: account.id, status: account.status })
  useEffect(() => {
    const { id, status } = previous.current
    if (id !== account.id || status !== account.status) {
      if (id === account.id && acted.current) {
        headingRef.current?.focus()
      }
      acted.current = false
    }
    previous.current = { id: account.id, status: account.status }
  }, [account.id, account.status])
  function markAction() {
    acted.current = true
  }
  return { headingRef, markAction }
}

export function ClosurePanel({ account, now, earliestDate, countdown, canManage, busy, onSchedule, onCancel }: ClosurePanelProps) {
  const { headingRef, markAction } = useFocusOnOwnAction(account)
  function schedule(closeAt: number, retention: RetentionPolicy) {
    markAction()
    onSchedule(closeAt, retention)
  }
  function cancel() {
    markAction()
    onCancel()
  }
  if (account.status === 'active') {
    return canManage ? (
      <ScheduleForm
        key={account.id}
        headingRef={headingRef}
        now={now}
        earliestDate={earliestDate}
        busy={busy}
        onSchedule={schedule}
      />
    ) : null
  }
  if (account.status === 'closure_scheduled' && account.closure !== null) {
    const { closeAt, retention, reminderSentAt } = account.closure
    return (
      <section className={shared.panel} aria-labelledby="closure-scheduled-title">
        <h2 className={shared.title} id="closure-scheduled-title" ref={headingRef} tabIndex={-1}>
          Fermeture programmée
        </h2>
        {countdown !== null && (
          <CountdownRing {...ringView(account, closeAt, now)}>
            <span className={shared.muted}>Fermeture dans</span>
            <output className={styles.countdown}>{countdown}</output>
          </CountdownRing>
        )}
        <dl className={styles.facts}>
          <dt>Date de fermeture</dt>
          <dd>{formatDate(closeAt)}</dd>
          <dt>Conservation</dt>
          <dd>{RETENTION_LABELS[retention]}</dd>
          <dt>Rappel</dt>
          <dd>{reminderSentAt === null ? 'Rappel prévu 2 jours avant' : `Rappel envoyé le ${formatDate(reminderSentAt)}`}</dd>
        </dl>
        <RetentionTimeline milestones={plannedMilestones(now, closeAt, retention, reminderSentAt)} />
        {canManage && (
          <div className={shared.row}>
            <button type="button" className={shared.button} disabled={busy} onClick={cancel}>
              {EVENT_LABELS.cancel_closure}
            </button>
          </div>
        )}
      </section>
    )
  }
  if (account.status === 'closed' && account.closedAt !== null && account.purgeAt !== null) {
    return (
      <section className={shared.panel} aria-labelledby="closure-closed-title">
        <h2 className={shared.title} id="closure-closed-title" ref={headingRef} tabIndex={-1}>
          Compte fermé
        </h2>
        <dl className={styles.facts}>
          <dt>Fermé le</dt>
          <dd>{formatDate(account.closedAt)}</dd>
          <dt>Données supprimées le</dt>
          <dd>{formatDate(account.purgeAt)}</dd>
        </dl>
        <RetentionTimeline milestones={closedMilestones(now, account.closedAt, account.purgeAt)} />
      </section>
    )
  }
  return null
}

interface ScheduleFormProps {
  readonly headingRef: RefObject<HTMLHeadingElement | null>
  readonly now: number
  readonly earliestDate: string
  readonly busy?: boolean
  readonly onSchedule: (closeAt: number, retention: RetentionPolicy) => void
}

interface ScheduleFormState {
  readonly dateRef: RefObject<HTMLInputElement | null>
  readonly date: string
  readonly retention: RetentionPolicy
  readonly error: string | null
  readonly setRetention: (policy: RetentionPolicy) => void
  readonly handleDateChange: (event: ChangeEvent<HTMLInputElement>) => void
  readonly handleSubmit: (event: SyntheticEvent) => void
}

function useScheduleForm(
  earliestDate: string,
  onSchedule: (closeAt: number, retention: RetentionPolicy) => void,
): ScheduleFormState {
  const [date, setDate] = useState('')
  const [retention, setRetention] = useState<RetentionPolicy>('standard')
  const [error, setError] = useState<string | null>(null)
  const dateRef = useRef<HTMLInputElement>(null)

  function handleDateChange(event: ChangeEvent<HTMLInputElement>) {
    setDate(event.target.value)
    setError(null)
  }

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    const result = validateDate(date, earliestDate)
    if ('error' in result) {
      // Le champ porte l'erreur (aria-invalid, aria-describedby) avant de recevoir le focus.
      flushSync(() => setError(result.error))
      dateRef.current?.focus()
      return
    }
    setError(null)
    onSchedule(result.closeAt, retention)
  }

  return { dateRef, date, retention, error, setRetention, handleDateChange, handleSubmit }
}

function ScheduleForm({ headingRef, now, earliestDate, busy, onSchedule }: ScheduleFormProps) {
  const baseId = useId()
  const { dateRef, date, retention, error, setRetention, handleDateChange, handleSubmit } = useScheduleForm(
    earliestDate,
    onSchedule,
  )
  const closeAt = previewCloseAt(date, earliestDate)

  return (
    <form className={shared.panel} onSubmit={handleSubmit} noValidate aria-labelledby={`${baseId}-title`}>
      <h2 className={shared.title} id={`${baseId}-title`} ref={headingRef} tabIndex={-1}>
        Départ maîtrisé
      </h2>
      <DateField
        inputRef={dateRef}
        baseId={baseId}
        min={earliestDate}
        value={date}
        error={error}
        onChange={handleDateChange}
      />
      <RetentionFieldset name={`${baseId}-retention`} value={retention} onChange={setRetention} />
      {closeAt !== null && <RetentionTimeline milestones={plannedMilestones(now, closeAt, retention, null)} />}
      <div className={shared.row}>
        <button type="submit" className={`${shared.button} ${shared.primary}`} disabled={busy}>
          {EVENT_LABELS.schedule_closure}
        </button>
      </div>
    </form>
  )
}

interface DateFieldProps {
  readonly inputRef: RefObject<HTMLInputElement | null>
  readonly baseId: string
  readonly min: string
  readonly value: string
  readonly error: string | null
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void
}

function DateField({ inputRef, baseId, min, value, error, onChange }: DateFieldProps) {
  const errorId = `${baseId}-error`
  return (
    <div className={shared.field}>
      <label className={shared.label} htmlFor={`${baseId}-date`}>
        Date de fermeture
      </label>
      <input
        ref={inputRef}
        id={`${baseId}-date`}
        className={shared.input}
        type="date"
        min={min}
        value={value}
        onChange={onChange}
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : errorId}
      />
      {error !== null && (
        <p className={shared.error} id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

interface RetentionFieldsetProps {
  readonly name: string
  readonly value: RetentionPolicy
  readonly onChange: (policy: RetentionPolicy) => void
}

function RetentionFieldset({ name, value, onChange }: RetentionFieldsetProps) {
  const helpId = `${name}-help`
  return (
    <fieldset className={styles.retentionGroup} aria-describedby={helpId}>
      <legend className={styles.legend}>Conservation des données</legend>
      {RETENTION_POLICIES.map((policy) => (
        <label key={policy} className={styles.radio}>
          <input
            type="radio"
            name={name}
            value={policy}
            checked={value === policy}
            onChange={() => onChange(policy)}
          />
          {RETENTION_LABELS[policy]}
        </label>
      ))}
      <p className={shared.muted} id={helpId}>
        Vos données seront supprimées définitivement {RETENTION_DAYS[value]} jours après la fermeture du compte.
      </p>
    </fieldset>
  )
}
