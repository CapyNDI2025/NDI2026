import { describe, expect, it } from 'vitest'
import { add, cross, dot, normalize, rotateX, rotateY, rotateZ, scale, sub, type Vec3 } from './math.ts'

/** Compare composante par composante, à 1e-9 près. */
function near(expected: Vec3): readonly unknown[] {
  return expected.map((value) => expect.closeTo(value, 9))
}

describe('vector algebra', () => {
  it('adds, subtracts and scales component by component', () => {
    expect(add([1, 2, 3], [4, 5, 6])).toEqual([5, 7, 9])
    expect(sub([4, 5, 6], [1, 2, 3])).toEqual([3, 3, 3])
    expect(scale([1, -2, 3], 2)).toEqual([2, -4, 6])
  })

  it('computes dot and cross products', () => {
    expect(dot([1, 2, 3], [4, -5, 6])).toBe(12)
    expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1])
    expect(cross([0, 1, 0], [1, 0, 0])).toEqual([0, 0, -1])
  })

  it('normalizes to unit length and keeps the zero vector at zero', () => {
    expect(normalize([3, 0, 4])).toEqual(near([0.6, 0, 0.8]))
    expect(normalize([0, 0, 0])).toEqual([0, 0, 0])
  })
})

describe('rotations', () => {
  const quarter = Math.PI / 2

  it('turns around the vertical axis', () => {
    expect(rotateY([1, 0, 0], quarter)).toEqual(near([0, 0, -1]))
    expect(rotateY([0, 2, 0], 1)).toEqual(near([0, 2, 0]))
  })

  it('tips the top towards the viewer around the horizontal axis', () => {
    expect(rotateX([0, 1, 0], quarter)).toEqual(near([0, 0, -1]))
    expect(rotateX([1, 0, 0], 1)).toEqual(near([1, 0, 0]))
  })

  it('turns in the screen plane', () => {
    expect(rotateZ([1, 0, 0], quarter)).toEqual(near([0, 1, 0]))
    expect(rotateZ([0, 0, 3], 1)).toEqual(near([0, 0, 3]))
  })

  it('is undone by the opposite angle', () => {
    expect(rotateY(rotateY([1, 2, 3], 0.7), -0.7)).toEqual(near([1, 2, 3]))
  })
})
