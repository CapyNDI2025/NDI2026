import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { ActivationRecap } from './ActivationRecap.tsx'

const CELEBRATION = "Compte activé, bienvenue dans l'expédition !"
/** L'annonce arrive en différé : sans célébration, la région polie elle-même est absente. */
const celebrationOf = (root: HTMLElement) => root.querySelector('[aria-live="polite"]')

describe('ActivationRecap', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('renders nothing before activation', () => {
    const { container } = render(<ActivationRecap account={makeAccount({ login: null })} />)

    expect(container).toBeEmptyDOMElement()
  })

  it.each(['closed', 'rejected', 'submitted'] as const)('renders nothing for a %s account', (status) => {
    const { container } = render(<ActivationRecap account={makeAccount({ status, login: 'lea.martin' })} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('still shows the recap while a closure is scheduled', () => {
    const { container } = render(<ActivationRecap account={makeAccount({ status: 'closure_scheduled', login: 'lea.martin' })} />)

    expect(screen.getByText('lea.martin')).toBeInTheDocument()
    expect(celebrationOf(container)).toBeNull()
  })

  it('celebrates a freshly activated account over the recap, once per tab', async () => {
    const account = makeAccount({ status: 'active', login: 'lea.martin' })
    const first = render(<ActivationRecap account={account} />)

    expect(await within(screen.getByRole('region')).findByText(CELEBRATION)).toBeInTheDocument()
    expect(first.container.querySelector('section > [aria-hidden="true"]')).toBeInTheDocument()

    first.unmount()
    expect(celebrationOf(render(<ActivationRecap account={account} />).container)).toBeNull()
  })

  it('does not celebrate once the onboarding has started', () => {
    const account = makeAccount({ status: 'active', login: 'lea.martin', onboardingDone: ['profile'] })
    const { container } = render(<ActivationRecap account={account} />)

    expect(screen.getByText('lea.martin')).toBeInTheDocument()
    expect(celebrationOf(container)).toBeNull()
  })

  it('shows login, role, access, equipment and next steps', () => {
    render(<ActivationRecap account={makeAccount({ status: 'active', login: 'lea.martin' })} />)

    expect(screen.getByText('lea.martin')).toBeInTheDocument()
    expect(screen.getByText('Explorateur ou exploratrice')).toBeInTheDocument()
    expect(screen.getByText('Cockpit de mission, check-lists, télé-assistance')).toBeInTheDocument()
    expect(screen.getByText(/10 décembre 2026/)).toBeInTheDocument()
    expect(screen.getByText(/10 avril 2027/)).toBeInTheDocument()
    expect(screen.getByText('Téléphone satellite')).toBeInTheDocument()
    expect(screen.getByText('Balise GPS de détresse')).toBeInTheDocument()
    expect(screen.getByText('Compléter mon profil')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /compte est actif/i })).toBeInTheDocument()
  })

  it('falls back to the raw date and to a message without equipment', () => {
    const request = makeRequest({ missionStart: 'bientôt', equipment: [] })
    render(<ActivationRecap account={makeAccount({ status: 'active', login: 'lea.martin', request })} />)

    expect(screen.getByText(/bientôt/)).toBeInTheDocument()
    expect(screen.getByText('Aucun équipement déclaré')).toBeInTheDocument()
  })
})
