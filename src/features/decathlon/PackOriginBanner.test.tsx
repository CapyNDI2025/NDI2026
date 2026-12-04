import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../namib-pulse/defaults.ts'
import { pulseStore } from '../namib-pulse/store.ts'
import { PackOriginBanner } from './PackOriginBanner.tsx'

function arriveAt(search: string): void {
  window.history.replaceState({}, '', `/decathlon${search}`)
}

describe('PackOriginBanner', () => {
  afterEach(() => {
    window.localStorage.clear()
    window.history.replaceState({}, '', '/')
  })

  it('reminds that the bottles still wait in Léa’s pack and links back to her journey', () => {
    arriveAt('?article=sac&paquetage=water')
    render(<PackOriginBanner />)

    const banner = screen.getByRole('complementary', { name: 'Paquetage de Léa' })
    expect(banner).toHaveTextContent('Dans le paquetage de Léa — jour 47')
    expect(banner).toHaveTextContent('Gourdes · encore à mettre dans le sac')
    expect(screen.getByRole('link', { name: 'Retour au paquetage de Léa' })).toHaveAttribute('href', '/voyage')
  })

  it('follows the live pack once Léa has packed the item', () => {
    const state = createInitialPulseState('2026-12-04T00:00:00.000Z')
    pulseStore.publish({ ...state, packItems: state.packItems.map((item) => ({ ...item, checked: item.id === 'water' })) })
    arriveAt('?article=sac&paquetage=water')
    render(<PackOriginBanner />)

    expect(screen.getByRole('complementary')).toHaveTextContent('Gourdes · déjà dans le sac')
  })

  it.each([
    ['without coming from the journey', '?article=sac'],
    ['for an item that is not in the pack', '?article=sac&paquetage=boussole'],
  ])('stays hidden %s', (_case, search) => {
    arriveAt(search)
    const { container } = render(<PackOriginBanner />)
    expect(container).toBeEmptyDOMElement()
  })
})
