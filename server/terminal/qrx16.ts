import { createInitialMissionState } from '../../src/features/namib-flow/defaults.ts'
import { getMascotGuidance } from '../../src/features/namib-flow/logic.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { padVisible, paint } from './ansi.ts'
import { tint } from './animation.ts'
import { liveSummary } from './home.ts'
import { banner, indent, screen, wrap } from './layout.ts'
import { commandsFooter } from './menu.ts'

const INTRO = 'Bonjour ! Je suis QrX16, le robot compagnon de Léa dans le Namib.'
const BUBBLE_WIDTH = 60

/** Bulle de dialogue centrée sous le robot, sa pointe tournée vers lui. */
export function bubble(text: string): readonly string[] {
  const lines = wrap(text, BUBBLE_WIDTH)
  const width = Math.max(...lines.map((line) => line.length))
  const edge = '─'.repeat(width + 2)
  return [
    paint(`${' '.repeat(Math.floor(width / 2))}╱`, 'mint'),
    paint(`╭${edge}╮`, 'mint'),
    ...lines.map((line) => `${paint('│', 'mint')} ${padVisible(line, width)} ${paint('│', 'mint')}`),
    paint(`╰${edge}╯`, 'mint'),
  ]
}

/** L'écran en trois temps : en-tête, images du robot, puis sa consigne du jour et les commandes. */
export function qrx16Parts(site: string, state: LifecycleState, nowIso: string, frames: readonly string[]) {
  const guidance = getMascotGuidance(createInitialMissionState(nowIso)).message
  return {
    head: screen([banner('NAMIB FLOW', 'QrX16 · compagnon de terrain')]),
    frames,
    tail: screen([indent(bubble(`${INTRO} ${guidance}`)), [''], indent([liveSummary(state)]), commandsFooter(site)]),
  }
}

/** Version fixe (HEAD, ou client qui ne veut pas d'animation) : la dernière image seulement. */
export function qrx16Screen(site: string, state: LifecycleState, nowIso: string, frames: readonly string[]): string {
  const { head, tail } = qrx16Parts(site, state, nowIso, frames)
  return `${head}${tint(frames.at(-1) ?? '')}\n${tail}`
}
