import { useCallback, useEffect, useState } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { AccessPage } from './features/account-lifecycle/components/AccessPage.tsx'
import { connectBrowserClient } from './features/account-lifecycle/create-client.ts'
import { isAccessRoute } from './features/account-lifecycle/route.ts'
import { ChangelogPage } from './features/changelog/components/ChangelogPage.tsx'
import { CockpitRoute } from './features/cockpit/CockpitRoute.tsx'
import { VoyageGate } from './features/cockpit/VoyageGate.tsx'
import { CurlLiaisonPanel } from './features/curl-link/CurlLiaisonPanel.tsx'
import { DecathlonPage } from './features/decathlon/DecathlonPage.tsx'
import { JourneyPathView } from './features/namib-pulse/components/JourneyPathView.tsx'
import { StarCommandLiveView } from './features/namib-pulse/components/StarCommandLiveView.tsx'
import { WatchTwinView } from './features/namib-pulse/components/WatchTwinView.tsx'

function isRoute(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname)

  useEffect(() => {
    const onPopState = (): void => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((nextPath: string): void => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath)
      setPathname(nextPath)
    }
  }, [])

  if (isAccessRoute(pathname)) {
    return <AccessPage connect={connectBrowserClient} />
  }

  if (isRoute(pathname, '/log')) {
    return (
      <ErrorBoundary label="Journal des déploiements">
        <ChangelogPage />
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
        <WatchTwinView onNavigate={navigate} />
      </ErrorBoundary>
    )
  }

  if (isRoute(pathname, '/hq')) {
    return (
      <ErrorBoundary label="Star Command">
        <StarCommandLiveView onNavigate={navigate} connect={connectBrowserClient} liaison={<CurlLiaisonPanel />} />
      </ErrorBoundary>
    )
  }

  if (isRoute(pathname, '/voyage')) {
    return (
      <ErrorBoundary label="NamibPulse">
        <VoyageGate>
          <JourneyPathView onNavigate={navigate} />
        </VoyageGate>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary label="Cockpit d'expédition">
      <CockpitRoute onNavigate={navigate} />
    </ErrorBoundary>
  )
}

export default App
