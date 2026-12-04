import type { Tone } from '../ansi.ts'
import type { Vec3 } from './math.ts'
import { box, cyc, cylinder, prism, rotateMesh, sphere, translate, type Mesh, type Point2 } from './mesh.ts'

/** Raccourci de composition : la pièce `mesh` posée en `offset`. */
export function at(mesh: Mesh, offset: Vec3): Mesh {
  return translate(mesh, offset)
}

/** Boîte posée en `offset`, la forme la plus courante des modèles. */
export function block(size: Vec3, offset: Vec3, tone: Tone): Mesh {
  return translate(box(size, tone), offset)
}

/** Cylindre couché, son axe le long de x (`'x'`) ou de z (`'z'`), comme une roue ou un rouleau. */
export function lying(radius: number, length: number, axis: 'x' | 'z', tone: Tone): Mesh {
  const upright = cylinder(radius, length, 10, tone)
  return axis === 'x' ? rotateMesh(upright, 'z', Math.PI / 2) : rotateMesh(upright, 'x', Math.PI / 2)
}

/** Boule à facettes posée en `offset`. */
export function ball(radius: number, offset: Vec3, tone: Tone): Mesh {
  return translate(sphere(radius, 6, 10, tone), offset)
}

function arcPoints(radius: number, from: number, to: number, steps: number): readonly Point2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const theta = from + ((to - from) * i) / steps
    return [radius * Math.cos(theta), radius * Math.sin(theta)] as const
  })
}

/** Portion d'anneau dans le plan (x, y), entre les angles `from` et `to` : une onde radio, un arceau. */
export function arc(inner: number, outer: number, from: number, to: number, depth: number, tone: Tone): Mesh {
  const steps = 8
  return prism([...arcPoints(outer, from, to, steps), ...arcPoints(inner, to, from, steps)], depth, tone)
}

/**
 * Croissant de lune dans le plan (x, y), ouvert à droite : le disque de rayon `radius` privé d'un disque
 * de rayon 0,85 décalé de 0,5 (en proportion), entre leurs deux points d'intersection.
 */
export function crescent(radius: number, depth: number, tone: Tone): Mesh {
  const [shift, hole] = [0.5 * radius, 0.85 * radius]
  const alpha = Math.acos((radius ** 2 + shift ** 2 - hole ** 2) / (2 * radius * shift))
  const beta = Math.atan2(radius * Math.sin(alpha), radius * Math.cos(alpha) - shift)
  const outer = arcPoints(radius, alpha, 2 * Math.PI - alpha, 12)
  const inner = arcPoints(hole, 2 * Math.PI - beta, beta, 8).map(([x, y]): Point2 => [x + shift, y])
  return prism([...outer, ...inner.slice(1, -1)], depth, tone)
}

/** Chapelet de boules le long d'un chemin, du rayon `from` au rayon `to` : un corps de serpent, un câble. */
export function beads(path: readonly Vec3[], from: number, to: number, tones: readonly Tone[]): readonly Mesh[] {
  return path.map((point, i) => {
    const radius = from + ((to - from) * i) / Math.max(1, path.length - 1)
    return ball(radius, point, cyc(tones, i))
  })
}

/**
 * Tour ou mât rayé rouge et blanc : `count` tronçons de hauteur `height` empilés à partir de `baseY`,
 * chacun plus fin que le précédent de `taper`.
 */
export function stripedMast(count: number, radius: number, taper: number, height: number, segments: number, baseY: number): readonly Mesh[] {
  return Array.from({ length: count }, (_, i) =>
    at(cylinder(radius - i * taper, height, segments, i % 2 === 0 ? 'alert' : 'strong'), [0, baseY + i * height, 0]),
  )
}
