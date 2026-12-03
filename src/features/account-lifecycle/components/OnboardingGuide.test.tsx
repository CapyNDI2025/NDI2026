import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeAccount } from '../../../test/lifecycle-fixtures.ts'
import { ONBOARDING_STEP_IDS } from '../config.ts'
import type { OnboardingStepId } from '../types.ts'
import { OnboardingGuide } from './OnboardingGuide.tsx'

function Harness({ initial }: { readonly initial: readonly OnboardingStepId[] }) {
  const [done, setDone] = useState(initial)
  return (
    <OnboardingGuide
      account={makeAccount({ onboardingDone: done })}
      onComplete={(id) => {
        setDone((current) => [...current, id])
      }}
    />
  )
}

const MARK_DONE = /^Marquer « .+ » comme fait$/

describe('OnboardingGuide', () => {
  it('moves focus to the next step button after a validation', async () => {
    const user = userEvent.setup()
    render(<Harness initial={[]} />)

    await user.click(screen.getAllByRole('button', { name: MARK_DONE })[0] as HTMLElement)

    expect(screen.getAllByRole('button', { name: MARK_DONE })[0]).toHaveFocus()
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step')
  })

  it('moves focus to the completion message after the last step', async () => {
    const user = userEvent.setup()
    render(<Harness initial={['profile', 'equipment-check', 'emergency-contact']} />)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    await user.click(screen.getByRole('button', { name: MARK_DONE }))

    expect(screen.getByRole('status')).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent(/terminée/)
  })

  it('waits for the end of the action before moving focus to the next step', async () => {
    const onComplete = vi.fn<(id: OnboardingStepId) => void>()
    const progressed = makeAccount({ onboardingDone: ['profile'] })
    const { rerender } = render(<OnboardingGuide account={makeAccount()} onComplete={onComplete} />)
    await userEvent.setup().click(screen.getAllByRole('button', { name: MARK_DONE })[0] as HTMLElement)

    rerender(<OnboardingGuide account={progressed} busy onComplete={onComplete} />)
    const next = screen.getAllByRole('button', { name: MARK_DONE })[0]
    expect(next).toBeDisabled()

    rerender(<OnboardingGuide account={progressed} busy={false} onComplete={onComplete} />)
    expect(next).toHaveFocus()
  })

  it('exposes a progress bar with its value and a label', () => {
    render(<OnboardingGuide account={makeAccount({ onboardingDone: ['profile'] })} onComplete={vi.fn<(id: string) => void>()} />)

    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '4')
    expect(bar).toHaveAttribute('aria-valuenow', '1')
    expect(bar).toHaveAccessibleName('1 étape sur 4 terminée')
  })

  it('highlights the next step and marks finished ones as done', () => {
    render(<OnboardingGuide account={makeAccount({ onboardingDone: ['profile'] })} onComplete={vi.fn<(id: string) => void>()} />)

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(within(items[0] as HTMLElement).getByText('Fait')).toBeInTheDocument()
    expect(within(items[0] as HTMLElement).queryByRole('button')).not.toBeInTheDocument()
    expect(items[1]).toHaveAttribute('aria-current', 'step')
    expect(items[2]).not.toHaveAttribute('aria-current')
    expect(screen.getAllByRole('button', { name: MARK_DONE })).toHaveLength(3)
  })

  it('calls onComplete with the step id on click and from the keyboard', async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn<(id: string) => void>()
    render(<OnboardingGuide account={makeAccount()} onComplete={onComplete} />)

    await user.click(screen.getAllByRole('button', { name: MARK_DONE })[0] as HTMLElement)
    await user.tab()
    await user.keyboard('{Enter}')

    expect(onComplete).toHaveBeenNthCalledWith(1, 'profile')
    expect(onComplete).toHaveBeenNthCalledWith(2, 'equipment-check')
    expect(onComplete).toHaveBeenCalledTimes(2)
  })

  it('shows a completion message when everything is done', () => {
    render(
      <OnboardingGuide account={makeAccount({ onboardingDone: [...ONBOARDING_STEP_IDS] })} onComplete={vi.fn<(id: string) => void>()} />,
    )

    expect(screen.getByRole('status')).toHaveTextContent(/prise en main est terminée/i)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('4 étapes sur 4 terminées')
  })
})
