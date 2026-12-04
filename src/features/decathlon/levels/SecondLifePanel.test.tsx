import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SecondLifePanel } from './SecondLifePanel.tsx'

const identity = (text: string): string => text

describe('SecondLifePanel', () => {
  it('shows the bike plan with its notice link and possible services', () => {
    render(<SecondLifePanel productId="velo" t={identity} />)

    expect(screen.getByRole('heading', { name: /Seconde vie du gravel/ })).toBeInTheDocument()
    const notice = screen.getByRole('link', { name: /Notice multilingue/ })
    expect(notice).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getAllByText('Service possible')).toHaveLength(2)
  })

  it('shows a different plan for the socks', () => {
    render(<SecondLifePanel productId="chaussettes" t={(text) => text.toUpperCase()} />)

    expect(screen.getByRole('heading', { name: /SECONDE VIE DES CHAUSSETTES/ })).toBeInTheDocument()
    expect(screen.getByText(/POINT DE COLLECTE TEXTILE/)).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('renders nothing for other products', () => {
    const { container } = render(<SecondLifePanel productId="tente" t={identity} />)
    expect(container).toBeEmptyDOMElement()
  })
})
