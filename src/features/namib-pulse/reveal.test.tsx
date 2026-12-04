import { describe, expect, it, vi } from 'vitest'
import { revealElement } from './reveal.ts'

function fakeWindow(reduce: boolean): Window {
  return { matchMedia: () => ({ matches: reduce }) } as unknown as Window
}

function withScroll(): { readonly element: Element; readonly scroll: ReturnType<typeof vi.fn> } {
  const element = document.createElement('div')
  const scroll = vi.fn<(options?: ScrollIntoViewOptions) => void>()
  element.scrollIntoView = scroll
  return { element, scroll }
}

describe('revealElement', () => {
  it('scrolls smoothly to the middle by default', () => {
    const { element, scroll } = withScroll()
    revealElement(element, fakeWindow(false))
    expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
  })

  it('jumps without animation when reduced motion is preferred', () => {
    const { element, scroll } = withScroll()
    revealElement(element, fakeWindow(true))
    expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' })
  })

  it('falls back to smooth scrolling when matchMedia is unavailable', () => {
    const { element, scroll } = withScroll()
    revealElement(element, {} as Window)
    expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
  })

  it('does nothing without an element or scroll support', () => {
    expect(() => revealElement(null)).not.toThrow()
    expect(() => revealElement(document.createElement('div'))).not.toThrow()
  })
})
