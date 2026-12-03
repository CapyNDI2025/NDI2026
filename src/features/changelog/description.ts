/** Pull request fusionnée telle que la CI l'extrait de l'API GitHub (`public/pulls.json`), réduite à ce qui sert ici. */
interface RawPull {
  readonly number: number
  readonly body: string
}

const SECTION = '## description'
const BULLETS: readonly string[] = ['- ', '* ', '+ ']
const MAX_LENGTH = 280

function isRawPull(value: unknown): value is RawPull {
  if (typeof value !== 'object' || value === null) return false
  const { number, body } = value as Record<string, unknown>
  return Number.isInteger(number) && typeof body === 'string'
}

/** Lignes de la section « ## Description » jusqu'au titre suivant, ou tout le corps s'il n'en a pas. */
function sectionOf(lines: readonly string[]): readonly string[] {
  const start = lines.findIndex((line) => line.trim().toLowerCase() === SECTION)
  if (start === -1) return lines
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.trimStart().startsWith('#'))
  return end === -1 ? rest : rest.slice(0, end)
}

/** Premier paragraphe : lignes consécutives non vides, hors titres et commentaires HTML. */
function firstParagraph(lines: readonly string[]): string[] {
  const paragraph: string[] = []
  for (const line of lines.map((text) => text.trim())) {
    const isText = line !== '' && !line.startsWith('#') && !line.startsWith('<!--')
    if (isText) paragraph.push(line)
    else if (paragraph.length > 0) break
  }
  return paragraph
}

function stripBullet(line: string): string {
  return BULLETS.some((bullet) => line.startsWith(bullet)) ? line.slice(2) : line
}

/** `[texte](url)` devient `texte`, sans regex : chaque lien est repéré par `](`. */
function stripLinks(text: string): string {
  let plain = ''
  let rest = text
  for (let middle = rest.indexOf(']('); middle !== -1; middle = rest.indexOf('](')) {
    const open = rest.lastIndexOf('[', middle)
    const close = rest.indexOf(')', middle)
    if (open === -1 || close === -1) break
    plain += rest.slice(0, open) + rest.slice(open + 1, middle)
    rest = rest.slice(close + 1)
  }
  return plain + rest
}

/** Coupe vers 280 caractères, sur une frontière de mot, avec « … ». */
function truncate(text: string): string {
  if (text.length <= MAX_LENGTH) return text
  const space = text.lastIndexOf(' ', MAX_LENGTH)
  return `${text.slice(0, space > 0 ? space : MAX_LENGTH).trimEnd().replace(/[,;:]$/, '')}…`
}

/** Premier paragraphe de « ## Description » (sinon du corps), sans gras, liens, backticks ni puces, tronqué. */
export function pullDescription(body: string): string {
  const text = firstParagraph(sectionOf(body.replaceAll('\r', '').split('\n'))).map(stripBullet).join(' ')
  return truncate(stripLinks(text).replaceAll('**', '').replaceAll('__', '').replaceAll('`', ''))
}

/** Description de chaque PR fusionnée, par numéro ; une PR invalide ou sans description est ignorée. */
export function parsePulls(json: unknown): ReadonlyMap<number, string> {
  const pulls = Array.isArray(json) ? json.filter(isRawPull) : []
  const described = pulls.map((pull): [number, string] => [pull.number, pullDescription(pull.body)])
  return new Map(described.filter(([, description]) => description !== ''))
}
