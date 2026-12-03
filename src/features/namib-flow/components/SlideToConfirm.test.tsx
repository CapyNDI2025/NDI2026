import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SlideToConfirm } from './SlideToConfirm.tsx'

describe('SlideToConfirm', () => {
  it('resets below threshold on release and confirms once past 85%', () => {
    const onConfirm = vi.fn<() => void>()
    render(
      <SlideToConfirm
        label="Glisser pour déclencher évacuation QrX16"
        confirmedLabel="Évacuation déclenchée"
        tone="danger"
        onConfirm={onConfirm}
      />,
    )

    const slider = screen.getByRole('slider', { name: 'Glisser pour déclencher évacuation QrX16' })
    fireEvent.change(slider, { target: { value: '45' } })
    fireEvent.pointerUp(slider)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(slider).toHaveValue('0')

    fireEvent.change(slider, { target: { value: '90' } })
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Évacuation déclenchée')).toBeInTheDocument()
    expect(slider).toBeDisabled()
  })

  it('ignores changes when disabled', () => {
    const onConfirm = vi.fn<() => void>()
    render(
      <SlideToConfirm
        label="Glisser pour confirmer"
        confirmedLabel="Confirmé"
        tone="warning"
        disabled
        onConfirm={onConfirm}
      />,
    )

    const slider = screen.getByRole('slider', { name: 'Glisser pour confirmer' })
    fireEvent.change(slider, { target: { value: '100' } })
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
