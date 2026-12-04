import { describe, expect, it } from 'vitest'
import { dot, sub, type Vec3 } from './math.ts'
import { box, cone, cyc, cylinder, normalOf, prism, rotateMesh, scaleMesh, sphere, translate, type Mesh } from './mesh.ts'

function centroid(mesh: Mesh): Vec3 {
  const points = mesh.triangles.flatMap(({ a, b, c }) => [a, b, c])
  const sum = points.reduce<Vec3>((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0])
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length]
}

/** Nombre de faces qui s'éloignent du centre du solide convexe (toutes, si le maillage est sain). */
function outwardCount(mesh: Mesh): number {
  const center = centroid(mesh)
  return mesh.triangles.filter((triangle) => dot(normalOf(triangle), sub(triangle.a, center)) >= 0).length
}

function expectOutward(mesh: Mesh): void {
  expect(outwardCount(mesh)).toBe(mesh.triangles.length)
}

describe('primitives', () => {
  it.each([
    ['box', box([2, 2, 2], 'sun'), 12],
    ['cylinder', cylinder(1, 2, 8, 'sun'), 32],
    ['cone', cone(1, 2, 8, 'sun'), 16],
    ['sphere', sphere(1, 6, 10, 'sun'), 10 * 2 + 4 * 10 * 2],
  ])('builds a %s with the right triangle count and outward faces', (_name, mesh, count) => {
    expect(mesh.triangles).toHaveLength(count)
    expectOutward(mesh)
  })

  it('keeps the requested tone and size', () => {
    const mesh = box([2, 4, 6], 'sky')
    const ys = mesh.triangles.flatMap(({ a }) => [a[1]])

    expect(mesh.tone).toBe('sky')
    expect(Math.max(...ys)).toBe(2)
    expect(Math.min(...ys)).toBe(-2)
  })
})

describe('prism', () => {
  const square = [[0, 0], [2, 0], [2, 2], [0, 2]] as const
  const ell = [[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]] as const

  it('extrudes a convex profile in z, caps plus sides', () => {
    const mesh = prism(square, 2, 'sand')
    const zs = new Set(mesh.triangles.flatMap(({ a, b, c }) => [a[2], b[2], c[2]]))

    expect(mesh.triangles).toHaveLength(2 * 2 + 4 * 2)
    expect([...zs].toSorted()).toEqual([-1, 1])
    expectOutward(mesh)
  })

  it('accepts a clockwise profile and a concave one', () => {
    const clockwise = prism(square.toReversed(), 2, 'sand')
    const concave = prism(ell, 1, 'sand')

    expect(clockwise.triangles).toHaveLength(12)
    expect(concave.triangles).toHaveLength(4 * 2 + 6 * 2)
    expectOutward(clockwise)
    const front = concave.triangles.filter(({ a, b, c }) => a[2] > 0 && b[2] > 0 && c[2] > 0)
    expect(front.every((t) => normalOf(t)[2] > 0)).toBe(true)
  })

  it('still produces triangles for a degenerate profile', () => {
    expect(prism([[0, 0], [1, 0], [2, 0], [3, 0]], 1, 'sand').triangles.length).toBeGreaterThan(0)
  })
})

describe('transforms', () => {
  it('translates every vertex', () => {
    const moved = translate(box([2, 2, 2], 'sun'), [5, 0, -1])

    expect(centroid(moved)).toEqual([5, 0, -1])
  })

  it('stretches along each axis', () => {
    const tall = scaleMesh(box([2, 2, 2], 'sun'), [1, 3, 1])

    expect(Math.max(...tall.triangles.map((t) => t.a[1]))).toBe(3)
    expectOutward(tall)
  })

  it('flips faces when a negative factor mirrors the mesh, to keep them outward', () => {
    const cones = scaleMesh(cone(1, 2, 8, 'sun'), [-1, 1, 1])
    const boxes = scaleMesh(box([2, 2, 2], 'sun'), [-1, -1, 1])

    expect(outwardCount(cones)).toBe(cones.triangles.length)
    expect(outwardCount(boxes)).toBe(boxes.triangles.length)
  })

  it.each(['x', 'y', 'z'] as const)('rotates around %s keeping faces outward', (axis) => {
    const rotated = rotateMesh(cylinder(1, 2, 8, 'sun'), axis, 0.9)

    expectOutward(rotated)
    expect(rotated.triangles[0]).not.toEqual(cylinder(1, 2, 8, 'sun').triangles[0])
  })

  it('rotates a vertical cylinder to lie along x', () => {
    const lying = rotateMesh(cylinder(1, 4, 8, 'sun'), 'z', Math.PI / 2)
    const xs = lying.triangles.map((t) => t.a[0])

    expect(Math.max(...xs)).toBeCloseTo(2, 9)
  })
})

describe('helpers', () => {
  it('reads a list cyclically past its end', () => {
    expect([0, 1, 2, 3, 4].map((i) => cyc(['a', 'b', 'c'], i))).toEqual(['a', 'b', 'c', 'a', 'b'])
  })

  it('orients the normal by the winding of the triangle', () => {
    const a: Vec3 = [0, 0, 0]
    const b: Vec3 = [1, 0, 0]
    const c: Vec3 = [0, 1, 0]

    expect(normalOf({ a, b, c })).toEqual([0, 0, 1])
    expect(normalOf({ a, b: c, c: b })).toEqual([0, 0, -1])
  })
})
