import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { evaluateGoNoGo } from '../logic.ts'
import type { NamibMissionState } from '../types.ts'
import shared from '../shared.module.css'

interface GoNoGoCardProps {
  readonly state: NamibMissionState
}

/** Card 5: automatic GO / NO-GO decision synthesis crossing pack, weather and health. */
export function GoNoGoCard({ state }: GoNoGoCardProps) {
  const verdict = evaluateGoNoGo(state)
  const isGo = verdict.decision === 'GO'
  const packReady = state.physicalItems.every((i) => i.checked) && state.connectedDevices.every((d) => d.batteryPct >= 25)

  return (
    <section className={shared.card} aria-label="Synthèse GO ou NO-GO">
      <h2 className={shared.cardTitle}>5. Décision GO / NO-GO</h2>

      <div className={`${shared.tile} ${isGo ? shared.tileSelected : shared.tileAnomaly}`}>
        <div>
          <strong>{isGo ? 'VERDICT : GO — DÉPART AUTORISÉ' : 'VERDICT : NO-GO — REPORTER LE DÉPART'}</strong>
          <p className={shared.lead}>
            {isGo ? 'Paquetage, météo et constantes validés.' : 'Risque détecté : le départ immédiat est déconseillé.'}
          </p>
        </div>
        {isGo ? <CheckCircle2 size={24} aria-hidden="true" /> : <AlertTriangle size={24} aria-hidden="true" />}
      </div>

      <div className={shared.stack}>
        <div className={`${shared.tile} ${packReady ? shared.tileSelected : shared.tileAnomaly}`}>
          <span>Paquetage & batteries</span>
          <span className={shared.badge}>{packReady ? 'COMPLET' : 'INCOMPLET'}</span>
        </div>
        <div className={`${shared.tile} ${state.weather.risk === 'critical' ? shared.tileAnomaly : shared.tileSelected}`}>
          <span>Météo ({state.weather.airTempC} °C)</span>
          <span className={shared.badge}>{state.weather.stormImminent ? 'ORAGE' : state.weather.risk.toUpperCase()}</span>
        </div>
        <div className={`${shared.tile} ${state.health.fatigue === 'exhausted' ? shared.tileAnomaly : shared.tileSelected}`}>
          <span>Physiologie ({state.health.heartRateBpm} bpm)</span>
          <span className={shared.badge}>{state.health.hydration.toUpperCase()}</span>
        </div>
      </div>

      {verdict.reasons.length > 0 && (
        <div className={`${shared.card} ${shared.tileAnomaly}`} role="alert">
          {verdict.reasons.map((reason) => (
            <span key={reason}>{reason}</span>
          ))}
        </div>
      )}
    </section>
  )
}
