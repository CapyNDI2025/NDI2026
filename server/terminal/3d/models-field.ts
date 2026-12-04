import type { Vec3 } from './math.ts'
import { cone, cylinder, prism, rotateMesh, scaleMesh, sphere, type Mesh } from './mesh.ts'
import { arc, at, ball, beads, block, crescent, lying } from './shapes.ts'

/** Les modèles du terrain : sorties, imprévus, nuit et fin de mission. Même repère que `models-camp.ts`. */

/** Rover de raid, long de gauche à droite : six roues, cabine vitrée, panneau, mât caméra et fouet radio. */
export function buildRover(): readonly Mesh[] {
  return roverParts().map((part) => scaleMesh(part, [1.2, 1.2, 1.2]))
}

function roverParts(): readonly Mesh[] {
  const wheels = [-0.85, 0, 0.85].flatMap((x) =>
    [-0.62, 0.62].map((z) => at(lying(0.3, 0.25, 'z', 'muted'), [x, -0.75, z])),
  )
  return [
    ...wheels,
    block([2.2, 0.45, 1.0], [0, -0.35, 0], 'sand'),
    block([0.8, 0.45, 0.9], [-0.55, 0.1, 0], 'sky'),
    block([1.0, 0.06, 1.0], [0.5, -0.08, 0], 'dune'),
    at(cylinder(0.05, 0.7, 5, 'muted'), [0.95, 0.25, -0.3]),
    block([0.3, 0.2, 0.2], [0.95, 0.65, -0.3], 'strong'),
    at(cylinder(0.025, 0.9, 4, 'muted'), [-0.2, 0.75, 0.35]),
  ]
}

const NECK_POINTS = 7

function neckPoint(i: number): Vec3 {
  return [0.15 - 0.03 * i, -0.65 + 0.2 * i, 0.15 - 0.04 * i]
}

/** Corps lové en anneaux sur le sol, puis dressé à la verticale derrière la tête. */
function snakePath(): readonly Vec3[] {
  const coil = Array.from({ length: 30 }, (_, i): Vec3 => {
    const t = i / 29
    const radius = 1.2 - 0.6 * t
    return [radius * Math.cos(t * 3.2 * Math.PI), -1.0 + 0.25 * t, radius * Math.sin(t * 3.2 * Math.PI)]
  })
  const neck = Array.from({ length: NECK_POINTS }, (_, i) => neckPoint(i))
  return [...coil, ...neck]
}

/** Cobra des sables lové, dressé, capuchon déployé : écailles rayées, yeux rouges et langue fourchue. */
export function buildSnake(): readonly Mesh[] {
  const path = snakePath()
  const [x, y, z] = neckPoint(NECK_POINTS - 1)
  return [
    at(scaleMesh(cylinder(1, 0.08, 14, 'sand'), [1.6, 1, 1.2]), [0, -1.2, 0]),
    ...beads(path, 0.22, 0.17, ['mint', 'mint', 'mint', 'sun']),
    at(scaleMesh(sphere(0.5, 6, 12, 'mint'), [1, 1.15, 0.3]), [x, y + 0.05, z + 0.05]),
    at(scaleMesh(sphere(0.3, 6, 10, 'sun'), [1, 1.2, 0.3]), [x, y + 0.05, z - 0.05]),
    at(scaleMesh(sphere(0.25, 6, 10, 'mint'), [1, 0.8, 1.4]), [x, y + 0.45, z - 0.25]),
    ball(0.07, [x - 0.13, y + 0.55, z - 0.45], 'alert'),
    ball(0.07, [x + 0.13, y + 0.55, z - 0.45], 'alert'),
    block([0.06, 0.04, 0.3], [x, y + 0.38, z - 0.7], 'alert'),
  ]
}

/** Nuage d'orage : gros cumulus gris, éclair jaune en zigzag et gouttes de pluie. */
export function buildStorm(): readonly Mesh[] {
  const cloud: readonly (readonly [number, Vec3])[] = [
    [0.6, [-0.7, 0.55, 0]],
    [0.75, [0, 0.75, 0.1]],
    [0.55, [0.75, 0.5, 0]],
    [0.45, [0.3, 0.3, -0.4]],
    [0.45, [-0.35, 0.3, -0.35]],
  ]
  const drops = [[-1.0, -0.45, -0.2], [-0.55, -0.85, 0.2], [0.6, -0.6, -0.3], [1.0, -0.2, 0.2], [-0.2, -1.05, -0.3]] as const
  return [
    ...cloud.map(([radius, center]) => ball(radius, center, 'muted')),
    at(prism([[0.1, 0.2], [0.45, 0.2], [0.15, -0.35], [0.4, -0.35], [-0.25, -1.2], [-0.05, -0.5], [-0.3, -0.5]], 0.15, 'sun'), [0, 0, -0.3]),
    ...drops.map((center) => block([0.07, 0.25, 0.07], center, 'sky')),
  ]
}

/** Rayon en pointe, posé sur la sphère puis orienté par sa latitude et sa longitude. */
function ray(lat: number, lon: number): Mesh {
  const spike = at(cone(0.2, 0.55, 6, 'dune'), [0, 1.08, 0])
  return at(rotateMesh(rotateMesh(spike, 'z', lat), 'y', lon), [-0.3, 0.05, 0])
}

/** Soleil de plomb à lunettes noires, rayons en pointe, et le thermomètre qui grimpe dans le rouge. */
export function buildSun(): readonly Mesh[] {
  const rays = [0, 1, 2, 3, 4, 5].flatMap((i) => [ray(1.1, (i * Math.PI) / 3), ray(2.1, (i * Math.PI) / 3 + Math.PI / 6)])
  return [
    at(sphere(0.85, 8, 14, 'sun'), [-0.3, 0.05, 0]),
    ...rays,
    ray(0, 0),
    block([0.38, 0.22, 0.1], [-0.52, 0.2, -0.8], 'muted'),
    block([0.38, 0.22, 0.1], [-0.08, 0.2, -0.8], 'muted'),
    block([0.9, 0.05, 0.06], [-0.3, 0.27, -0.83], 'muted'),
    at(cylinder(0.1, 1.7, 6, 'strong'), [1.4, -0.1, -0.2]),
    at(cylinder(0.11, 1.0, 6, 'alert'), [1.4, -0.45, -0.22]),
    ball(0.22, [1.4, -1.05, -0.2], 'alert'),
  ]
}

/** Nuit au bivouac : tente éclairée, croissant de lune et étoiles. */
export function buildMoonTent(): readonly Mesh[] {
  const stars = [[-0.2, 1.1, 0.5], [0.6, 0.95, 0.3], [1.25, 1.2, -0.2], [0.2, 0.6, 0.9]] as const
  return [
    at(scaleMesh(cylinder(1, 0.1, 14, 'sand'), [1.8, 1, 1.0]), [0, -1.15, 0]),
    at(prism([[-0.75, 0], [0.75, 0], [0, 1.0]], 1.3, 'dune'), [0.35, -1.1, 0]),
    at(prism([[-0.28, 0], [0.28, 0], [0, 0.6]], 0.06, 'sun'), [0.35, -1.1, -0.66]),
    at(crescent(0.6, 0.25, 'sun'), [-0.9, 0.65, 0.2]),
    ...stars.map((center) => ball(0.08, center, 'strong')),
  ]
}

/** Hélicoptère de secours : carlingue rouge, verrière, poutre de queue, rotors et patins. */
export function buildHelicopter(): readonly Mesh[] {
  const skids = [-0.5, 0.5].flatMap((z) => [
    at(lying(0.06, 1.9, 'x', 'muted'), [-0.25, -1.1, z]),
    block([0.07, 0.4, 0.07], [-0.75, -0.9, z], 'muted'),
    block([0.07, 0.4, 0.07], [0.2, -0.9, z], 'muted'),
  ])
  return [
    at(scaleMesh(sphere(0.75, 7, 12, 'alert'), [1.3, 0.85, 0.85]), [-0.25, -0.2, 0]),
    at(scaleMesh(sphere(0.55, 6, 10, 'sky'), [1, 0.8, 0.95]), [-0.75, -0.08, 0]),
    at(rotateMesh(cone(0.22, 1.5, 8, 'alert'), 'z', -Math.PI / 2), [1.05, -0.05, 0]),
    block([0.35, 0.55, 0.07], [1.7, 0.2, 0], 'alert'),
    block([0.07, 0.6, 0.07], [1.75, 0.15, -0.1], 'strong'),
    at(cylinder(0.07, 0.35, 6, 'muted'), [-0.25, 0.5, 0]),
    block([3.4, 0.05, 0.2], [-0.25, 0.7, 0], 'strong'),
    block([0.2, 0.05, 2.6], [-0.25, 0.7, 0], 'strong'),
    ...skids,
  ]
}

/** Deux ondes de chaque côté du feu, dans le plan tourné de `yaw` autour du mât. */
function waves(yaw: number): readonly Mesh[] {
  return [0, Math.PI].flatMap((side) =>
    [0.45, 0.8].map((radius) => at(rotateMesh(arc(radius, radius + 0.14, side - 0.6, side + 0.6, 0.1, 'sky'), 'y', yaw), [0, 1.05, 0])),
  )
}

/** Antenne radio : cabane au pied, mât rayé rouge et blanc qui s'affine, feu au sommet et ondes en croix. */
export function buildAntenna(): readonly Mesh[] {
  const sections = [0, 1, 2, 3, 4].map((i) =>
    at(cylinder(0.2 - i * 0.025, 0.42, 8, i % 2 === 0 ? 'alert' : 'strong'), [0, -0.9 + i * 0.42, 0]),
  )
  return [
    block([2.0, 0.12, 1.2], [0, -1.2, 0], 'muted'),
    block([0.8, 0.6, 0.7], [-0.7, -0.85, -0.1], 'sand'),
    block([0.9, 0.08, 0.8], [-0.7, -0.52, -0.1], 'dune'),
    ...sections,
    ball(0.16, [0, 1.05, 0], 'sun'),
    ...waves(0),
    ...waves(Math.PI / 2),
  ]
}
