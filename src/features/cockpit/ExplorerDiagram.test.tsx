import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ExplorerDiagram } from './ExplorerDiagram.tsx'

describe('ExplorerDiagram', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('relie six capteurs à Léa et donne leur lecture en vrai texte', () => {
    render(<ExplorerDiagram />)

    const figure = screen.getByRole('figure')
    expect(figure).toHaveTextContent('Léa')
    expect(figure).toHaveTextContent('jour 47')
    for (const label of ['Énergie', 'Santé', 'Habitat', 'Alimentation', 'Sécurité', 'Eau']) {
      expect(screen.getByText(label)).toBeVisible()
    }
    expect(figure.querySelectorAll('line')).toHaveLength(6)
    expect(screen.getByText(/en direct de sa montre NamibPulse X1 : Pouls 74 BPM, eau 78 %/)).toBeVisible()
  })
})
