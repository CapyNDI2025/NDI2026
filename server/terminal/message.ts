import { paint, type Tone } from './ansi.ts'
import { banner, indent, screen } from './layout.ts'
import { commandsFooter } from './menu.ts'

/** Écran court pour un refus ou une erreur : le message, puis les commandes pour repartir. */
export function messageScreen(site: string, subtitle: string, lines: readonly string[], tone: Tone = 'alert'): string {
  return screen([
    banner('NAMIB FLOW', subtitle),
    [''],
    indent(lines.map((line) => paint(line, tone))),
    commandsFooter(site),
  ])
}
