import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DECATHLON_CATALOG } from '../catalog.ts'
import { GravelGeometry } from './GravelGeometry.tsx'

const identity = (text: string): string => text
const productById = (id: string) => DECATHLON_CATALOG.find((item) => item.id === id)!

describe('GravelGeometry', () => {
  it('lists the gravel sizes and marks the size selected by the size guide', () => {
    render(<GravelGeometry product={productById('velo')} selectedSize="L" t={identity} />)

    const table = screen.getByRole('table', { name: /Cotes du Van Rysel GRVL AF/ })
    expect(within(table).getByRole('columnheader', { name: 'Cadre · indicatif' })).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    const current = within(table).getByRole('rowheader', { name: 'L · taille choisie' }).closest('tr')
    expect(current).toHaveAttribute('aria-current', 'true')
    expect(within(current!).getByText('172,5')).toBeInTheDocument()
  })

  it('marks no row for a size the product sheet does not describe (XXL)', () => {
    render(<GravelGeometry product={productById('velo')} selectedSize="XXL" t={identity} />)
    expect(screen.queryByText(/taille choisie/)).not.toBeInTheDocument()
  })

  it('stays out of the simple product page', () => {
    const { container } = render(<GravelGeometry product={productById('chaussettes')} selectedSize="39/42" t={identity} />)
    expect(container).toBeEmptyDOMElement()
  })
})
