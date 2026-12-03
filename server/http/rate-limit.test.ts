// @vitest-environment node
import type { IncomingMessage } from 'node:http'
import { describe, expect, it } from 'vitest'
import { clientKey, createRateLimiter } from './rate-limit.ts'

describe('createRateLimiter', () => {
  it('accepte une rafale jusqu\'à la capacité puis refuse', () => {
    const limiter = createRateLimiter({ capacity: 3, refillPerSecond: 1 })

    expect([limiter.allow('a', 0), limiter.allow('a', 0), limiter.allow('a', 0)]).toEqual([true, true, true])
    expect(limiter.allow('a', 0)).toBe(false)
  })

  it('recharge les jetons proportionnellement au temps écoulé', () => {
    const limiter = createRateLimiter({ capacity: 2, refillPerSecond: 2 })
    limiter.allow('a', 0)
    limiter.allow('a', 0)

    expect(limiter.allow('a', 250)).toBe(false)
    expect(limiter.allow('a', 500)).toBe(true)
    expect(limiter.allow('a', 500)).toBe(false)
  })

  it('plafonne la recharge à la capacité', () => {
    const limiter = createRateLimiter({ capacity: 2, refillPerSecond: 10 })
    limiter.allow('a', 0)

    expect(limiter.allow('a', 60_000)).toBe(true)
    expect(limiter.allow('a', 60_000)).toBe(true)
    expect(limiter.allow('a', 60_000)).toBe(false)
  })

  it('isole les clés entre elles', () => {
    const limiter = createRateLimiter({ capacity: 1, refillPerSecond: 0 })

    expect(limiter.allow('a', 0)).toBe(true)
    expect(limiter.allow('a', 0)).toBe(false)
    expect(limiter.allow('b', 0)).toBe(true)
  })

  it('évince la clé la plus ancienne au-delà de maxKeys et réinsère les clés consultées', () => {
    const limiter = createRateLimiter({ capacity: 1, refillPerSecond: 0, maxKeys: 2 })

    expect(limiter.allow('a', 0)).toBe(true)
    expect(limiter.allow('b', 0)).toBe(true)
    // `a` est consultée à nouveau : elle devient la plus récente, `b` la plus ancienne.
    expect(limiter.allow('a', 0)).toBe(false)
    expect(limiter.allow('c', 0)).toBe(true)
    // `a` est conservée avec son état épuisé.
    expect(limiter.allow('a', 0)).toBe(false)
    // `b` a été évincée : elle repart d'une capacité pleine.
    expect(limiter.allow('b', 0)).toBe(true)
  })

  it('applique maxKeys par défaut à 10 000 clés', () => {
    const limiter = createRateLimiter({ capacity: 1, refillPerSecond: 0 })

    expect(limiter.allow('first', 0)).toBe(true)
    expect(limiter.allow('first', 0)).toBe(false)
    for (let i = 0; i < 10_000; i++) {
      limiter.allow(`filler-${i}`, 0)
    }
    expect(limiter.allow('first', 0)).toBe(true)
  })

  it('ne produit jamais de jetons négatifs ni ne plante quand now recule', () => {
    const limiter = createRateLimiter({ capacity: 2, refillPerSecond: 1 })

    expect(limiter.allow('k', 1000)).toBe(true)
    expect(limiter.allow('k', 1000)).toBe(true)
    expect(limiter.allow('k', 500)).toBe(false)
    expect(limiter.allow('k', 0)).toBe(false)
    // Le temps de référence reste le plus récent vu : 1 s après 1000 ms donne un jeton.
    expect(limiter.allow('k', 2000)).toBe(true)
    expect(limiter.allow('k', 2000)).toBe(false)
  })

  it.each([
    ['capacité nulle', { capacity: 0, refillPerSecond: 1 }],
    ['capacité non finie', { capacity: Number.NaN, refillPerSecond: 1 }],
    ['recharge négative', { capacity: 1, refillPerSecond: -1 }],
    ['recharge non finie', { capacity: 1, refillPerSecond: Number.POSITIVE_INFINITY }],
    ['maxKeys nul', { capacity: 1, refillPerSecond: 1, maxKeys: 0 }],
    ['maxKeys non entier', { capacity: 1, refillPerSecond: 1, maxKeys: 1.5 }],
  ])('rejette des options invalides (%s)', (_label, options) => {
    expect(() => createRateLimiter(options)).toThrow(RangeError)
  })
})

function requestFrom(remoteAddress: string | undefined, forwardedFor?: string): IncomingMessage {
  const headers = forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor }
  return { socket: { remoteAddress }, headers } as unknown as IncomingMessage
}

describe('clientKey', () => {
  it('utilise l\'adresse distante du socket', () => {
    expect(clientKey(requestFrom('203.0.113.7'))).toBe('203.0.113.7')
  })

  it('renvoie "unknown" sans adresse distante', () => {
    expect(clientKey(requestFrom(undefined))).toBe('unknown')
  })

  it('ignore X-Forwarded-For quand le proxy n\'est pas de confiance', () => {
    expect(clientKey(requestFrom('10.0.0.2', '198.51.100.9'))).toBe('10.0.0.2')
    expect(clientKey(requestFrom('10.0.0.2', '198.51.100.9'), false)).toBe('10.0.0.2')
  })

  it.each([
    ['une seule adresse', '198.51.100.9', '198.51.100.9'],
    ['plusieurs adresses : la plus à droite', '192.0.2.1, 198.51.100.4,198.51.100.9', '198.51.100.9'],
    ['des espaces autour', '   198.51.100.9   ', '198.51.100.9'],
    ['des espaces entre adresses', '192.0.2.1 ,  198.51.100.9 ', '198.51.100.9'],
  ])('avec proxy de confiance : %s', (_label, header, expected) => {
    expect(clientKey(requestFrom('10.0.0.2', header), true)).toBe(expected)
  })

  it.each([
    ['sans en-tête', undefined],
    ['en-tête vide', ''],
    ['en-tête blanc', '   '],
    ['dernière adresse vide', '198.51.100.9,'],
  ])('avec proxy de confiance et %s : repli sur l\'adresse du socket', (_label, header) => {
    expect(clientKey(requestFrom('10.0.0.2', header), true)).toBe('10.0.0.2')
  })

  it('avec proxy de confiance, sans en-tête ni socket : "unknown"', () => {
    expect(clientKey(requestFrom(undefined), true)).toBe('unknown')
  })
})
