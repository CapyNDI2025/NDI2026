import { describe, expect, it, vi } from 'vitest'
import { FRENCH_TEXT, simplifyForAge, simplifyTextWithAI, type BrowserAIProvider } from './aiSimplifier.ts'

describe('aiSimplifier', () => {
  it('keeps text unchanged at step 0 and replaces jargon at step 1 without dropping facts', () => {
    const raw =
      'Transmission SRAM Apex 1x12 vitesses avec freinage hydraulique à disques. Pneus tubeless-ready de 45mm.'

    expect(simplifyForAge(raw, 0)).toBe(raw)

    const step1 = simplifyForAge(raw, 1)
    expect(step1).not.toContain('tubeless-ready')
    expect(step1.toLowerCase()).toContain('sans chambre à air')
    expect(step1).toContain('45mm')
  })

  it('swallows the « v » of « 1x12v » in the product title instead of leaving « levierv »', () => {
    expect(simplifyForAge('Vélo gravel SRAM Apex 1x12v, GRVL AF Beige', 1)).toBe(
      'Vélo gravel 12 vitesses simples sur un seul levier, GRVL AF Beige',
    )
  })

  it('progresses through kid and toddler stages and turns into gougougaga at step 4+', () => {
    const raw = 'Casque In-Mold léger de 275 g avec ventilation interne et réglage occipital.'

    const step2 = simplifyForAge(raw, 2)
    const step3 = simplifyForAge(raw, 3)
    const step4 = simplifyForAge(raw, 4)

    expect(step2).not.toBe(raw)
    expect(step3).not.toBe(step2)
    expect(step4.toLowerCase()).toContain('gougougaga')
    expect(step4.split(/\s+/).length).toBeGreaterThanOrEqual(4)
  })

  it('uses browser built-in AI provider when available and succeeds', async () => {
    const promptFn = vi.fn<(input: string) => Promise<string>>().mockResolvedValue(
      'Vélo trop cool avec 12 vitesses faciles.',
    )
    const provider: BrowserAIProvider = {
      availability: vi.fn<() => Promise<string>>().mockResolvedValue('available'),
      create: vi.fn<BrowserAIProvider['create']>().mockResolvedValue({
        prompt: promptFn,
        destroy: vi.fn<() => void>(),
      }),
    }

    const result = await simplifyTextWithAI('Texte technique complexe.', 2, provider)

    expect(result.source).toBe('browser-ai')
    expect(result.text).toBe('Vélo trop cool avec 12 vitesses faciles.')
    expect(provider.availability).toHaveBeenCalledWith(FRENCH_TEXT)
    expect(provider.create).toHaveBeenCalledWith(expect.objectContaining(FRENCH_TEXT))
  })

  it('falls back to deterministic age engine when browser AI is unavailable or throws', async () => {
    const failingProvider: BrowserAIProvider = {
      availability: vi.fn<() => Promise<string>>().mockRejectedValue(new Error('unsupported')),
      create: vi.fn<BrowserAIProvider['create']>(),
    }

    const result = await simplifyTextWithAI('Freinage hydraulique efficace.', 4, failingProvider)

    expect(result.source).toBe('local-engine')
    expect(result.text.toLowerCase()).toContain('gougougaga')
  })

  it('handles empty text, step 5+ baby talk, unavailable provider and blank AI responses', async () => {
    expect(simplifyForAge('   ', 2)).toBe('')
    expect(simplifyForAge('Cadre alu léger.', 5)).toBe('gougougaga gougougaga gougougaga.')

    const unavailable: BrowserAIProvider = {
      availability: vi.fn<() => Promise<string>>().mockResolvedValue('unavailable'),
      create: vi.fn<BrowserAIProvider['create']>(),
    }
    const res1 = await simplifyTextWithAI('Bouclette douce.', 1, unavailable)
    expect(res1.source).toBe('local-engine')

    const blankAI: BrowserAIProvider = {
      availability: vi.fn<() => Promise<string>>().mockResolvedValue('readily'),
      create: vi.fn<BrowserAIProvider['create']>().mockResolvedValue({
        prompt: vi.fn<(input: string) => Promise<string>>().mockResolvedValue('   '),
      }),
    }
    const res2 = await simplifyTextWithAI('Casque léger.', 3, blankAI)
    expect(res2.source).toBe('local-engine')
    expect(res2.text).toContain('Trop bien')
  })

  it('asks the browser model for baby talk from step 4', async () => {
    const promptFn = vi.fn<(input: string) => Promise<string>>().mockResolvedValue('areuh')
    const provider: BrowserAIProvider = {
      availability: vi.fn<() => Promise<string>>().mockResolvedValue('available'),
      create: vi.fn<BrowserAIProvider['create']>().mockResolvedValue({ prompt: promptFn }),
    }

    await simplifyTextWithAI('Texte.', 4, provider)
    expect(promptFn).toHaveBeenCalledWith(expect.stringContaining('gougougaga'))
  })

  it('auto-detects LanguageModel on globalThis when no provider argument is passed', async () => {
    const mockProvider: BrowserAIProvider = {
      availability: vi.fn<() => Promise<string>>().mockResolvedValue('available'),
      create: vi.fn<BrowserAIProvider['create']>().mockResolvedValue({
        prompt: vi.fn<(input: string) => Promise<string>>().mockResolvedValue('Texte tout simple.'),
      }),
    }
    const target = globalThis as { LanguageModel?: BrowserAIProvider }
    target.LanguageModel = mockProvider
    try {
      const result = await simplifyTextWithAI('Texte technique.', 1)
      expect(result).toEqual({ text: 'Texte tout simple.', source: 'browser-ai' })
    } finally {
      delete target.LanguageModel
    }
  })
})
