import type { ServerResponse } from 'node:http'
import { applySecurityHeaders } from '../http/respond.ts'

/** Délai entre deux images : 12 images × 125 ms = 1,5 s, très loin de la coupure à 10 s du jury. */
export const FRAME_DELAY_MS = 125

const ESC = '\u001b['

/** Ce que diffuse une animation : l'en-tête, les images (toutes de même hauteur), puis la suite de l'écran. */
export interface AnimationParts {
  readonly head: string
  readonly frames: readonly string[]
  readonly tail: string
}

/**
 * Image prête à afficher, déjà colorée : sauf la première, elle remonte d'abord le curseur sur
 * l'image précédente, puis efface et redessine chaque ligne.
 */
export function drawFrame(frame: string, first: boolean): string {
  const lines = frame.split('\n')
  const rewind = first ? '' : `${ESC}${lines.length}A`
  return `${rewind}${lines.map((line) => `\r${ESC}2K${line}`).join('\n')}\n`
}

/**
 * Diffuse `head`, puis les images une à une, puis `tail`. Bornée dans le temps et
 * interrompue proprement si le client raccroche (Ctrl+C sur curl).
 */
export function playAnimation(res: ServerResponse, parts: AnimationParts, delayMs = FRAME_DELAY_MS): Promise<void> {
  applySecurityHeaders(res)
  res.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  })
  res.write(parts.head)
  return new Promise((resolve) => {
    let index = 0
    const timer = setInterval(() => {
      const frame = parts.frames[index]
      if (frame === undefined) {
        clearInterval(timer)
        res.end(parts.tail, resolve)
        return
      }
      res.write(drawFrame(frame, index === 0))
      index += 1
    }, delayMs)
    res.once('close', () => {
      clearInterval(timer)
      resolve()
    })
  })
}
