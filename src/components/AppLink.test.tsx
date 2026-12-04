import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppLink } from './AppLink.tsx'

/** Clique le lien et dit si l'application a empêché la navigation du navigateur (que jsdom ne sait pas faire). */
function click(init: MouseEventInit = {}): boolean {
  let prevented = false
  const record = (event: Event): void => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  window.addEventListener('click', record)
  fireEvent.click(screen.getByRole('link', { name: 'Star Command' }), init)
  window.removeEventListener('click', record)
  return prevented
}

function renderLink(onNavigate?: (path: string) => void) {
  render(
    <AppLink className="tile" href="/hq" onNavigate={onNavigate} aria-current="page">
      Star Command
    </AppLink>,
  )
}

describe('AppLink', () => {
  it("garde un vrai lien et navigue dans l'application sur un clic simple", () => {
    const onNavigate = vi.fn<(path: string) => void>()
    renderLink(onNavigate)

    const link = screen.getByRole('link', { name: 'Star Command', current: 'page' })
    expect(link).toHaveAttribute('href', '/hq')
    expect(link).toHaveClass('tile')
    expect(click()).toBe(true)
    expect(onNavigate).toHaveBeenCalledWith('/hq')
  })

  it.each<MouseEventInit>([{ button: 1 }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }])(
    'laisse le navigateur ouvrir le lien (%o)',
    (init) => {
      const onNavigate = vi.fn<(path: string) => void>()
      renderLink(onNavigate)

      expect(click(init)).toBe(false)
      expect(onNavigate).not.toHaveBeenCalled()
    },
  )

  it('reste un lien ordinaire sans onNavigate', () => {
    renderLink()

    expect(click()).toBe(false)
  })
})
