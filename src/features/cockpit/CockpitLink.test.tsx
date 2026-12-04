import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CockpitLink } from './CockpitLink.tsx'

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

function renderLink() {
  const onNavigate = vi.fn<(path: string) => void>()
  render(
    <CockpitLink className="tile" href="/hq" onNavigate={onNavigate}>
      Star Command
    </CockpitLink>,
  )
  return onNavigate
}

describe('CockpitLink', () => {
  it("garde un vrai lien et navigue dans l'application sur un clic simple", () => {
    const onNavigate = renderLink()

    expect(screen.getByRole('link', { name: 'Star Command' })).toHaveAttribute('href', '/hq')
    expect(click()).toBe(true)
    expect(onNavigate).toHaveBeenCalledWith('/hq')
  })

  it.each<MouseEventInit>([{ button: 1 }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }])(
    'laisse le navigateur ouvrir le lien (%o)',
    (init) => {
      const onNavigate = renderLink()

      expect(click(init)).toBe(false)
      expect(onNavigate).not.toHaveBeenCalled()
    },
  )
})
