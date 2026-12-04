import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ComfortScope } from './ComfortScope.tsx'
import styles from './ComfortScope.module.css'

describe('ComfortScope', () => {
  it('applies the comfort class when enabled', () => {
    render(
      <ComfortScope enabled>
        <p>Contenu</p>
      </ComfortScope>,
    )
    expect(styles.comfort).toBeTruthy()
    expect(screen.getByText('Contenu').parentElement).toHaveClass(String(styles.comfort))
  })

  it('applies no class when disabled', () => {
    render(
      <ComfortScope enabled={false}>
        <p>Contenu</p>
      </ComfortScope>,
    )
    expect(screen.getByText('Contenu').parentElement).not.toHaveAttribute('class')
  })

  it.each([
    [true, ['layout', String(styles.comfort)]],
    [false, ['layout']],
  ])('keeps the layout class given by the page (enabled: %s)', (enabled, classes) => {
    render(
      <ComfortScope enabled={enabled} className="layout">
        <p>Contenu</p>
      </ComfortScope>,
    )
    expect(screen.getByText('Contenu').parentElement).toHaveAttribute('class', classes.join(' '))
  })
})
