import { act, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NOW, makeAccount } from '../../../test/lifecycle-fixtures.ts'
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../config.ts'
import type { Account, Notification } from '../types.ts'
import { HqDashboard } from './HqDashboard.tsx'

const VALIDATED = makeAccount({
  id: 'account-validated',
  status: 'closure_scheduled',
  createdAt: NOW - 6 * DAY_MS,
  history: [
    { id: 'entry-sent', at: NOW - 6 * DAY_MS, actorId: 'account-validated', from: null, to: 'submitted', note: null },
    { id: 'entry-active', at: NOW - 4 * DAY_MS, actorId: 'staff-admin', from: 'submitted', to: 'active', note: null },
  ],
})

const ACCOUNTS: readonly Account[] = [
  makeAccount({ id: 'account-waiting', createdAt: NOW - 2 * HOUR_MS - 14 * MINUTE_MS }),
  makeAccount({ id: 'account-review', status: 'in_review', createdAt: NOW - HOUR_MS }),
  makeAccount({ id: 'account-paused', status: 'paused', createdAt: NOW - 3 * DAY_MS }),
  makeAccount({ id: 'account-closed', status: 'closed', createdAt: NOW - 20 * DAY_MS }),
  VALIDATED,
]

const REMINDER: Notification = {
  id: 'notification-reminder',
  at: NOW,
  kind: 'closure_reminder',
  accountId: VALIDATED.id,
  to: [VALIDATED.id, 'staff-admin'],
  subject: 'Rappel',
  lines: [],
}

const WAITING = (count: number) => Array.from({ length: count }, (_, index) => makeAccount({ id: `account-${index}` }))

function dashboard(accounts: readonly Account[], now = NOW) {
  return <HqDashboard accounts={accounts} notifications={[REMINDER]} now={now} />
}

/** Chiffre affiché (masqué aux lecteurs d'écran) puis valeur lue par les lecteurs d'écran. */
function figure(label: string) {
  return Array.from(screen.getByText(label).nextElementSibling!.children, (child) => child.textContent)
}

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query === '(prefers-reduced-motion: reduce)' }))
}

/** Images d'animation déclenchées à la main, à l'instant choisi. */
function stubFrames() {
  const queue = new Map<number, FrameRequestCallback>()
  let lastId = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    lastId += 1
    queue.set(lastId, callback)
    return lastId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id))
  return {
    pending: () => queue.size,
    run: (time: number) => {
      const callbacks = [...queue.values()]
      queue.clear()
      act(() => callbacks.forEach((callback) => callback(time)))
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('HqDashboard', () => {
  it('labels every key figure in full, with the final values at once when matchMedia is missing', () => {
    render(dashboard(ACCOUNTS))

    expect(screen.getByRole('region', { name: 'Tableau de bord' })).toBeInTheDocument()
    expect(
      [
        'Demandes à traiter',
        'Demandes en pause',
        'Comptes actifs',
        'Fermetures programmées',
        'Rappels envoyés',
        'Comptes fermés',
      ].map((label) => figure(label)),
    ).toEqual([['2', '2'], ['1', '1'], ['1', '1'], ['1', '1'], ['1', '1'], ['1', '1']])
    expect(screen.getByText('Délai moyen de validation').nextElementSibling).toHaveTextContent('2 j 0 h')
    expect(screen.getByText('Plus ancienne demande en attente').nextElementSibling).toHaveTextContent('depuis 2 h 14 min')
    const trend = screen.getByText('Demandes reçues sur 7 jours').nextElementSibling as HTMLElement
    expect(trend).toHaveTextContent('4 demandes')
    expect(within(trend).getByRole('img')).toHaveAccessibleName(
      '1 demande samedi, 0 dimanche, 0 lundi, 1 mardi, 0 mercredi, 1 jeudi, 1 vendredi',
    )
  })

  it('reads an empty expedition with text, not blanks', () => {
    render(<HqDashboard accounts={[]} notifications={[]} now={NOW} />)

    expect(figure('Demandes à traiter')).toEqual(['0', '0'])
    expect(screen.getByText('Aucune demande validée')).toBeInTheDocument()
    expect(screen.getByText('Aucune demande en attente')).toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAccessibleName(/^0 demande samedi, 0 dimanche/)
  })

  it('counts up with an ease-out while screen readers get the final value at once', () => {
    stubReducedMotion(false)
    const frames = stubFrames()
    render(dashboard(WAITING(8)))
    expect(figure('Demandes à traiter')).toEqual(['0', '8'])

    frames.run(1000)
    expect(figure('Demandes à traiter')).toEqual(['0', '8'])
    frames.run(1175)
    expect(figure('Demandes à traiter')).toEqual(['5', '8'])
    frames.run(1700)
    expect(figure('Demandes à traiter')).toEqual(['8', '8'])
    expect(frames.pending()).toBe(0)
  })

  it('counts from the shown value when the target changes, and not again when only the clock ticks', () => {
    stubReducedMotion(false)
    const frames = stubFrames()
    const { rerender } = render(dashboard(WAITING(8)))
    frames.run(0)
    frames.run(175)
    rerender(dashboard(WAITING(4)))

    frames.run(1000)
    expect(figure('Demandes à traiter')).toEqual(['5', '4'])
    frames.run(1700)
    expect(figure('Demandes à traiter')).toEqual(['4', '4'])

    rerender(dashboard(WAITING(4), NOW + 15_000))
    expect(frames.pending()).toBe(0)
  })

  it('cancels its frames when unmounted', () => {
    stubReducedMotion(false)
    const frames = stubFrames()
    const { unmount } = render(dashboard(WAITING(3)))
    expect(frames.pending()).toBe(6)

    unmount()

    expect(frames.pending()).toBe(0)
  })

  it('shows the final values without any frame under prefers-reduced-motion', () => {
    stubReducedMotion(true)
    const frames = stubFrames()
    render(dashboard(ACCOUNTS))

    expect(figure('Demandes à traiter')).toEqual(['2', '2'])
    expect(frames.pending()).toBe(0)
  })
})
