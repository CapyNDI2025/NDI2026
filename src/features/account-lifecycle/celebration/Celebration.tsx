import { Star } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import shared from '../shared.module.css'
import { hasCelebrated, markCelebrated, tabStorage } from './memory.ts'
import { createBurst, hashSeed, isOver, opacityOf, stepBurst, transformOf } from './particles.ts'
import type { Burst } from './particles.ts'
import styles from './Celebration.module.css'

/** Vert, sable doré et ambre du thème Namib : des jetons saturés, visibles sur la carte blanche. */
const PALETTE = ['--namib-green', '--namib-green-dark', '--namib-gold', '--namib-amber', '--namib-amber-dark'] as const
const PARTICLE_COUNT = 72
const ANNOUNCEMENT = "Compte activé, bienvenue dans l'expédition !"
/** Le texte arrive après l'insertion de la région polie : les lecteurs d'écran l'annoncent alors à coup sûr. */
const ANNOUNCE_DELAY_MS = 100

type Mode = 'burst' | 'badge' | 'done'

interface CelebrationProps {
  readonly accountId: string
  /** Avec l'id, distingue chaque activation : un compte de démonstration recréé par une réinitialisation est fêté à nouveau. */
  readonly createdAt: number
  /** Compte tout juste activé. Lu au montage seulement : la décision ne bouge plus pendant l'affichage. */
  readonly fresh: boolean
  /** Mémoire des comptes déjà célébrés, par défaut le `sessionStorage` de l'onglet. */
  readonly storage?: Pick<Storage, 'getItem' | 'setItem'>
}

/** Sous `prefers-reduced-motion: reduce`, aucun mouvement : un badge statique remplace la pluie. */
function initialMode(celebrate: boolean): Mode {
  if (!celebrate) return 'done'
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'badge' : 'burst'
}

function announce(region: HTMLParagraphElement): () => void {
  const timer = setTimeout(() => {
    region.textContent = ANNOUNCEMENT
  }, ANNOUNCE_DELAY_MS)
  return () => clearTimeout(timer)
}

/** Anime les éclats déjà rendus, puis masque la scène ; le nettoyage annule la dernière frame planifiée. */
function animate(stage: HTMLElement, initial: Burst): () => void {
  const nodes = stage.querySelectorAll('span')
  let burst = initial
  let previous: number | null = null
  let frame = 0
  const tick = (now: number) => {
    burst = stepBurst(burst, now - (previous ?? now))
    previous = now
    burst.particles.forEach((particle, index) =>
      Object.assign(nodes.item(index).style, { transform: transformOf(particle), opacity: opacityOf(particle).toFixed(2) }),
    )
    if (isOver(burst)) {
      stage.hidden = true
      return
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

function Shower({ seed }: { readonly seed: number }) {
  const burst = useMemo(() => createBurst(seed, PARTICLE_COUNT, PALETTE.length), [seed])
  const stage = useCallback((node: HTMLDivElement) => animate(node, burst), [burst])
  return (
    <div ref={stage} className={styles.stage} aria-hidden="true">
      {burst.particles.map((particle) => (
        <span key={particle.id} className={styles[particle.shape]} style={{ width: particle.size, color: `var(${PALETTE[particle.color]})` }} />
      ))}
    </div>
  )
}

/** Pluie de paillettes au-dessus du récapitulatif, une seule fois par compte et par onglet, annoncée sobrement. */
export function Celebration({ accountId, createdAt, fresh, storage = tabStorage }: CelebrationProps) {
  const activation = `${accountId}@${createdAt}`
  const [mode] = useState<Mode>(() => initialMode(fresh && !hasCelebrated(storage, activation)))
  useEffect(() => {
    if (mode !== 'done') markCelebrated(storage, activation)
  }, [mode, storage, activation])
  if (mode === 'done') return null
  return (
    <>
      <p ref={announce} aria-live="polite" className={shared.srOnly} />
      {mode === 'badge' ? (
        <span className={`${shared.badge} ${styles.badge}`} aria-hidden="true">
          <Star size={16} className={styles.star} /> Compte activé
        </span>
      ) : (
        <Shower seed={hashSeed(accountId)} />
      )}
    </>
  )
}
