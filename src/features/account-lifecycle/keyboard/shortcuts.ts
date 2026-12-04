/** Délai maximal entre `g` et la touche suivante d'une séquence. */
export const SEQUENCE_TIMEOUT_MS = 1000

/** Écrans joignables par une séquence `g` puis une lettre : un par onglet de la barre commune. */
export const SHORTCUT_ROUTES = {
  'go-cockpit': '/',
  'go-voyage': '/voyage',
  'go-montre': '/montre',
  'go-hq': '/hq',
  'go-acces': '/acces',
  'go-equipement': '/decathlon',
  'go-log': '/log',
} as const

export type RouteAction = keyof typeof SHORTCUT_ROUTES

export type ShortcutAction = 'open-help' | 'close-help' | RouteAction | 'focus-search' | 'focus-inbox'

export interface ShortcutDef {
  /** Touches affichées, dans l'ordre (chacune devient une balise `kbd`). */
  readonly keys: readonly string[]
  readonly label: string
  readonly action: ShortcutAction
}

/** Table unique : alimente la fenêtre d'aide. Les séquences comptent deux touches, lues « puis ». */
export const SHORTCUTS: readonly ShortcutDef[] = [
  { keys: ['?'], label: "Afficher l'aide des raccourcis", action: 'open-help' },
  { keys: ['g', 'c'], label: 'Aller au cockpit', action: 'go-cockpit' },
  { keys: ['g', 'v'], label: 'Aller au voyage', action: 'go-voyage' },
  { keys: ['g', 'm'], label: 'Aller à la montre', action: 'go-montre' },
  { keys: ['g', 'q'], label: 'Aller au QG', action: 'go-hq' },
  { keys: ['g', 'a'], label: "Aller à l'accès expédition", action: 'go-acces' },
  { keys: ['g', 'e'], label: "Aller à l'équipement", action: 'go-equipement' },
  { keys: ['g', 'j'], label: 'Aller au journal des déploiements', action: 'go-log' },
  { keys: ['/'], label: 'Rechercher dans la file du QG', action: 'focus-search' },
  { keys: ['i'], label: 'Aller à la boîte de réception', action: 'focus-inbox' },
  { keys: ['Échap'], label: "Fermer l'aide", action: 'close-help' },
]

export const SHORTCUT_TARGETS = {
  'focus-search': '[data-shortcut="search"]',
  'focus-inbox': '[data-shortcut="inbox"]',
} as const

export interface SequenceState {
  /** Instant de la touche `g` en attente, ou null. */
  readonly gAt: number | null
}

export const IDLE: SequenceState = { gAt: null }

export interface StepResult {
  readonly state: SequenceState
  readonly action: ShortcutAction | null
}

/** Seconde touche de chaque séquence, dérivée de la table : l'aide et le clavier ne peuvent pas diverger. */
const SECOND_KEYS: Readonly<Record<string, ShortcutAction>> = Object.fromEntries(
  SHORTCUTS.filter(({ keys }) => keys.length === 2).flatMap(({ keys, action }) => keys.slice(1).map((second) => [second, action] as const)),
)

export function isRouteAction(action: ShortcutAction): action is RouteAction {
  return action in SHORTCUT_ROUTES
}

const SINGLE_KEYS: Readonly<Record<string, ShortcutAction>> = {
  '?': 'open-help',
  '/': 'focus-search',
  i: 'focus-inbox',
  Escape: 'close-help',
}

/** Machine à séquences pure : `g` arme la séquence, la touche suivante la conclut si elle arrive à temps. */
export function step(state: SequenceState, key: string, now: number): StepResult {
  if (state.gAt !== null && now - state.gAt <= SEQUENCE_TIMEOUT_MS) {
    const second = SECOND_KEYS[key]
    if (second) return { state: IDLE, action: second }
  }
  if (key === 'g') return { state: { gAt: now }, action: null }
  return { state: IDLE, action: SINGLE_KEYS[key] ?? null }
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** Vrai quand la cible d'un évènement clavier est une saisie : aucun raccourci alors. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (TYPING_TAGS.has(target.tagName)) return true
  const editable = target.closest('[contenteditable]')
  return editable !== null && editable.getAttribute('contenteditable') !== 'false'
}
