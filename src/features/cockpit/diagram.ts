import { Droplet, HeartPulse, ShieldCheck, Tent, Utensils, Zap, type LucideIcon } from 'lucide-react'
import { formatPercent } from '../namib-pulse/format.ts'
import type { NamibPulseState } from '../namib-pulse/types.ts'

/** Un capteur relié à Léa, placé comme sur le schéma du sujet (page 2) : à gauche ou à droite, sur trois rangs. */
export interface ExplorerLink {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly icon: LucideIcon
  readonly side: 'left' | 'right'
  readonly row: 1 | 2 | 3
}

/** « 91 % » insécable : la valeur ne se coupe jamais avant son unité, même dans une colonne étroite. */
const percent = (value: number): string => formatPercent(value).replaceAll(' ', '\u00a0')

/** Les six domaines du sujet, chiffrés par la simulation NamibPulse X1 partagée avec /voyage, /montre et /hq. */
export function explorerLinks(state: NamibPulseState): readonly ExplorerLink[] {
  const { watch } = state
  const battery = Math.min(...state.connectedGear.map((gear) => gear.batteryPct))
  const campDone = state.campTasks.filter((task) => task.checked).length
  return [
    { id: 'energie', label: 'Énergie', value: `Batteries du matériel ${percent(battery)}`, icon: Zap, side: 'left', row: 1 },
    { id: 'sante', label: 'Santé', value: `${watch.bpm}\u00a0BPM`, icon: HeartPulse, side: 'right', row: 1 },
    { id: 'habitat', label: 'Habitat', value: `Camp ${campDone}/${state.campTasks.length}`, icon: Tent, side: 'left', row: 2 },
    { id: 'alimentation', label: 'Alimentation', value: `Réserves ${percent(watch.energyPct)}`, icon: Utensils, side: 'right', row: 2 },
    { id: 'securite', label: 'Sécurité', value: `Vigilance ${percent(watch.vigilancePct)}`, icon: ShieldCheck, side: 'left', row: 3 },
    { id: 'eau', label: 'Eau', value: percent(watch.hydrationPct), icon: Droplet, side: 'right', row: 3 },
  ]
}

/** Départ du fil, en pourcentage du schéma : bord intérieur de la colonne du capteur, au milieu de son rang. */
export function wireStart({ side, row }: Pick<ExplorerLink, 'side' | 'row'>): { readonly x: number; readonly y: number } {
  return { x: side === 'left' ? 30 : 70, y: Math.round(((row - 0.5) * 100) / 3) }
}
