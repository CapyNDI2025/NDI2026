import type { Tone } from '../ansi.ts'
import { add, cross, dot, rotateX, rotateY, rotateZ, sub, type Vec3 } from './math.ts'

/** Triangle orienté : vu de l'extérieur, `a → b → c` tourne dans le sens anti-horaire. */
export interface Triangle {
  readonly a: Vec3
  readonly b: Vec3
  readonly c: Vec3
}

/** Maillage d'une seule teinte : c'est son matériau. */
export interface Mesh {
  readonly triangles: readonly Triangle[]
  readonly tone: Tone
}

type Point2 = readonly [number, number]

function normalOf({ a, b, c }: Triangle): Vec3 {
  return cross(sub(b, a), sub(c, a))
}

/**
 * Triangle d'un solide convexe qui contient l'origine : chaque face doit s'en éloigner,
 * donc on inverse l'ordre si la normale pointe vers l'intérieur.
 */
function outward(a: Vec3, b: Vec3, c: Vec3): Triangle {
  return dot(normalOf({ a, b, c }), a) >= 0 ? { a, b, c } : { a, b: c, c: b }
}

/** Deux triangles pour le quadrilatère `a b c d` d'un solide convexe. */
function quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3): readonly Triangle[] {
  return [outward(a, b, c), outward(a, c, d)]
}

function ring(radius: number, y: number, segments: number): readonly Vec3[] {
  return Array.from({ length: segments }, (_, i) => {
    const theta = (2 * Math.PI * i) / segments
    return [radius * Math.cos(theta), y, radius * Math.sin(theta)] as const
  })
}

/** Relie chaque point d'un anneau au suivant (en bouclant) : `link(points, (p, q) => …)`. */
function around<T>(points: readonly Vec3[], link: (p: Vec3, q: Vec3, i: number) => readonly T[]): readonly T[] {
  return points.flatMap((p, i) => link(p, points[(i + 1) % points.length] ?? p, i))
}

function fan(center: Vec3, points: readonly Vec3[]): readonly Triangle[] {
  return around(points, (p, q) => [outward(center, p, q)])
}

export function box(size: Vec3, tone: Tone): Mesh {
  const [x, y, z] = [size[0] / 2, size[1] / 2, size[2] / 2]
  const corner = (sx: number, sy: number, sz: number): Vec3 => [sx * x, sy * y, sz * z]
  const faces: readonly (readonly [Vec3, Vec3, Vec3, Vec3])[] = [-1, 1].flatMap((s) => [
    [corner(s, -1, -1), corner(s, 1, -1), corner(s, 1, 1), corner(s, -1, 1)] as const,
    [corner(-1, s, -1), corner(1, s, -1), corner(1, s, 1), corner(-1, s, 1)] as const,
    [corner(-1, -1, s), corner(1, -1, s), corner(1, 1, s), corner(-1, 1, s)] as const,
  ])
  return { triangles: faces.flatMap(([a, b, c, d]) => quad(a, b, c, d)), tone }
}

/** Cylindre vertical : `segments` côtés, et un disque en éventail à chaque bout. */
export function cylinder(radius: number, height: number, segments: number, tone: Tone): Mesh {
  const bottom = ring(radius, -height / 2, segments)
  const top = ring(radius, height / 2, segments)
  const sides = around(bottom, (p, q, i) => quad(p, q, top[(i + 1) % segments] ?? q, top[i] ?? p))
  return {
    triangles: [...sides, ...fan([0, -height / 2, 0], bottom), ...fan([0, height / 2, 0], top)],
    tone,
  }
}

/** Cône vertical, pointe en haut. */
export function cone(radius: number, height: number, segments: number, tone: Tone): Mesh {
  const base = ring(radius, -height / 2, segments)
  return { triangles: [...fan([0, height / 2, 0], base), ...fan([0, -height / 2, 0], base)], tone }
}

/** Sphère à facettes : anneaux de latitude reliés par des quadrilatères, et un éventail à chaque pôle. */
export function sphere(radius: number, rings: number, segments: number, tone: Tone): Mesh {
  const latitudes = Array.from({ length: rings - 1 }, (_, k) => {
    const phi = (Math.PI * (k + 1)) / rings
    return ring(radius * Math.sin(phi), radius * Math.cos(phi), segments)
  })
  const bands = latitudes.slice(1).flatMap((lower, k) => {
    const upper = latitudes[k] ?? lower
    return around(upper, (p, q, i) => quad(p, q, lower[(i + 1) % segments] ?? q, lower[i] ?? p))
  })
  const first = latitudes[0] ?? []
  const last = latitudes.at(-1) ?? []
  return { triangles: [...fan([0, radius, 0], first), ...bands, ...fan([0, -radius, 0], last)], tone }
}

function signedArea(profile: readonly Point2[]): number {
  return profile.reduce((sum, [x, y], i) => {
    const [nx, ny] = profile[(i + 1) % profile.length] ?? [x, y]
    return sum + x * ny - nx * y
  }, 0)
}

function turn(p: Point2, q: Point2, r: Point2): number {
  return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
}

function inside(point: Point2, [p, q, r]: readonly [Point2, Point2, Point2]): boolean {
  return turn(p, q, point) > 0 && turn(q, r, point) > 0 && turn(r, p, point) > 0
}

/** Oreille en `i` : coin convexe dont le triangle ne contient aucun autre sommet. */
function isEar(polygon: readonly Point2[], i: number): boolean {
  const n = polygon.length
  const corner = [polygon[(i + n - 1) % n], polygon[i], polygon[(i + 1) % n]] as const
  const [p, q, r] = corner
  if (p === undefined || q === undefined || r === undefined || turn(p, q, r) <= 0) return false
  return polygon.every((point) => corner.includes(point) || !inside(point, [p, q, r]))
}

/** Découpe en oreilles d'un polygone anti-horaire, même concave : renvoie des triplets d'indices. */
function triangulate(profile: readonly Point2[]): readonly (readonly [number, number, number])[] {
  const indices = profile.map((_, i) => i)
  const result: (readonly [number, number, number])[] = []
  while (indices.length > 3) {
    const points = indices.map((i): Point2 => profile[i] ?? [0, 0])
    const ear = points.findIndex((_, i) => isEar(points, i))
    const at = ear === -1 ? 0 : ear
    const n = indices.length
    result.push([indices[(at + n - 1) % n] ?? 0, indices[at] ?? 0, indices[(at + 1) % n] ?? 0])
    indices.splice(at, 1)
  }
  result.push([indices[0] ?? 0, indices[1] ?? 0, indices[2] ?? 0])
  return result
}

/** Extrusion en z d'un profil 2D (x, y), concave ou non, sur l'épaisseur `depth` centrée sur l'origine. */
export function prism(profile: readonly Point2[], depth: number, tone: Tone): Mesh {
  const ccw = signedArea(profile) >= 0 ? profile : profile.toReversed()
  const front = ccw.map(([x, y]): Vec3 => [x, y, depth / 2])
  const back = ccw.map(([x, y]): Vec3 => [x, y, -depth / 2])
  const caps = triangulate(ccw).flatMap(([i, j, k]) => {
    const [fa, fb, fc, ba, bb, bc] = [front[i], front[j], front[k], back[i], back[j], back[k]]
    if (!fa || !fb || !fc || !ba || !bb || !bc) return []
    return [{ a: fa, b: fb, c: fc }, { a: ba, b: bc, c: bb }]
  })
  const sides = front.flatMap((p, i) => {
    const n = front.length
    const [q, bp, bq] = [front[(i + 1) % n] ?? p, back[i] ?? p, back[(i + 1) % n] ?? p]
    return [{ a: p, b: bp, c: bq }, { a: p, b: bq, c: q }]
  })
  return { triangles: [...caps, ...sides], tone }
}

function mapPoints(mesh: Mesh, move: (v: Vec3) => Vec3, mirrored = false): Mesh {
  return {
    tone: mesh.tone,
    triangles: mesh.triangles.map(({ a, b, c }) =>
      mirrored ? { a: move(a), b: move(c), c: move(b) } : { a: move(a), b: move(b), c: move(c) },
    ),
  }
}

export function translate(mesh: Mesh, offset: Vec3): Mesh {
  return mapPoints(mesh, (v) => add(v, offset))
}

/** Étirement par axe ; un nombre impair de facteurs négatifs retourne les faces pour les garder vers l'extérieur. */
export function scaleMesh(mesh: Mesh, k: Vec3): Mesh {
  return mapPoints(mesh, (v) => [v[0] * k[0], v[1] * k[1], v[2] * k[2]], k[0] * k[1] * k[2] < 0)
}

const ROTATIONS = { x: rotateX, y: rotateY, z: rotateZ } as const

/** Tourne un maillage autour d'un axe passant par l'origine (pour coucher une roue, incliner un panneau). */
export function rotateMesh(mesh: Mesh, axis: keyof typeof ROTATIONS, angle: number): Mesh {
  return mapPoints(mesh, (v) => ROTATIONS[axis](v, angle))
}
