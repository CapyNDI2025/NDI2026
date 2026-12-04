import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PartnerHeader } from './PartnerHeader.tsx'

describe('PartnerHeader', () => {
  it('names the partner above the page title and its intro, without adding a heading', () => {
    render(<PartnerHeader />)

    expect(screen.getByText('Équipement partenaire — Decathlon')).toBeInTheDocument()
    expect(screen.getByText('Le paquetage de l’explorateur')).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
