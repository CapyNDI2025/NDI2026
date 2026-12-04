import { paint, type Tone } from './ansi.ts'
import type { SceneId } from './3d/scenes.ts'
import { wrap } from './layout.ts'
import { commandsFooter } from './menu.ts'
import type { View } from './view.ts'

/** Largeur du texte de l'encart, à côté de la scène. */
const PANEL_TEXT = 40
const PANEL_LINES = 12

/** Écran court pour un refus ou une erreur : le message dans l'encart, à côté de l'antenne radio. */
export function messageView(subtitle: string, lines: readonly string[], tone: Tone = 'alert', scene: SceneId = 'antenna'): View {
  const panel = lines.flatMap((line) => (line === '' ? [''] : wrap(line, PANEL_TEXT).map((part) => paint(part, tone))))
  return { subtitle, panel: ['', ...panel].slice(0, PANEL_LINES), scene, body: [] }
}

/** Le même écran suivi de la liste des commandes, pour ne jamais laisser le jury sans suite. */
export function withCommands(view: View, site: string): View {
  return { ...view, body: [...view.body, ...commandsFooter(site)] }
}

/** Réponse d'un écran : son statut HTTP et la vue à afficher (fixe ou animée). */
export interface Rendered {
  readonly status: number
  readonly view: View
}

/** Refus lisible au terminal : le motif à côté de l'antenne, puis les commandes. */
export function refused(site: string, status: number, lines: readonly string[]): Rendered {
  return { status, view: withCommands(messageView('Transmission refusée', lines), site) }
}
