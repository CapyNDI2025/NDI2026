import { stripVTControlCharacters } from 'node:util'
import { expect } from 'vitest'
import { seedState } from '../../src/features/account-lifecycle/seed.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'

/** Instant fixe des tests : 3 décembre 2026, 12:00 UTC. */
export const TEST_NOW = Date.UTC(2026, 11, 3, 12)

export function demoState(): LifecycleState {
  return seedState(TEST_NOW)
}

/** Service minimal en lecture : l'état de démo, figé à `TEST_NOW`. */
export function readOnlyService(state: LifecycleState = demoState()) {
  return { snapshot: () => ({ state, now: TEST_NOW }) }
}

/** Règles du défi : texte brut sans balise HTML, chaque ligne sur 80 colonnes au plus. */
export function expectTerminalText(text: string): string {
  const plain = stripVTControlCharacters(text)
  expect(plain).not.toMatch(/<[a-z!/]/i)
  for (const line of plain.split('\n')) {
    expect([...line].length, line).toBeLessThanOrEqual(80)
  }
  return plain
}
