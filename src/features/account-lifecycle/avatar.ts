/** Nombre de teintes d'avatar : une règle `data-tone` par teinte dans `components/Avatar.module.css`. */
export const AVATAR_TONES = 5

/** Au plus deux initiales, celles du premier et du dernier mot : « Camille Durand » → « CD ». */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter((_, index, words) => index === 0 || index === words.length - 1)
    .map((word) => Array.from(word)[0])
    .join('')
    .toLocaleUpperCase('fr-FR')
}

/** Teinte stable d'un identifiant, de 0 à `count - 1` : un acteur garde toujours la même couleur. */
export function colorIndex(id: string, count: number): number {
  const hash = Array.from(id).reduce((sum, char) => (Math.imul(sum, 31) + char.charCodeAt(0)) >>> 0, 0)
  return hash % count
}
