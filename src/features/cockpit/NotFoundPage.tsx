import { AppLink } from '../../components/AppLink.tsx'
import { AppShell } from '../../components/AppShell.tsx'
import home from './CockpitHome.module.css'
import styles from './NotFoundPage.module.css'
import { TILES } from './welcome.ts'

interface NotFoundPageProps {
  readonly pathname: string
  readonly onNavigate: (path: string) => void
}

/** Adresse inconnue : on le dit franchement, on rappelle l'adresse tapée et on rouvre les vrais écrans du cockpit. */
export function NotFoundPage({ pathname, onNavigate }: NotFoundPageProps) {
  return (
    <div className={home.theme}>
      <AppShell>
        <section className={styles.page} aria-labelledby="introuvable-title">
          <p className={home.heading}>Erreur 404 · adresse inconnue</p>
          <h1 id="introuvable-title" className={styles.title}>
            Écran introuvable
          </h1>
          <p className={styles.lead}>
            Aucun écran du cockpit ne répond à <code className={styles.path}>{pathname}</code>. Léa n'est pas passée par là.
          </p>
          <AppLink className={`${home.cta} ${styles.cta}`} href="/" onNavigate={onNavigate}>
            Retour au cockpit
          </AppLink>
          <ul className={home.tiles} aria-label="Écrans du cockpit">
            {Object.values(TILES).map((tile) => (
              <li key={tile.href}>
                <AppLink className={home.tile} href={tile.href} onNavigate={onNavigate}>
                  <strong className={home.tileTitle}>{tile.title}</strong>
                  <span className={home.tileText}>{tile.text}</span>
                </AppLink>
              </li>
            ))}
          </ul>
        </section>
      </AppShell>
    </div>
  )
}
