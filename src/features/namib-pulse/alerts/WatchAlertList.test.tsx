import { act, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMFORT_STORAGE_KEY } from '../../comfort/useComfortMode.ts'
import { publishWatchAlert, type WatchAlert } from './channel.ts'
import { WatchAlertList } from './WatchAlertList.tsx'

const AT = Date.parse('2026-12-04T08:05:09.000Z')
const SIMULATED: WatchAlert = { id: 'al-1', metric: 'bpm', value: 144, threshold: 130, at: AT, simulated: true }

function renderList() {
  const view = render(<WatchAlertList announce="Alerte transmise au QG" empty="Aucune alerte." />)
  return { feed: view.container.firstElementChild }
}

function publish(...alerts: readonly WatchAlert[]): void {
  act(() => alerts.forEach(publishWatchAlert))
}

describe('WatchAlertList', () => {
  beforeEach(() => vi.stubGlobal('BroadcastChannel', undefined))
  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it('waits for the first alert, then lists the latest ones and announces each arrival', () => {
    const { feed } = renderList()
    expect(screen.getByRole('status')).toHaveTextContent('Aucune alerte.')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(feed).toHaveAttribute('data-motion', 'on')

    publish(SIMULATED)
    expect(screen.getByRole('status')).toHaveTextContent('Alerte transmise au QG à 10:05:09 : Pouls 144 BPM, seuil 130 BPM (simulée).')
    const first = screen.getByRole('listitem')
    expect(first).toHaveTextContent('10:05:09Pouls 144 BPM, seuil 130 BPMsimulé')
    expect(within(first).getByText('10:05:09')).toHaveAttribute('dateTime', '2026-12-04T08:05:09.000Z')

    publish({ ...SIMULATED, id: 'al-2', metric: 'hydrationPct', value: 29.9, threshold: 30, simulated: false }, SIMULATED)
    expect(screen.getByRole('status')).toHaveTextContent('Alerte transmise au QG à 10:05:09 : Eau 29,9 %, seuil 30 %.')
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '10:05:09Eau 29,9 %, seuil 30 %',
      '10:05:09Pouls 144 BPM, seuil 130 BPMsimulé',
    ])
  })

  it('starts from the alerts sent before the page opened', () => {
    publishWatchAlert(SIMULATED)

    renderList()

    expect(screen.getByRole('listitem')).toHaveTextContent('Pouls 144 BPM, seuil 130 BPMsimulé')
  })

  it('drops the arrival animation in calm mode', () => {
    window.localStorage.setItem(COMFORT_STORAGE_KEY, 'true')

    expect(renderList().feed).toHaveAttribute('data-motion', 'off')
  })
})
