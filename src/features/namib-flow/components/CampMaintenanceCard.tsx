import { CheckCircle2, Wrench } from 'lucide-react'
import type { CampSystem } from '../types.ts'
import shared from '../shared.module.css'

interface CampMaintenanceCardProps {
  readonly systems: readonly CampSystem[]
  readonly onResolveSystem: (systemId: string) => void
}

/** Card 2: automatic camp and survival systems telemetry with quick anomaly repair. */
export function CampMaintenanceCard({ systems, onResolveSystem }: CampMaintenanceCardProps) {
  return (
    <section className={shared.card} aria-label="Maintenance camp et survie">
      <h2 className={shared.cardTitle}>2. Maintenance camp & survie</h2>
      <p className={shared.lead}>Statuts remontés automatiquement. Corrige les voyants rouges.</p>

      <div className={shared.stack}>
        {systems.map((sys) => {
          const isAnomaly = sys.status === 'anomaly'
          return (
            <div key={sys.id} className={`${shared.tile} ${isAnomaly ? shared.tileAnomaly : shared.tileSelected}`}>
              <div>
                <div>{sys.label}</div>
                <small>{sys.detail}</small>
              </div>
              {isAnomaly ? (
                <button
                  type="button"
                  className={`${shared.pillButton} ${shared.pillCritical}`}
                  onClick={() => onResolveSystem(sys.id)}
                >
                  <Wrench size={14} aria-hidden="true" />
                  <span>{sys.actionLabel}</span>
                </button>
              ) : (
                <span className={`${shared.badge} ${shared.pillOk}`}>
                  <CheckCircle2 size={14} aria-hidden="true" />
                  OK
                </span>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
