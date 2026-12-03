import { readFileSync } from 'node:fs'
import type { ServerResponse } from 'node:http'
import { gunzipSync } from 'node:zlib'
import { applySecurityHeaders } from '../http/respond.ts'
import { paint, type Tone } from './ansi.ts'

/** Délai entre deux images : 30 images × 100 ms = 3 s, très loin de la coupure à 10 s du jury. */
export const FRAME_DELAY_MS = 100

const ESC = '\u001b['

/**
 * Images ASCII de QrX16 qui tourne la tête (projection 3D du robot, 47 × 20 caractères),
 * séparées par un saut de page et compressées : 1,3 Ko pour 30 images.
 */
export function loadFrames(file: URL = new URL('./art/qrx16.gz', import.meta.url)): readonly string[] {
  return gunzipSync(readFileSync(file)).toString('ascii').split('\f')
}

function toneOf(char: string): Tone {
  if ('#%@'.includes(char)) return 'sun'
  if ('=+*'.includes(char)) return 'dune'
  return 'sand'
}

/** Colore une image selon la densité des caractères : sable clair, dune, puis soleil. */
export function tint(frame: string): string {
  return frame.replaceAll(/[.:-]+|[=+*]+|[#%@]+/g, (run) => paint(run, toneOf(run.charAt(0))))
}

/**
 * Image prête à afficher : sauf la première, elle remonte d'abord le curseur sur l'image
 * précédente (toutes ont la même hauteur), puis efface et redessine chaque ligne.
 */
export function drawFrame(frame: string, first: boolean): string {
  const lines = frame.split('\n')
  const rewind = first ? '' : `${ESC}${lines.length}A`
  return `${rewind}${lines.map((line) => `\r${ESC}2K${tint(line)}`).join('\n')}\n`
}

/**
 * Diffuse `head`, puis les images une à une, puis `tail`. Bornée dans le temps et
 * interrompue proprement si le client raccroche (Ctrl+C sur curl).
 */
export function playAnimation(
  res: ServerResponse,
  parts: { readonly head: string; readonly frames: readonly string[]; readonly tail: string },
  delayMs = FRAME_DELAY_MS,
): Promise<void> {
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
