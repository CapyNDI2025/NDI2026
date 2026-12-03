import { useEffect, useRef } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { onboardingProgress, ONBOARDING_STEPS } from '../onboarding.ts'
import shared from '../shared.module.css'
import type { Account, OnboardingStepId } from '../types.ts'
import styles from './OnboardingGuide.module.css'

interface OnboardingGuideProps {
  readonly account: Account
  readonly onComplete: (stepId: OnboardingStepId) => void
}

interface StepItemProps {
  readonly accountId: string
  readonly step: (typeof ONBOARDING_STEPS)[number]
  readonly isDone: boolean
  readonly isNext: boolean
  readonly buttonRef: RefObject<HTMLButtonElement | null>
  readonly onComplete: (stepId: OnboardingStepId) => void
}

const COMPLETION_MESSAGE = 'Bravo, votre prise en main est terminée : le cockpit est à vous.'

function StepItem({ accountId, step, isDone, isNext, buttonRef, onComplete }: StepItemProps) {
  const titleId = `step-${accountId}-${step.id}`
  return (
    <li className={`${styles.step} ${isNext ? styles.next : ''}`} aria-current={isNext ? 'step' : undefined}>
      <div className={shared.stack}>
        <h3 className={shared.title} id={titleId}>
          {step.title}
        </h3>
        <p className={shared.muted}>{step.description}</p>
      </div>
      {isDone ? (
        <span className={shared.badge}>Fait</span>
      ) : (
        <button
          type="button"
          ref={isNext ? buttonRef : undefined}
          className={`${shared.button} ${isNext ? shared.primary : ''}`}
          aria-label={`Marquer « ${step.title} » comme fait`}
          aria-describedby={titleId}
          onClick={() => {
            onComplete(step.id)
          }}
        >
          Marquer comme fait
        </button>
      )}
    </li>
  )
}

/** Après une validation, le bouton cliqué disparaît : le focus passe à l'étape suivante ou au message de fin. */
function useFocusAfterProgress(done: number) {
  const nextButtonRef = useRef<HTMLButtonElement | null>(null)
  const messageRef = useRef<HTMLOutputElement | null>(null)
  const previousDone = useRef(done)
  useEffect(() => {
    if (done > previousDone.current) {
      const target = nextButtonRef.current ?? messageRef.current
      target?.focus()
    }
    previousDone.current = done
  }, [done])
  return { nextButtonRef, messageRef }
}

export function OnboardingGuide({ account, onComplete }: OnboardingGuideProps) {
  const { done, total, next } = onboardingProgress(account)
  const { nextButtonRef, messageRef } = useFocusAfterProgress(done)
  const label = `${done} étape${done > 1 ? 's' : ''} sur ${total} terminée${done > 1 ? 's' : ''}`
  const fill = { '--progress': done / total } as CSSProperties

  return (
    <section className={shared.panel} aria-labelledby={`guide-${account.id}`}>
      <h2 className={shared.title} id={`guide-${account.id}`}>
        Prise en main
      </h2>
      <progress className={shared.srOnly} aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} max={total} value={done} />
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={fill} />
      </div>
      <p className={shared.muted}>{label}</p>
      <output ref={messageRef} tabIndex={-1} className={shared.title}>
        {next === null ? COMPLETION_MESSAGE : ''}
      </output>
      <ol className={`${shared.list} ${styles.steps}`}>
        {ONBOARDING_STEPS.map((step) => (
          <StepItem
            key={step.id}
            accountId={account.id}
            step={step}
            isDone={account.onboardingDone.includes(step.id)}
            isNext={step.id === next}
            buttonRef={nextButtonRef}
            onComplete={onComplete}
          />
        ))}
      </ol>
    </section>
  )
}
