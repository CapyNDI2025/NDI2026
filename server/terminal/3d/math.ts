/** Vecteur ou point de l'espace : x vers la droite, y vers le haut, z vers le fond de l'écran. */
export type Vec3 = readonly [number, number, number]

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

export function scale(v: Vec3, k: number): Vec3 {
  return [v[0] * k, v[1] * k, v[2] * k]
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

/** Vecteur unitaire de même direction ; le vecteur nul reste nul plutôt que de devenir `NaN`. */
export function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2])
  return length === 0 ? v : scale(v, 1 / length)
}

/** Rotation autour de l'axe vertical : `[1, 0, 0]` tourné d'un quart de tour donne `[0, 0, -1]`. */
export function rotateY(v: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [v[0] * cos + v[2] * sin, v[1], -v[0] * sin + v[2] * cos]
}

/** Rotation autour de l'axe horizontal : un angle positif bascule le haut de l'objet vers le spectateur. */
export function rotateX(v: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [v[0], v[1] * cos + v[2] * sin, -v[1] * sin + v[2] * cos]
}

/** Rotation dans le plan de l'écran : un angle positif tourne `[1, 0, 0]` vers le haut. */
export function rotateZ(v: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [v[0] * cos - v[1] * sin, v[0] * sin + v[1] * cos, v[2]]
}
