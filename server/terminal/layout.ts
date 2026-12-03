import { padVisible, paint, visibleWidth, type Tone } from './ansi.ts'

/** Largeur imposée par le défi : tout l'affichage tient sur 80 colonnes. */
export const WIDTH = 80

const INNER = WIDTH - 2

export function rule(tone: Tone = 'muted'): string {
  return paint('─'.repeat(WIDTH), tone)
}

/** Cadre d'en-tête : titre à gauche, sous-titre à droite, sur toute la largeur. */
export function banner(title: string, subtitle: string): readonly string[] {
  const gap = Math.max(1, INNER - 2 - visibleWidth(title) - visibleWidth(subtitle))
  const content = ` ${paint(title, 'sun')}${' '.repeat(gap)}${paint(subtitle, 'sky')} `
  return [
    paint(`╭${'─'.repeat(INNER)}╮`, 'dune'),
    `${paint('│', 'dune')}${padVisible(content, INNER)}${paint('│', 'dune')}`,
    paint(`╰${'─'.repeat(INNER)}╯`, 'dune'),
  ]
}

/** Titre de section, repérable d'un coup d'œil dans un long défilement. */
export function heading(label: string): string {
  return `${paint('▌', 'dune')} ${paint(label.toUpperCase(), 'strong')}`
}

/** Indente un bloc de deux espaces, la marge commune de tous les écrans. */
export function indent(lines: readonly string[]): readonly string[] {
  return lines.map((line) => (line === '' ? '' : `  ${line}`))
}

/** Assemble un écran : une ligne par entrée et un saut de ligne final pour rendre la main au shell. */
export function screen(blocks: readonly (readonly string[])[]): string {
  return `${blocks.flat().join('\n')}\n`
}
