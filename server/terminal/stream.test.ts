// @vitest-environment node
import type { ServerResponse } from 'node:http'
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { drawFrame, FRAME_DELAY_MS, playAnimation } from './stream.ts'

const ESC = '\u001b['

interface FakeResponse extends EventEmitter {
  readonly writes: string[]
  readonly head: { status: number; headers: Record<string, string> }
  ended: boolean
}

/** Réponse HTTP minimale : enregistre ce qu'on y écrit. */
function fakeResponse(): { readonly fake: FakeResponse; readonly res: ServerResponse } {
  const fake = Object.assign(new EventEmitter(), {
    writes: [] as string[],
    head: { status: 0, headers: {} as Record<string, string> },
    ended: false,
    setHeader: () => undefined,
    writeHead(status: number, headers: Record<string, string>) {
      fake.head.status = status
      fake.head.headers = headers
    },
    write(chunk: string) {
      fake.writes.push(chunk)
      return true
    },
    end(chunk: string, done: () => void) {
      fake.writes.push(chunk)
      fake.ended = true
      done()
    },
  })
  return { fake, res: fake as unknown as ServerResponse }
}

describe('drawFrame', () => {
  it('clears each line, and rewinds over the previous frame except the first time', () => {
    expect(drawFrame('ab\ncd', true)).toBe(`\r${ESC}2Kab\n\r${ESC}2Kcd\n`)
    expect(drawFrame('ab\ncd', false)).toBe(`${ESC}2A\r${ESC}2Kab\n\r${ESC}2Kcd\n`)
  })
})

describe('playAnimation', () => {
  const parts = { head: 'debut\n', frames: ['un', 'deux'], tail: 'fin\n' }

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('writes the head at once, then every frame, then the tail, and resolves', async () => {
    const { fake, res } = fakeResponse()
    const done = playAnimation(res, parts)

    expect(fake.head.status).toBe(200)
    expect(fake.head.headers['X-Accel-Buffering']).toBe('no')
    expect(fake.writes).toEqual(['debut\n'])
    await vi.advanceTimersByTimeAsync(FRAME_DELAY_MS * 3)
    await done

    expect(fake.writes).toEqual(['debut\n', drawFrame('un', true), drawFrame('deux', false), 'fin\n'])
    expect(fake.ended).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stops and clears its timer when the client closes', async () => {
    const { fake, res } = fakeResponse()
    const done = playAnimation(res, { ...parts, frames: Array.from({ length: 100 }, () => 'image') }, 10)
    await vi.advanceTimersByTimeAsync(25)
    fake.emit('close')
    await done

    expect(vi.getTimerCount()).toBe(0)
    expect(fake.ended).toBe(false)
    const written = fake.writes.length
    await vi.advanceTimersByTimeAsync(100)
    expect(fake.writes).toHaveLength(written)
  })
})
