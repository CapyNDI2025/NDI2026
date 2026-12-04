import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GearLink } from './GearLink.tsx'

describe('GearLink', () => {
  it('opens the Decathlon sheet of the matching product with an explicit name', () => {
    render(<GearLink itemId="water" itemLabel="Gourdes (4 kg)" />)
    const link = screen.getByRole('link', { name: /^Voir la fiche équipement Sac à dos randonnée Quechua.*pour : Gourdes \(4 kg\)$/ })
    expect(link).toHaveAttribute('href', '/decathlon?article=sac&paquetage=water')
    expect(link).toHaveTextContent('Voir la fiche équipement')
  })

  it('renders nothing for an item the partner does not sell', () => {
    const { container } = render(<GearLink itemId="drone" itemLabel="Drone photo (2 kg)" />)
    expect(container).toBeEmptyDOMElement()
  })
})
