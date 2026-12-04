import { ArrowLeft, Check } from 'lucide-react'
import { Fragment, useId, type ReactNode } from 'react'
import { CROSSING_TICKS, JOURNEY_STEPS } from '../defaults.ts'
import { PACK_LIMIT_KG, formatKg, isPackReady, packWeightKg } from '../pack.ts'
import { describeStepGoal } from '../progress.ts'
import type { ChecklistItem, ExpeditionMode, JourneyStepId, NamibPulseState, PackItem } from '../types.ts'
import styles from '../pulse.module.css'
import { HydrationEnergyStep, StressLockStep } from './BiometricSteps.tsx'
import { MetricIcon, StepIllustration } from './IllustratedIcons.tsx'
import { RaidVictory } from './RaidVictory.tsx'
import { CampScene, CompassScene, PackScene } from './StepScene.tsx'
import { GearLink } from './GearLink.tsx'

export interface StepSheetProps {
  readonly state: NamibPulseState
  readonly stepId: JourneyStepId
  readonly onClose: () => void
  readonly onToggleCamp: (id: string) => void
  readonly onSelectMode: (mode: ExpeditionMode) => void
  readonly onTogglePack: (id: string) => void
  readonly onToggleBreathing: (active: boolean) => void
  readonly onDrink: () => void
  readonly onEat: () => void
  readonly onReset: () => void
}

/** Labelled weight gauge of the pack: a native `<meter>` for assistive tech, the drawn bar for the eye, red once over the limit. */
function PackWeight({ items }: { readonly items: readonly PackItem[] }) {
  const meterId = useId()
  const kg = packWeightKg(items)
  const over = kg > PACK_LIMIT_KG
  const reading = `${formatKg(kg)} sur ${formatKg(PACK_LIMIT_KG)}`
  return (
    <div className={styles.gaugeBlock}>
      <div className={styles.gaugeHead}>
        <label htmlFor={meterId}>Poids du sac</label>
        <span aria-hidden="true">{reading}</span>
      </div>
      <meter id={meterId} className={styles.srOnly} min={0} max={PACK_LIMIT_KG} value={kg} aria-valuetext={reading} />
      <div className={styles.gaugeTrack} aria-hidden="true">
        <div className={`${styles.gaugeFill} ${over ? styles.fillRed : styles.fillGreen}`} style={{ transform: `scaleX(${Math.min(1, kg / PACK_LIMIT_KG)})` }} />
      </div>
    </div>
  )
}

function ChecklistTiles({
  items,
  onToggle,
  aside,
}: {
  readonly items: readonly ChecklistItem[]
  readonly onToggle: (id: string) => void
  readonly aside?: (item: ChecklistItem) => ReactNode
}) {
  return (
    <div className={styles.card}>
      {items.map((item) => (
        <Fragment key={item.id}>
          <button
            type="button"
            className={`${styles.tile} ${item.checked ? styles.tileDone : ''}`}
            aria-pressed={item.checked}
            onClick={() => onToggle(item.id)}
          >
            <span>{item.label}</span>
            <span className={`${styles.hudPill} ${item.checked ? styles.hudOk : ''}`}>
              {item.checked ? <Check size={14} aria-hidden="true" /> : null}
              {item.checked ? 'Fait' : 'À faire'}
            </span>
          </button>
          {aside?.(item)}
        </Fragment>
      ))}
    </div>
  )
}

function renderBody(props: StepSheetProps) {
  const { state, stepId } = props
  if (stepId === 'camp-check') {
    return (
      <>
        <ChecklistTiles items={state.campTasks} onToggle={props.onToggleCamp} />
        <div className={styles.stepScene}>
          <CampScene tasks={state.campTasks} />
        </div>
      </>
    )
  }
  if (stepId === 'pack-prep') {
    return (
      <>
        <div className={styles.gridTwo}>
          {(['recon-3h', 'raid-4d'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`${styles.tile} ${state.expeditionMode === mode ? styles.tileDone : ''}`}
              aria-pressed={state.expeditionMode === mode}
              onClick={() => props.onSelectMode(mode)}
            >
              <span>{mode === 'recon-3h' ? 'Recon 3h' : 'Raid 4j'}</span>
            </button>
          ))}
        </div>
        <div className={styles.card}>
          <strong className={styles.kicker}>Matériel connecté · batterie lue par la montre</strong>
          {state.connectedGear.map((g) => (
            <span key={g.id} className={`${styles.hudPill} ${styles.hudOk}`}>{g.label} · {g.batteryPct} %</span>
          ))}
        </div>
        <PackWeight items={state.packItems} />
        <ChecklistTiles items={state.packItems.map((i) => ({ ...i, label: `${i.label} (${formatKg(i.weightKg)})` }))} onToggle={props.onTogglePack} aside={(item) => <GearLink itemId={item.id} itemLabel={item.label} />} />
        <div className={styles.stepScene}>
          <PackScene weightKg={packWeightKg(state.packItems)} limitKg={PACK_LIMIT_KG} ready={isPackReady(state.packItems)} />
        </div>
      </>
    )
  }
  if (stepId === 'dune-stress') {
    return <StressLockStep bpm={state.watch.bpm} breathing={state.recovery.breathing} onToggleBreathing={props.onToggleBreathing} />
  }
  if (stepId === 'thirst-hunger') {
    return (
      <HydrationEnergyStep
        hydrationPct={state.watch.hydrationPct}
        energyPct={state.watch.energyPct}
        drinking={state.recovery.drinkingSec > 0}
        eating={state.recovery.eatingSec > 0}
        onDrink={props.onDrink}
        onEat={props.onEat}
      />
    )
  }
  if (stepId === 'desert-nav') {
    return (
      <>
        <div className={styles.card}>
          <div className={styles.sheetTop}>
            <span className={styles.hudPill}>{state.headingLabel}</span>
            <span className={styles.hudPill}><MetricIcon kind="temp" /> {state.watch.ambientTempC} °C</span>
          </div>
          <strong>GPS : {state.gpsCoords}</strong>
          <div className={styles.gaugeTrack} aria-hidden="true">
            <div className={`${styles.gaugeFill} ${styles.fillAmber}`} style={{ transform: `scaleX(${state.crossing.walkedTicks / CROSSING_TICKS})` }} />
          </div>
          <p className={styles.muted}>La montre vous guide vers la balise. Restez attentif au terrain.</p>
        </div>
        <div className={styles.stepScene}>
          <CompassScene walkedRatio={state.crossing.walkedTicks / CROSSING_TICKS} />
        </div>
      </>
    )
  }
  return <RaidVictory state={state} />
}

interface StepFooterProps {
  readonly state: NamibPulseState
  readonly onReset: () => void
}

/** Success drawer, remaining goal of the open step, or a new raid once the helipad is reached. */
function StepFooter({ state, onReset }: StepFooterProps) {
  const { feedback } = state
  if (feedback) {
    const success = feedback.tone === 'success'
    return (
      <div className={`${styles.drawer} ${success ? styles.drawerOk : styles.drawerErr}`} role={success ? 'status' : 'alert'}>
        <strong>{feedback.title}</strong>
        <span>{feedback.detail}</span>
      </div>
    )
  }
  const goal = describeStepGoal(state)
  if (goal) {
    return (
      <div className={styles.footer}>
        <p className={styles.goal}>{goal}</p>
      </div>
    )
  }
  return (
    <div className={styles.footer}>
      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onReset}>
        Lancer un nouveau raid
      </button>
    </div>
  )
}

/** Focused Duolingo-style step sheet opened from an S-curve node. */
export function StepSheet(props: StepSheetProps) {
  const { state, stepId } = props
  const meta = JOURNEY_STEPS.find((s) => s.id === stepId)

  return (
    <section className={styles.sheet} aria-label={meta?.title ?? 'Étape'}>
      <div className={styles.sheetBody}>
        <div className={styles.sheetTop}>
          <button type="button" className={`${styles.btn} ${styles.fit}`} onClick={props.onClose} aria-label="Retour au parcours">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          {stepId !== 'helipad-finish' && (
            <>
              <div className={styles.sheetHead}>
                {meta && (
                  <p className={styles.kicker}>
                    Étape {JOURNEY_STEPS.indexOf(meta) + 1} sur {JOURNEY_STEPS.length}
                  </p>
                )}
                <h2 className={styles.title}>{meta?.title}</h2>
              </div>
              <StepIllustration stepId={stepId} />
            </>
          )}
        </div>
        {renderBody(props)}
      </div>

      <StepFooter state={state} onReset={props.onReset} />
    </section>
  )
}
