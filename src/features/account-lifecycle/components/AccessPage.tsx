import { AppShell } from '../../../components/AppShell.tsx'
import { ErrorBoundary } from '../../../components/ErrorBoundary.tsx'
import { ComfortScope } from '../../comfort/ComfortScope.tsx'
import { ComfortToggle } from '../../comfort/ComfortToggle.tsx'
import { useComfortMode } from '../../comfort/useComfortMode.ts'
import type { LifecycleClient } from '../client.ts'
import { SoundToggle } from '../feedback/SoundToggle.tsx'
import { CurrentIdentity } from '../identity/IdentityBadge.tsx'
import { useFeedbackCues } from '../feedback/useFeedbackCues.ts'
import { ShortcutsButton, ShortcutsDialog } from '../keyboard/ShortcutsDialog.tsx'
import { useShortcuts } from '../keyboard/useShortcuts.ts'
import { useConnection } from '../useConnection.ts'
import type { Connection } from '../useConnection.ts'
import shared from '../shared.module.css'
import styles from './AccessPage.module.css'
import { AccountLifecycle } from './AccountLifecycle.tsx'

/** `sessionStorage` n'est lu qu'à l'appel : un accès refusé par le navigateur est absorbé par `session.ts`. */
const tabStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
}

function Journey({ connection }: { readonly connection: Connection }) {
  if (connection === null) return <output className={shared.muted}>Connexion au QG…</output>
  if (connection === 'failed') return <p role="alert" className={shared.error}>Connexion au QG impossible : rechargez la page.</p>
  return <AccountLifecycle client={connection} storage={tabStorage} />
}

/**
 * Parcours « Jour 1 → Dernier jour » (`/acces`), entièrement sous le langage clair du cockpit.
 * `connect` n'est appelé qu'une fois (StrictMode compris) : le badge d'identité de l'en-tête réutilise cette connexion.
 */
export function AccessPage({ connect }: { readonly connect: () => Promise<LifecycleClient> }) {
  const comfort = useComfortMode()
  const shortcuts = useShortcuts()
  const connection = useConnection(connect)
  const sound = useFeedbackCues({ client: typeof connection === 'string' ? null : connection, storage: tabStorage })
  return (
    <div className={styles.namibTheme} data-theme="namib">
      <AppShell
        current="acces"
        identity={<CurrentIdentity connection={connection} storage={tabStorage} />}
        headerActions={
          <>
            <ShortcutsButton onOpen={shortcuts.openHelp} />
            <SoundToggle enabled={sound.enabled} onToggle={sound.toggle} />
            <ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />
          </>
        }
      >
        <ComfortScope enabled={comfort.enabled}>
          <div className={styles.page}>
            <div className={styles.intro}>
              <p className={styles.kicker}>Défi · cycle de vie des comptes</p>
              <h1 className={styles.title}>Jour 1 → Dernier jour</h1>
              <p className={`${shared.muted} ${styles.lead}`}>
                Demandez votre accès à l'expédition, suivez sa validation par le QG, prenez en main le cockpit, puis programmez votre départ.
              </p>
            </div>
            <ErrorBoundary label="Accès expédition">
              <Journey connection={connection} />
            </ErrorBoundary>
          </div>
        </ComfortScope>
      </AppShell>
      <ShortcutsDialog open={shortcuts.helpOpen} onClose={shortcuts.closeHelp} />
    </div>
  )
}
