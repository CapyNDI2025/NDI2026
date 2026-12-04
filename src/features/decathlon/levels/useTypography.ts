import { useState, type CSSProperties } from 'react'

export const TYPOGRAPHY_STORAGE_KEY = 'ndi2026.decathlon.typography'
export const MAX_TYPE_STEP = 2
const STEP_GAIN = 0.15

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export interface TypographySettings {
  readonly step: number
  readonly airy: boolean
}

export interface Typography {
  readonly settings: TypographySettings
  readonly percent: number
  readonly style: CSSProperties
  readonly increase: () => void
  readonly decrease: () => void
  readonly toggleAiry: () => void
}

export const DEFAULT_TYPOGRAPHY: TypographySettings = { step: 0, airy: false }

/** Format stocké : `"<pas>:<aéré>"`, par exemple `"2:1"`. Toute autre valeur redonne le réglage par défaut. */
export function parseTypography(raw: string | null): TypographySettings {
  const match = /^([0-2]):([01])$/.exec(String(raw))
  return match ? { step: Number(match[1]), airy: match[2] === '1' } : DEFAULT_TYPOGRAPHY
}

export function serializeTypography(settings: TypographySettings): string {
  return `${settings.step}:${settings.airy ? 1 : 0}`
}

export function typeScale(step: number): number {
  return 1 + step * STEP_GAIN
}

/**
 * `zoom` agrandit tout le contenu de la fiche (le CSS produit est en `rem`, qu'une simple
 * `font-size` ne ferait pas bouger). Sans interligne aéré, aucun `line-height` n'est imposé :
 * celui de la « Lecture épurée » s'applique.
 */
export function typographyStyle(settings: TypographySettings): CSSProperties {
  return settings.airy ? { zoom: typeScale(settings.step), lineHeight: 2 } : { zoom: typeScale(settings.step) }
}

/** Lecture ou écriture protégée : mode privé, quota plein ou accès bloqué ne cassent pas la page. */
function withStore<T>(store: KeyValueStore | undefined, task: (target: KeyValueStore) => T, fallback: T): T {
  try {
    return task(store ?? window.localStorage)
  } catch (error) {
    console.warn('Réglage typographique non mémorisé : stockage du navigateur indisponible.', error)
    return fallback
  }
}

export function useTypography(store?: KeyValueStore): Typography {
  const [settings, setSettings] = useState(() =>
    withStore(store, (target) => parseTypography(target.getItem(TYPOGRAPHY_STORAGE_KEY)), DEFAULT_TYPOGRAPHY),
  )

  const apply = (next: TypographySettings): void => {
    setSettings(next)
    withStore(store, (target) => target.setItem(TYPOGRAPHY_STORAGE_KEY, serializeTypography(next)), undefined)
  }

  return {
    settings,
    percent: Math.round(typeScale(settings.step) * 100),
    style: typographyStyle(settings),
    increase: () => apply({ ...settings, step: Math.min(settings.step + 1, MAX_TYPE_STEP) }),
    decrease: () => apply({ ...settings, step: Math.max(settings.step - 1, 0) }),
    toggleAiry: () => apply({ ...settings, airy: !settings.airy }),
  }
}
