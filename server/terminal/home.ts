import { groupByStatus } from '../../src/features/account-lifecycle/queue.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { paint, type Tone } from './ansi.ts'
import { banner, heading, indent, rule, screen } from './layout.ts'
import { menuLines, SCREENS } from './menu.ts'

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

export function homeScreen(site: string, state: LifecycleState): string {
  return screen([
    banner('NAMIB FLOW', 'Station QG · version terminal'),
    HORIZON.map(([line, tone]) => paint(line, tone)),
    [''],
    indent(PURPOSE),
    [''],
    indent([liveSummary(state)]),
    [''],
    [heading('Commandes')],
    indent(menuLines(site, SCREENS)),
    [rule()],
  ])
}
