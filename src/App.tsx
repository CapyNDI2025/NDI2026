import { AppShell } from './components/AppShell.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import type { LifecycleClient } from './features/account-lifecycle/client.ts'
import { AccountLifecycle } from './features/account-lifecycle/components/AccountLifecycle.tsx'
import { ComfortScope } from './features/comfort/ComfortScope.tsx'
import { ComfortToggle } from './features/comfort/ComfortToggle.tsx'
import { useComfortMode } from './features/comfort/useComfortMode.ts'
import styles from './App.module.css'

interface AppProps {
  readonly client: LifecycleClient
}

/** `sessionStorage` n'est lu qu'à l'appel : un accès refusé par le navigateur est absorbé par `session.ts`. */
const tabStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
}

function App({ client }: AppProps) {
  const comfort = useComfortMode()
  return (
    <AppShell headerActions={<ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />}>
      <ComfortScope enabled={comfort.enabled}>
        <div className={styles.page}>
          <div className={styles.intro}>
            <h1 className={styles.title}>Jour 1 → Dernier jour</h1>
            <p className={styles.lead}>
              Demandez votre accès à l'expédition, suivez sa validation par le QG, prenez en main le cockpit, puis
              programmez votre départ.
            </p>
          </div>
          <ErrorBoundary label="Accès expédition">
            <AccountLifecycle client={client} storage={tabStorage} />
          </ErrorBoundary>
        </div>
      </ComfortScope>
    </AppShell>
  )
}

export default App
