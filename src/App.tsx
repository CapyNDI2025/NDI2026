import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { AccessPage } from './features/account-lifecycle/components/AccessPage.tsx'
import { connectBrowserClient } from './features/account-lifecycle/create-client.ts'
import { isAccessRoute } from './features/account-lifecycle/route.ts'
import { ExplorerFlow } from './features/namib-flow/components/ExplorerFlow.tsx'
import { StarCommandHq } from './features/namib-flow/components/StarCommandHq.tsx'

function isHqRoute(pathname: string): boolean {
  return pathname === '/hq' || pathname.startsWith('/hq/')
}

function App() {
  if (isAccessRoute(window.location.pathname)) {
    return <AccessPage connect={connectBrowserClient} />
  }

  if (isHqRoute(window.location.pathname)) {
    return (
      <ErrorBoundary label="Star Command QG">
        <StarCommandHq />
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary label="Namib Flow">
      <ExplorerFlow />
    </ErrorBoundary>
  )
}

export default App
