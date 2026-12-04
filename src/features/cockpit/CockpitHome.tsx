import { ArrowRight } from 'lucide-react'
import { AppShell } from '../../components/AppShell.tsx'
import { ComfortScope } from '../comfort/ComfortScope.tsx'
import { ComfortToggle } from '../comfort/ComfortToggle.tsx'
import { useComfortMode } from '../comfort/useComfortMode.ts'
import styles from './CockpitHome.module.css'
import { CockpitLink } from './CockpitLink.tsx'
import type { CockpitVisitor } from './types.ts'
import { DEMO_ACCOUNTS, TILES, welcomeFor } from './welcome.ts'

interface CockpitHomeProps {
  readonly visitor: CockpitVisitor | null
  readonly onNavigate: (path: string) => void
}

/** Accueil du cockpit (/) : le sujet national en un coup d'œil, adapté au compte connecté. */
export function CockpitHome({ visitor, onNavigate }: CockpitHomeProps) {
  const comfort = useComfortMode()
  const welcome = welcomeFor(visitor)
  return (
    <div className={styles.theme}>
      <AppShell current="cockpit" headerActions={<ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />}>
        <ComfortScope enabled={comfort.enabled}>
          <div className={styles.page}>
            <section className={styles.hero} aria-labelledby="cockpit-title">
              <span className={styles.moon} aria-hidden="true" />
              <p className={styles.kicker}>Nuit de l'Info 2026 · sujet national</p>
              <h1 id="cockpit-title" className={styles.title}>L'assistance numérique de l'explorateur en conditions extrêmes</h1>
              <div className={styles.welcome}>
                <p className={styles.greeting}>{welcome.greeting}</p>
                {visitor && <p className={styles.kicker}>{visitor.roleLabel}</p>}
                <p>{welcome.message}</p>
                <CockpitLink className={styles.cta} href={welcome.cta.href} onNavigate={onNavigate}>
                  {welcome.cta.label} <ArrowRight size={18} aria-hidden="true" />
                </CockpitLink>
                {visitor === null && (
                  <ul className={styles.demo} aria-label="Comptes de démonstration, sans mot de passe">
                    {DEMO_ACCOUNTS.map((account) => (
                      <li key={account.id}>
                        <strong>{account.name}</strong> · {account.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
            <section aria-labelledby="cockpit-axes">
              <h2 id="cockpit-axes" className={styles.heading}>Les axes du sujet</h2>
              <ul className={styles.tiles}>
                {welcome.tiles.map((id) => {
                  const tile = TILES[id]
                  return (
                    <li key={id}>
                      <CockpitLink className={styles.tile} href={tile.href} onNavigate={onNavigate}>
                        <span className={styles.tileIcon}><tile.icon size={22} strokeWidth={1.75} aria-hidden="true" /></span>
                        <strong>{tile.title}</strong>
                        <span className={styles.tileText}>{tile.text}</span>
                      </CockpitLink>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>
        </ComfortScope>
      </AppShell>
    </div>
  )
}
