import type { GameResult, RunState } from './types.ts'

/** Refus : la partie est renvoyée telle quelle. */
export function refuse(run: RunState, message: string): GameResult {
  return { run, accepted: false, message }
}

export function accept(run: RunState, message: string): GameResult {
  return { run, accepted: true, message }
}
