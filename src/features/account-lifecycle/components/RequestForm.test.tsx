import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { pasteInto } from '../../../test/lifecycle-actions.ts'
import type { SavedDraft } from '../request-draft.ts'
import type { AccessRequest } from '../types.ts'
import { EMPTY_DRAFT } from '../validation.ts'
import { RequestForm } from './RequestForm.tsx'

function setup(busy = false) {
  const onSubmit = vi.fn<(request: AccessRequest) => void>()
  const onCancel = vi.fn<() => void>()
  const onDraftChange = vi.fn<(saved: SavedDraft) => void>()
  // delay: null removes the setTimeout(0) userEvent waits between keystrokes: the form is typed
  // synchronously, so a CPU-starved CI worker cannot push the long flows past the 5 s test timeout.
  const user = userEvent.setup({ delay: null })
  render(<RequestForm today="2026-12-03" busy={busy} onDraftChange={onDraftChange} onSubmit={onSubmit} onCancel={onCancel} />)
  return { user, onSubmit, onCancel, onDraftChange }
}

type User = ReturnType<typeof userEvent.setup>

async function fillIdentity(user: User) {
  await pasteInto(user, screen.getByLabelText(/^Nom complet/), '  Amelie Roche ')
  await pasteInto(user, screen.getByLabelText(/^Adresse e-mail/), 'amelie@qg.fr')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
}

async function fillMission(user: User) {
  await user.selectOptions(screen.getByLabelText(/^Rôle dans l’expédition/), 'medic')
  await pasteInto(user, screen.getByLabelText(/^Début de mission/), '2026-12-10')
  await pasteInto(user, screen.getByLabelText(/^Fin de mission/), '2026-12-20')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
}

describe('RequestForm', () => {
  it('reports the typed fields and the current step as a draft', async () => {
    const { user, onDraftChange } = setup()
    expect(onDraftChange).toHaveBeenLastCalledWith({ draft: EMPTY_DRAFT, step: 0 })
    await fillIdentity(user)
    expect(onDraftChange).toHaveBeenLastCalledWith({
      draft: { ...EMPTY_DRAFT, fullName: '  Amelie Roche ', email: 'amelie@qg.fr' },
      step: 1,
    })
  })

  it('announces the current step', () => {
    setup()
    expect(screen.getByText('Étape 1 sur 3 : Identité')).toBeInTheDocument()
  })

  it('completes the whole flow with the keyboard and submits a trimmed request', async () => {
    const { user, onSubmit } = setup()
    await user.click(screen.getByLabelText(/^Nom complet/))
    await user.keyboard('  Ada {Tab}ada@qg.fr{Enter}')
    expect(screen.getByText('Étape 2 sur 3 : Mission')).toBeInTheDocument()
    await fillMission(user)
    expect(screen.getByText('Étape 3 sur 3 : Équipement et motivation')).toBeInTheDocument()
    // getByRole walks the whole accessibility tree (~0.4 s on a starved CPU): scope the checkbox queries to the group.
    const equipment = within(screen.getByRole('group', { name: /Équipement/ }))
    await user.click(equipment.getByRole('checkbox', { name: 'Trousse médicale' }))
    await user.click(equipment.getByRole('checkbox', { name: 'Balise GPS de détresse' }))
    await user.click(equipment.getByRole('checkbox', { name: 'Balise GPS de détresse' }))
    await pasteInto(user, screen.getByLabelText(/^Motivation/), '  Soutien médical pour la traversée. ')
    await user.click(screen.getByRole('button', { name: 'Envoyer la demande' }))
    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Ada',
      email: 'ada@qg.fr',
      expeditionRole: 'medic',
      missionStart: '2026-12-10',
      missionEnd: '2026-12-20',
      equipment: ['medical-kit'],
      motivation: 'Soutien médical pour la traversée.',
    })
  })

  it('blocks the first step, links errors and focuses the error summary', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Suivant' }))
    const name = screen.getByLabelText(/^Nom complet/)
    expect(screen.getByRole('region', { name: '2 erreurs à corriger' })).toHaveFocus()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription(/Indiquez votre nom/)
    expect(screen.getByLabelText(/^Adresse e-mail/)).toHaveAccessibleDescription(/adresse e-mail valide/)
    expect(screen.getByText('Étape 1 sur 3 : Identité')).toBeInTheDocument()
  })

  it('clears the error state once the step is valid', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Suivant' }))
    await fillIdentity(user)
    expect(screen.getByLabelText(/^Rôle dans l’expédition/)).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByText(/Indiquez votre nom/)).not.toBeInTheDocument()
  })

  it('validates the mission step and focuses the role', async () => {
    const { user } = setup()
    await fillIdentity(user)
    await user.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.getByRole('region', { name: '3 erreurs à corriger' })).toHaveFocus()
    expect(screen.getByLabelText(/^Début de mission/)).toHaveAccessibleDescription(/début de mission/)
    expect(screen.getByLabelText(/^Fin de mission/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps later-step errors hidden and refuses a past start date', async () => {
    const { user } = setup()
    await fillIdentity(user)
    await user.selectOptions(screen.getByLabelText(/^Rôle dans l’expédition/), 'explorer')
    await pasteInto(user, screen.getByLabelText(/^Début de mission/), '2026-12-01')
    await pasteInto(user, screen.getByLabelText(/^Fin de mission/), '2026-12-05')
    await user.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.getByRole('region', { name: '1 erreur à corriger' })).toHaveFocus()
    expect(screen.getAllByText(/ne peut pas être dans le passé/)).toHaveLength(2)
    expect(screen.queryByText(/entre 10 et 500/)).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Équipement/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Fin de mission/)).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the motivation error on the last step', async () => {
    const { user, onSubmit } = setup()
    await fillIdentity(user)
    await fillMission(user)
    await pasteInto(user, screen.getByLabelText(/^Motivation/), 'court')
    await user.click(screen.getByRole('button', { name: 'Envoyer la demande' }))
    expect(screen.getByRole('region', { name: '1 erreur à corriger' })).toHaveFocus()
    expect(screen.getByLabelText(/^Motivation/)).toHaveAccessibleDescription(/entre 10 et 500/)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('goes back with Précédent and keeps typed values', async () => {
    const { user } = setup()
    await fillIdentity(user)
    expect(screen.queryByRole('button', { name: 'Précédent' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByText('Étape 1 sur 3 : Identité')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Adresse e-mail/)).toHaveValue('amelie@qg.fr')
    expect(screen.queryByRole('button', { name: 'Précédent' })).not.toBeInTheDocument()
  })

  it('lists the three steps and marks the current one', async () => {
    const { user } = setup()
    const items = screen.getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Identité', 'Mission', 'Équipement et motivation'])
    expect(items[0]).toHaveAttribute('aria-current', 'step')
    await fillIdentity(user)
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step')
    expect(screen.getAllByRole('listitem')[0]).not.toHaveAttribute('aria-current')
  })

  it('moves focus to the first field of the new step, forwards and backwards', async () => {
    const { user } = setup()
    await fillIdentity(user)
    expect(screen.getByLabelText(/^Rôle dans l’expédition/)).toHaveFocus()
    await fillMission(user)
    expect(screen.getByRole('checkbox', { name: 'Téléphone satellite' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByLabelText(/^Rôle dans l’expédition/)).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByLabelText(/^Nom complet/)).toHaveFocus()
  })

  it('disables the submit button while the request is being sent', () => {
    setup(true)
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeEnabled()
  })

  it('cancels straight away when nothing was typed', async () => {
    const { user, onCancel } = setup()
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('asks before abandoning typed input, focuses the confirmation and keeps typing on request', async () => {
    const { user, onCancel } = setup()
    await pasteInto(user, screen.getByLabelText(/^Nom complet/), 'Ada')
    const cancel = screen.getByRole('button', { name: 'Annuler' })
    await user.click(cancel)

    expect(onCancel).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Abandonner la demande ?')
    expect(screen.getByRole('button', { name: 'Oui, abandonner' })).toHaveFocus()
    expect(cancel).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Continuer la saisie' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(cancel).toHaveFocus()
    expect(screen.getByLabelText(/^Nom complet/)).toHaveValue('Ada')
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('abandons the request once confirmed', async () => {
    const { user, onCancel } = setup()
    await pasteInto(user, screen.getByLabelText(/^Nom complet/), 'Ada')
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    await user.click(screen.getByRole('button', { name: 'Oui, abandonner' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('marks every required field with a visible text and aria-required', async () => {
    const { user } = setup()
    const name = screen.getByLabelText(/^Nom complet/)
    expect(name).toHaveAccessibleName('Nom complet (obligatoire)')
    expect(name).toHaveAttribute('aria-required', 'true')
    expect(screen.getByLabelText(/^Adresse e-mail/)).toHaveAttribute('aria-required', 'true')
    await fillIdentity(user)
    expect(screen.getByLabelText(/^Rôle dans l’expédition/)).toHaveAttribute('aria-required', 'true')
    expect(screen.getByText('Fin de mission', { exact: false })).toHaveTextContent('(obligatoire)')
    await fillMission(user)
    expect(screen.getByLabelText(/^Motivation/)).toHaveAttribute('aria-required', 'true')
    expect(screen.getByRole('group', { name: /facultatif/ })).not.toHaveAttribute('aria-required')
  })

  it('moves focus from a summary link to the faulty field and drops the summary once fixed', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Suivant' }))
    await user.click(screen.getByRole('button', { name: /^Adresse e-mail : / }))
    expect(screen.getByLabelText(/^Adresse e-mail/)).toHaveFocus()
    await fillIdentity(user)
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('does not stack alert and live regions in the summary', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    const summary = screen.getByRole('region')
    expect(summary).toHaveAttribute('tabindex', '-1')
    expect(summary).not.toHaveAttribute('aria-live')
  })
})
