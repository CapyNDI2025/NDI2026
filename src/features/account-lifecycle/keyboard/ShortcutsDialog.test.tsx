import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { SHORTCUTS } from './shortcuts.ts'
import { ShortcutsButton, ShortcutsDialog } from './ShortcutsDialog.tsx'

/** jsdom n'implémente pas la modalité du `<dialog>` : on reproduit son contrat (attribut `open`, évènement `close`). */
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn<() => void>(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  })
})

afterEach(() => vi.clearAllMocks())

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <ShortcutsButton onOpen={() => setOpen(true)} />
      <ShortcutsDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}

describe('ShortcutsDialog', () => {
  it('stays closed until opened', () => {
    render(<Harness />)
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens as a labelled modal listing every shortcut with kbd keys', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Raccourcis clavier' }))

    const dialog = screen.getByRole('dialog', { name: 'Raccourcis clavier' })
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce()
    for (const { label } of SHORTCUTS) expect(dialog).toHaveTextContent(label)
    expect(dialog.querySelectorAll('kbd')).toHaveLength(SHORTCUTS.reduce((total, { keys }) => total + keys.length, 0))
    expect(dialog).toHaveTextContent('puis')
  })

  it('closes with its button and returns the focus to the opener', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Raccourcis clavier' })
    await userEvent.click(opener)
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('closes on the native close event, as Escape triggers, and returns the focus', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Raccourcis clavier' })
    await userEvent.click(opener)
    fireEvent(screen.getByRole('dialog'), new Event('close'))

    expect(opener).toHaveFocus()
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledOnce()
  })

  it('tolerates a close without a known origin', () => {
    render(<ShortcutsDialog open={false} onClose={vi.fn<() => void>()} />)
    fireEvent(document.querySelector('dialog') as HTMLDialogElement, new Event('close'))
    expect(document.body).toBeInTheDocument()
  })
})
