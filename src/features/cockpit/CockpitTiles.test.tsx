import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SatelliteTile } from './CockpitTiles.tsx'

const COMMAND = `curl -sL ${window.location.origin}`

/** jsdom n'a pas de presse-papiers : chaque test installe le sien, ou aucun. */
function installClipboard(writeText: ((text: string) => Promise<void>) | undefined): void {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: writeText === undefined ? undefined : { writeText },
  })
}

function copy(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Copier la commande curl' }))
}

function commandField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Commande curl de la liaison satellite' })
}

/** Laisse la promesse du presse-papiers se régler. */
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
  })
}

function selection(field: HTMLInputElement): string {
  return field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)
}

describe('SatelliteTile', () => {
  afterEach(() => {
    installClipboard(undefined)
  })

  it("affiche la commande curl de l'adresse visitée et la copie en un geste", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    installClipboard(writeText)
    render(<SatelliteTile />)

    expect(commandField()).toHaveValue(COMMAND)
    copy()
    await settle()

    expect(writeText).toHaveBeenCalledWith(COMMAND)
    expect(screen.getByRole('status')).toHaveTextContent('Commande copiée')
  })

  it.each([
    { cas: 'refuse la copie', writeText: vi.fn<(text: string) => Promise<void>>().mockRejectedValue(new Error('refus')) },
    { cas: "n'a pas de presse-papiers", writeText: undefined },
  ])('sélectionne la commande pour une copie manuelle quand le navigateur $cas', async ({ writeText }) => {
    installClipboard(writeText)
    render(<SatelliteTile />)

    copy()
    await settle()

    expect(selection(commandField())).toBe(COMMAND)
    expect(screen.getByRole('status')).toHaveTextContent('faites Ctrl+C')
  })

  it('sélectionne toute la commande dès que le champ reçoit le focus', () => {
    render(<SatelliteTile />)

    fireEvent.focus(commandField())

    expect(selection(commandField())).toBe(COMMAND)
  })

  it('ignore un refus tardif arrivé après la fermeture de la page', async () => {
    const pending: { reject?: (reason: Error) => void } = {}
    installClipboard(
      () =>
        new Promise<void>((_resolve, fail) => {
          pending.reject = fail
        }),
    )
    const { unmount } = render(<SatelliteTile />)

    copy()
    unmount()
    pending.reject?.(new Error('refus'))

    await expect(settle()).resolves.toBeUndefined()
  })
})
