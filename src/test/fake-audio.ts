import { vi } from 'vitest'
import type { AudioContextLike } from '../features/account-lifecycle/feedback/audio.ts'

function fakeParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn<(value: number, at: number) => void>(),
    linearRampToValueAtTime: vi.fn<(value: number, at: number) => void>(),
    exponentialRampToValueAtTime: vi.fn<(value: number, at: number) => void>(),
  }
}

function fakeOscillator() {
  return {
    type: '',
    frequency: fakeParam(),
    connect: vi.fn<(node: unknown) => void>(),
    start: vi.fn<(at: number) => void>(),
    stop: vi.fn<(at: number) => void>(),
  }
}

/** `AudioContext` factice : `oscillators` garde chaque note créée, `currentTime` vaut 10. */
export function fakeAudioContext(state: AudioContextState = 'running', resume: () => Promise<void> = () => Promise.resolve()) {
  const oscillators: Array<ReturnType<typeof fakeOscillator>> = []
  const ctx = {
    currentTime: 10,
    destination: {},
    state,
    resume: vi.fn<() => Promise<void>>(resume),
    createGain: vi.fn<() => unknown>(() => ({ gain: fakeParam(), connect: vi.fn<(node: unknown) => void>() })),
    createOscillator: vi.fn<() => ReturnType<typeof fakeOscillator>>(() => {
      const osc = fakeOscillator()
      oscillators.push(osc)
      return osc
    }),
  }
  return { ctx: ctx as unknown as AudioContextLike, mock: ctx, oscillators }
}
