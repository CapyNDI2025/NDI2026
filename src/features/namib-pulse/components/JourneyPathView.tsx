import { Check, Lock } from 'lucide-react'
import { JOURNEY_STEPS } from '../defaults.ts'
import { getPulseMascot } from '../simulation.ts'
import type { PathOffset } from '../types.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import styles from '../pulse.module.css'
import { MetricIcon, QrX16Avatar, StepIllustration } from './IllustratedIcons.tsx'
import { LifeAlerts } from './LifeAlerts.tsx'
import { StepSheet } from './StepSheet.tsx'
import { TrailSegment } from './TrailSegment.tsx'
import { OFFSET_PX } from '../trail.ts'
import { revealElement } from '../reveal.ts'
import { WatchHudBar } from './WatchHudBar.tsx'

/** Offset of the node above each node, `null` for the first one (no trail leads to it). */
const PREVIOUS_OFFSET: ReadonlyArray<PathOffset | null> = [null, ...JOURNEY_STEPS.slice(0, -1).map((step) => step.offset)]

interface JourneyPathViewProps {
  readonly onNavigate: (path: string) => void
}


/** Main S-curve Duolingo journey screen (/) driven in real time by NamibPulse X1. */
export function JourneyPathView({ onNavigate }: JourneyPathViewProps) {
  const { state, actions } = useNamibPulse()
  const mascot = getPulseMascot(state)

  return (
    <main className={styles.page}>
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
          onTriggerHazard={actions.hazard}
          onComplete={actions.completeStep}
          onContinue={actions.continueStep}
          onReset={actions.reset}
        />
      ) : (
        <>
          <section className={styles.unitBanner} aria-label="Unité en cours">
            <div>
              <h1 className={styles.unitTitle}>Jour {state.dayNumber} · Namib</h1>
              <p className={styles.unitSub}>NamibPulse X1 connectée</p>
            </div>
            <button type="button" className={`${styles.hudPill}`} onClick={() => onNavigate('/montre')}>
              <MetricIcon kind="watch" />
              <span>Montre</span>
            </button>
          </section>

          {state.activeAlert && !state.envHazard && (
            <div className={`${styles.drawer} ${styles.drawerErr}`} role="alert">
              <strong>{state.activeAlert.title}</strong>
              <span>{state.activeAlert.instruction}</span>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnDanger}`}
                onClick={() => actions.openStep(state.activeAlert?.kind === 'stress' ? 'dune-stress' : 'thirst-hunger')}
              >
                AGIR MAINTENANT
              </button>
            </div>
          )}

          <aside className={styles.coach} aria-label="Compagnon QrX16">
            <QrX16Avatar mood={mascot.mood} />
            <span className={styles.mascotBubble}>{mascot.message}</span>
          </aside>

          <section className={styles.pathStage} aria-label="Arbre du voyage">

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
                    {isActive && <span className={styles.startTag}>DÉMARRER</span>}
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
    </main>
  )
}
