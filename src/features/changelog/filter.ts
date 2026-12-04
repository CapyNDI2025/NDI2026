import { isChangeType, TYPE_LABELS } from './changelog.ts'
import type { ChangeType, DeployEntry } from './changelog.ts'

/** Un bouton du filtre : types partageant un libellé (`ci` et `build`) comptent ensemble, sous le premier d'entre eux. */
export interface TypeCount {
  readonly type: ChangeType
  readonly label: string
  readonly count: number
}

const TYPES = Object.keys(TYPE_LABELS).filter(isChangeType)

function sameLabel(a: ChangeType, b: ChangeType): boolean {
  return TYPE_LABELS[a] === TYPE_LABELS[b]
}

/** Types présents dans le journal avec leur effectif, dans l'ordre de `TYPE_LABELS`. */
export function typeCounts(entries: readonly DeployEntry[]): readonly TypeCount[] {
  const counts: TypeCount[] = []
  for (const type of TYPES) {
    const count = entries.filter((entry) => sameLabel(entry.type, type)).length
    if (count > 0 && !counts.some((known) => sameLabel(known.type, type))) {
      counts.push({ type, label: TYPE_LABELS[type], count })
    }
  }
  return counts
}

export function isSelected(selected: ReadonlySet<ChangeType>, type: ChangeType): boolean {
  return Array.from(selected).some((chosen) => sameLabel(chosen, type))
}

/** Entrées des types choisis ; aucune sélection les garde toutes. */
export function filterEntries(entries: readonly DeployEntry[], selected: ReadonlySet<ChangeType>): readonly DeployEntry[] {
  return selected.size === 0 ? entries : entries.filter((entry) => isSelected(selected, entry.type))
}

/** Ajoute le type à la sélection, ou l'en retire s'il y est déjà. */
export function toggleType(selected: ReadonlySet<ChangeType>, type: ChangeType): ReadonlySet<ChangeType> {
  const kept = Array.from(selected).filter((chosen) => !sameLabel(chosen, type))
  return new Set(isSelected(selected, type) ? kept : [...kept, type])
}

/** Annonce lue après chaque changement de filtre, par exemple « 12 déploiements affichés ». */
export function shownMessage(count: number): string {
  return count > 1 ? `${count} déploiements affichés` : `${count} déploiement affiché`
}

/** Types de `?type=feat,fix` ; les valeurs inconnues sont ignorées. */
export function parseTypes(search: string): ReadonlySet<ChangeType> {
  return new Set((new URLSearchParams(search).get('type') ?? '').split(',').filter(isChangeType))
}

/** `search` où seul `type` est remplacé par la sélection (retiré si elle est vide) ; vide ou précédé de « ? ». */
export function withTypes(search: string, selected: ReadonlySet<ChangeType>): string {
  const params = new URLSearchParams(search)
  if (selected.size === 0) params.delete('type')
  else params.set('type', Array.from(selected).join(','))
  const query = params.toString().replaceAll('%2C', ',')
  return query === '' ? '' : `?${query}`
}
