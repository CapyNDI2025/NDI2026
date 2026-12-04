import { ArrowRight } from 'lucide-react'
import { AppLink } from '../../components/AppLink.tsx'
import { AppShell } from '../../components/AppShell.tsx'
import { ComfortScope } from '../comfort/ComfortScope.tsx'
import { ComfortToggle } from '../comfort/ComfortToggle.tsx'
import { useComfortMode } from '../comfort/useComfortMode.ts'
import styles from './CockpitHome.module.css'
import { SatelliteTile, TileBody } from './CockpitTiles.tsx'
import { ExplorerDiagram } from './ExplorerDiagram.tsx'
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
    <div className={styles.theme} data-comfort={comfort.enabled}>
      <AppShell current="cockpit" headerActions={<ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />}>
        <ComfortScope enabled={comfort.enabled}>
          <div className={styles.page}>
            <section className={styles.hero} aria-labelledby="cockpit-title">
              <span className={styles.moon} aria-hidden="true" />
              <p className={styles.kicker}>Nuit de l'Info 2026 · sujet national</p>
              <h1 id="cockpit-title" className={styles.title} style={{ animationDelay: '60ms' }}>L'assistance numérique de l'explorateur en conditions extrêmes</h1>
              <div className={styles.welcome} style={{ animationDelay: '120ms' }}>
                <p className={styles.greeting}>{welcome.greeting}</p>
                {visitor && <p className={styles.kicker}>{visitor.roleLabel}</p>}
                <p>{welcome.message}</p>
                <AppLink className={styles.cta} href={welcome.cta.href} onNavigate={onNavigate}>
                  {welcome.cta.label} <ArrowRight size={18} aria-hidden="true" />
                </AppLink>
                {visitor === null && (
                  <>
                    <p id="cockpit-demo" className={styles.demoTitle}>
                      Comptes de démonstration, sans mot de passe : choisissez-en un dans « Accès ».
                    </p>
                    <ul className={styles.demo} aria-labelledby="cockpit-demo">
                      {DEMO_ACCOUNTS.map((account) => (
                        <li key={account.id}>
                          <strong>{account.name}</strong> · {account.label}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <div className={styles.horizon} aria-hidden="true">
                <span className={styles.dune} />
                <span className={styles.dune} />
              </div>
            </section>
            <section className={styles.journal} aria-labelledby="cockpit-journal" style={{ animationDelay: '180ms' }}>
              <h2 id="cockpit-journal" className={styles.heading}>Journal de bord</h2>
              <blockquote>
                « Jour 47. Le vent a redessiné les crêtes autour du camp pendant la nuit, et le sable brûle déjà au lever du soleil. Ma montre
                NamibPulse X1 vibre une fois : pouls calme, gourdes à remplir avant midi. QrX16, mon robot-mule, a fait le plein sur le
                panneau solaire et attend le sac au pied de la dune Est. Si je faiblis, la montre préviendra Star Command avant même que je
                m'en rende compte. Check-list cochée, une gorgée d'eau : en route. »
              </blockquote>
              <p>Léa Martin, traversée du Namib</p>
            </section>
            <section className={styles.connected} aria-labelledby="cockpit-connected" style={{ animationDelay: '240ms' }}>
              <h2 id="cockpit-connected" className={styles.heading}>L'explorateur connecté</h2>
              <ExplorerDiagram />
            </section>
            <section className={styles.axes} aria-labelledby="cockpit-axes">
              <h2 id="cockpit-axes" className={styles.heading}>Les axes du sujet</h2>
              <ul className={styles.tiles}>
                {welcome.tiles.map((id, index) => (
                  <li key={id} className={id === 'terminal' ? styles.wide : undefined} style={{ animationDelay: `${300 + index * 60}ms` }}>
                    {id === 'terminal' ? (
                      <SatelliteTile />
                    ) : (
                      <AppLink className={styles.tile} href={TILES[id].href} onNavigate={onNavigate}>
                        <TileBody tile={TILES[id]} />
                      </AppLink>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </ComfortScope>
      </AppShell>
    </div>
  )
}
