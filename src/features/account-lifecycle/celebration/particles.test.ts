import { describe, expect, it } from 'vitest'
import { BURST_MS, createBurst, hashSeed, isOver, mulberry32, opacityOf, stepBurst, stepParticle, transformOf } from './particles.ts'
import type { Burst, Particle } from './particles.ts'

const COLORS = 5
const burst = createBurst(42, 60, COLORS)

function particle(overrides: Partial<Particle> = {}): Particle {
  return { id: 0, shape: 'confetti', color: 0, size: 10, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, age: 0, life: 2000, ...overrides }
}

function draws(random: () => number, count: number): number[] {
  return Array.from({ length: count }, () => random())
}

describe('mulberry32', () => {
  it('matches the reference implementation', () => {
    expect(draws(mulberry32(1), 3)).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522])
  })

  it('replays the same sequence for a seed, within [0, 1), and another one for another seed', () => {
    const sequence = draws(mulberry32(7), 50)

    expect(draws(mulberry32(7), 50)).toEqual(sequence)
    expect(sequence.every((value) => value >= 0 && value < 1)).toBe(true)
    expect(new Set(sequence).size).toBe(50)
    expect(draws(mulberry32(8), 50)).not.toEqual(sequence)
  })
})

describe('hashSeed', () => {
  it('turns an account id into a stable unsigned 32-bit seed', () => {
    const seed = hashSeed('demo-member')

    expect(hashSeed('demo-member')).toBe(seed)
    expect(hashSeed('demo-pending')).not.toBe(seed)
    expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true)
    expect(hashSeed('')).toBe(2166136261)
  })
})

describe('createBurst', () => {
  it('is reproducible for a seed and differs between seeds', () => {
    expect(createBurst(42, 60, COLORS)).toEqual(burst)
    expect(createBurst(43, 60, COLORS)).not.toEqual(burst)
  })

  it('launches every particle upward from the origin, with a palette color and a life within the burst', () => {
    const { particles } = burst

    expect(particles).toHaveLength(60)
    expect(new Set(particles.map((p) => p.id)).size).toBe(60)
    expect(particles.every((p) => p.x === 0 && p.y === 0 && p.vy < 0 && p.age === 0)).toBe(true)
    expect(particles.every((p) => p.life >= 0.6 * BURST_MS && p.life <= BURST_MS)).toBe(true)
    expect(particles.every((p) => Number.isInteger(p.color) && p.color >= 0 && p.color < COLORS)).toBe(true)
    expect(new Set(particles.map((p) => p.shape))).toEqual(new Set(['glitter', 'confetti']))
  })
})

describe('stepParticle', () => {
  it('applies gravity, wind with drag, rotation and ageing', () => {
    const next = stepParticle(particle({ vx: 100, vy: -500, spin: 90 }), 100, 50)

    expect(next.vy).toBeCloseTo(-390)
    expect(next.vx).toBeCloseTo(89)
    expect(next.x).toBeCloseTo(8.9)
    expect(next.y).toBeCloseTo(-39)
    expect(next.angle).toBeCloseTo(9)
    expect(next.age).toBe(100)
  })

  it('caps the falling speed so that the confetti float down', () => {
    expect(stepParticle(particle({ vy: 230 }), 50, 0).vy).toBe(240)
  })
})

describe('stepBurst', () => {
  it.each([
    [16, 16],
    [0, 1],
    [-5, 1],
    [400, 50],
  ])('turns %d ms elapsed between frames into a %d ms step', (elapsed, step) => {
    expect(stepBurst(burst, elapsed).particles.every((p) => p.age === step)).toBe(true)
  })

  it('keeps the wind and ends once every particle has lived its life', () => {
    let current: Burst = burst
    let frames = 0
    while (frames < 100 && !isOver(current)) {
      current = stepBurst(current, 50)
      frames += 1
    }

    expect(isOver(burst)).toBe(false)
    expect(isOver(current)).toBe(true)
    expect(frames).toBeLessThanOrEqual(BURST_MS / 50)
    expect(current.wind).toBe(burst.wind)
  })
})

describe('opacityOf', () => {
  it.each([
    [0, 1],
    [1400, 1],
    [1700, 0.5],
    [2000, 0],
    [2600, 0],
  ])('shows a confetti aged %d ms at an opacity of %d', (age, opacity) => {
    expect(opacityOf(particle({ age }))).toBeCloseTo(opacity)
  })

  it('makes the glitter twinkle', () => {
    const values = [0, 100, 200, 300].map((age) => opacityOf(particle({ shape: 'glitter', age })))

    expect(values.every((value) => value >= 0.3 && value <= 1)).toBe(true)
    expect(new Set(values).size).toBe(4)
  })
})

describe('transformOf', () => {
  it('moves, rotates and flips a confetti like a spinning sheet', () => {
    expect(transformOf(particle({ x: 12.34, y: -6, angle: 45 }))).toBe('translate3d(12.3px, -6.0px, 0) rotate(45.0deg) scaleY(0.00)')
  })

  it('never flips the glitter', () => {
    expect(transformOf(particle({ shape: 'glitter', angle: 45 }))).toBe('translate3d(0.0px, 0.0px, 0) rotate(45.0deg) scaleY(1.00)')
  })
})
