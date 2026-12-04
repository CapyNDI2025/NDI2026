import { stripVTControlCharacters } from 'node:util'
import { expect, onTestFinished } from 'vitest'
import { seedState } from '../../src/features/account-lifecycle/seed.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { openDatabase } from '../db/database.ts'
import { createRunRepository } from '../game/repository.ts'
import { createGameService } from '../game/service.ts'
import { createEventHub } from '../http/sse.ts'
import { createLifecycleRepository } from '../lifecycle/repository.ts'
import { createLifecycleService } from '../lifecycle/service.ts'

/** Instant fixe des tests : 3 décembre 2026, 12:00 UTC. */
export const TEST_NOW = Date.UTC(2026, 11, 3, 12)

export function demoState(): LifecycleState {
  return seedState(TEST_NOW)
}

/** Vrai service du cycle de vie sur une base en mémoire, horloge figée à `TEST_NOW`, fermé en fin de test. */
export function liveService() {
  const db = openDatabase(':memory:')
  onTestFinished(() => db.close())
  let counter = 0
  const next = (): string => {
    counter += 1
    return `id-${counter}`
  }
  return createLifecycleService({
    repository: createLifecycleRepository(db),
    hub: createEventHub(),
    ids: { next },
    realNow: () => TEST_NOW,
  })
}

/** Vrai service de jeu sur une base en mémoire, fermée en fin de test. */
export function liveGame() {
  const db = openDatabase(':memory:')
  onTestFinished(() => db.close())
  return createGameService(createRunRepository(db))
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
