import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import type { EnvHazard, ExpeditionMode, JourneyStepId } from '../types.ts'
import { StepSheet, type StepSheetProps } from './StepSheet.tsx'

function makeProps(stepId: JourneyStepId, overrides: Partial<StepSheetProps> = {}): StepSheetProps {
  return {
    state: createInitialPulseState('2026-12-03T12:00:00.000Z'),
    stepId,
    onClose: vi.fn<() => void>(),
    onToggleCamp: vi.fn<(id: string) => void>(),
    onSelectMode: vi.fn<(mode: ExpeditionMode) => void>(),
    onTogglePack: vi.fn<(id: string) => void>(),
    onToggleBreathing: vi.fn<(active: boolean) => void>(),
    onDrink: vi.fn<() => void>(),
    onEat: vi.fn<() => void>(),
    onTriggerHazard: vi.fn<(kind: EnvHazard) => void>(),
    onComplete: vi.fn<() => void>(),
    onReset: vi.fn<() => void>(),
    ...overrides,
  }
}

describe('StepSheet', () => {
  it('renders camp, pack, stress, thirst, nav and helipad sheets and triggers callbacks', async () => {
    const user = userEvent.setup()
    const onToggleCamp = vi.fn<(id: string) => void>()
    const onSelectMode = vi.fn<(mode: ExpeditionMode) => void>()
    const onTogglePack = vi.fn<(id: string) => void>()
    const onTriggerHazard = vi.fn<(kind: EnvHazard) => void>()
    const onComplete = vi.fn<() => void>()
    const onReset = vi.fn<() => void>()

    const base = createInitialPulseState('2026-12-03T12:00:00.000Z')
    const { rerender } = render(<StepSheet {...makeProps('camp-check', { onToggleCamp, state: { ...base, activeStep: 'camp-check' } })} />)
    await user.click(screen.getByRole('button', { name: /Panneaux solaires/i }))
    expect(onToggleCamp).toHaveBeenCalledWith('solar')
    expect(screen.getByText('0 sur 3 vérifications faites')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'VALIDER' })).not.toBeInTheDocument()

    rerender(<StepSheet {...makeProps('pack-prep', { onSelectMode, onTogglePack })} />)
    await user.click(screen.getByRole('button', { name: 'Raid 4j' }))
    await user.click(screen.getByRole('button', { name: /Gourdes/i }))
    expect(onSelectMode).toHaveBeenCalledWith('raid-4d')
    expect(onTogglePack).toHaveBeenCalledWith('water')

    rerender(<StepSheet {...makeProps('dune-stress')} />)
    expect(screen.getByRole('button', { name: /RESPIRER/i })).toBeInTheDocument()

    rerender(<StepSheet {...makeProps('thirst-hunger')} />)
    expect(screen.getByRole('button', { name: /BOIRE 500 ML/i })).toBeInTheDocument()

    rerender(<StepSheet {...makeProps('desert-nav', { onTriggerHazard, onComplete })} />)
    await user.click(screen.getByRole('button', { name: 'VALIDER' }))
    expect(onComplete).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Orage' }))
    await user.click(screen.getByRole('button', { name: 'Vipère' }))
    expect(onTriggerHazard).toHaveBeenCalledWith('storm')
    expect(onTriggerHazard).toHaveBeenCalledWith('snake')

    rerender(<StepSheet {...makeProps('helipad-finish', { onReset })} />)
    await user.click(screen.getByRole('button', { name: 'NOUVEAU RAID' }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('shows feedback drawers without any confirmation button', () => {
    const base = createInitialPulseState('2026-12-03T12:00:00.000Z')
    const { rerender } = render(
      <StepSheet {...makeProps('camp-check', { state: { ...base, feedback: { tone: 'success', title: 'Étape validée !', detail: 'OK' } } })} />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Étape validée !')
    expect(screen.queryByRole('button', { name: /CONTINUER|VALIDER/ })).not.toBeInTheDocument()

    rerender(<StepSheet {...makeProps('camp-check', { state: { ...base, feedback: { tone: 'danger', title: 'Action requise', detail: 'KO' } } })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Action requise')
    expect(screen.queryByRole('button', { name: 'CORRIGER' })).not.toBeInTheDocument()
  })
})
