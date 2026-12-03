import { EXPEDITION_PROFILES } from '../defaults.ts'
import type { ExpeditionProfileId, PackRequirements } from '../types.ts'
import shared from '../shared.module.css'

interface ExpeditionSelectCardProps {
  readonly selectedProfile: ExpeditionProfileId
  readonly requirements: PackRequirements
  readonly airTempC: number
  readonly onSelectProfile: (profileId: ExpeditionProfileId) => void
}

const PROFILE_IDS: readonly ExpeditionProfileId[] = ['recon-3h', 'raid-4d']

/** Card 3: expedition profile selection with automatic heat/duration requirement scaling. */
export function ExpeditionSelectCard({
  selectedProfile,
  requirements,
  airTempC,
  onSelectProfile,
}: ExpeditionSelectCardProps) {
  return (
    <section className={shared.card} aria-label="Sélection de la sortie">
      <h2 className={shared.cardTitle}>3. Sélection de la sortie</h2>
      <p className={shared.lead}>Les quantités sont adaptées à la durée et aux {airTempC} °C mesurés.</p>

      <div className={shared.stack}>
        {PROFILE_IDS.map((id) => {
          const profile = EXPEDITION_PROFILES[id]
          const isSelected = selectedProfile === id
          return (
            <button
              key={id}
              type="button"
              className={`${shared.tile} ${isSelected ? shared.tileSelected : ''}`}
              aria-pressed={isSelected}
              onClick={() => onSelectProfile(id)}
            >
              <div>
                <div>{profile.label}</div>
                <small>{profile.durationLabel}</small>
              </div>
              <span className={`${shared.badge} ${isSelected ? shared.pillOk : shared.pillInfo}`}>
                {isSelected ? 'ACTIF' : 'CHOISIR'}
              </span>
            </button>
          )
        })}
      </div>

      <div className={`${shared.card} ${shared.pillInfo}`} aria-label="Besoins calculés">
        <strong>Paquetage requis</strong>
        <span>Eau : {requirements.waterLiters} L · Vivres : {requirements.foodRations} rations · Énergie : {requirements.energyWh} Wh</span>
      </div>
    </section>
  )
}
