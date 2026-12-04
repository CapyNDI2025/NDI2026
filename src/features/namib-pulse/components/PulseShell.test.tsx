import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import access from '../../account-lifecycle/components/AccessPage.module.css'
import comfortStyles from '../../comfort/ComfortScope.module.css'
import { COMFORT_STORAGE_KEY } from '../../comfort/useComfortMode.ts'
import styles from '../pulse.module.css'
import { PulseShell } from './PulseShell.tsx'

describe('PulseShell', () => {
  afterEach(() => window.localStorage.clear())

  it('puts the screen in the shared shell, full width, with the current page marked', () => {
    const { container } = render(<PulseShell current="montre"><h1>Écran</h1></PulseShell>)

    expect(container.firstChild).toHaveClass(String(access.namibTheme))
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Montre')
    const stage = screen.getByRole('heading', { name: 'Écran' }).parentElement
    expect(stage).toHaveClass(String(styles.stage))
    expect(screen.getByRole('main')).toContainElement(stage)
  })

  it('toggles the fatigue mode from the night band and remembers it', async () => {
    const user = userEvent.setup()
    const { container } = render(<PulseShell current="hq"><h1>Écran</h1></PulseShell>)
    const stage = screen.getByRole('heading', { name: 'Écran' }).parentElement
    expect(container.firstChild).toHaveAttribute('data-comfort', 'false')

    await user.click(screen.getByRole('button', { name: 'Mode fatigue' }))

    expect(screen.getByRole('button', { name: 'Mode fatigue' })).toHaveAttribute('aria-pressed', 'true')
    expect(stage).toHaveClass(String(comfortStyles.comfort))
    // Le bandeau (hors de la portée de confort) lit cet attribut pour couper ses transitions.
    expect(container.firstChild).toHaveAttribute('data-comfort', 'true')
    expect(window.localStorage.getItem(COMFORT_STORAGE_KEY)).toBe('true')
  })
})
