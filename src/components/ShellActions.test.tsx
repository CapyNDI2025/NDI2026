import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { SOUND_KEY } from '../features/account-lifecycle/feedback/soundPreference.ts'
import { ShellActions } from './ShellActions.tsx'

beforeAll(() => {
  // jsdom ne gère pas `<dialog>` modal : l'attribut `open` suffit à exposer la fenêtre aux requêtes par rôle.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement) {
      this.open = false
      this.dispatchEvent(new Event('close'))
    },
  })
})

afterEach(() => {
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
})

describe('ShellActions', () => {
  it('shares one sound preference between every mounted switch and the tab storage', () => {
    render(
      <>
        <ShellActions />
        <ShellActions />
      </>,
    )
    const [first, second] = screen.getAllByRole('button', { name: 'Sons' })
    fireEvent.click(first as HTMLElement)
    expect(first).toHaveAttribute('aria-pressed', 'true')
    expect(second).toHaveAttribute('aria-pressed', 'true')
    expect(sessionStorage.getItem(SOUND_KEY)).toBe('true')
  })

  it('reads the sound preference already chosen in the tab', () => {
    sessionStorage.setItem(SOUND_KEY, 'true')
    render(<ShellActions />)
    expect(screen.getByRole('button', { name: 'Sons' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens the help listing every screen, from the button or the ? key', () => {
    render(<ShellActions />)
    fireEvent.click(screen.getByRole('button', { name: 'Raccourcis clavier' }))
    const dialog = screen.getByRole('dialog', { name: 'Raccourcis clavier' })
    for (const label of ['Aller au cockpit', 'Aller au voyage', 'Aller à la montre', 'Aller au QG', "Aller à l'équipement"]) {
      expect(dialog).toHaveTextContent(label)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: '?' })
    expect(screen.getByRole('dialog', { name: 'Raccourcis clavier' })).toBeInTheDocument()
  })

  it.each([
    ['v', '/voyage'],
    ['m', '/montre'],
    ['q', '/hq'],
    ['a', '/acces'],
    ['e', '/decathlon'],
  ])('goes to another screen with g then %s', (key, path) => {
    render(<ShellActions />)
    act(() => {
      fireEvent.keyDown(document.body, { key: 'g' })
      fireEvent.keyDown(document.body, { key })
    })
    expect(window.location.pathname).toBe(path)
  })
})
