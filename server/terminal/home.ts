import { groupByStatus } from '../../src/features/account-lifecycle/queue.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { paint, type Tone } from './ansi.ts'
import { banner, heading, indent, screen } from './layout.ts'
import { decisionEntries } from './actions.ts'
import { numberedAccounts } from './dossiers.ts'
import { commandsFooter, menuLines, type MenuEntry } from './menu.ts'

const HORIZON: readonly (readonly [string, Tone])[] = [
  ['                                                     \\  |  /', 'sun'],
  ['        .                     .                    -- ( O ) --          .', 'sun'],
  ['                                                     /  |  \\', 'sun'],
  ['                    [o_o]  QrX16', 'mint'],
  ['                    /|_|\\', 'mint'],
  ["     __..--''``--.._/_|_\\_..--''``''--..__              __..--''``--..", 'dune'],
  ["_..-'                                     ``--..__..--''              ``--.._", 'sand'],
]

const PURPOSE = [
  'Compagnon de survie de Léa Martin : 121 jours seule dans le désert du Namib.',
  'Le QG Star Command suit sa mission et décide qui rejoint l’expédition.',
  'Même application, mêmes données que le site : ici, en version radio.',
]

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`
}

/** Résumé en direct de l'état partagé avec le site : la preuve que les données sont les mêmes. */
export function liveSummary(state: LifecycleState): string {
  const groups = groupByStatus(state.accounts)
  const active = groups.active.length + groups.closure_scheduled.length
  const waiting = groups.submitted.length + groups.in_review.length
  return [
    paint('QG EN DIRECT', 'strong'),
    plural(state.accounts.length, 'dossier'),
    paint(plural(active, 'actif'), 'mint'),
    paint(`${waiting} en attente`, 'sun'),
    paint(`${groups.paused.length} en pause`, 'alert'),
  ].join('  ·  ')
}

const APPLY: MenuEntry = {
  label: "Rejoindre l'expédition : votre dossier entre dans la file du QG",
  path: '/postuler',
  form: 'nom=Ada Lovelace&role=science',
}

/** Actions proposées : candidater, puis la prochaine décision possible sur le dossier le plus récent qui l'attend. */
export function actionEntries(state: LifecycleState): readonly MenuEntry[] {
  const suggestions = numberedAccounts(state).flatMap((account, index) =>
    decisionEntries(state, account, index + 1)
      .slice(0, 1)
      .map((entry) => ({ ...entry, label: `${entry.label} · dossier n°${index + 1}` })),
  )
  const decision = suggestions.at(-1)
  return decision === undefined ? [APPLY] : [APPLY, decision]
}

export function homeScreen(site: string, state: LifecycleState): string {
  return screen([
    banner('NAMIB FLOW', 'Station QG · version terminal'),
    HORIZON.map(([line, tone]) => paint(line, tone)),
    [''],
    indent(PURPOSE),
    [''],
    indent([liveSummary(state)]),
    ['', heading('Agir · visible en direct sur le site'), ...indent(menuLines(site, actionEntries(state)))],
    commandsFooter(site),
  ])
}
