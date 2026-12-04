import { paint, type Tone } from '../ansi.ts'
import { cross, dot, normalize, rotateX, rotateY, sub, type Vec3 } from './math.ts'
import type { Mesh, Triangle } from './mesh.ts'

/** Une case de la grille : un caractère de la rampe et la teinte du maillage, ou du vide. */
export interface Cell {
  readonly char: string
  readonly tone: Tone | null
}

/** Rampe d'ombrage, du plus sombre au plus éclairé. */
export const RAMP = ' .:-=+*#%@'

/** Caméra fixe, l'objet tourne devant elle : recul, inclinaison vers le spectateur, grossissement. */
export interface Camera {
  readonly distance: number
  readonly tilt: number
  readonly zoom: number
}

export interface GridSize {
  readonly width: number
  readonly height: number
}

/** Lumière en haut à gauche, du côté du spectateur. */
const LIGHT = normalize([-0.5, 0.7, -0.6])
/** En deçà, un sommet est derrière l'œil : le triangle n'est pas dessiné. */
const NEAR = 0.1

interface Projected {
  readonly x: number
  readonly y: number
  readonly depth: number
}

type Corners = readonly [Projected, Projected, Projected]

/** Tampons de dessin : une case par caractère, plus la profondeur du point le plus proche. */
interface Canvas {
  readonly size: GridSize
  readonly chars: string[]
  readonly tones: (Tone | null)[]
  readonly depth: number[]
}

function shade(normal: Vec3): string {
  const intensity = Math.max(0, dot(normalize(normal), LIGHT))
  return RAMP.charAt(1 + Math.round(intensity * (RAMP.length - 2)))
}

/**
 * Perspective, puis passage en cases. Les cases étant deux fois plus hautes que larges, une unité
 * verticale prend deux fois moins de lignes que de colonnes : `width / 4` lignes pour `width / 2` colonnes.
 */
function project(v: Vec3, camera: Camera, { width, height }: GridSize): Projected {
  const depth = v[2] + camera.distance
  const x = (camera.zoom * v[0]) / depth
  const y = (camera.zoom * v[1]) / depth
  return { x: width / 2 + (x * width) / 2, y: height / 2 - (y * width) / 4, depth }
}

function edge(p: Projected, q: Projected, x: number, y: number): number {
  return (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x)
}

/** Remplit la case si son centre est dans le triangle et plus proche que ce qui y est déjà dessiné. */
function plot(canvas: Canvas, [p, q, r]: Corners, col: number, row: number, cell: Cell): void {
  const [x, y] = [col + 0.5, row + 0.5]
  const area = edge(p, q, r.x, r.y)
  if (Math.abs(area) < 1e-9) return
  const [u, v, w] = [edge(q, r, x, y) / area, edge(r, p, x, y) / area, edge(p, q, x, y) / area]
  if (u < 0 || v < 0 || w < 0) return
  const index = row * canvas.size.width + col
  const depth = u * p.depth + v * q.depth + w * r.depth
  if (depth >= (canvas.depth[index] ?? Infinity)) return
  canvas.depth[index] = depth
  canvas.chars[index] = cell.char
  canvas.tones[index] = cell.tone
}

function fill(canvas: Canvas, points: Corners, cell: Cell): void {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const [left, right] = [Math.max(0, Math.floor(Math.min(...xs))), Math.min(canvas.size.width - 1, Math.ceil(Math.max(...xs)))]
  const [top, bottom] = [Math.max(0, Math.floor(Math.min(...ys))), Math.min(canvas.size.height - 1, Math.ceil(Math.max(...ys)))]
  for (let row = top; row <= bottom; row += 1) {
    for (let col = left; col <= right; col += 1) plot(canvas, points, col, row, cell)
  }
}

/** Élimine les faces arrière (vues de l'œil, en espace caméra), ombre puis remplit le triangle. */
function drawTriangle(canvas: Canvas, triangle: Triangle, tone: Tone, camera: Camera): void {
  const { a, b, c } = triangle
  const normal = cross(sub(b, a), sub(c, a))
  if (dot(normal, sub(a, [0, 0, -camera.distance])) >= 0) return
  const points: Corners = [project(a, camera, canvas.size), project(b, camera, canvas.size), project(c, camera, canvas.size)]
  if (points.some((point) => point.depth < NEAR)) return
  fill(canvas, points, { char: shade(normal), tone })
}

function place(triangle: Triangle, angle: number, tilt: number): Triangle {
  const move = (v: Vec3): Vec3 => rotateX(rotateY(v, angle), tilt)
  return { a: move(triangle.a), b: move(triangle.b), c: move(triangle.c) }
}

/** Image d'une scène tournée de `angle` autour de la verticale : `height` lignes de `width` cases. */
export function renderGrid(meshes: readonly Mesh[], angle: number, camera: Camera, size: GridSize): readonly (readonly Cell[])[] {
  const count = size.width * size.height
  const canvas: Canvas = {
    size,
    chars: Array.from({ length: count }, () => ' '),
    tones: Array.from({ length: count }, () => null),
    depth: Array.from({ length: count }, () => Infinity),
  }
  for (const mesh of meshes) {
    for (const triangle of mesh.triangles) drawTriangle(canvas, place(triangle, angle, camera.tilt), mesh.tone, camera)
  }
  return Array.from({ length: size.height }, (_row, row) =>
    Array.from({ length: size.width }, (_col, col) => {
      const index = row * size.width + col
      return { char: canvas.chars[index] ?? ' ', tone: canvas.tones[index] ?? null }
    }),
  )
}

/** Une ligne de texte par rangée : chaque suite de même teinte est colorée d'un seul tenant, le fond reste brut. */
export function gridToLines(grid: readonly (readonly Cell[])[]): readonly string[] {
  return grid.map((row) => {
    const runs: { tone: Tone | null; text: string }[] = []
    for (const cell of row) {
      const last = runs.at(-1)
      if (last !== undefined && last.tone === cell.tone) last.text += cell.char
      else runs.push({ tone: cell.tone, text: cell.char })
    }
    return runs.map(({ tone, text }) => (tone === null ? text : paint(text, tone))).join('')
  })
}
