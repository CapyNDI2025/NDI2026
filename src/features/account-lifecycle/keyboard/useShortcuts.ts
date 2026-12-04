import { useCallback, useEffect, useRef, useState } from 'react'
import { IDLE, SHORTCUT_ROUTES, SHORTCUT_TARGETS, isTypingTarget, step } from './shortcuts.ts'
import type { SequenceState, ShortcutAction } from './shortcuts.ts'

/** Navigation sans rechargement : `App` écoute `popstate` pour changer de page. */
export function navigateTo(path: string): void {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Place le focus sur la cible si elle existe ; rend vrai quand c'est fait. */
export function focusTarget(selector: string): boolean {
  const element = document.querySelector<HTMLElement>(selector)
  if (element === null) return false
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1')
  element.focus()
  return true
}

export interface Shortcuts {
  readonly helpOpen: boolean
  readonly openHelp: () => void
  readonly closeHelp: () => void
}

/** Écoute le clavier de la page : raccourcis muets pendant une saisie, avec un modificateur ou fenêtre d'aide ouverte. */
export function useShortcuts(navigate: (path: string) => void = navigateTo): Shortcuts {
  const [helpOpen, setHelpOpen] = useState(false)
  const openRef = useRef(false)
  const sequence = useRef<SequenceState>(IDLE)
  const openHelp = useCallback(() => setHelpOpen(true), [])
  const closeHelp = useCallback(() => setHelpOpen(false), [])
  openRef.current = helpOpen

  useEffect(() => {
    const run = (action: ShortcutAction): boolean => {
      if (action === 'open-help') setHelpOpen(true)
      else if (action === 'close-help') setHelpOpen(false)
      else if (action === 'go-cockpit' || action === 'go-log') navigate(SHORTCUT_ROUTES[action])
      else return focusTarget(SHORTCUT_TARGETS[action])
      return true
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return
      const result = step(sequence.current, event.key, Date.now())
      sequence.current = result.state
      if (result.action === null) return
      if (openRef.current && result.action !== 'close-help') return
      if (run(result.action)) event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  return { helpOpen, openHelp, closeHelp }
}
