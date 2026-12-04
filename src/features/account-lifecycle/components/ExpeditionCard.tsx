import { BriefcaseMedical, LocateFixed, Satellite, SolarPanel, type LucideIcon } from 'lucide-react'
import { useId, useState, type PointerEvent } from 'react'
import { CARD_HEIGHT, CARD_WIDTH, cardFacts, cardFileName, cardLabel, cardPattern, pointerRatio, serializeCard } from '../card-pattern.ts'
import { EQUIPMENT_LABELS } from '../labels.ts'
import shared from '../shared.module.css'
import type { Account, AccountStatus, EquipmentId } from '../types.ts'
import styles from './ExpeditionCard.module.css'

interface ExpeditionCardProps {
  readonly account: Account
}

const CARD_STATUSES: readonly AccountStatus[] = ['active', 'closure_scheduled']
const EQUIPMENT_ICONS: Readonly<Record<EquipmentId, LucideIcon>> = {
  'satellite-phone': Satellite,
  'gps-beacon': LocateFixed,
  'medical-kit': BriefcaseMedical,
  'solar-panel': SolarPanel,
}
/** Laisse au navigateur le temps de lire le fichier avant de libérer son URL. */
const REVOKE_DELAY_MS = 1000

function downloadCard(svg: SVGSVGElement, login: string) {
  const url = URL.createObjectURL(new Blob([serializeCard(svg, (node) => getComputedStyle(node))], { type: 'image/svg+xml' }))
  const link = document.createElement('a')
  link.href = url
  link.download = cardFileName(login)
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
}

/** Le reflet suit le pointeur par des variables CSS, sans nouveau rendu React. */
function followPointer(event: PointerEvent<HTMLDivElement>) {
  const holo = event.currentTarget
  const { x, y } = pointerRatio(event.clientX, event.clientY, holo.getBoundingClientRect())
  holo.style.setProperty('--pointer-x', String(x))
  holo.style.setProperty('--pointer-y', String(y))
}

export function ExpeditionCard({ account }: ExpeditionCardProps) {
  const id = useId()
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)
  const { login } = account
  if (login === null || !CARD_STATUSES.includes(account.status)) {
    return null
  }
  const facts = cardFacts(account, login)
  const label = cardLabel(facts)
  const pattern = cardPattern(login)
  return (
    <section className={shared.panel} aria-labelledby={`${id}title`}>
      <h2 className={shared.title} id={`${id}title`}>Ma carte d'expédition</h2>
      <p className={shared.muted}>Son motif de dunes et d'étoiles est unique : il naît de votre identifiant.</p>
      <div className={styles.holo} onPointerMove={followPointer}>
        <svg ref={setSvg} className={styles.card} role="img" aria-label={label} viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`} width={CARD_WIDTH} height={CARD_HEIGHT}>
          <title>{label}</title>
          <clipPath id={`${id}clip`}>
            <rect width={CARD_WIDTH} height={CARD_HEIGHT} rx="18" />
          </clipPath>
          <g clipPath={`url(#${id}clip)`}>
            <rect className={styles.face} width={CARD_WIDTH} height={CARD_HEIGHT} />
            <g className={styles.ink} fillOpacity="0.75">
              <path d={pattern.constellation} fill="none" stroke="currentColor" strokeOpacity="0.3" />
              {pattern.stars.map((star) => (
                <circle key={`${star.x} ${star.y}`} cx={star.x} cy={star.y} r={star.r} />
              ))}
            </g>
            <g className={styles.dunes}>
              {pattern.dunes.map((dune) => (
                <path key={dune.d} d={dune.d} fillOpacity={dune.opacity} />
              ))}
            </g>
            <text className={styles.muted} x="28" y="40" fontSize="11" letterSpacing="1.6">CARTE D'EXPÉDITION · NAMIB</text>
            <text className={styles.accent} x={CARD_WIDTH - 28} y="40" fontSize="15" textAnchor="end">N° {facts.number}</text>
            <text className={styles.ink} x="28" y="94" fontSize="30" fontWeight="600" letterSpacing="-0.9">{facts.name}</text>
            <text className={styles.accent} x="28" y="122" fontSize="15">{login}</text>
            <text className={styles.muted} x="28" y="146" fontSize="13">{facts.role}</text>
            <text className={styles.muted} x="28" y="166" fontSize="13">Mission {facts.mission}</text>
            <g className={styles.ink}>
              {facts.equipment.map((equipment, index) => {
                const Icon = EQUIPMENT_ICONS[equipment]
                return (
                  <Icon key={equipment} x={28 + index * 30} y={178} size={20}>
                    <title>{EQUIPMENT_LABELS[equipment]}</title>
                  </Icon>
                )
              })}
            </g>
          </g>
        </svg>
      </div>
      {svg !== null && (
        <div className={shared.row}>
          <button type="button" className={`${shared.button} ${shared.primary}`} onClick={() => downloadCard(svg, login)}>
            Télécharger ma carte (SVG)
          </button>
        </div>
      )}
    </section>
  )
}
