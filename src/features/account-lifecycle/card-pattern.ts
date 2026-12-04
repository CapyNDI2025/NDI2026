import { formatDate, isoDateToEpoch } from './format.ts'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from './labels.ts'
import type { Account, EquipmentId } from './types.ts'

/** Dimensions de la carte d'expédition, en unités SVG (format carte bancaire agrandi). */
export const CARD_WIDTH = 480
export const CARD_HEIGHT = 300

const DUNE_LAYERS = [
  { baseline: 236, amplitude: 40 },
  { baseline: 262, amplitude: 32 },
  { baseline: 290, amplitude: 24 },
] as const
const DUNE_CRESTS = 5
const STAR_COUNT = 6
const SKY = { left: 324, top: 58, width: 132, height: 92 } as const
/** Propriétés résolues depuis les jetons CSS pour que le fichier téléchargé se suffise à lui-même. */
const PAINT_PROPERTIES = ['fill', 'stroke', 'color', 'opacity', 'font-family', 'font-size', 'font-weight', 'letter-spacing'] as const

export interface Star {
  readonly x: number
  readonly y: number
  readonly r: number
}

export interface CardPattern {
  readonly dunes: readonly string[]
  readonly stars: readonly Star[]
  readonly constellation: string
}

export interface CardFacts {
  readonly name: string
  readonly login: string
  readonly role: string
  readonly number: string
  readonly mission: string
  readonly equipment: readonly EquipmentId[]
}

type StyleSource = (element: Element) => Pick<CSSStyleDeclaration, 'getPropertyValue'>

/** Empreinte FNV-1a 32 bits des octets UTF-8 : même texte, même empreinte. */
export function hashString(text: string): number {
  let hash = 2166136261
  for (const byte of new TextEncoder().encode(text)) {
    hash = Math.imul(hash ^ byte, 16777619) >>> 0
  }
  return hash
}

/** PRNG mulberry32 à graine : suite reproductible dans [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (value: number) => Math.round(value * 10) / 10

/** Crêtes et creux alternés, reliés par des courbes à pente douce au vent et raide sous le vent. */
function dunePath(random: () => number, baseline: number, amplitude: number): string {
  const step = CARD_WIDTH / DUNE_CRESTS
  const start = -round(random() * step)
  const height = (index: number) => round(baseline - amplitude * (index % 2 === 0 ? 0.55 + 0.45 * random() : 0.2 * random()))
  let previous = height(0)
  let path = `M${start} ${CARD_HEIGHT}V${previous}`
  for (let index = 1; index <= DUNE_CRESTS + 1; index++) {
    const x = round(start + index * step)
    const y = height(index)
    path += `C${round(x - step * 0.55)} ${previous} ${round(x - step * 0.2)} ${y} ${x} ${y}`
    previous = y
  }
  return `${path}V${CARD_HEIGHT}Z`
}

/** Motif génératif unique et déterministe d'un identifiant : trois dunes et une constellation. */
export function cardPattern(seed: string): CardPattern {
  const random = seededRandom(hashString(seed))
  const stars = Array.from({ length: STAR_COUNT }, () => ({
    x: round(SKY.left + random() * SKY.width),
    y: round(SKY.top + random() * SKY.height),
    r: round(1.2 + random() * 1.6),
  })).toSorted((a, b) => a.x - b.x)
  return {
    dunes: DUNE_LAYERS.map(({ baseline, amplitude }) => dunePath(random, baseline, amplitude)),
    stars,
    constellation: stars.map((star, index) => `${index === 0 ? 'M' : 'L'}${star.x} ${star.y}`).join(''),
  }
}

/** Numéro de membre lisible (`1234-5678`), dérivé de l'identifiant du compte. */
export function memberNumber(id: string): string {
  const digits = String(hashString(id) % 100_000_000).padStart(8, '0')
  return `${digits.slice(0, 4)}-${digits.slice(4)}`
}

function displayDate(iso: string): string {
  const epoch = isoDateToEpoch(iso)
  return epoch === null ? iso : formatDate(epoch)
}

export function cardFacts(account: Account, login: string): CardFacts {
  const { request } = account
  return {
    name: request.fullName,
    login,
    role: EXPEDITION_ROLE_LABELS[request.expeditionRole],
    number: memberNumber(account.id),
    mission: `du ${displayDate(request.missionStart)} au ${displayDate(request.missionEnd)}`,
    equipment: request.equipment,
  }
}

/** Équivalent texte complet de la carte, pour les lecteurs d'écran et le `<title>` du fichier. */
export function cardLabel(facts: CardFacts): string {
  const equipment =
    facts.equipment.length === 0
      ? 'aucun équipement déclaré'
      : `équipement : ${facts.equipment.map((id) => EQUIPMENT_LABELS[id]).join(', ')}`
  return `Carte d'expédition de ${facts.name}, identifiant ${facts.login}, ${facts.role}, membre n° ${facts.number}, mission ${facts.mission}, ${equipment}.`
}

export function cardFileName(login: string): string {
  return `carte-expedition-${login.replaceAll(/[^\w.-]+/g, '-')}.svg`
}

const ratio = (offset: number, size: number) => (size > 0 ? Math.min(1, Math.max(0, offset / size)) : 0.5)

/** Position du pointeur dans la carte, de 0 à 1 sur chaque axe (centre si la boîte est vide). */
export function pointerRatio(
  clientX: number,
  clientY: number,
  box: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
): { readonly x: number; readonly y: number } {
  return { x: ratio(clientX - box.left, box.width), y: ratio(clientY - box.top, box.height) }
}

function withPaint(source: Element, getStyle: StyleSource): Element {
  const copy = source.ownerDocument.importNode(source, false)
  const style = getStyle(source)
  const declarations = PAINT_PROPERTIES.map((name) => [name, style.getPropertyValue(name)] as const)
  const css = declarations.filter(([, value]) => value !== '').map(([name, value]) => `${name}:${value}`).join(';')
  if (css !== '') {
    copy.setAttribute('style', css)
  }
  for (const child of source.childNodes) {
    copy.append(child instanceof Element ? withPaint(child, getStyle) : child.cloneNode())
  }
  return copy
}

/** Fichier SVG autonome : couleurs et polices résolues, texte échappé par `XMLSerializer`, carte affichée intacte. */
export function serializeCard(svg: SVGSVGElement, getStyle: StyleSource): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(withPaint(svg, getStyle))}`
}
