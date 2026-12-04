import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ExpeditionLinkCard } from './ExpeditionLinkCard.tsx'

describe('ExpeditionLinkCard', () => {
  afterEach(() => window.history.replaceState({}, '', '/decathlon'))

  it('sends the QrX16 cover to the journey page without reloading', () => {
    render(<ExpeditionLinkCard productId="housse" />)
    fireEvent.click(screen.getByRole('link', { name: 'Retrouver QrX16 sur le voyage' }))
    expect(window.location.pathname).toBe('/voyage')
  })

  it('renders nothing for a real catalog article', () => {
    expect(render(<ExpeditionLinkCard productId="velo" />).container).toBeEmptyDOMElement()
  })
})
