import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATALOG_CORE } from './catalogCore.ts'
import { DecathlonPage } from './DecathlonPage.tsx'
import type { DecathlonProduct } from './logic.ts'

const catalog = vi.hoisted(() => ({ products: [] as readonly DecathlonProduct[] }))

vi.mock('./catalog.ts', () => ({
  get DECATHLON_CATALOG() {
    return catalog.products
  },
}))

/** Gravel bike of the real catalogue, left with its M frame only. */
function bikeWithOnlyFrameM(): DecathlonProduct {
  const bike = CATALOG_CORE.find((product) => product.id === 'velo')!
  const model = bike.models[0]!
  return { ...bike, models: [{ ...model, skus: model.skus.filter((sku) => sku.size === 'M') }] }
}

describe('DecathlonPage with a partial catalogue', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))

  it('says the catalogue is unavailable instead of crashing', () => {
    catalog.products = []
    render(<DecathlonPage />)
    expect(screen.getByText('Catalogue indisponible.')).toBeInTheDocument()
  })

  it('keeps the chosen frame when the recommended size is out of the range', () => {
    catalog.products = [bikeWithOnlyFrameM()]
    window.history.replaceState({}, '', '/decathlon?article=velo')
    render(<DecathlonPage />)

    fireEvent.change(screen.getByRole('slider', { name: /Taille du cycliste/i }), { target: { value: '160' } })
    expect(screen.getByText(/160 cm → Taille XS/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'M' })).toHaveAttribute('aria-pressed', 'true')
  })
})
