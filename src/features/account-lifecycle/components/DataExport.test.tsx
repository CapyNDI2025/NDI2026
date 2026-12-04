import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, makeAccount } from '../../../test/lifecycle-fixtures.ts'
import { DAY_MS } from '../config.ts'
import { exportDocumentOf } from '../export.ts'
import type { Account, Notification } from '../types.ts'
import { DataExport } from './DataExport.tsx'

const INBOX: readonly Notification[] = [
  {
    id: 'notif-1',
    at: NOW,
    kind: 'request_received',
    accountId: 'account-1',
    to: ['account-1'],
    subject: 'Demande bien reçue',
    lines: ['Nous examinons votre dossier.'],
  },
]
const ACTIVE = makeAccount({ status: 'active', login: 'lea.martin' })
const OBJECT_URL = 'blob:mes-donnees'

const createObjectURL = vi.fn<(blob: Blob) => string>(() => OBJECT_URL)
const revokeObjectURL = vi.fn<(url: string) => void>()

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(URL, { createObjectURL, revokeObjectURL })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
})

function renderExport(account: Account = ACTIVE) {
  render(<DataExport account={account} inbox={INBOX} now={NOW} />)
  return screen.getByRole('button', { name: 'Télécharger mes données' })
}

describe('DataExport', () => {
  it('explains the right of access and lists what the file contains', () => {
    renderExport()

    expect(screen.getByRole('region', { name: 'Mes données' })).toHaveTextContent('RGPD')
    const items = within(screen.getByRole('list', { name: 'Contenu du fichier' })).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'Demande et statut',
      'Historique (1)',
      'Messages reçus (1)',
      'Aucune fermeture programmée',
    ])
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('shows the planned purge date of a scheduled closure', () => {
    const closure = { closeAt: NOW + 10 * DAY_MS, retention: 'standard', reminderSentAt: null } as const
    renderExport(makeAccount({ status: 'closure_scheduled', closure }))

    expect(screen.getByText('Suppression le 13 janvier 2027')).toBeInTheDocument()
  })

  it('saves the JSON document through an object URL revoked afterwards, then announces the file', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    fireEvent.click(renderExport())

    const blob = createObjectURL.mock.calls[0]?.[0]
    expect(blob?.type).toBe('application/json')
    expect(JSON.parse(String(await blob?.text()))).toEqual(exportDocumentOf(ACTIVE, INBOX, NOW))
    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect([link.href, link.download]).toEqual([OBJECT_URL, 'mes-donnees-lea.martin.json'])
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(OBJECT_URL)
    expect(screen.getByRole('status')).toHaveTextContent(/^Fichier « mes-donnees-lea\.martin\.json » enregistré \(\d+(,\d)?\sko\)\.$/)
  })

  it('announces every download, even an identical one, with a fresh message in the same live region', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const button = renderExport()
    fireEvent.click(button)
    const status = screen.getByRole('status')
    const first = status.firstElementChild

    fireEvent.click(button)

    expect(screen.getByRole('status')).toBe(status)
    expect(status.children).toHaveLength(1)
    expect(status.firstElementChild).not.toBe(first)
  })
})
