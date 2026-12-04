import type { AccountStatus } from '../../src/features/account-lifecycle/types.ts'
import { CARD_ORDER, CARD_TITLES, EXPEDITION_PROFILES } from '../../src/features/namib-flow/defaults.ts'
import type { CardId } from '../../src/features/namib-flow/types.ts'
import { INCIDENT_LABELS } from '../game/labels.ts'
import { rank, score } from '../game/score.ts'
import type { ActiveIncident, RunState } from '../game/types.ts'

/** Statuts qui peuvent jouer : les mêmes que `activeAccountIds` du service de jeu. */
export function canPlay(status: AccountStatus): boolean {
  return status === 'active' || status === 'closure_scheduled'
}

/** Libellés courts des étapes, pour une colonne de tableau. */
const CARD_SHORT: Readonly<Record<CardId, string>> = {
  'health-check': 'Santé',
  'camp-maintenance': 'Camp',
  'expedition-select': 'Choix sortie',
  'pack-check': 'Paquetage',
  'go-no-go': 'GO/NO-GO',
  'raid-cockpit': 'En sortie',
}

/** La phase prime : `currentCard` n'a de sens que pendant les étapes du matin. */
export function stepShort(run: RunState): string {
  if (run.phase === 'cards') return CARD_SHORT[run.mission.currentCard]
  if (run.phase === 'outing') return run.incident === null ? 'En sortie' : 'Imprévu !'
  return run.phase === 'day-over' ? 'Soirée' : 'Terminée'
}

/** Étape ou phase en clair : « Étape 2/6 · Maintenance camp & survie », « Sortie · Raid 4 jours… ». */
export function stepTitle(run: RunState): string {
  const card = run.mission.currentCard
  if (run.phase === 'cards') return `Étape ${CARD_ORDER.indexOf(card) + 1}/6 · ${CARD_TITLES[card]}`
  if (run.phase === 'outing') {
    return run.incident === null
      ? `Sortie · ${EXPEDITION_PROFILES[run.mission.expeditionProfile].label}`
      : `Imprévu · ${INCIDENT_LABELS[run.incident.type]}`
  }
  return run.phase === 'day-over' ? 'Fin de journée' : 'Mission accomplie'
}

/** Imprévu en cours et ses erreurs : « tempête de sable · erreurs 1/2 ». */
export function incidentSummary(incident: ActiveIncident): string {
  return `${INCIDENT_LABELS[incident.type]} · erreurs ${incident.mistakes}/2`
}

export function scoreLine(run: RunState): string {
  const points = score(run.stats)
  return `Score ${points} · ${rank(points)}`
}
