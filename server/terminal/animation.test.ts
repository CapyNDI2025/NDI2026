// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { startTestServer } from '../testing/http-server.ts'
import { drawFrame, loadFrames, playAnimation, tint } from './animation.ts'

const ESC = '\u001b['

describe('loadFrames', () => {
  it('unpacks thirty frames of the same size that fit the terminal', () => {
    const frames = loadFrames()
    const heights = new Set(frames.map((frame) => frame.split('\n').length))

    expect(frames).toHaveLength(30)
    expect(new Set(frames).size).toBeGreaterThan(10)
    expect(heights.size).toBe(1)
    expect(Math.max(...frames.flatMap((frame) => frame.split('\n').map((line) => line.length)))).toBeLessThanOrEqual(80)
  })
})

describe('tint', () => {
  it('colours runs by density and leaves spaces alone', () => {
    expect(tint(' .: =+ @# ')).toBe(` ${ESC}38;5;222m.:${ESC}0m ${ESC}38;5;208m=+${ESC}0m ${ESC}38;5;220m@#${ESC}0m `)
  })
})

describe('drawFrame', () => {
  it('clears each line and rewinds over the previous frame except the first time', () => {
    expect(drawFrame('ab\ncd', true)).toBe(`\r${ESC}2Kab\n\r${ESC}2Kcd\n`)
    expect(drawFrame('ab\ncd', false)).toBe(`${ESC}2A\r${ESC}2Kab\n\r${ESC}2Kcd\n`)
  })
})

describe('playAnimation', () => {
  const parts = { head: 'debut\n', frames: ['un', 'deux', 'trois'], tail: 'fin\n' }

  it('streams the head, every frame then the tail without buffering', async () => {
    const { url } = await startTestServer((_req, res) => void playAnimation(res, parts, 1))
    const response = await fetch(url)
    const text = stripVTControlCharacters(await response.text())

    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(response.headers.get('x-accel-buffering')).toBe('no')
    expect(response.headers.get('cache-control')).toBe('no-store, no-transform')
    expect(text).toBe('debut\n\run\n\rdeux\n\rtrois\nfin\n')
  })

  it('stops when the client hangs up', async () => {
    let finished: Promise<void> = Promise.resolve()
    const { url } = await startTestServer((_req, res) => {
      finished = playAnimation(res, { ...parts, frames: Array.from({ length: 1000 }, () => 'image') }, 5)
    })
    const controller = new AbortController()
    const response = await fetch(url, { signal: controller.signal })
    await response.body?.getReader().read()
    controller.abort()

    await expect(finished).resolves.toBeUndefined()
  })
})
