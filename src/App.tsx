import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { ExplorerFlow } from './features/namib-flow/components/ExplorerFlow.tsx'
import { StarCommandHq } from './features/namib-flow/components/StarCommandHq.tsx'

function isHqRoute(pathname: string): boolean {
  return pathname === '/hq' || pathname.startsWith('/hq/')
}

function App() {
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
