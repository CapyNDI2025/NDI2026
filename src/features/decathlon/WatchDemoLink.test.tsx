import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { WatchDemoLink } from './WatchDemoLink.tsx'

describe('WatchDemoLink', () => {
  afterEach(() => window.history.replaceState({}, '', '/decathlon'))

  it('opens the NamibPulse X1 demo from the partner watch page', () => {
    render(<WatchDemoLink productId="montre" />)
    const link = screen.getByRole('link', { name: 'Essayer la NamibPulse X1 en démo' })
    expect(link).toHaveAttribute('href', '/montre')
    fireEvent.click(link)
    expect(window.location.pathname).toBe('/montre')
  })

  it('stays hidden on the other articles', () => {
    const { container } = render(<WatchDemoLink productId="tente" />)
    expect(container).toBeEmptyDOMElement()
  })
})
