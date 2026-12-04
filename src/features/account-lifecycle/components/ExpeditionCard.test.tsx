import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { memberNumber } from '../card-pattern.ts'
import type { Account } from '../types.ts'
import { ExpeditionCard } from './ExpeditionCard.tsx'

const ACTIVE = makeAccount({ status: 'active', login: 'lea.martin' })
const CARD_NAME = new RegExp(
  `^Carte d'expédition de Léa Martin, identifiant lea\\.martin, Explorateur ou exploratrice, membre n° ${memberNumber('account-1')}, ` +
    'mission du 10 décembre 2026 au 10 avril 2027, équipement : Téléphone satellite, Balise GPS de détresse\\.$',
)

function renderCard(account: Account = ACTIVE): HTMLElement {
  render(<ExpeditionCard account={account} />)
  return screen.getByRole('img', { name: /^Carte d'expédition/ })
}

describe('ExpeditionCard', () => {
  it.each(['active', 'closure_scheduled'] as const)('shows the labelled card of a %s account', (status) => {
    renderCard({ ...ACTIVE, status })
    expect(screen.getByRole('region', { name: "Ma carte d'expédition" })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: CARD_NAME })).toBeInTheDocument()
  })

  it.each([
    ['without login', makeAccount({ status: 'active' })],
    ['closed', makeAccount({ status: 'closed', login: 'lea.martin' })],
  ])('renders nothing for an account %s', (_, account) => {
    const { container } = render(<ExpeditionCard account={account} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('prints the identity, the member number and one titled icon per equipment', () => {
    const request = makeRequest({ equipment: ['medical-kit', 'solar-panel'] })
    const card = renderCard(makeAccount({ status: 'active', login: 'lea.martin', request }))
    expect(card).toHaveTextContent(`N° ${memberNumber('account-1')}`)
    expect(card).toHaveTextContent('Mission du 10 décembre 2026 au 10 avril 2027')
    expect(Array.from(card.querySelectorAll(':scope svg title'), (title) => title.textContent)).toEqual([
      'Trousse médicale',
      'Panneau solaire portable',
    ])
  })

  it('moves the holographic reflection with the pointer', () => {
    const holo = renderCard().parentElement!
    vi.spyOn(holo, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 480, height: 300 } as DOMRect)
    fireEvent.pointerMove(holo, { clientX: 120, clientY: 225 })
    expect(holo.style.getPropertyValue('--pointer-x')).toBe('0.25')
    expect(holo.style.getPropertyValue('--pointer-y')).toBe('0.75')
  })

  describe('download', () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:carte')
    const revokeObjectURL = vi.fn<(url: string) => void>()

    beforeEach(() => {
      Object.assign(URL, { createObjectURL, revokeObjectURL })
      vi.useFakeTimers({ toFake: ['setTimeout'] })
    })

    afterEach(() => {
      vi.useRealTimers()
      Reflect.deleteProperty(URL, 'createObjectURL')
      Reflect.deleteProperty(URL, 'revokeObjectURL')
    })

    it('saves a standalone SVG named after the login, then frees its URL', async () => {
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
      renderCard()
      fireEvent.click(screen.getByRole('button', { name: 'Télécharger ma carte (SVG)' }))
      expect(click.mock.contexts[0]).toMatchObject({ download: 'carte-expedition-lea.martin.svg', href: 'blob:carte' })
      const blob = createObjectURL.mock.calls[0]![0]
      expect(blob.type).toBe('image/svg+xml')
      const file = new DOMParser().parseFromString(await blob.text(), 'image/svg+xml')
      expect(file.querySelector('parsererror')).toBeNull()
      expect(file.querySelector('title')?.textContent).toMatch(CARD_NAME)
      expect(revokeObjectURL).not.toHaveBeenCalled()
      vi.runAllTimers()
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:carte')
    })
  })
})
