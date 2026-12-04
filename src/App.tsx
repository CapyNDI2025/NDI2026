import { useEffect, useState } from 'react'
import { AdminOnly } from './components/AdminOnly.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { AccessPage } from './features/account-lifecycle/components/AccessPage.tsx'
import { connectBrowserClient } from './features/account-lifecycle/create-client.ts'
import { focusTarget } from './features/account-lifecycle/keyboard/useShortcuts.ts'
import { isAccessRoute } from './features/account-lifecycle/route.ts'
import { ChangelogPage } from './features/changelog/components/ChangelogPage.tsx'
import { CockpitRoute } from './features/cockpit/CockpitRoute.tsx'
import { NotFoundPage } from './features/cockpit/NotFoundPage.tsx'
import { VoyageGate } from './features/cockpit/VoyageGate.tsx'
import { CurlLiaisonPanel } from './features/curl-link/CurlLiaisonPanel.tsx'
import { DecathlonPage } from './features/decathlon/DecathlonPage.tsx'
import { JourneyPathView } from './features/namib-pulse/components/JourneyPathView.tsx'
import { StarCommandLiveView } from './features/namib-pulse/components/StarCommandLiveView.tsx'
import { WatchTwinView } from './features/namib-pulse/components/WatchTwinView.tsx'
import { isInAppNavigation, navigateTo } from './lib/navigation.ts'

function isRoute(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/** Titre de l'onglet selon la page ; « / » est le cockpit, toute autre adresse est introuvable. */
const TITLES: ReadonlyArray<readonly [prefix: string, title: string]> = [
  ['/acces', 'Accès expédition'],
  ['/log', 'Journal des déploiements'],
  ['/decathlon', 'Équipement — Decathlon'],
  ['/montre', 'Montre NamibPulse X1'],
  ['/hq', 'Star Command — QG'],
  ['/voyage', 'Voyage — NamibPulse'],
]

function titleOf(pathname: string): string {
  if (pathname === '/') return 'Cockpit — NamibPulse'
  return TITLES.find(([prefix]) => isRoute(pathname, prefix))?.[1] ?? 'Écran introuvable — NamibPulse'
}

interface Route {
  readonly pathname: string
  /** Vrai après une navigation de l'application, faux au chargement et après un retour arrière ou avant. */
  readonly inApp: boolean
}

function App() {
  const [route, setRoute] = useState<Route>(() => ({ pathname: window.location.pathname, inApp: false }))
  const { pathname } = route

  useEffect(() => {
    const onPopState = (event: PopStateEvent): void => setRoute({ pathname: window.location.pathname, inApp: isInAppNavigation(event) })
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    document.title = titleOf(pathname)
  }, [pathname])

  /** Nouvelle page : on repart du haut, sans défilement animé, et le focus va au contenu pour le clavier et les lecteurs d'écran. */
  useEffect(() => {
    if (!route.inApp) return
    focusTarget('#contenu')
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [route])

  if (isAccessRoute(pathname)) {
    return <AccessPage connect={connectBrowserClient} />
  }

  if (isRoute(pathname, '/log')) {
    return (
      <ErrorBoundary label="Journal des déploiements">
        <AdminOnly current="log" title="Journal réservé à l'administration du QG">
          <ChangelogPage />
        </AdminOnly>
      </ErrorBoundary>
    )
  }

  if (isRoute(pathname, '/decathlon')) {
    return (
      <ErrorBoundary label="Decathlon">
        <DecathlonPage />
      </ErrorBoundary>
    )
  }

  if (isRoute(pathname, '/montre')) {
    return (
      <ErrorBoundary label="NamibPulse X1">
        <WatchTwinView onNavigate={navigateTo} />
      </ErrorBoundary>
    )
  }

  if (isRoute(pathname, '/hq')) {
    return (
      <ErrorBoundary label="Star Command">
        <StarCommandLiveView onNavigate={navigateTo} connect={connectBrowserClient} liaison={<CurlLiaisonPanel />} />
      </ErrorBoundary>
    )
  }

  if (isRoute(pathname, '/voyage')) {
    return (
      <ErrorBoundary label="NamibPulse">
        <VoyageGate>
          <JourneyPathView onNavigate={navigateTo} />
        </VoyageGate>
      </ErrorBoundary>
    )
  }

  if (pathname !== '/') {
    return <NotFoundPage pathname={pathname} onNavigate={navigateTo} />
  }

  return (
    <ErrorBoundary label="Cockpit d'expédition">
      <CockpitRoute onNavigate={navigateTo} />
    </ErrorBoundary>
  )
}

export default App
