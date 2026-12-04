import type { ReactNode } from 'react'
import { AppShell } from '../../../components/AppShell.tsx'
import type { ShellPage } from '../../../components/ShellNav.tsx'
import access from '../../account-lifecycle/components/AccessPage.module.css'
import { ComfortScope } from '../../comfort/ComfortScope.tsx'
import { ComfortToggle } from '../../comfort/ComfortToggle.tsx'
import { useComfortMode } from '../../comfort/useComfortMode.ts'
import styles from '../pulse.module.css'

interface PulseShellProps {
  readonly current: Extract<ShellPage, 'voyage' | 'montre' | 'hq'>
  readonly children: ReactNode
}

/** Coque commune des écrans NamibPulse : bandeau nuit, navigation, thème Namib, plein écran et mode fatigue. */
export function PulseShell({ current, children }: PulseShellProps) {
  const comfort = useComfortMode()
  return (
    <div className={access.namibTheme} data-theme="namib" data-comfort={comfort.enabled}>
      <AppShell
        current={current}
        layout="immersive"
        headerActions={<ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />}
      >
        <ComfortScope enabled={comfort.enabled} className={styles.stage}>
          {children}
        </ComfortScope>
      </AppShell>
    </div>
  )
}
