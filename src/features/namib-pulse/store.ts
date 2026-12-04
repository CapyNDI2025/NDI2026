import { createTabStore } from '../../lib/tab-sync.ts'
import { createInitialPulseState } from './defaults.ts'
import type { NamibPulseState } from './types.ts'

export const PULSE_STORAGE_KEY = 'namib-pulse:state:v2'
export const PULSE_CHANNEL = 'namib-pulse-sync'

function isPulseState(value: unknown): value is NamibPulseState {
  if (!value || typeof value !== 'object') {
    return false
  }
  const rec = value as Record<string, unknown>
  return (
    typeof rec.dayNumber === 'number' &&
    typeof rec.tickCount === 'number' &&
    typeof rec.unlockedIndex === 'number' &&
    typeof rec.updatedAt === 'string' &&
    typeof rec.watch === 'object' &&
    rec.watch !== null &&
    typeof rec.crossing === 'object' &&
    rec.crossing !== null &&
    Array.isArray(rec.events)
  )
}

export const pulseStore = createTabStore<NamibPulseState>({
  storageKey: PULSE_STORAGE_KEY,
  channelName: PULSE_CHANNEL,
  isValid: isPulseState,
  fallback: () => createInitialPulseState(),
})
