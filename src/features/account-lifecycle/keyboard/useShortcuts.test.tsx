import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SEQUENCE_TIMEOUT_MS } from './shortcuts.ts'
import { focusTarget, navigateTo, useShortcuts } from './useShortcuts.ts'

const navigate = vi.fn<(path: string) => void>()

function Probe() {
  const { helpOpen, openHelp, closeHelp } = useShortcuts(navigate)
  return (
    <>
      <output>{helpOpen ? 'open' : 'closed'}</output>
      <button type="button" onClick={openHelp}>
        open
      </button>
      <button type="button" onClick={closeHelp}>
        close
      </button>
      <input aria-label="champ" />
      <input aria-label="recherche" data-shortcut="search" />
      <div data-shortcut="inbox">Boîte</div>
    </>
  )
}

function Bare() {
  useShortcuts(navigate)
  return null
}

const press = (key: string, init: KeyboardEventInit = {}, target: Element | Document = document.body) =>
  fireEvent.keyDown(target, { key, ...init })

describe('useShortcuts', () => {
  beforeEach(() => {
    navigate.mockClear()
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => vi.useRealTimers())

  it('opens and closes the help with ? and Escape, and through its callbacks', () => {
    render(<Probe />)
    press('?')
    expect(screen.getByRole('status')).toHaveTextContent('open')
    press('Escape')
    expect(screen.getByRole('status')).toHaveTextContent('closed')
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    expect(screen.getByRole('status')).toHaveTextContent('open')
    fireEvent.click(screen.getByRole('button', { name: 'close' }))
    expect(screen.getByRole('status')).toHaveTextContent('closed')
  })

  it.each([
    ['c', '/'],
    ['j', '/log'],
  ])('navigates on g then %s', (key, path) => {
    render(<Probe />)
    press('g')
    press(key)
    expect(navigate).toHaveBeenCalledExactlyOnceWith(path)
  })

  it('forgets g after the delay', () => {
    render(<Probe />)
    press('g')
    act(() => vi.advanceTimersByTime(SEQUENCE_TIMEOUT_MS + 1))
    press('c')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('focuses the search and the inbox, and prevents the browser default only when found', () => {
    render(<Probe />)
    expect(press('/')).toBe(false)
    expect(screen.getByLabelText('recherche')).toHaveFocus()
    expect(press('i', {}, screen.getByLabelText('recherche'))).toBe(true)
    screen.getByLabelText('recherche').blur()
    expect(press('i')).toBe(false)
    expect(screen.getByText('Boîte')).toHaveFocus()
    expect(screen.getByText('Boîte')).toHaveAttribute('tabindex', '-1')
  })

  it('does nothing when the target is missing', () => {
    render(<Bare />)
    expect(press('/')).toBe(true)
  })

  it('stays silent while typing, with a modifier, or for navigation when the help is open', () => {
    render(<Probe />)
    press('?', {}, screen.getByLabelText('champ'))
    press('?', { ctrlKey: true })
    press('?', { metaKey: true })
    press('?', { altKey: true })
    expect(screen.getByRole('status')).toHaveTextContent('closed')
    press('?')
    press('g')
    press('c')
    press('i')
    expect(navigate).not.toHaveBeenCalled()
    expect(screen.getByText('Boîte')).not.toHaveFocus()
  })

  it('stops listening once unmounted', () => {
    const { unmount } = render(<Probe />)
    unmount()
    press('g')
    press('c')
    expect(navigate).not.toHaveBeenCalled()
  })
})

describe('navigateTo', () => {
  it('pushes the path and notifies the router through popstate', () => {
    const onPop = vi.fn<() => void>()
    window.addEventListener('popstate', onPop)
    navigateTo('/log')
    window.removeEventListener('popstate', onPop)
    expect(window.location.pathname).toBe('/log')
    expect(onPop).toHaveBeenCalledOnce()
    window.history.pushState({}, '', '/')
  })
})

describe('focusTarget', () => {
  it('reports a missing target', () => {
    expect(focusTarget('[data-shortcut="nope"]')).toBe(false)
  })
})
