/** Signaux sonores et haptiques des décisions : table de données et détection des nouvelles notifications. */
import type { Notification, NotificationKind } from '../types.ts'

export type CueKind = 'activation' | 'pause' | 'reject' | 'reminder'

export interface CueNote {
  readonly frequencyHz: number
  /** Départ de la note depuis le début du signal, en secondes. */
  readonly startSec: number
  readonly durationSec: number
}

export interface Cue {
  readonly wave: OscillatorType
  readonly notes: readonly CueNote[]
  /** Motif `navigator.vibrate` : alternance vibration / pause, en millisecondes. */
  readonly vibration: readonly number[]
}

export const CUES: Readonly<Record<CueKind, Cue>> = {
  // Do5 - Mi5 - Sol5 : arpège ascendant joyeux.
  activation: {
    wave: 'sine',
    notes: [
      { frequencyHz: 523.25, startSec: 0, durationSec: 0.16 },
      { frequencyHz: 659.25, startSec: 0.12, durationSec: 0.16 },
      { frequencyHz: 783.99, startSec: 0.24, durationSec: 0.3 },
    ],
    vibration: [40, 30, 40, 30, 80],
  },
  // La4 - Sol4 : deux notes neutres, sans élan.
  pause: {
    wave: 'triangle',
    notes: [
      { frequencyHz: 440, startSec: 0, durationSec: 0.18 },
      { frequencyHz: 392, startSec: 0.2, durationSec: 0.22 },
    ],
    vibration: [60, 60, 60],
  },
  // Sol3 : une note grave et courte.
  reject: {
    wave: 'triangle',
    notes: [{ frequencyHz: 196, startSec: 0, durationSec: 0.3 }],
    vibration: [220],
  },
  // Mi6 : ding aigu qui attire l'attention.
  reminder: {
    wave: 'sine',
    notes: [{ frequencyHz: 1318.51, startSec: 0, durationSec: 0.45 }],
    vibration: [100, 50, 100, 50, 100],
  },
}

const CUE_BY_NOTIFICATION: Readonly<Partial<Record<NotificationKind, CueKind>>> = {
  activation_recap: 'activation',
  request_paused: 'pause',
  request_rejected: 'reject',
  closure_reminder: 'reminder',
}

/** Un seul signal par lot : le plus grave d'abord (refus, rappel, pause, activation). */
const PRIORITY: readonly CueKind[] = ['reject', 'reminder', 'pause', 'activation']

export function notificationIds(notifications: readonly Notification[]): ReadonlySet<string> {
  return new Set(notifications.map((notification) => notification.id))
}

/**
 * Signal à jouer pour les notifications absentes de `seen` et adressées à `userId`.
 * `seen` à `null` = premier chargement : rien n'est joué. `userId` à `null` = visiteur : rien non plus.
 */
export function newCue(
  seen: ReadonlySet<string> | null,
  notifications: readonly Notification[],
  userId: string | null,
): CueKind | null {
  if (seen === null || userId === null) {
    return null
  }
  const fresh = new Set(
    notifications
      .filter((notification) => !seen.has(notification.id) && notification.to.includes(userId))
      .map((notification) => CUE_BY_NOTIFICATION[notification.kind]),
  )
  return PRIORITY.find((kind) => fresh.has(kind)) ?? null
}
