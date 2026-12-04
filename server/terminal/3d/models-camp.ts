import type { Tone } from '../ansi.ts'
import { box, cone, cylinder, prism, rotateMesh, scaleMesh, sphere, type Mesh } from './mesh.ts'
import { arc, at, ball, block, lying } from './shapes.ts'

/** Les modèles de la vie au camp. Repère : y vers le haut, la face avant tournée vers -z (vers le spectateur). */

/** Dune basse et large, en sable : le sol de la scène du robot. */
function dune(): Mesh {
  return at(scaleMesh(sphere(1, 6, 14, 'sand'), [1.7, 0.3, 0.9]), [0, -1.35, 0])
}

/** Bras penché de `angle` (sens horaire) autour de son milieu `center`. */
function arm(angle: number, center: readonly [number, number]): Mesh {
  return at(rotateMesh(box([0.22, 0.65, 0.22], 'mint'), 'z', -angle), [center[0], center[1], 0])
}

/** QrX16, le robot de Léa, sur une dune : il salue du bras droit, deux grands yeux, antenne et chenilles. */
export function buildRobot(): readonly Mesh[] {
  return [
    dune(),
    block([0.4, 0.3, 0.8], [-0.38, -0.88, 0], 'muted'),
    block([0.4, 0.3, 0.8], [0.38, -0.88, 0], 'muted'),
    block([1.0, 0.75, 0.65], [0, -0.35, 0], 'mint'),
    block([0.5, 0.3, 0.06], [0, -0.35, -0.35], 'sky'),
    arm(0.35, [-0.7, -0.3]),
    arm(-0.57, [0.78, 0.25]),
    at(cylinder(0.12, 0.15, 8, 'muted'), [0, 0.08, 0]),
    block([1.3, 0.65, 0.75], [0, 0.47, 0], 'mint'),
    block([0.3, 0.28, 0.06], [-0.3, 0.5, -0.4], 'sun'),
    block([0.3, 0.28, 0.06], [0.3, 0.5, -0.4], 'sun'),
    at(cylinder(0.05, 0.35, 6, 'muted'), [0.35, 0.97, 0]),
    ball(0.13, [0.35, 1.18, 0], 'alert'),
  ]
}

function tent(size: readonly [number, number, number], offset: readonly [number, number, number], tone: Tone): readonly Mesh[] {
  const [width, height, length] = size
  const shape = prism([[-width / 2, 0], [width / 2, 0], [0, height]], length, tone)
  const door = prism([[-width / 5, 0], [width / 5, 0], [0, height * 0.6]], 0.05, 'muted')
  return [at(shape, offset), at(door, [offset[0], offset[1], offset[2] - length / 2 - 0.03])]
}

/** Camp de base : deux tentes, un feu de camp, le mât radio avec sa lampe et son fanion, sur le sable. */
export function buildCamp(): readonly Mesh[] {
  return [
    at(scaleMesh(cylinder(1, 0.1, 16, 'sand'), [1.85, 1, 1.05]), [0, -1.05, 0]),
    ...tent([1.3, 1.1, 1.3], [-0.7, -1.0, 0.15], 'dune'),
    ...tent([0.9, 0.75, 1.0], [0.45, -1.0, 0.45], 'mint'),
    at(cone(0.2, 0.35, 7, 'sun'), [0.05, -0.82, -0.7]),
    at(cylinder(0.07, 2.2, 6, 'muted'), [1.2, 0.1, 0.1]),
    block([0.45, 0.3, 0.04], [0.98, 1.0, 0.1], 'sky'),
    ball(0.13, [1.2, 1.25, 0.1], 'alert'),
  ]
}

/** Casque d'explorateur : bord large, ruban, calotte et lampe frontale. */
export function buildHelmet(): readonly Mesh[] {
  return [
    at(cylinder(1.65, 0.12, 16, 'sand'), [0, -0.55, 0]),
    at(cylinder(0.95, 0.3, 14, 'dune'), [0, -0.35, 0]),
    at(scaleMesh(sphere(0.95, 8, 14, 'sand'), [1, 0.85, 1]), [0, -0.2, 0]),
    at(lying(0.17, 0.25, 'z', 'sun'), [0, -0.3, -1.0]),
    block([0.3, 0.3, 0.12], [0, -0.3, -0.9], 'muted'),
  ]
}

/** Pièce de la coupole, inclinée vers le spectateur puis hissée en haut du mât. */
function aim(piece: Mesh): Mesh {
  return at(rotateMesh(piece, 'x', 0.6), [0, 0.2, 0])
}

/** Antenne parabolique du QG : socle, mât, coupole ouverte vers le ciel et sa source au foyer. */
export function buildDish(): readonly Mesh[] {
  return [
    block([1.3, 0.3, 1.3], [0, -1.15, 0], 'muted'),
    block([0.5, 0.3, 0.45], [0.5, -0.85, -0.35], 'dune'),
    at(cylinder(0.15, 1.0, 8, 'muted'), [0, -0.5, 0]),
    aim(rotateMesh(cone(1.25, 0.45, 13, 'strong'), 'x', Math.PI)),
    aim(at(cylinder(0.04, 0.8, 5, 'muted'), [0, 0.62, 0])),
    aim(ball(0.15, [0, 1.05, 0], 'sun')),
  ]
}

/** Gourde d'expédition : flasque ronde, couture, goulot, bouchon et sangle. */
export function buildFlask(): readonly Mesh[] {
  const body = rotateMesh(lying(1.05, 0.75, 'z', 'sky'), 'y', 0.26)
  const seam = rotateMesh(lying(1.1, 0.3, 'z', 'muted'), 'y', 0.26)
  return [
    at(body, [0, -0.2, 0]),
    at(seam, [0, -0.2, 0]),
    at(cylinder(0.25, 0.35, 8, 'muted'), [0, 0.95, 0]),
    at(cylinder(0.3, 0.2, 8, 'alert'), [0, 1.2, 0]),
    at(rotateMesh(arc(1.22, 1.34, 0.25, Math.PI - 0.25, 0.12, 'dune'), 'y', 0.26), [0, -0.2, 0]),
  ]
}

/** Pièce du panneau solaire, inclinée vers le spectateur sur son pied. */
function panel(piece: Mesh): Mesh {
  return at(rotateMesh(piece, 'x', 0.75), [-0.7, -0.45, 0])
}

/** Pale d'éolienne tournée de `angle` autour du moyeu. */
function blade(angle: number): Mesh {
  return at(rotateMesh(block([0.18, 0.8, 0.05], [0, 0.45, 0], 'strong'), 'z', angle), [0.85, 0.5, -0.3])
}

/** Énergie du camp : panneau solaire tourné vers le ciel, éolienne à trois pales. */
export function buildSolar(): readonly Mesh[] {
  return [
    block([2.9, 0.1, 1.2], [0, -1.2, 0], 'sand'),
    at(cylinder(0.07, 0.7, 6, 'muted'), [-0.7, -0.85, 0]),
    panel(box([1.5, 0.08, 1.05], 'sky')),
    panel(block([1.6, 0.05, 1.15], [0, -0.06, 0], 'muted')),
    at(cylinder(0.07, 1.7, 6, 'muted'), [0.85, -0.35, 0]),
    block([0.25, 0.25, 0.5], [0.85, 0.5, 0], 'strong'),
    blade(0),
    blade((2 * Math.PI) / 3),
    blade((4 * Math.PI) / 3),
  ]
}

/** Sac à dos d'expédition : poche, rabat, duvet roulé dessus, gourde sur le côté, bretelles au dos. */
export function buildBackpack(): readonly Mesh[] {
  return [
    block([1.3, 1.7, 0.75], [0, -0.3, 0], 'dune'),
    block([1.36, 0.45, 0.82], [0, 0.45, -0.02], 'alert'),
    block([0.9, 0.65, 0.3], [0, -0.55, -0.48], 'sand'),
    at(lying(0.3, 1.5, 'x', 'mint'), [0, 0.95, 0]),
    at(cylinder(0.2, 0.6, 8, 'sky'), [0.8, -0.6, 0]),
    block([0.12, 0.3, 0.06], [-0.3, 0.45, -0.44], 'muted'),
    block([0.12, 0.3, 0.06], [0.3, 0.45, -0.44], 'muted'),
    block([0.18, 1.4, 0.12], [-0.35, -0.25, 0.43], 'muted'),
    block([0.18, 1.4, 0.12], [0.35, -0.25, 0.43], 'muted'),
  ]
}

/** Balise de sortie : tour rayée rouge et blanc, lanterne, toit, porte et bras d'antenne, sur un rocher. */
export function buildBeacon(): readonly Mesh[] {
  const stripes = [0, 1, 2, 3].map((i) =>
    at(cylinder(0.55 - i * 0.06, 0.38, 10, i % 2 === 0 ? 'alert' : 'strong'), [0, -0.85 + i * 0.38, 0]),
  )
  return [
    at(scaleMesh(sphere(1, 5, 9, 'muted'), [1.3, 0.3, 1.1]), [0, -1.1, 0]),
    ...stripes,
    block([0.25, 0.35, 0.1], [0, -0.85, -0.55], 'muted'),
    at(cylinder(0.3, 0.35, 10, 'sun'), [0, 0.8, 0]),
    at(cone(0.45, 0.4, 10, 'alert'), [0, 1.17, 0]),
    block([0.6, 0.06, 0.06], [0.55, 0.5, 0], 'muted'),
    ball(0.1, [0.85, 0.5, 0], 'mint'),
  ]
}
