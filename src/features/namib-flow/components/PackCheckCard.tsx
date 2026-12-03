import { BatteryWarning, Check, Smartphone } from 'lucide-react'
import type { ConnectedDevice, PackRequirements, PhysicalPackItem } from '../types.ts'
import shared from '../shared.module.css'

interface PackCheckCardProps {
  readonly requirements: PackRequirements
  readonly connectedDevices: readonly ConnectedDevice[]
  readonly physicalItems: readonly PhysicalPackItem[]
  readonly onTogglePhysical: (itemId: string) => void
  readonly onRestoreDevice: (deviceId: ConnectedDevice['id']) => void
}

function itemHint(id: string, requirements: PackRequirements): string {
  if (id === 'water') {
    return `${requirements.waterLiters} L requis`
  }
  if (id === 'food') {
    return `${requirements.foodRations} ration(s)`
  }
  if (id === 'connectors') {
    return `${requirements.energyWh} Wh / QrX16`
  }
  return 'Kit désert complet'
}

/** Card 4: connected gear telemetry + one-tap physical pack checklist. */
export function PackCheckCard({
  requirements,
  connectedDevices,
  physicalItems,
  onTogglePhysical,
  onRestoreDevice,
}: PackCheckCardProps) {
  return (
    <section className={shared.card} aria-label="Vérification du paquetage">
      <h2 className={shared.cardTitle}>4. Vérification du paquetage</h2>

      <div className={shared.stack}>
        <strong>Appareils connectés (auto-vérifiés)</strong>
        {connectedDevices.map((dev) => {
          const isLow = dev.batteryPct < 25 || dev.status === 'anomaly'
          return (
            <div key={dev.id} className={`${shared.tile} ${isLow ? shared.tileAnomaly : shared.tileSelected}`}>
              <span>
                <Smartphone size={16} aria-hidden="true" /> {dev.label} · {dev.batteryPct} %
              </span>
              {isLow ? (
                <button
                  type="button"
                  className={`${shared.pillButton} ${shared.pillCritical}`}
                  onClick={() => onRestoreDevice(dev.id)}
                >
                  <BatteryWarning size={14} aria-hidden="true" />
                  <span>Batterie secours</span>
                </button>
              ) : (
                <span className={`${shared.badge} ${shared.pillOk}`}>PRÊT</span>
              )}
            </div>
          )
        })}
      </div>

      <div className={shared.stack}>
        <strong>Matériel physique (cocher d’un tap)</strong>
        {physicalItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${shared.tile} ${item.checked ? shared.tileSelected : ''}`}
            aria-pressed={item.checked}
            onClick={() => onTogglePhysical(item.id)}
          >
            <div>
              <div>{item.label}</div>
              <small>{itemHint(item.id, requirements)}</small>
            </div>
            <span className={`${shared.badge} ${item.checked ? shared.pillOk : shared.pillInfo}`}>
              {item.checked ? <Check size={14} aria-hidden="true" /> : null}
              {item.checked ? 'OK' : 'À COCHER'}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
