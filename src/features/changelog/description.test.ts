import { describe, expect, it } from 'vitest'
import { parsePulls, pullDescription } from './description.ts'

const TEMPLATE_ONLY = '## Description\n\n<!-- Micro-incrément TPS -->\n\n## Checklist\n\n- [ ] Branche courte issue de main'

const words = (count: number, word: string) => Array.from({ length: count }, () => word).join(' ')

describe('pullDescription', () => {
  it.each([
    [
      'the first paragraph of the Description section',
      'Contexte hors section\n\n## Description\n\nPremière ligne.\nSuite de la ligne.\n\nSecond paragraphe.\n\n## Checklist\n- [x] fait',
      'Première ligne. Suite de la ligne.',
    ],
    ['the first paragraph of a body without section', 'Wire / to the journey.\n\nMore details.', 'Wire / to the journey.'],
    ['nothing for a section holding only the template comment', TEMPLATE_ONLY, ''],
    ['the text after a heading of a body without section', '# Titre\n\nTexte utile', 'Texte utile'],
    ['a section that ends the body', '## Description\n\nDernier mot.', 'Dernier mot.'],
    ['a body written with Windows line endings', '## Description\r\n\r\nLigne Windows\r\n', 'Ligne Windows'],
    ['bold, underline bold and code without their marks', 'Un **gras**, un __autre__ et `npm run check`.', 'Un gras, un autre et npm run check.'],
    ['list items without their bullets', '## Description\n- **Données** : CI\n* page /log\n+ fin', 'Données : CI page /log fin'],
    ['links reduced to their text', 'Voir [la PR](https://example.org/pr) et [le plan](plan.md).', 'Voir la PR et le plan.'],
    ['a closing bracket without opening one as is', 'crochet ](sans ouverture)', 'crochet ](sans ouverture)'],
    ['a link without closing parenthesis as is', 'lien [ouvert](sans fermeture', 'lien [ouvert](sans fermeture'],
  ])('gives %s', (_label, body, expected) => {
    expect(pullDescription(body)).toBe(expected)
  })

  it.each([
    ['keeps a text of 280 characters whole', 'a'.repeat(280), 'a'.repeat(280)],
    ['cuts a longer text on the last word boundary', words(100, 'mot'), `${words(70, 'mot')}…`],
    ['drops the punctuation left before the ellipsis', words(100, 'mot,'), `${words(55, 'mot,')} mot…`],
    ['cuts a single word longer than the limit', 'a'.repeat(300), `${'a'.repeat(280)}…`],
  ])('%s', (_label, body, expected) => {
    expect(pullDescription(body)).toBe(expected)
  })
})

describe('parsePulls', () => {
  it('maps each merged pull request number to its description', () => {
    const pulls = parsePulls([
      { number: 118, title: 'feat(changelog): add /log', body: '## Description\n\nNouvelle page **/log**.', merged_at: '2026-12-04' },
      { number: 65, title: 'chore: template only', body: TEMPLATE_ONLY, merged_at: '2026-12-03' },
    ])

    expect([...pulls]).toEqual([[118, 'Nouvelle page /log.']])
  })

  it.each([null, 'texte', { pulls: [] }])('gives no description for the invalid document %j', (json) => {
    expect(parsePulls(json).size).toBe(0)
  })

  it.each([
    ['null', null],
    ['a number that is not an integer', { number: '12', body: 'Texte' }],
    ['an empty body sent as null', { number: 12, body: null }],
  ])('skips a pull request with %s', (_label, invalid) => {
    expect([...parsePulls([invalid, { number: 7, body: 'Texte' }]).keys()]).toEqual([7])
  })
})
