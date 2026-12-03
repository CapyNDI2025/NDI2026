import { AlertOctagon, ShieldAlert } from 'lucide-react'
import type { ActiveAlert, DeadManState, GpsState } from '../types.ts'
import shared from '../shared.module.css'
import chrome from './Chrome.module.css'
import { SlideToConfirm } from './SlideToConfirm.tsx'

interface AlertOverlayProps {
  readonly activeAlert: ActiveAlert | null
  readonly deadMan: DeadManState
  readonly gps: GpsState
  readonly onConfirmAlive: () => void
  readonly onAcknowledgeAlert: () => void
}

/** Full-screen blocking alert overlay for Dead Man's Switch and CH2019/Storm/Heatstroke alerts. */
export function AlertOverlay({
  activeAlert,
  deadMan,
  gps,
  onConfirmAlive,
  onAcknowledgeAlert,
}: AlertOverlayProps) {
  if (deadMan.active) {
    return (
      <div className={chrome.overlay} role="alertdialog" aria-modal="true" aria-label="Alerte Dead Man's Switch">
        <div className={shared.stack}>
          <div className={`${shared.badge} ${shared.pillCritical}`}>
            <AlertOctagon size={16} aria-hidden="true" />
            <span>TÉLÉ-ASSISTANCE VIE</span>
          </div>
          <h2 className={shared.cardTitle}>Tout va bien ?</h2>
          <p className={shared.lead}>{deadMan.triggeredReason ?? 'Immobilité prolongée détectée.'}</p>
          <div className={chrome.countdown} aria-live="assertive">
            {deadMan.secondsRemaining} s
          </div>
          {deadMan.sosDispatched ? (
            <div className={`${shared.card} ${shared.tileAnomaly}`}>
              <strong>Alerte critique transmise à Star Command</strong>
              <span>Position envoyée : {gps.latitude}, {gps.longitude}</span>
            </div>
          ) : (
            <p className={shared.lead}>Sans réponse avant 0 s, Star Command recevra votre position GPS.</p>
          )}
        </div>

        <SlideToConfirm
          label="Tout va bien ? Glissez pour confirmer"
          confirmedLabel="Vigilance confirmée"
          tone="danger"
          onConfirm={onConfirmAlive}
        />
      </div>
    )
  }

  if (!activeAlert) {
    return null
  }

  return (
    <div className={chrome.overlay} role="alertdialog" aria-modal="true" aria-label={activeAlert.title}>
      <div className={shared.stack}>
        <div className={`${shared.badge} ${shared.pillCritical}`}>
          <ShieldAlert size={16} aria-hidden="true" />
          <span>INTERRUPTION CRITIQUE</span>
        </div>
        <h2 className={shared.cardTitle}>{activeAlert.title}</h2>
        <p className={shared.lead}>{activeAlert.summary}</p>
        <div className={`${shared.card} ${shared.tileAnomaly}`}>
          <strong>{activeAlert.zoneOrDetail}</strong>
          <ul className={chrome.actionList}>
            {activeAlert.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
        </div>
      </div>

      <button type="button" className={`${shared.button} ${shared.btnDanger}`} onClick={onAcknowledgeAlert}>
        {activeAlert.confirmLabel}
      </button>
    </div>
  )
}
