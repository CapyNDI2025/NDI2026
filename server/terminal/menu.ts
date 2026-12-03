import { paint } from './ansi.ts'
import { heading, indent, rule } from './layout.ts'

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
  { label: 'Accueil', path: '' },
]

export function curlCommand(site: string, entry: MenuEntry): string {
  const data = entry.form === undefined ? '' : ` -d "${entry.form}"`
  return `curl -sL${data} ${site}${entry.path}`
}

/** Libellé coloré puis commande en retrait : reste lisible même avec un nom de domaine long. */
export function menuLines(site: string, entries: readonly MenuEntry[]): readonly string[] {
  return entries.flatMap((entry) => [`${paint('▸', 'dune')} ${entry.label}`, `  ${paint(curlCommand(site, entry), 'sky')}`])
}

/** Pied de chaque écran : la liste des commandes, pour ne jamais laisser le jury sans suite. */
export function commandsFooter(site: string): readonly string[] {
  return ['', heading('Commandes'), ...indent(menuLines(site, SCREENS)), rule()]
}
