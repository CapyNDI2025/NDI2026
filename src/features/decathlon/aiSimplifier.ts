export interface BrowserAISession {
  readonly prompt: (input: string) => Promise<string>
  readonly destroy?: () => void
}

/** Langue d'entrée et de sortie annoncée au modèle du navigateur (Prompt API). */
export interface BrowserAILanguages {
  readonly expectedInputs: readonly { readonly type: 'text'; readonly languages: readonly string[] }[]
  readonly expectedOutputs: readonly { readonly type: 'text'; readonly languages: readonly string[] }[]
}

export interface BrowserAIProvider {
  readonly availability: (options?: BrowserAILanguages) => Promise<string>
  readonly create: (options?: BrowserAILanguages & { readonly systemPrompt?: string }) => Promise<BrowserAISession>
}

/** Fiches en français : sans langue annoncée, Chrome avertit dans la console et ne garantit pas la sortie. */
export const FRENCH_TEXT: BrowserAILanguages = {
  expectedInputs: [{ type: 'text', languages: ['fr'] }],
  expectedOutputs: [{ type: 'text', languages: ['fr'] }],
}

export interface SimplificationResult {
  readonly text: string
  readonly source: 'browser-ai' | 'local-engine'
}

const TEEN_REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/tubeless-ready/gi, 'montables sans chambre à air'],
  [/freinage hydraulique(?:\s+à disques)?/gi, 'freins puissants même sous la pluie'],
  [/sram apex(?: mécanique)? 1x12(?:v\b|\s+vitesses)?/gi, '12 vitesses simples sur un seul levier'],
  [/bikepacking/gi, 'voyage à vélo avec sacoches'],
  [/bouclette haute densité/gi, 'tissu épais et moelleux'],
  [/bouclette/gi, 'tissu épais et doux'],
  [/in-mold/gi, 'coque solide collée'],
  [/réglage occipital/gi, 'molette derrière la tête'],
  [/autoportante/gi, 'qui tient toute seule'],
  [/aluminium 6061/gi, 'aluminium léger'],
  [/élasthanne/gi, 'fibre souple'],
]

const KID_REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/ventilation interne/gi, 'trous pour faire passer l’air frais'],
  [/imperméabilité/gi, 'protection contre la pluie'],
  [/garantie/gi, 'promesse de réparation'],
  [/transmission/gi, 'vitesses'],
  [/composants/gi, 'pièces'],
  [/accessoires/gi, 'petits trucs en plus'],
  [/caractéristiques|spécifications/gi, 'détails'],
  [/obscurité/gi, 'noir complet pour bien dormir'],
]

const TODDLER_REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/vélo gravel/gi, 'gros vélo tout-terrain'],
  [/chaussettes/gi, 'petites chaussettes douces'],
  [/casque/gi, 'chapeau costaud'],
  [/tente/gi, 'cabane'],
  [/confortable/gi, 'tout doux'],
  [/résistance/gi, 'super force'],
  [/puissants/gi, 'très forts'],
  [/facile/gi, 'super fastoche'],
]

const BABY_SYLLABLES: readonly string[] = [
  'gougougaga',
  'areuh',
  'gougou',
  'gaga',
  'dada',
  'baba',
  'bouboum',
]

function applyReplacements(text: string, pairs: readonly (readonly [RegExp, string])[]): string {
  let out = text
  for (const [pattern, replacement] of pairs) {
    out = out.replaceAll(pattern, replacement)
  }
  return out
}

function toBabyTalk(text: string, step: number): string {
  const tokens = text.split(/\s+/).filter((token) => token.length > 0)
  const translated = tokens.map((token, idx) => {
    const trailingPunct = /[.,!?;:]+$/.exec(token)?.[0] ?? ''
    if (idx === 0 || step >= 5) {
      return `gougougaga${trailingPunct}`
    }
    // Le modulo garde l'indice dans le tableau : la syllabe existe toujours.
    return `${BABY_SYLLABLES[(idx + step) % BABY_SYLLABLES.length]}${trailingPunct}`
  })

  return translated.join(' ')
}

export function simplifyForAge(rawText: string, step: number): string {
  const cleaned = rawText.replaceAll(/\s+/g, ' ').trim()
  if (!cleaned || step <= 0) return cleaned

  if (step >= 4) {
    return toBabyTalk(cleaned, step)
  }

  let output = applyReplacements(cleaned, TEEN_REPLACEMENTS)
  if (step >= 2) {
    output = applyReplacements(output, KID_REPLACEMENTS)
  }
  if (step >= 3) {
    output = applyReplacements(output, TODDLER_REPLACEMENTS)
    return `Trop bien : ${output}`
  }
  return output
}

function getGlobalBrowserAI(): BrowserAIProvider | undefined {
  const candidate = (globalThis as { readonly LanguageModel?: BrowserAIProvider }).LanguageModel
  if (candidate && typeof candidate.availability === 'function' && typeof candidate.create === 'function') {
    return candidate
  }
  return undefined
}

function describeAgePersona(step: number): string {
  if (step === 1) return 'un ado de 14 ans (clair, sans jargon, en gardant toutes les infos)'
  if (step === 2) return 'un enfant de 8 ans (très simple et imagé, en gardant toutes les infos)'
  if (step === 3) return 'un tout-petit de 3 ans (mots très simples de maternelle, en gardant les idées)'
  return 'un bébé qui parle uniquement en gougougaga et areuh'
}

async function tryBrowserAI(
  provider: BrowserAIProvider,
  rawText: string,
  step: number,
): Promise<string | null> {
  const status = await provider.availability(FRENCH_TEXT)
  if (status !== 'available' && status !== 'readily') {
    return null
  }
  const session = await provider.create({
    ...FRENCH_TEXT,
    systemPrompt:
      'Réécris en français pour la tranche d’âge demandée sans supprimer les informations importantes.',
  })
  const promptText = `Réécris ce texte pour ${describeAgePersona(step)} : ${rawText}`
  const response = (await session.prompt(promptText)).trim()
  session.destroy?.()
  return response.length > 0 ? response : null
}

export async function simplifyTextWithAI(
  rawText: string,
  step: number,
  provider: BrowserAIProvider | undefined = getGlobalBrowserAI(),
): Promise<SimplificationResult> {
  if (provider) {
    try {
      const response = await tryBrowserAI(provider, rawText, step)
      if (response) {
        return { text: response, source: 'browser-ai' }
      }
    } catch {
      // Fallback transparently to the deterministic age engine.
    }
  }

  return {
    text: simplifyForAge(rawText, step),
    source: 'local-engine',
  }
}
