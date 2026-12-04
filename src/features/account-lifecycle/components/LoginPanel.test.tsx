import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ACTOR_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import { makeAccount, makeRequest, ADMIN, LEAD } from '../../../test/lifecycle-fixtures.ts'
import { LoginPanel } from './LoginPanel.tsx'

const MEMBER = makeAccount({
  id: 'account-member',
  status: 'active',
  request: makeRequest({ fullName: 'Léa Martin' }),
})
const PENDING = makeAccount({
  id: 'account-pending',
  status: 'submitted',
  request: makeRequest({ fullName: 'Noé Petit' }),
})
const CLOSED = makeAccount({
  id: 'account-closed',
  status: 'closed',
  request: makeRequest({ fullName: 'Inès Roux' }),
})

function renderPanel() {
  const onLogin = vi.fn<(id: string) => void>()
  const onRequestAccess = vi.fn<() => void>()
  render(
    <LoginPanel
      staff={[ADMIN, LEAD]}
      accounts={[MEMBER, PENDING, CLOSED]}
      onLogin={onLogin}
      onRequestAccess={onRequestAccess}
    />,
  )
  return { onLogin, onRequestAccess }
}

describe('LoginPanel', () => {
  it('states clearly that the demo has no password', () => {
    renderPanel()

    expect(screen.getByText(/Mode démonstration : aucun mot de passe/)).toBeInTheDocument()
  })

  it('lists the HQ staff with their role label', () => {
    renderPanel()

    expect(screen.getByRole('heading', { name: 'Équipe du QG' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: new RegExp(`${ADMIN.displayName}.*${ACTOR_ROLE_LABELS.admin}`) }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: new RegExp(`${LEAD.displayName}.*${ACTOR_ROLE_LABELS.lead}`) }),
    ).toBeInTheDocument()
  })

  it('lists expedition members with their status, but not closed accounts', () => {
    renderPanel()

    expect(screen.getByRole('heading', { name: "Membres d'expédition" })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: new RegExp(`${MEMBER.request.fullName}.*${STATUS_LABELS.active}`) }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: new RegExp(`${PENDING.request.fullName}.*${STATUS_LABELS.submitted}`) }),
    ).toBeInTheDocument()
    expect(screen.queryByText(CLOSED.request.fullName)).not.toBeInTheDocument()
  })

  it('calls onLogin with the staff id or the account id', async () => {
    const user = userEvent.setup()
    const { onLogin } = renderPanel()

    await user.click(screen.getByRole('button', { name: new RegExp(ADMIN.displayName) }))
    await user.click(screen.getByRole('button', { name: new RegExp(MEMBER.request.fullName) }))

    expect(onLogin).toHaveBeenNthCalledWith(1, ADMIN.id)
    expect(onLogin).toHaveBeenNthCalledWith(2, MEMBER.id)
  })

  it('tells namesakes apart by login, or by request e-mail before activation', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn<(id: string) => void>()
    const namesakes = [
      makeAccount({ id: 'lea-1', status: 'active', login: 'lea.martin' }),
      makeAccount({ id: 'lea-2', status: 'active', login: 'lea.martin2' }),
      makeAccount({ id: 'lea-3', request: makeRequest({ email: 'lea.m@expedition.example' }) }),
    ]
    render(<LoginPanel staff={[ADMIN]} accounts={namesakes} onLogin={onLogin} onRequestAccess={vi.fn<() => void>()} />)

    await user.click(screen.getByRole('button', { name: /Léa Martin.*lea\.martin2/ }))
    await user.click(screen.getByRole('button', { name: /Léa Martin.*lea\.martin(?!2)/ }))
    await user.click(screen.getByRole('button', { name: /Léa Martin.*lea\.m@expedition\.example/ }))

    expect(onLogin.mock.calls).toEqual([['lea-2'], ['lea-1'], ['lea-3']])
  })

  it('calls onRequestAccess from the primary button', async () => {
    const user = userEvent.setup()
    const { onRequestAccess } = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Demander un accès' }))

    expect(onRequestAccess).toHaveBeenCalledOnce()
  })
})
