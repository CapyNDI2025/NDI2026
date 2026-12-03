import { paint } from './ansi.ts'
import { heading, indent, rule, WIDTH } from './layout.ts'

/** Une commande proposée au jury : un libellé et la requête curl prête à copier. */
export interface MenuEntry {
  readonly label: string
  readonly path: string
  /** Corps `application/x-www-form-urlencoded` pour une action qui modifie l'état. */
  readonly form?: string
}

export const SCREENS: readonly MenuEntry[] = [
  { label: 'Cockpit de Léa : météo, camp, consigne de QrX16', path: '/mission' },
  { label: "Registre de l'expédition, le même que sur /acces", path: '/equipe' },
  { label: 'Fiche et suivi du dossier n°2', path: '/dossier/2' },
  { label: 'QrX16, le robot de Léa, vous salue (animation 3 s)', path: '/qrx16' },
  { label: 'Accueil', path: '' },
]

/** Marge des commandes dans un écran : deux espaces d'écran, deux de liste. */
const COMMAND_MARGIN = 4

export function curlCommand(site: string, entry: MenuEntry): string {
  const data = entry.form === undefined ? '' : ` -d "${entry.form}"`
  return `curl -sL${data} ${site}${entry.path}`
}

/** Commande sur une ligne, ou coupée avant l'URL par `\` si elle déborderait des 80 colonnes. */
export function commandLines(site: string, entry: MenuEntry): readonly string[] {
  const command = curlCommand(site, entry)
  if (COMMAND_MARGIN + command.length <= WIDTH) return [command]
  const url = `${site}${entry.path}`
  return [`${command.slice(0, -url.length - 1)} \\`, `  ${url}`]
}

/** Libellé coloré puis commande en retrait : reste lisible même avec un nom de domaine long. */
export function menuLines(site: string, entries: readonly MenuEntry[]): readonly string[] {
  return entries.flatMap((entry) => [
    `${paint('▸', 'dune')} ${entry.label}`,
    ...commandLines(site, entry).map((line) => `  ${paint(line, 'sky')}`),
  ])
}

/** Pied de chaque écran : la liste des commandes, pour ne jamais laisser le jury sans suite. */
export function commandsFooter(site: string): readonly string[] {
  return ['', heading('Commandes'), ...indent(menuLines(site, SCREENS)), rule()]
}
