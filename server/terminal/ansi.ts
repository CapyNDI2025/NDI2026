import { stripVTControlCharacters } from 'node:util'

/**
 * Palette du sujet 2018, en couleurs ANSI 256 : sarcelle pour les titres, sable et orange désert
 * pour les accents. Lisible sur fond sombre comme sur fond clair.
 */
export type Tone = 'title' | 'teal' | 'sun' | 'sand' | 'dune' | 'sky' | 'mint' | 'alert' | 'muted' | 'strong'

const CODES: Readonly<Record<Tone, string>> = {
  title: '1;38;5;37',
  teal: '38;5;37',
  sun: '38;5;220',
  sand: '38;5;222',
  dune: '38;5;208',
  sky: '38;5;117',
  mint: '38;5;121',
  alert: '38;5;203',
  muted: '38;5;245',
  strong: '1',
}

const ESC = '\u001b['
const RESET = `${ESC}0m`

/** Colore un texte ; un texte vide reste vide pour ne pas émettre de séquences inutiles. */
export function paint(text: string, tone: Tone): string {
  if (text === '') return ''
  return `${ESC}${CODES[tone]}m${text}${RESET}`
}

/** Largeur affichée : séquences ANSI retirées, un caractère par point de code. */
export function visibleWidth(text: string): number {
  return [...stripVTControlCharacters(text)].length
}

/** Complète à droite jusqu'à la largeur affichée voulue (jamais de troncature). */
export function padVisible(text: string, width: number): string {
  return text + ' '.repeat(Math.max(0, width - visibleWidth(text)))
}

function isPrintable(char: string): boolean {
  const code = char.charCodeAt(0)
  return code >= 0x20 && (code < 0x7f || code > 0x9f)
}

/** Retire tout caractère de contrôle d'un texte saisi : aucune séquence ne doit piloter le terminal du lecteur. */
export function clean(text: string): string {
  return [...text].filter(isPrintable).join('')
}
