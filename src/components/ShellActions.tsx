import { createPortal } from 'react-dom'
import { SoundToggle } from '../features/account-lifecycle/feedback/SoundToggle.tsx'
import { useSoundPreference } from '../features/account-lifecycle/feedback/soundPreference.ts'
import { ShortcutsButton, ShortcutsDialog } from '../features/account-lifecycle/keyboard/ShortcutsDialog.tsx'
import { useShortcuts } from '../features/account-lifecycle/keyboard/useShortcuts.ts'

/**
 * Actions communes à tous les écrans, rendues par le bandeau : aide et écoute des raccourcis clavier, préférence « Sons ».
 * La fenêtre d'aide est rendue sous `body`, hors de la portée sombre du bandeau, avec les mêmes couleurs sur chaque page.
 */
export function ShellActions() {
  const shortcuts = useShortcuts()
  const sound = useSoundPreference()
  return (
    <>
      <ShortcutsButton onOpen={shortcuts.openHelp} />
      <SoundToggle enabled={sound.enabled} onToggle={sound.toggle} />
      {createPortal(<ShortcutsDialog open={shortcuts.helpOpen} onClose={shortcuts.closeHelp} />, document.body)}
    </>
  )
}
