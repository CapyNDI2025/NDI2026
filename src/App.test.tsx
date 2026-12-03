import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  beforeEach(() => window.localStorage.clear())

  afterEach(() => {
    window.history.pushState({}, '', '/')
    window.localStorage.clear()
  })

  it('renders the explorer single-screen flow on /', () => {
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progression de la séquence du jour' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /1\. Bilan santé matinal/ })).toBeInTheDocument()
  })

  it('renders the Star Command HQ view on /hq', () => {
    window.history.pushState({}, '', '/hq')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /Star Command/ })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Simulateur d’événements' })).toBeInTheDocument()
  })
})
