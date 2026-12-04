import type { ConnectedGear } from '../namib-pulse/types.ts'

/** QrX16 carrying Léa on soft sand, and what each kilometre costs its battery. */
export const QRX16_SPEED_KMH = 8
export const QRX16_BATTERY_PCT_PER_KM = 3

export interface ReturnRoute {
  readonly distanceKm: number
  readonly durationMin: number
  readonly batteryPct: number
  readonly autonomyKm: number
  readonly reachable: boolean
}

/** Battery of the robot-mule among the connected gear, 0 when it does not answer. */
export function roverBattery(gear: readonly ConnectedGear[]): number {
  return gear.find((item) => item.id === 'rover')?.batteryPct ?? 0
}

/** Way back to the camp by QrX16: distance walked so far, time at robot pace, and whether the battery holds. */
export function planReturnToCamp(distanceKm: number, batteryPct: number): ReturnRoute {
  const autonomyKm = Math.floor(batteryPct / QRX16_BATTERY_PCT_PER_KM)
  return {
    distanceKm,
    durationMin: Math.ceil((distanceKm / QRX16_SPEED_KMH) * 60),
    batteryPct,
    autonomyKm,
    reachable: autonomyKm >= distanceKm,
  }
}
