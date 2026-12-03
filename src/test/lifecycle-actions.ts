import { screen } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'

/** Clique sur l'action, saisit le motif dans le champ `reasonLabel`, puis clique sur « Confirmer ». */
export async function confirmWithReason(
  user: ReturnType<typeof userEvent.setup>,
  actionName: string,
  reasonLabel: string,
  reason: string,
): Promise<void> {
  await user.click(screen.getByRole('button', { name: actionName }))
  await user.type(screen.getByLabelText(reasonLabel), reason)
  await user.click(screen.getByRole('button', { name: 'Confirmer' }))
}
