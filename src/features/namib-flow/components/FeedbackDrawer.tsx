import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { FeedbackBanner } from '../types.ts'
import shared from '../shared.module.css'

interface FeedbackDrawerProps {
  readonly feedback: FeedbackBanner
  readonly onContinue: () => void
  readonly onDismissError: () => void
}

/** Duolingo-style bottom feedback drawer: green confirmation or red/orange blocker. */
export function FeedbackDrawer({ feedback, onContinue, onDismissError }: FeedbackDrawerProps) {
  const isSuccess = feedback.tone === 'success'

  return (
    <section
      className={`${shared.drawer} ${isSuccess ? shared.drawerSuccess : shared.drawerDanger}`}
      role={isSuccess ? 'status' : 'alert'}
      aria-live="polite"
    >
      <div className={shared.mascotRow}>
        {isSuccess ? <CheckCircle2 size={24} aria-hidden="true" /> : <AlertTriangle size={24} aria-hidden="true" />}
        <div>
          <strong>{feedback.title}</strong>
          <p className={shared.lead}>{feedback.detail}</p>
        </div>
      </div>

      {isSuccess ? (
        <button type="button" className={`${shared.button} ${shared.btnPrimary}`} onClick={onContinue}>
          CONTINUER
        </button>
      ) : (
        <button type="button" className={`${shared.button} ${shared.btnDanger}`} onClick={onDismissError}>
          CORRIGER MAINTENANT
        </button>
      )}
    </section>
  )
}
