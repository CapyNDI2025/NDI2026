import type { CSSProperties } from 'react'
import { onboardingProgress, ONBOARDING_STEPS } from '../onboarding.ts'
import shared from '../shared.module.css'
import type { Account, OnboardingStepId } from '../types.ts'
import styles from './OnboardingGuide.module.css'

interface OnboardingGuideProps {
  readonly account: Account
  readonly onComplete: (stepId: OnboardingStepId) => void
}

export function OnboardingGuide({ account, onComplete }: OnboardingGuideProps) {
  const { done, total, next } = onboardingProgress(account)
  const label = `${done} étape${done > 1 ? 's' : ''} sur ${total} terminée${done > 1 ? 's' : ''}`
  const fill = { '--progress': done / total } as CSSProperties

  return (
    <section className={shared.panel} aria-labelledby={`guide-${account.id}`}>
      <h2 className={shared.title} id={`guide-${account.id}`}>
        Prise en main
      </h2>
      <progress
        className={shared.srOnly}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        max={total}
        value={done}
      />
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={fill} />
      </div>
      <p className={shared.muted}>{label}</p>
      {next === null && (
        <output className={shared.title}>
          Bravo, votre prise en main est terminée : le cockpit est à vous.
        </output>
      )}
      <ol className={styles.steps}>
        {ONBOARDING_STEPS.map((step) => {
          const isDone = account.onboardingDone.includes(step.id)
          const isNext = step.id === next
          return (
            <li
              key={step.id}
              className={`${styles.step} ${isNext ? styles.next : ''}`}
              aria-current={isNext ? 'step' : undefined}
            >
              <div className={shared.stack}>
                <h3 className={shared.title} id={`step-${account.id}-${step.id}`}>
                  {step.title}
                </h3>
                <p className={shared.muted}>{step.description}</p>
              </div>
              {isDone ? (
                <span className={shared.badge}>Fait</span>
              ) : (
                <button
                  type="button"
                  className={`${shared.button} ${isNext ? shared.primary : ''}`}
                  aria-describedby={`step-${account.id}-${step.id}`}
                  onClick={() => {
                    onComplete(step.id)
                  }}
                >
                  Marquer comme fait
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
