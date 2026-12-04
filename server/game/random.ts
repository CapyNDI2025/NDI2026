/** Hachage FNV-1a 32 bits : la graine stable d'une partie, dérivée de l'identifiant du compte. */
export function seedOf(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/** Tirage pur dans [0, 1[ pour (graine, jour, sel) : mélange de type mulberry32, jamais `Math.random`. */
export function roll(seed: number, day: number, salt: number): number {
  let t = (seed ^ Math.imul(day, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>> 0
  t = (t + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Choisit un élément d'une liste non vide à partir d'un tirage `r` dans [0, 1[. */
export function pick<T>(items: readonly T[], r: number): T {
  const item = items[Math.min(items.length - 1, Math.floor(r * items.length))]
  if (item === undefined) throw new Error('pick : liste vide')
  return item
}

/** Entier tiré entre `min` et `max` inclus. */
export function between(r: number, min: number, max: number): number {
  return min + Math.min(max - min, Math.floor(r * (max - min + 1)))
}
