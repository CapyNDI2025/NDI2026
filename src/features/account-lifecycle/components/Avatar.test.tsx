import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ADMIN } from '../../../test/lifecycle-fixtures.ts'
import { AVATAR_TONES, colorIndex } from '../avatar.ts'
import shared from '../shared.module.css'
import { Avatar } from './Avatar.tsx'

describe('Avatar', () => {
  it('shows the initials in the tone drawn from the id', () => {
    render(<Avatar id={ADMIN.id} name={ADMIN.displayName} />)
    const initials = screen.getByText('CD')

    expect(initials).toHaveAttribute('aria-hidden', 'true')
    expect(initials.parentElement).toHaveAttribute('data-tone', String(colorIndex(ADMIN.id, AVATAR_TONES)))
  })

  it('gives its name to screen readers when it stands alone', () => {
    render(<Avatar id={ADMIN.id} name={ADMIN.displayName} />)
    const name = screen.getByText('Camille Durand')

    expect(name).toHaveClass(String(shared.srOnly))
    expect(name.parentElement).not.toHaveAttribute('aria-hidden')
  })

  it('hides itself from screen readers when the name is written next to it', () => {
    render(<Avatar id={ADMIN.id} name={ADMIN.displayName} decorative />)

    expect(screen.queryByText('Camille Durand')).toBeNull()
    expect(screen.getByText('CD').parentElement).toHaveAttribute('aria-hidden', 'true')
  })
})
