import { Check, Lock } from 'lucide-react'
import { CampEnvironmentPanel } from '../../environment/CampEnvironmentPanel.tsx'
import { JOURNEY_STEPS } from '../defaults.ts'
import { getPulseMascot } from '../simulation.ts'
import type { PathOffset } from '../types.ts'
import { useSoundPreference } from '../../account-lifecycle/feedback/soundPreference.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import styles from '../pulse.module.css'
import { QrX16Avatar, StepIllustration } from './IllustratedIcons.tsx'
import { LifeAlerts } from './LifeAlerts.tsx'
import { StepSheet } from './StepSheet.tsx'
import { TrailSegment } from './TrailSegment.tsx'
import { OFFSET_PX } from '../trail.ts'
import { revealElement } from '../reveal.ts'
import { PulseShell } from './PulseShell.tsx'
import { WatchHudBar } from './WatchHudBar.tsx'

/** Offset of the node above each node, `null` for the first one (no trail leads to it). */
const PREVIOUS_OFFSET: ReadonlyArray<PathOffset | null> = [null, ...JOURNEY_STEPS.slice(0, -1).map((step) => step.offset)]

interface JourneyPathViewProps {
  readonly onNavigate: (path: string) => void
}

/** Main S-curve Duolingo journey screen (Voyage) driven in real time by NamibPulse X1, inside the shared cockpit shell. */
export function JourneyPathView({ onNavigate }: JourneyPathViewProps) {
  // Alertes sonores et vibrations suivent le bouton « Sons » du bandeau commun.
  const { state, actions } = useNamibPulse({ audible: useSoundPreference().enabled })
  const { activeAlert } = state
  const mascot = getPulseMascot(state)

  return (
    <PulseShell current="voyage">
      <div className={`${styles.page} ${styles.journey}`}>
        <WatchHudBar state={state} onOpenWatch={() => onNavigate('/montre')} />

        {state.activeStep ? (
          <StepSheet
            state={state}
            stepId={state.activeStep}
            onClose={actions.closeStep}
            onToggleCamp={actions.toggleCamp}
            onSelectMode={actions.selectMode}
            onTogglePack={actions.togglePack}
            onToggleBreathing={actions.setBreathing}
            onDrink={actions.drink}
            onEat={actions.eat}
            onReset={actions.reset}
          />
        ) : (
          <>
            <div className={styles.journeyLead}>
              <section className={styles.unitBanner} aria-label="Unité en cours">
                <div>
                  <p className={styles.kicker}>Check-list, planification, suivi</p>
                  <h1 className={styles.unitTitle}>Jour {state.dayNumber} · Namib</h1>
                  <p className={styles.unitSub}>
                    {state.unlockedIndex} sur {JOURNEY_STEPS.length} étapes validées, du camp à l'hélisurface. La montre NamibPulse X1 de Léa suit son pouls, son eau et son cap en direct.
                  </p>
                </div>
              </section>

              <CampEnvironmentPanel state={state} onSnakeDetected={() => actions.hazard('snake')} />

              {activeAlert && !state.envHazard && (
                <div className={`${styles.drawer} ${styles.drawerErr}`} role="alert">
                  <strong>{activeAlert.title}</strong>
                  <span>{activeAlert.instruction}</span>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnDanger}`}
                    onClick={() => actions.openStep(activeAlert.kind === 'stress' ? 'dune-stress' : 'thirst-hunger')}
                  >
                    {activeAlert.kind === 'stress' ? 'Calmer mon pouls' : 'Boire et manger'}
                  </button>
                </div>
              )}

              <aside className={styles.coach} aria-label="Compagnon QrX16">
                <QrX16Avatar mood={mascot.mood} />
                <span className={styles.mascotBubble}>{mascot.message}</span>
              </aside>
            </div>

            <section className={styles.pathStage} aria-label="Arbre du voyage">
              <h2 className={styles.kicker}>Étapes du camp</h2>
              {JOURNEY_STEPS.map((step, index) => {
                const from = PREVIOUS_OFFSET[index]
                const isDone = index < state.unlockedIndex
                const isActive = index === state.unlockedIndex
                const isLocked = index > state.unlockedIndex
                const nodeClass = isDone ? styles.nodeDone : isLocked ? styles.nodeLocked : styles.nodeActive

                return (
                  <div key={step.id} className={styles.nodeRow}>
                    {from && <TrailSegment from={from} to={step.offset} reached={index <= state.unlockedIndex} />}
                    <div className={styles.nodeWrap} style={{ transform: `translateX(${OFFSET_PX[step.offset]}px)` }}>
                      {isActive && <span className={styles.startTag}>Commencer</span>}
                      <button
                        type="button"
                        ref={isActive ? revealElement : undefined}
                        disabled={isLocked}
                        aria-label={`${step.title} — ${isDone ? 'validé' : isActive ? 'actif' : 'verrouillé'}`}
                        className={`${styles.nodeBtn} ${nodeClass}`}
                        onClick={() => actions.openStep(step.id)}
                      >
                        {isDone ? <Check size={32} aria-hidden="true" /> : isLocked ? <Lock size={28} aria-hidden="true" /> : <StepIllustration stepId={step.id} />}
                      </button>
                      <span className={styles.nodeLabel}>{step.title}</span>
                    </div>
                  </div>
                )
              })}
            </section>
          </>
        )}

        <LifeAlerts state={state} onConfirmAlive={actions.confirmAlive} onAckHazard={actions.ackHazard} />
      </div>
    </PulseShell>
  )
}
