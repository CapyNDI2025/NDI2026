import { padVisible } from './ansi.ts'
import { sceneFrames, stillFrame, type SceneId } from './3d/scenes.ts'
import { banner, BRAND, screen } from './layout.ts'
import type { AnimationParts } from './stream.ts'

/** Un écran du terminal : l'encart de texte à gauche de la scène 3D, puis le corps en dessous. */
export interface View {
  readonly subtitle: string
  /** Au plus 12 lignes de 40 colonnes : titre et chiffres clés, à côté de la scène. */
  readonly panel: readonly string[]
  readonly scene: SceneId
  readonly body: readonly string[]
}

/** Largeur du texte de l'encart. */
export const PANEL_TEXT_WIDTH = 40
/** Largeur de l'encart : 2 colonnes de marge et 40 de texte, puis la scène de 36 colonnes (78 en tout). */
export const PANEL_WIDTH = PANEL_TEXT_WIDTH + 2

/** Les 12 lignes du haut de l'écran : l'encart à gauche, l'image de la scène à droite. */
export function composeRows(panel: readonly string[], frame: readonly string[]): readonly string[] {
  return frame.map((line, i) => padVisible(`  ${panel[i] ?? ''}`, PANEL_WIDTH) + line)
}

function header(view: View): readonly string[] {
  return [...banner(BRAND, view.subtitle), '']
}

/** Le corps sous la scène, séparé d'une ligne vide (sans la doubler s'il commence déjà par une). */
function footer(view: View): readonly string[] {
  return view.body[0] === '' ? view.body : ['', ...view.body]
}

/** Version fixe, servie par défaut (seul `?anime` anime) : l'écran entier avec la dernière image de la scène. */
export function stillText(view: View): string {
  return screen([header(view), composeRows(view.panel, stillFrame(view.scene)), footer(view)])
}

/** Version animée en trois temps : l'en-tête, les images de la scène une à une, puis le corps. */
export function animationParts(view: View): AnimationParts {
  return {
    head: screen([header(view)]),
    frames: sceneFrames(view.scene).map((frame) => composeRows(view.panel, frame).join('\n')),
    tail: screen([footer(view)]),
  }
}
