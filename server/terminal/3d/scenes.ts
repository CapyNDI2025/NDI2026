import { buildBackpack, buildBeacon, buildCamp, buildDish, buildFlask, buildHelmet, buildRobot, buildSolar } from './models-camp.ts'
import { buildAntenna, buildHelicopter, buildMoonTent, buildRover, buildSnake, buildStorm, buildSun } from './models-field.ts'
import type { Mesh } from './mesh.ts'
import { gridToLines, renderGrid, type Camera } from './raster.ts'

/** Les scènes du terminal : une par écran ou situation de jeu, toutes modélisées pour ce projet. */
export type SceneId =
  | 'robot'
  | 'camp'
  | 'helmet'
  | 'dish'
  | 'flask'
  | 'solar'
  | 'backpack'
  | 'beacon'
  | 'rover'
  | 'snake'
  | 'storm'
  | 'sun'
  | 'moon-tent'
  | 'helicopter'
  | 'antenna'

/** Un tour complet en 12 images de 125 ms : 1,5 s d'animation. */
export const FRAME_COUNT = 12
export const SCENE_WIDTH = 36
export const SCENE_HEIGHT = 12

interface Scene {
  readonly build: () => readonly Mesh[]
  readonly camera: Camera
}

const CAMERA: Camera = { distance: 6, tilt: 0.3, zoom: 3 }
/** Un peu plus plongeante, pour les scènes posées à plat (camp, véhicules). */
const TILTED: Camera = { ...CAMERA, tilt: 0.35 }

const SCENES: Readonly<Record<SceneId, Scene>> = {
  robot: { build: buildRobot, camera: CAMERA },
  camp: { build: buildCamp, camera: TILTED },
  helmet: { build: buildHelmet, camera: { ...CAMERA, tilt: 0.4 } },
  dish: { build: buildDish, camera: CAMERA },
  flask: { build: buildFlask, camera: CAMERA },
  solar: { build: buildSolar, camera: CAMERA },
  backpack: { build: buildBackpack, camera: CAMERA },
  beacon: { build: buildBeacon, camera: CAMERA },
  rover: { build: buildRover, camera: TILTED },
  snake: { build: buildSnake, camera: CAMERA },
  storm: { build: buildStorm, camera: CAMERA },
  sun: { build: buildSun, camera: CAMERA },
  'moon-tent': { build: buildMoonTent, camera: CAMERA },
  helicopter: { build: buildHelicopter, camera: TILTED },
  antenna: { build: buildAntenna, camera: CAMERA },
}

export const SCENE_IDS = Object.keys(SCENES) as readonly SceneId[]

const cache = new Map<SceneId, readonly (readonly string[])[]>()

function render({ build, camera }: Scene): readonly (readonly string[])[] {
  const meshes = build()
  return Array.from({ length: FRAME_COUNT }, (_, i) =>
    gridToLines(renderGrid(meshes, (2 * Math.PI * i) / FRAME_COUNT, camera, { width: SCENE_WIDTH, height: SCENE_HEIGHT })),
  )
}

/** Les 12 images d'un tour complet de la scène, calculées une fois puis gardées en mémoire. */
export function sceneFrames(id: SceneId): readonly (readonly string[])[] {
  const known = cache.get(id)
  if (known !== undefined) return known
  const frames = render(SCENES[id])
  cache.set(id, frames)
  return frames
}

/** Image fixe (HEAD, POST, `?fixe`) : la dernière du tour, vue de trois quarts. */
export function stillFrame(id: SceneId): readonly string[] {
  return sceneFrames(id).slice(-1).flat()
}
