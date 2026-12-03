import { randomUUID } from 'node:crypto'

/** Source d'identifiants en production : UUID v4 générés par `crypto.randomUUID`. */
export function createIdSource(): { readonly next: () => string } {
  return {
    next: () => randomUUID(),
  }
}
