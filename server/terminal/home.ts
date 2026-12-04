import { groupByStatus } from '../../src/features/account-lifecycle/queue.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { paint } from './ansi.ts'
import { BRAND, heading, indent } from './layout.ts'
import { commandsFooter, menuLines, type MenuEntry } from './menu.ts'
import type { View } from './view.ts'

/** Présentation en trois lignes de 40 colonnes au plus, pour tenir dans l'encart. */
const PURPOSE: readonly string[] = [
  'Compagnon de survie dans le Namib.',
  'Le QG Star Command suit chaque mission.',
  'Mêmes données que le site, ici en radio.',
]

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`
}

/** Les chiffres du QG, déjà colorés : dossiers, actifs, en attente, en pause. */
function summaryParts(state: LifecycleState): readonly [string, string, string, string] {
  const groups = groupByStatus(state.accounts)
  const active = groups.active.length + groups.closure_scheduled.length
  const waiting = groups.submitted.length + groups.in_review.length
  return [
    plural(state.accounts.length, 'dossier'),
    paint(plural(active, 'actif'), 'mint'),
    paint(`${waiting} en attente`, 'sun'),
    paint(`${groups.paused.length} en pause`, 'alert'),
  ]
}

/**
 * Résumé en direct de l'état partagé avec le site, la preuve que les données sont les mêmes :
 * deux lignes de 40 colonnes au plus, pour un encart.
 */
export function liveSummaryLines(state: LifecycleState): readonly [string, string] {
  const [total, ...counts] = summaryParts(state)
  return [`${paint('QG EN DIRECT', 'strong')} · ${total}`, counts.join(' · ')]
}

/** La boucle du jeu, une ligne par élément (76 colonnes au plus). */
const HOW_TO_PLAY: readonly string[] = [
  'Créez votre perso : le QG valide aussitôt son dossier.',
  'Chaque matin, 6 étapes : santé, camp, sortie, paquetage, GO/NO-GO, départ.',
  'En sortie, des imprévus surgissent : serpent, tempête, chaleur, batterie…',
  'Répondez juste : deux erreurs, et QrX16 vous évacue.',
  'Le soir, dormez : chaque aventurier vit son propre jour, à son rythme.',
  'Découvertes et imprévus maîtrisés font votre score. Le QG veille sur /qg.',
]

const NEW_CHARACTER: MenuEntry = {
  label: 'Créer son perso (role=exploration|medecine|logistique|science, jours=3 à 30)',
  path: '/nouveau',
  form: 'nom=Ada Lovelace&role=science&jours=7',
}

export function homeView(site: string, state: LifecycleState): View {
  return {
    subtitle: 'Station QG · version terminal',
    panel: ['', paint(BRAND, 'title'), '', ...PURPOSE, '', ...liveSummaryLines(state)],
    scene: 'robot',
    body: [
      heading('Comment jouer'),
      ...indent(HOW_TO_PLAY.map((line, index) => `${paint(`${index + 1}.`, 'dune')} ${line}`)),
      '',
      heading('Créer son perso'),
      ...indent(menuLines(site, [NEW_CHARACTER])),
      ...commandsFooter(site),
    ],
  }
}
