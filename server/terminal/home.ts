import { groupByStatus } from '../../src/features/account-lifecycle/queue.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { createInitialMissionState } from '../../src/features/namib-flow/defaults.ts'
import { clean, padVisible, paint, type Tone } from './ansi.ts'
import { banner, fit, heading, indent, screen } from './layout.ts'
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

/** L'histoire du site en trois lignes, au jour de mission que calcule le cockpit. */
function purpose(nowIso: string): readonly string[] {
  return [
    `Jour ${createInitialMissionState(nowIso).dayNumber} : Léa Martin traverse le Namib, montre NamibPulse X1 au poignet,`,
    'le robot-mule QrX16 à ses côtés. Le QG Star Command veille sur elle.',
    'Liaison satellite bas débit : le même cockpit que le site, en texte.',
  ]
}

/** Prénoms des comptes, QG puis expédition : ceux que le site propose à la connexion sur `/acces`. */
function accountNames(state: LifecycleState): string {
  return [...state.staff.map((member) => member.displayName), ...numberedAccounts(state).map((account) => account.request.fullName)]
    .map((name) => clean(name).replace(/ .*/, ''))
    .join(', ')
}

/** Les écrans du site qui prolongent cette liaison ; `/acces` répond aussi au terminal. */
function webLines(state: LifecycleState): readonly string[] {
  const pages: readonly (readonly [string, string])[] = [
    ['/montre', 'Jumeau de la montre NamibPulse X1 de Léa'],
    ['/hq', 'Star Command, la télé-assistance vie de Léa'],
    ['/acces', `${fit(`Comptes ${accountNames(state)}`, 50)} · aussi en curl`],
  ]
  return pages.map(([path, label]) => `${paint('▸', 'dune')} ${paint(padVisible(path, 9), 'sky')}${label}`)
}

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

export function homeScreen(site: string, state: LifecycleState, nowIso: string): string {
  return screen([
    banner('Liaison satellite bas débit'),
    HORIZON.map(([line, tone]) => paint(line, tone)),
    [''],
    indent(purpose(nowIso)),
    [''],
    indent([liveSummary(state)]),
    ['', heading('Agir · visible en direct sur le site'), ...indent(menuLines(site, actionEntries(state)))],
    ['', heading('Le même cockpit dans un navigateur'), ...indent(webLines(state))],
    commandsFooter(site),
  ])
}
