import { HeartPulse } from 'lucide-react'
import type { FatigueLevel, HealthSnapshot, HydrationLevel } from '../types.ts'
import shared from '../shared.module.css'

interface HealthCheckCardProps {
  readonly health: HealthSnapshot
  readonly onUpdateHealth: (patch: Partial<HealthSnapshot>) => void
}

const FATIGUE_OPTIONS: ReadonlyArray<{ readonly id: FatigueLevel; readonly label: string }> = [
  { id: 'fresh', label: 'Frais' },
  { id: 'tired', label: 'Fatigué' },
  { id: 'exhausted', label: 'Épuisé' },
]

const HYDRATION_OPTIONS: ReadonlyArray<{ readonly id: HydrationLevel; readonly label: string }> = [
  { id: 'good', label: 'Bonne' },
  { id: 'moderate', label: 'Moyenne' },
  { id: 'low', label: 'Basse' },
]

const BPM_PRESETS: readonly number[] = [72, 98, 126]

/** Card 1: one-tap morning health check (fatigue, hydration, pulse). */
export function HealthCheckCard({ health, onUpdateHealth }: HealthCheckCardProps) {
  return (
    <section className={shared.card} aria-label="Bilan santé matinal">
      <h2 className={shared.cardTitle}>1. Bilan santé matinal</h2>
      <p className={shared.lead}>Saisie express en un tap avant de commencer les protocoles.</p>

      <div className={shared.stack}>
        <strong>Niveau de fatigue</strong>
        <div className={shared.gridThree}>
          {FATIGUE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`${shared.tile} ${health.fatigue === opt.id ? shared.tileSelected : ''}`}
              aria-pressed={health.fatigue === opt.id}
              onClick={() => onUpdateHealth({ fatigue: opt.id })}
            >
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={shared.stack}>
        <strong>Hydratation</strong>
        <div className={shared.gridThree}>
          {HYDRATION_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`${shared.tile} ${health.hydration === opt.id ? shared.tileSelected : ''}`}
              aria-pressed={health.hydration === opt.id}
              onClick={() => onUpdateHealth({ hydration: opt.id })}
            >
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={shared.stack}>
        <strong>
          <HeartPulse size={16} aria-hidden="true" /> Pouls mesuré : {health.heartRateBpm} bpm
        </strong>
        <div className={shared.gridThree}>
          {BPM_PRESETS.map((bpm) => (
            <button
              key={bpm}
              type="button"
              className={`${shared.tile} ${health.heartRateBpm === bpm ? shared.tileSelected : ''}`}
              aria-pressed={health.heartRateBpm === bpm}
              onClick={() => onUpdateHealth({ heartRateBpm: bpm })}
            >
              <span>{bpm} bpm</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
