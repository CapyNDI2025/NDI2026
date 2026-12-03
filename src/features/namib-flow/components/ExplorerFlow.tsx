import type { ReactNode } from 'react'
import { evaluateGoNoGo, getMascotGuidance } from '../logic.ts'
import type { NamibMissionState } from '../types.ts'
import { useNamibMission, type NamibMissionActions } from '../useNamibMission.ts'
import shared from '../shared.module.css'
import styles from './ExplorerFlow.module.css'
import { AlertOverlay } from './AlertOverlay.tsx'
import { CampMaintenanceCard } from './CampMaintenanceCard.tsx'
import { CockpitHeader } from './CockpitHeader.tsx'
import { ExpeditionSelectCard } from './ExpeditionSelectCard.tsx'
import { FeedbackDrawer } from './FeedbackDrawer.tsx'
import { GoNoGoCard } from './GoNoGoCard.tsx'
import { HealthCheckCard } from './HealthCheckCard.tsx'
import { PackCheckCard } from './PackCheckCard.tsx'
import { QrX16Mascot } from './QrX16Mascot.tsx'
import { RaidCockpitCard } from './RaidCockpitCard.tsx'

interface PrimaryAction {
  readonly label: string
  readonly run: () => void
  readonly danger: boolean
}

function renderCard(state: NamibMissionState, actions: NamibMissionActions): ReactNode {
  switch (state.currentCard) {
    case 'health-check':
      return <HealthCheckCard health={state.health} onUpdateHealth={actions.updateHealth} />
    case 'camp-maintenance':
      return <CampMaintenanceCard systems={state.campSystems} onResolveSystem={actions.resolveCamp} />
    case 'expedition-select':
      return (
        <ExpeditionSelectCard
          selectedProfile={state.expeditionProfile}
          requirements={state.requirements}
          airTempC={state.weather.airTempC}
          onSelectProfile={actions.selectProfile}
        />
      )
    case 'pack-check':
      return (
        <PackCheckCard
          requirements={state.requirements}
          connectedDevices={state.connectedDevices}
          physicalItems={state.physicalItems}
          onTogglePhysical={actions.toggleItem}
          onRestoreDevice={actions.restoreDevice}
        />
      )
    case 'go-no-go':
      return <GoNoGoCard state={state} />
    case 'raid-cockpit':
      return <RaidCockpitCard state={state} onAdvanceRaid={actions.advanceRaid} onTriggerEvacuation={actions.evacuate} />
  }
}

function primaryAction(state: NamibMissionState, actions: NamibMissionActions): PrimaryAction {
  switch (state.currentCard) {
    case 'health-check':
      return { label: 'VALIDER LE BILAN', run: actions.validate, danger: false }
    case 'camp-maintenance':
      return { label: 'VALIDER LE CAMP', run: actions.validate, danger: false }
    case 'expedition-select':
      return { label: 'CONFIRMER LE PROFIL', run: actions.validate, danger: false }
    case 'pack-check':
      return { label: 'VALIDER LE PAQUETAGE', run: actions.validate, danger: false }
    case 'go-no-go':
      return evaluateGoNoGo(state).decision === 'GO'
        ? { label: 'DÉMARRER LE RAID', run: actions.validate, danger: false }
        : { label: 'REPORTER LE DÉPART', run: actions.postpone, danger: true }
    case 'raid-cockpit':
      return { label: 'TERMINER LE RAID', run: actions.reset, danger: false }
  }
}

/** Single-screen explorer experience: permanent cockpit, one active card, one bottom action. */
export function ExplorerFlow() {
  const { state, actions } = useNamibMission()
  const guidance = getMascotGuidance(state)
  const action = primaryAction(state, actions)

  return (
    <main className={styles.screen}>
      <CockpitHeader state={state} />
      <div className={styles.center}>
        <QrX16Mascot mood={guidance.mood} message={guidance.message} />
        {renderCard(state, actions)}
      </div>

      {state.feedback ? (
        <FeedbackDrawer feedback={state.feedback} onContinue={actions.next} onDismissError={actions.dismissFeedback} />
      ) : (
        <div className={styles.footer}>
          <button
            type="button"
            className={`${shared.button} ${action.danger ? shared.btnDanger : shared.btnPrimary}`}
            onClick={action.run}
          >
            {action.label}
          </button>
        </div>
      )}

      <AlertOverlay
        activeAlert={state.activeAlert}
        deadMan={state.deadMan}
        gps={state.gps}
        onConfirmAlive={actions.confirmAlive}
        onAcknowledgeAlert={actions.acknowledge}
      />
    </main>
  )
}
