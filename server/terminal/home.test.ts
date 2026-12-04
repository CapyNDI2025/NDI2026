// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { crowdedState } from '../testing/terminal-runs.ts'
import { homeView, liveSummaryLines } from './home.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

function home(): string {
  return expectTerminalText(stillText(homeView(SITE, demoState())))
}

describe('homeView', () => {
  it('states its purpose in exactly three lines of 40 columns, right under the name', () => {
    const { panel } = homeView(SITE, demoState())
    const purpose = panel.slice(3, panel.indexOf('', 3))

    expect(stripVTControlCharacters(panel[1] ?? '')).toBe('NAMIBPULSE')
    expect(purpose).toEqual([
      'Léa Martin traverse le Namib, jour 47,',
      'montre NamibPulse X1, robot-mule QrX16.',
      'Le QG Star Command veille sur elle.',
    ])
    for (const line of purpose) expect([...line].length).toBeLessThanOrEqual(40)
  })

  it('tells the cockpit story beside the scene and lists the commands', () => {
    const text = home()

    expect(text).toMatch(/│ NAMIBPULSE +Liaison satellite bas débit │/)
    expect(text).toContain('COMMENT JOUER')
    expect(text).toContain('COMMANDES')
    expect(text).toContain(`curl -sL ${SITE}`)
    expect(text.endsWith('\n')).toBe(true)
  })

  it('points to the web screens, with the demo accounts read from the shared state', () => {
    const text = home()

    expect(text).toContain('▌ LE MÊME COCKPIT DANS UN NAVIGATEUR')
    expect(text).toMatch(/▸ \/montre +Jumeau de la montre NamibPulse X1 · navigateur\n/)
    expect(text).toMatch(/▸ \/hq +Star Command, la salle du QG · aussi en curl\n/)
    expect(text).toMatch(/▸ \/acces +Comptes Camille, Sacha, Léa, Inès, Noé · aussi en curl\n/)
  })

  it('shortens the account list when the register is crowded', () => {
    const text = expectTerminalText(stillText(homeView(SITE, crowdedState(12, (index) => `Bénévole${index} Désert`))))

    expect(text).toMatch(/Comptes Camille, Sacha, Léa, .+… · aussi en curl\n/)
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
    const text = home()

    expect(text).toMatch(/▌ COMMENT JOUER\n {2}1\. Créez votre perso : le QG valide aussitôt son dossier\.\n/)
    expect(text).toContain('2. Chaque matin, 6 étapes : santé, camp, sortie, paquetage, GO/NO-GO, départ.')
    expect(text).toContain('3. En sortie, des imprévus surgissent : serpent, tempête, chaleur, batterie…')
    expect(text).toContain('4. Répondez juste : deux erreurs, et QrX16 vous évacue.')
    expect(text).toContain('5. Le soir, dormez : chaque aventurier vit son propre jour, à son rythme.')
    expect(text).toContain('6. Découvertes et imprévus maîtrisés font votre score. Le QG veille sur /qg.')
    expect(text).not.toContain('7.')
    expect(text).toContain('▌ CRÉER SON PERSO')
    expect(text).toContain(`curl -sL -d "nom=Ada Lovelace&role=science&jours=7" \\\n      ${SITE}/nouveau`)
    expect(text).not.toContain('Décision du QG')
  })
})
