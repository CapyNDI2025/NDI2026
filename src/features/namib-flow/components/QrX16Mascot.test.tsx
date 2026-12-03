import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { QrX16Mascot } from './QrX16Mascot.tsx'

describe('QrX16Mascot', () => {
  it('renders QrX16 speech bubble and mood indicator for calm, attentive and alert states', () => {
    const { rerender } = render(<QrX16Mascot mood="calm" message="Tout est nominal." />)
    expect(screen.getByRole('img', { name: 'QrX16 calme' })).toBeInTheDocument()
    expect(screen.getByText('Tout est nominal.')).toBeInTheDocument()

    rerender(<QrX16Mascot mood="attentive" message="Vérifie le panneau Est." />)
    expect(screen.getByRole('img', { name: 'QrX16 attentif' })).toBeInTheDocument()

    rerender(<QrX16Mascot mood="alert" message="Alerte immédiate !" />)
    expect(screen.getByRole('img', { name: 'QrX16 en alerte' })).toBeInTheDocument()
    expect(screen.getByText('Alerte immédiate !')).toBeInTheDocument()
  })
})
