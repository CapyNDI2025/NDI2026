import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CrossLink } from './CrossLink.tsx'

describe('CrossLink', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))

  it('keeps a real link and follows it inside the app on a plain click', () => {
    render(<CrossLink href="/voyage">Reprendre le parcours</CrossLink>)
    const link = screen.getByRole('link', { name: 'Reprendre le parcours' })
    expect(link).toHaveAttribute('href', '/voyage')
    fireEvent.click(link)
    expect(window.location.pathname).toBe('/voyage')
  })

  it('styles the primary and the secondary variants differently', () => {
    render(
      <>
        <CrossLink href="/montre" variant="primary">Montre</CrossLink>
        <CrossLink href="/decathlon?article=montre">Fiche</CrossLink>
      </>,
    )
    const primary = screen.getByRole('link', { name: 'Montre' }).className
    const secondary = screen.getByRole('link', { name: 'Fiche' }).className
    expect(primary).not.toBe('')
    expect(primary).not.toBe(secondary)
  })
})
