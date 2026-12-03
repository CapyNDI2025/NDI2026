/**
 * Chemin d'une URL de requête, sans query string ni fragment.
 * Découpe linéaire (pas de quantificateur), pour éviter tout retour arrière coûteux.
 */
export function pathOf(url: string): string {
  return url.split(/[?#]/, 1).join('')
}
