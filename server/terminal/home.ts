import { groupByStatus } from '../../src/features/account-lifecycle/queue.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { paint } from './ansi.ts'
import { heading, indent } from './layout.ts'
import { decisionEntries } from './actions.ts'
import { numberedAccounts } from './dossiers.ts'
import { commandsFooter, menuLines, type MenuEntry } from './menu.ts'
import type { View } from './view.ts'

/** Présentation en trois lignes de 40 colonnes au plus, pour tenir dans l'encart. */
const PURPOSE = [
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

/** Résumé en direct de l'état partagé avec le site : la preuve que les données sont les mêmes. */
export function liveSummary(state: LifecycleState): string {
  return [paint('QG EN DIRECT', 'strong'), ...summaryParts(state)].join('  ·  ')
}

/** Le même résumé sur deux lignes de 40 colonnes au plus, pour un encart. */
export function liveSummaryLines(state: LifecycleState): readonly [string, string] {
  const [total, ...counts] = summaryParts(state)
  return [`${paint('QG EN DIRECT', 'strong')} · ${total}`, counts.join(' · ')]
}

/** Action proposée : la prochaine décision possible sur le dossier le plus récent qui l'attend. */
export function actionEntries(state: LifecycleState): readonly MenuEntry[] {
  const suggestions = numberedAccounts(state).flatMap((account, index) =>
    decisionEntries(state, account, index + 1)
      .slice(0, 1)
      .map((entry) => ({ ...entry, label: `${entry.label} · aventurier n°${index + 1}` })),
  )
  return suggestions.slice(-1)
}

export function homeView(site: string, state: LifecycleState): View {
  const actions = actionEntries(state)
  return {
    subtitle: 'Station QG · version terminal',
    panel: ['', paint('NAMIB FLOW', 'sun'), '', ...PURPOSE, '', ...liveSummaryLines(state)],
    scene: 'robot',
    body: [
      ...(actions.length > 0 ? [heading('Agir · visible en direct sur le site'), ...indent(menuLines(site, actions))] : []),
      ...commandsFooter(site),
    ],
  }
}
