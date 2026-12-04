import type { OnboardingStepId, RetentionPolicy } from './types.ts'

export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS

/** Période du tick des échéances : celle du serveur (`TICK_INTERVAL_MS`), reprise par le client local. */
export const TICK_INTERVAL_MS = 15_000

/** Durée de conservation des données après fermeture, en jours (logique RGPD). */
export const RETENTION_DAYS: Readonly<Record<RetentionPolicy, number>> = {
  standard: 30,
  extended: 365,
}

/** Le rappel part 2 jours avant la fermeture définitive. */
export const REMINDER_BEFORE_MS = 2 * DAY_MS

/** Une fermeture se programme au plus tôt 3 jours à l'avance, pour que le rappel parte toujours avant. */
export const MIN_CLOSURE_DELAY_MS = 3 * DAY_MS

/** Étapes de prise en main, dans l'ordre où elles sont proposées au nouveau membre. */
export const ONBOARDING_STEP_IDS: readonly OnboardingStepId[] = [
  'profile',
  'equipment-check',
  'emergency-contact',
  'cockpit-tour',
]

export const STORAGE_KEY = 'ndi2026.account-lifecycle.v1'
export const SESSION_KEY = 'ndi2026.account-lifecycle.session'
export const CHANNEL_NAME = 'ndi2026-account-lifecycle'
