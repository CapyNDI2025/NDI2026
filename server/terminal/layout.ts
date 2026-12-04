import { padVisible, paint, visibleWidth, type Tone } from './ansi.ts'

/** Largeur imposée par le défi : tout l'affichage tient sur 80 colonnes. */
export const WIDTH = 80

/** Le nom du site (`<title>`) : le terminal est le même cockpit, en liaison satellite bas débit. */
export const BRAND = 'NAMIBPULSE'

const INNER = WIDTH - 2

export function rule(tone: Tone = 'muted'): string {
  return paint('─'.repeat(WIDTH), tone)
}

/** Cadre d'en-tête sarcelle, comme les blocs titres du sujet : titre à gauche, sous-titre sable à droite. */
export function banner(title: string, subtitle: string): readonly string[] {
  const gap = Math.max(1, INNER - 2 - visibleWidth(title) - visibleWidth(subtitle))
  const content = ` ${paint(title, 'title')}${' '.repeat(gap)}${paint(subtitle, 'sun')} `
  return [
    paint(`╭${'─'.repeat(INNER)}╮`, 'teal'),
    `${paint('│', 'teal')}${padVisible(content, INNER)}${paint('│', 'teal')}`,
    paint(`╰${'─'.repeat(INNER)}╯`, 'teal'),
  ]
}

/** Titre de section, repérable d'un coup d'œil dans un long défilement. */
export function heading(label: string): string {
  return `${paint('▌', 'dune')} ${paint(label.toUpperCase(), 'title')}`
}

/** Indente un bloc de deux espaces, la marge commune de tous les écrans. */
export function indent(lines: readonly string[]): readonly string[] {
  return lines.map((line) => (line === '' ? '' : `  ${line}`))
}

/** Avis en tête du corps, suivi d'une ligne vide ; rien sans avis. */
export function noticeBlock(notice: readonly string[]): readonly string[] {
  return notice.length > 0 ? [...indent(notice), ''] : []
}

/** Ligne de tableau : chaque cellule à la largeur de sa colonne, la dernière sans largeur fixe. */
export function tableRow(cells: readonly string[], widths: readonly number[]): string {
  return cells.map((cell, index) => padVisible(cell, widths[index] ?? 0)).join('')
}

/** Assemble un écran : une ligne par entrée et un saut de ligne final pour rendre la main au shell. */
export function screen(blocks: readonly (readonly string[])[]): string {
  return `${blocks.flat().join('\n')}\n`
}

/** Tronque un texte brut à la largeur donnée, avec une ellipse. */
export function fit(text: string, width: number): string {
  const chars = [...text]
  if (chars.length <= width) return text
  return `${chars.slice(0, Math.max(0, width - 1)).join('')}…`
}

/** Coupe un texte brut en lignes d'au plus `width` caractères, aux espaces ; un mot trop long est tronqué. */
export function wrap(text: string, width: number): readonly string[] {
  const lines: string[] = []
  let current = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current === '' ? word : `${current} ${word}`
    if ([...candidate].length <= width) {
      current = candidate
      continue
    }
    if (current !== '') lines.push(current)
    current = fit(word, width)
  }
  if (current !== '') lines.push(current)
  return lines
}

/** Jauge de niveau (batterie, progression) sur `width` cases. */
export function gauge(percent: number, width: number, tone: Tone): string {
  const filled = Math.round((Math.min(100, Math.max(0, percent)) / 100) * width)
  return paint('█'.repeat(filled), tone) + paint('░'.repeat(width - filled), 'muted')
}
