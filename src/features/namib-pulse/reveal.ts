/**
 * Scrolls an element to the middle of the viewport, without animation when reduced motion is preferred.
 * Usable as a callback ref: React calls it once each time the element is attached.
 */
export function revealElement(element: Element | null, win: Window = window): void {
  if (!element || typeof element.scrollIntoView !== 'function') {
    return
  }
  const reduceMotion = typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
}
