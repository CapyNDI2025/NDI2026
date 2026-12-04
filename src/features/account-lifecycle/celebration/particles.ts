/**
 * Pluie de paillettes et de confettis de l'activation : génération, physique et cycle de vie.
 * Tout découle d'une graine (PRNG mulberry32) : la même graine rejoue exactement la même pluie.
 */

export type ParticleShape = 'confetti' | 'glitter'

export interface Particle {
  readonly id: number
  readonly shape: ParticleShape
  /** Indice dans la palette fournie par l'appelant. */
  readonly color: number
  /** Largeur en pixels. */
  readonly size: number
  /** Position (px) depuis le point d'éclatement et vitesse (px/s) ; l'axe y pointe vers le bas. */
  readonly x: number
  readonly y: number
  readonly vx: number
  readonly vy: number
  /** Angle en degrés et rotation en degrés par seconde. */
  readonly angle: number
  readonly spin: number
  /** Âge et durée de vie, en millisecondes. */
  readonly age: number
  readonly life: number
}

export interface Burst {
  /** Vent commun à toute la pluie : accélération horizontale en px/s². */
  readonly wind: number
  readonly particles: readonly Particle[]
}

/** Durée de vie maximale d'un éclat : la pluie tient en 2,5 s. */
export const BURST_MS = 2500

const GRAVITY = 1100
/** Chute plafonnée (px/s) : les éclats planent au lieu de tomber comme des pierres. */
const TERMINAL_SPEED = 240
/** Freinage horizontal de l'air, par seconde. */
const DRAG = 1.6
/** Un pas dure de 1 ms (la pluie finit toujours) à 50 ms (un onglet en veille ne téléporte rien). */
const MIN_STEP_MS = 1
const MAX_STEP_MS = 50
/** Part finale de la vie consacrée au fondu. */
const FADE_SHARE = 0.3
const GLITTER_SHARE = 0.4
const DEG = Math.PI / 180

/** PRNG mulberry32 : suite reproductible de flottants dans [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hachage FNV-1a 32 bits : l'identifiant du compte devient une graine. */
export function hashSeed(text: string): number {
  return Array.from(text).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0
}

function spawn(random: () => number, id: number, colors: number): Particle {
  const shape: ParticleShape = random() < GLITTER_SHARE ? 'glitter' : 'confetti'
  const heading = (random() - 0.5) * 1.7
  const speed = 380 + random() * 420
  return {
    id,
    shape,
    color: Math.floor(random() * colors),
    size: (shape === 'glitter' ? 6 : 7) + random() * 7,
    x: 0,
    y: 0,
    vx: Math.sin(heading) * speed,
    vy: -Math.cos(heading) * speed,
    angle: random() * 360,
    spin: (random() - 0.5) * 720,
    age: 0,
    life: BURST_MS * (0.6 + random() * 0.4),
  }
}

/** `count` éclats jaillissent vers le haut en éventail ; `colors` est la taille de la palette. */
export function createBurst(seed: number, count: number, colors: number): Burst {
  const random = mulberry32(seed)
  const wind = (random() - 0.5) * 160
  return { wind, particles: Array.from({ length: count }, (_, id) => spawn(random, id, colors)) }
}

/** Un pas de physique : vent freiné sur x, gravité plafonnée sur y, rotation et vieillissement. */
export function stepParticle(particle: Particle, dtMs: number, wind: number): Particle {
  const dt = dtMs / 1000
  const vx = particle.vx + (wind - particle.vx * DRAG) * dt
  const vy = Math.min(particle.vy + GRAVITY * dt, TERMINAL_SPEED)
  return {
    ...particle,
    x: particle.x + vx * dt,
    y: particle.y + vy * dt,
    vx,
    vy,
    angle: particle.angle + particle.spin * dt,
    age: particle.age + dtMs,
  }
}

/** Avance toute la pluie du temps écoulé entre deux frames. */
export function stepBurst(burst: Burst, elapsedMs: number): Burst {
  const dtMs = Math.min(Math.max(elapsedMs, MIN_STEP_MS), MAX_STEP_MS)
  return { ...burst, particles: burst.particles.map((particle) => stepParticle(particle, dtMs, burst.wind)) }
}

/** La pluie est finie quand plus aucun éclat n'est en vie. */
export function isOver(burst: Burst): boolean {
  return burst.particles.every((particle) => particle.age >= particle.life)
}

/** Opacité : pleine, puis fondu en fin de vie, nulle ensuite ; les paillettes scintillent. */
export function opacityOf(particle: Particle): number {
  const fade = Math.min(1, Math.max(0, 1 - particle.age / particle.life) / FADE_SHARE)
  const twinkle = particle.shape === 'glitter' ? 0.65 + 0.35 * Math.sin(particle.age / 70 + particle.id) : 1
  return fade * twinkle
}

/** Transformation CSS : translation, rotation et, pour un confetti, le basculement d'une feuille qui tourne. */
export function transformOf(particle: Particle): string {
  const { x, y, angle } = particle
  const flip = particle.shape === 'confetti' ? Math.cos(angle * DEG * 2) : 1
  return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${angle.toFixed(1)}deg) scaleY(${flip.toFixed(2)})`
}
