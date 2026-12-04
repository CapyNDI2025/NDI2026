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

/**
 * Place le curseur dans `field` puis colle `value` : un seul événement, au lieu d'un rendu par caractère.
 * À utiliser quand la frappe touche par touche n'est pas l'objet du test (avec `userEvent.setup({ delay: null })`).
 */
export async function pasteInto(user: ReturnType<typeof userEvent.setup>, field: HTMLElement, value: string): Promise<void> {
  await user.click(field)
  await user.paste(value)
}

export interface Deferred<T> {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
  readonly reject: (reason: unknown) => void
}

/** Promesse réglée à la main par le test, pour observer l'interface pendant une action en cours. */
export function deferred<T>(): Deferred<T> {
  const settle: Array<(value: T) => void> = []
  const fail: Array<(reason: unknown) => void> = []
  const promise = new Promise<T>((resolve, reject) => {
    settle.push(resolve)
    fail.push(reject)
  })
  return { promise, resolve: (value) => settle.forEach((fn) => fn(value)), reject: (reason) => fail.forEach((fn) => fn(reason)) }
}
