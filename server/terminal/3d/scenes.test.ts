import { describe, expect, it } from 'vitest'
import { stripVTControlCharacters } from 'node:util'
import { visibleWidth } from '../ansi.ts'
import { FRAME_COUNT, SCENE_HEIGHT, SCENE_IDS, SCENE_WIDTH, sceneFrames, stillFrame } from './scenes.ts'

const TONE_CODE = new RegExp(`${String.fromCharCode(27)}\\[([0-9;]+)m`, 'g')

function filledRatio(frame: readonly string[]): number {
  const cells = frame.map((line) => stripVTControlCharacters(line)).join('')
  return [...cells].filter((char) => char !== ' ').length / cells.length
}

/** Codes de couleur d'une ligne, sans le code de remise à zéro. */
function toneCodes(line: string): readonly string[] {
  return [...line.matchAll(TONE_CODE)].map((match) => match[1] ?? '').filter((code) => code !== '0')
}

function tones(frames: readonly (readonly string[])[]): Set<string> {
  return new Set(frames.flat().flatMap(toneCodes))
}

describe('scenes', () => {
  it('declares the fifteen scenes', () => {
    expect(SCENE_IDS).toHaveLength(15)
    expect(new Set(SCENE_IDS).size).toBe(15)
  })

  describe.each(SCENE_IDS)('%s', (id) => {
    const frames = sceneFrames(id)

    it('has 12 frames of 12 lines, 36 columns wide', () => {
      expect(frames).toHaveLength(FRAME_COUNT)
      for (const frame of frames) {
        expect(frame).toHaveLength(SCENE_HEIGHT)
        expect(frame.every((line) => visibleWidth(line) === SCENE_WIDTH)).toBe(true)
      }
    })

    it('fills at least 12 % of every frame with at least two tones', () => {
      for (const frame of frames) expect(filledRatio(frame)).toBeGreaterThanOrEqual(0.12)
      expect(tones(frames).size).toBeGreaterThanOrEqual(2)
    })

    it('turns: frame 0 differs from frame 3', () => {
      expect(frames[0]).not.toEqual(frames[3])
    })

    it('is cached and its still is the last frame', () => {
      expect(sceneFrames(id)).toBe(frames)
      expect(stillFrame(id)).toEqual(frames.at(-1))
    })
  })
})
