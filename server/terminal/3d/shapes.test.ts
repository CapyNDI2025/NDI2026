import { describe, expect, it } from 'vitest'
import type { Vec3 } from './math.ts'
import { box, type Mesh } from './mesh.ts'
import { arc, at, ball, beads, block, crescent, lying, stripedMast } from './shapes.ts'

/** Plus petite et plus grande coordonnée d'un maillage sur un axe (0 : x, 1 : y, 2 : z). */
function extent(mesh: Mesh, axis: 0 | 1 | 2): readonly [number, number] {
  const values = mesh.triangles.flatMap(({ a, b, c }) => [a[axis], b[axis], c[axis]])
  return [Math.min(...values), Math.max(...values)]
}

/** Centre de la boîte englobante. */
function center(mesh: Mesh): Vec3 {
  const middle = (axis: 0 | 1 | 2): number => {
    const [low, high] = extent(mesh, axis)
    return (low + high) / 2
  }
  return [middle(0), middle(1), middle(2)]
}

/** Compare valeur par valeur, à 1e-9 près. */
function near(expected: readonly number[]): readonly unknown[] {
  return expected.map((value) => expect.closeTo(value, 9))
}

describe('placement', () => {
  it('moves a piece or a box to its offset', () => {
    expect(center(at(box([1, 1, 1], 'sun'), [2, -1, 0.5]))).toEqual(near([2, -1, 0.5]))
    expect(center(block([2, 1, 1], [0, 3, 0], 'sky'))).toEqual(near([0, 3, 0]))
    expect(center(ball(0.5, [1, 1, 1], 'mint'))).toEqual(near([1, 1, 1]))
  })

  it('lays a cylinder along x or along z', () => {
    expect(extent(lying(0.5, 4, 'x', 'muted'), 0)).toEqual(near([-2, 2]))
    expect(extent(lying(0.5, 4, 'z', 'muted'), 2)).toEqual(near([-2, 2]))
  })
})

describe('profiles', () => {
  it('builds an arc between its two radii, extruded on its depth', () => {
    const wave = arc(1, 1.5, 0, Math.PI / 2, 0.2, 'sky')

    expect(extent(wave, 2)).toEqual(near([-0.1, 0.1]))
    expect(extent(wave, 0)).toEqual(near([0, 1.5]))
    expect(wave.triangles.every(({ a }) => Math.hypot(a[0], a[1]) >= 1 - 1e-9)).toBe(true)
  })

  it('builds a crescent open to the right, inside its disc', () => {
    const moon = crescent(1, 0.3, 'sun')
    const [left, right] = extent(moon, 0)

    expect(left).toBeCloseTo(-1, 9)
    expect(right).toBeLessThan(1)
    expect(moon.triangles.every(({ a }) => Math.hypot(a[0], a[1]) <= 1 + 1e-9)).toBe(true)
  })
})

describe('chains', () => {
  it('threads beads along a path, from one radius to the other, cycling the tones', () => {
    const path: readonly Vec3[] = [[0, 0, 0], [1, 0, 0], [2, 0, 0]]
    const chain = beads(path, 0.3, 0.1, ['mint', 'sun'])

    expect(chain.map((bead) => bead.tone)).toEqual(['mint', 'sun', 'mint'])
    expect(chain.map((bead) => extent(bead, 1)[1])).toEqual(near([0.3, 0.2, 0.1]))
    expect(beads([[0, 0, 0]], 0.4, 0.1, ['sky']).map((bead) => extent(bead, 1)[1])).toEqual(near([0.4]))
  })

  it('stacks a striped mast that narrows section after section', () => {
    const mast = stripedMast(3, 0.5, 0.1, 0.4, 8, -1)

    expect(mast.map((section) => section.tone)).toEqual(['alert', 'strong', 'alert'])
    expect(mast.map((section) => center(section)[1])).toEqual(near([-1, -0.6, -0.2]))
    expect(mast.map((section) => extent(section, 0)[1])).toEqual(near([0.5, 0.4, 0.3]))
  })
})
