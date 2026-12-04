import { describe, expect, it } from 'vitest'
import { stripVTControlCharacters } from 'node:util'
import { visibleWidth } from '../ansi.ts'
import { box, sphere, translate } from './mesh.ts'
import { gridToLines, RAMP, renderGrid, type Camera, type Cell } from './raster.ts'

const CAMERA: Camera = { distance: 6, tilt: 0.3, zoom: 3 }
const ESC = String.fromCharCode(27, 91)
const SIZE = { width: 36, height: 12 }

/** Le cube de référence, vu sous un angle qui montre trois faces. */
function cubeGrid(): readonly (readonly Cell[])[] {
  return renderGrid([box([2, 2, 2], 'sun')], 0.5, CAMERA, SIZE)
}

function filled(grid: readonly (readonly Cell[])[]): number {
  return grid.flat().filter((cell) => cell.char !== ' ').length
}

describe('renderGrid', () => {
  it('returns a grid of the requested size', () => {
    const grid = cubeGrid()

    expect(grid).toHaveLength(12)
    expect(grid.every((row) => row.length === 36)).toBe(true)
  })

  it('leaves an empty scene blank', () => {
    const grid = renderGrid([], 0, CAMERA, SIZE)

    expect(filled(grid)).toBe(0)
    expect(grid.flat().every((cell) => cell.tone === null)).toBe(true)
  })

  it('shades a box with ramp characters and its tone', () => {
    const drawn = cubeGrid().flat().filter((cell) => cell.char !== ' ')

    expect(drawn.length).toBeGreaterThan(36 * 12 * 0.1)
    expect(drawn.every((cell) => cell.tone === 'sun' && RAMP.includes(cell.char))).toBe(true)
  })

  it('shows different pictures at different angles', () => {
    const cube = [box([3, 1, 1], 'sun')]

    expect(renderGrid(cube, 0, CAMERA, SIZE)).not.toEqual(renderGrid(cube, 1.2, CAMERA, SIZE))
  })

  it('draws an object in front over the one behind it', () => {
    const wall = box([4, 4, 0.2], 'sky')
    const ball = translate(sphere(0.6, 6, 10, 'alert'), [0, 0, -1.5])
    const tones = renderGrid([wall, ball], 0, { ...CAMERA, tilt: 0 }, SIZE).flat().map((cell) => cell.tone)

    expect(tones).toContain('alert')
    expect(tones).toContain('sky')
    const behind = renderGrid([wall, translate(ball, [0, 0, 3])], 0, { ...CAMERA, tilt: 0 }, SIZE).flat()
    expect(behind.filter((cell) => cell.tone === 'alert').length).toBeLessThan(
      tones.filter((tone) => tone === 'alert').length,
    )
  })

  it('skips triangles behind the eye and clips what leaves the grid', () => {
    const behindEye = translate(box([1, 1, 1], 'sun'), [0, 0, -10])
    const huge = box([40, 40, 40], 'sun')

    expect(filled(renderGrid([behindEye], 0, CAMERA, SIZE))).toBe(0)
    expect(renderGrid([huge], 0, { ...CAMERA, distance: 80 }, SIZE)).toHaveLength(12)
  })

  it('ignores edge-on triangles of zero area', () => {
    const flat = { triangles: [{ a: [0, 0, 0], b: [1, 0, 0], c: [2, 0, 0] }], tone: 'sun' } as const

    expect(filled(renderGrid([flat], 0, CAMERA, SIZE))).toBe(0)
  })
})

describe('gridToLines', () => {
  it('paints each run once and keeps blank rows free of escape codes', () => {
    const grid = cubeGrid()
    const lines = gridToLines(grid)

    expect(lines).toHaveLength(12)
    expect(lines.every((line) => visibleWidth(line) === 36)).toBe(true)
    const plain = gridToLines(renderGrid([], 0, CAMERA, SIZE))
    expect(plain.every((line) => line === ' '.repeat(36))).toBe(true)
    expect(lines.some((line) => line.includes(ESC))).toBe(true)
  })

  it('merges neighbours of the same tone and splits on a tone change', () => {
    const sun: Cell = { char: '#', tone: 'sun' }
    const sky: Cell = { char: '.', tone: 'sky' }
    const gap: Cell = { char: ' ', tone: null }
    const [line] = gridToLines([[sun, sun, sky, gap]])

    expect(visibleWidth(line ?? '')).toBe(4)
    expect(stripVTControlCharacters(line ?? '')).toBe('##. ')
    expect(line?.split(ESC)).toHaveLength(5)
    expect(line?.endsWith(' ')).toBe(true)
  })
})
