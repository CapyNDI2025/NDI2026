import { paint } from './ansi.ts'
import { heading, indent, rule, WIDTH } from './layout.ts'

/** Une commande proposée au jury : un libellé et la requête curl prête à copier. */
export interface MenuEntry {
  readonly label: string
  readonly path: string
  /** Corps `application/x-www-form-urlencoded` pour une action qui modifie l'état. */
  readonly form?: string
}

/** Créer son perso : la réponse est déjà sa journée au jour 1, avec ses commandes (`/aventurier/N/journee`). */
export const NEW_CHARACTER: MenuEntry = {
  label: 'Créer son perso (role=exploration|medecine|logistique|science, jours=3 à 30)',
  path: '/nouveau',
  form: 'nom=Ada Lovelace&role=science&jours=7',
}

export const SCREENS: readonly MenuEntry[] = [
  { label: "Registre de l'expédition", path: '/equipe' },
  { label: 'Salle du QG', path: '/qg' },
  { ...NEW_CHARACTER, label: 'Votre perso (n°N), puis sa journée sur /aventurier/N/journee' },
  { label: 'Scène 3D animée : ajoutez ?anime à toute adresse', path: '/?anime' },
  { label: 'Sans couleurs (NO_COLOR) : ajoutez ?nocolor à toute adresse', path: '/?nocolor' },
  { label: 'Accueil', path: '' },
]

/** Marge des commandes dans un écran : deux espaces d'écran, deux de liste. */
const COMMAND_MARGIN = 4

/** URL à copier ; entre guillemets si elle a une query, que zsh prendrait pour un motif de fichiers. */
function target(site: string, entry: MenuEntry): string {
  const url = `${site}${entry.path}`
  return url.includes('?') ? `"${url}"` : url
}

export function curlCommand(site: string, entry: MenuEntry): string {
  const data = entry.form === undefined ? '' : ` -d "${entry.form}"`
  return `curl -sL${data} ${target(site, entry)}`
}

/** Commande sur une ligne, ou coupée avant l'URL par `\` si elle déborderait des 80 colonnes. */
export function commandLines(site: string, entry: MenuEntry): readonly string[] {
  const command = curlCommand(site, entry)
  if (COMMAND_MARGIN + command.length <= WIDTH) return [command]
  const url = target(site, entry)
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
