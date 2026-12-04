// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { homeView, liveSummaryLines } from './home.ts'
import { stillText } from './view.ts'

describe('homeView', () => {
  it('names the app, states its purpose in three lines and lists the commands', () => {
    const text = expectTerminalText(stillText(homeView('https://namib.example.org', demoState())))

    expect(text).toContain('NAMIB FLOW')
    expect(text).toContain('Compagnon de survie dans le Namib')
    expect(text).toContain('QG Star Command')
    expect(text).toContain('Mêmes données que le site')
    expect(text).toContain('COMMANDES')
    expect(text).toContain('curl -sL https://namib.example.org')
    expect(text.endsWith('\n')).toBe(true)
  })

  it('summarises the shared lifecycle state live', () => {
    expect(liveSummaryLines(demoState()).map((line) => stripVTControlCharacters(line))).toEqual([
      'QG EN DIRECT · 3 dossiers',
      '1 actif · 1 en attente · 1 en pause',
    ])
  })

  it('counts scheduled closures as active and singular dossiers without an s', () => {
    const [member] = demoState().accounts
    const state = { ...demoState(), accounts: [{ ...member!, status: 'closure_scheduled' as const }] }

    expect(liveSummaryLines(state).map((line) => stripVTControlCharacters(line))).toEqual([
      'QG EN DIRECT · 1 dossier',
      '1 actif · 0 en attente · 0 en pause',
    ])
  })

  it('explains how to play in six lines, then how to create a character', () => {
    const text = expectTerminalText(stillText(homeView('https://namib.example.org', demoState())))

    expect(text).toMatch(/▌ COMMENT JOUER\n {2}1\. Créez votre perso : le QG valide aussitôt son dossier\.\n/)
    expect(text).toContain('2. Chaque matin, 6 étapes : santé, camp, sortie, paquetage, GO/NO-GO, départ.')
    expect(text).toContain('3. En sortie, des imprévus surgissent : serpent, tempête, chaleur, batterie…')
    expect(text).toContain('4. Répondez juste : deux erreurs, et QrX16 vous évacue.')
    expect(text).toContain('5. Le soir, dormez : chaque aventurier vit son propre jour, à son rythme.')
    expect(text).toContain('6. Découvertes et imprévus maîtrisés font votre score. Le QG veille sur /qg.')
    expect(text).not.toContain('7.')
    expect(text).toContain('▌ CRÉER SON PERSO')
    expect(text).toContain('curl -sL -d "nom=Ada Lovelace&role=science&jours=7" \\\n      https://namib.example.org/nouveau')
    expect(text).not.toContain('Décision du QG')
  })
})
