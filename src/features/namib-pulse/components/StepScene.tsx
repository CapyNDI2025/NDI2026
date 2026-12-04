import { useId } from 'react'
import type { ChecklistItem } from '../types.ts'
import styles from './step-scene.module.css'

function CheckDot({ x, y }: { readonly x: number; readonly y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className={styles.checkPop}>
      <circle cx="0" cy="0" r="11" className={styles.checkBadge} />
      <path d="M-4.5 0.5 L-1.5 3.5 L5 -3.5" className={styles.checkTick} />
    </g>
  )
}

function SolarPanel({ checked }: { readonly checked: boolean }) {
  return (
    <g data-camp-part="solar" data-checked={checked ? 'true' : 'false'}>
      {checked && <circle cx="42" cy="40" r="22" className={styles.sunHalo} />}
      <circle cx="42" cy="40" r="14" className={styles.sunCore} />

      <rect x="52" y="138" width="14" height="22" rx="7" className={styles.panelStand} />
      <rect x="34" y="152" width="50" height="10" rx="5" className={styles.panelRim} />

      <g transform="rotate(-12 60 116)">
        <rect x="20" y="92" width="80" height="52" rx="12" className={styles.panelRim} />
        <rect x="20" y="88" width="80" height="48" rx="12" className={styles.panelFace} />
        <rect x="28" y="95" width="28" height="15" rx="4" className={styles.panelCell} />
        <rect x="62" y="95" width="30" height="15" rx="4" className={styles.panelCell} />
        <rect x="28" y="114" width="28" height="15" rx="4" className={styles.panelCell} />
        <rect x="62" y="114" width="30" height="15" rx="4" className={styles.panelCell} />
        {checked && <rect x="26" y="93" width="68" height="38" rx="8" className={styles.panelGlint} />}
      </g>

      {checked && <CheckDot x={94} y={84} />}
    </g>
  )
}

function WindTurbine({ checked }: { readonly checked: boolean }) {
  return (
    <g data-camp-part="wind" data-checked={checked ? 'true' : 'false'}>
      <rect x="134" y="148" width="40" height="14" rx="7" className={styles.towerBase} />
      <path d="M148 70 L160 70 L164 152 L144 152 Z" className={styles.towerBody} />
      <path d="M154 70 L160 70 L164 152 L154 152 Z" className={styles.towerShade} />

      <g transform="translate(154 68)">
        <g className={checked ? styles.rotorFast : styles.rotorSlow}>
          <circle cx="0" cy="0" r="46" className={styles.rotorOrigin} />
          {[0, 120, 240].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <rect x="-6.5" y="-44" width="13" height="40" rx="6.5" className={styles.blade} />
              <rect x="-2.5" y="-40" width="5" height="16" rx="2.5" className={styles.bladeAccent} />
            </g>
          ))}
        </g>
        <circle cx="0" cy="0" r="9" className={styles.rotorHub} />
      </g>

      {checked && <CheckDot x={182} y={36} />}
    </g>
  )
}

function SentinelBeacon({ checked }: { readonly checked: boolean }) {
  return (
    <g data-camp-part="sentinel" data-checked={checked ? 'true' : 'false'}>
      <rect x="206" y="144" width="50" height="18" rx="9" className={styles.beaconFoot} />
      <rect x="213" y="106" width="36" height="42" rx="18" className={styles.beaconBody} />
      <rect x="228" y="82" width="6" height="28" rx="3" className={styles.beaconMast} />
      <circle cx="231" cy="122" r="7.5" className={checked ? styles.beaconActive : styles.beaconIdle} />
      <circle cx="231" cy="80" r="6" className={checked ? styles.beaconActive : styles.beaconIdle} />

      {checked && (
        <g transform="translate(231 80)">
          <circle cx="0" cy="0" r="14" className={styles.radarRing1} />
          <circle cx="0" cy="0" r="22" className={styles.radarRing2} />
        </g>
      )}
      {checked && <CheckDot x={252} y={102} />}
    </g>
  )
}

/** Animated Duolingo flat-vector camp scene reacting live to solar, wind and sentinel checks. */
export function CampScene({ tasks }: { readonly tasks: readonly ChecklistItem[] }) {
  const isDone = (id: string) => tasks.some((item) => item.id === id && item.checked)

  return (
    <svg viewBox="0 0 280 180" className={styles.svg} aria-hidden="true" data-scene="camp">
      <rect x="18" y="156" width="244" height="14" rx="7" className={styles.pillShadow} />
      <SolarPanel checked={isDone('solar')} />
      <WindTurbine checked={isDone('wind')} />
      <SentinelBeacon checked={isDone('sentinel')} />
    </svg>
  )
}

interface PackSceneProps {
  readonly weightKg: number
  readonly limitKg: number
  readonly ready: boolean
}

/** Animated Duolingo flat-vector backpack reacting to pack readiness and overweight state. */
export function PackScene({ weightKg, limitKg, ready }: PackSceneProps) {
  const over = weightKg > limitKg
  const mainClass = over ? styles.packWarnMain : styles.packMain
  const darkClass = over ? styles.packWarnDark : styles.packDark
  const motionClass = over ? styles.packHeavy : ready ? styles.packReady : ''

  return (
    <svg viewBox="0 0 280 164" className={styles.svg} aria-hidden="true" data-scene="pack">
      <rect x="64" y="140" width="152" height="14" rx="7" className={styles.pillShadow} />
      <g className={`${styles.packBody} ${motionClass}`}>
        <rect x="120" y="18" width="40" height="22" rx="11" className={darkClass} />
        <rect x="128" y="25" width="24" height="12" rx="6" fill="var(--namib-bg)" />

        <rect x="172" y="76" width="26" height="44" rx="10" className={styles.packPouch} />
        <rect x="179" y="56" width="12" height="22" rx="6" className={styles.panelFace} />

        <rect x="92" y="34" width="96" height="108" rx="28" className={darkClass} />
        <rect x="92" y="30" width="96" height="102" rx="28" className={mainClass} />
        <rect x="92" y="30" width="96" height="44" rx="24" className={darkClass} />
        <rect x="108" y="84" width="64" height="36" rx="14" className={darkClass} />
        <rect x="128" y="64" width="24" height="16" rx="6" className={styles.packBuckle} />
      </g>
      {ready && !over && (
        <>
          <CheckDot x={196} y={40} />
          <polygon points="74,48 77,56 85,59 77,62 74,70 71,62 63,59 71,56" className={styles.spark} />
        </>
      )}
    </svg>
  )
}

interface HydrationSceneProps {
  readonly hydrationPct: number
  readonly energyPct: number
  readonly drinking: boolean
  readonly eating: boolean
}

/** Animated Duolingo flat-vector canteen and energy cell synced to live percentages. */
export function HydrationScene({ hydrationPct, energyPct, drinking, eating }: HydrationSceneProps) {
  const clipId = useId()
  const clampedHydration = Math.max(0, Math.min(100, hydrationPct))
  const shiftY = ((100 - clampedHydration) / 100) * 76
  const lowWater = hydrationPct < 30
  const lowEnergy = energyPct < 25

  return (
    <svg viewBox="0 0 280 164" className={styles.svg} aria-hidden="true" data-scene="hydration">
      <defs>
        <clipPath id={clipId}>
          <rect x="46" y="48" width="64" height="86" rx="20" />
        </clipPath>
      </defs>

      <rect x="34" y="140" width="88" height="12" rx="6" className={styles.pillShadow} />
      <rect x="156" y="140" width="92" height="12" rx="6" className={styles.pillShadow} />

      <g data-hydration-part="canteen">
        <rect x="64" y="20" width="28" height="18" rx="6" className={styles.canteenCap} />
        <rect x="60" y="34" width="36" height="16" rx="8" className={styles.canteenNeck} />
        <rect x="46" y="48" width="64" height="86" rx="20" className={styles.canteenShell} />
        <g clipPath={`url(#${clipId})`}>
          <g className={styles.liquidMove} style={{ transform: `translateY(${shiftY}px)` }}>
            <rect x="42" y="54" width="72" height="90" rx="10" className={lowWater ? styles.liquidLow : styles.liquidOk} />
            {drinking && (
              <>
                <circle cx="68" cy="84" r="5" className={styles.bubble1} />
                <circle cx="90" cy="96" r="4" className={styles.bubble2} />
              </>
            )}
          </g>
        </g>
      </g>

      <g data-hydration-part="energy">
        <rect x="166" y="38" width="72" height="96" rx="24" className={lowEnergy ? styles.energyLowBase : styles.energyBase} />
        <polygon
          points="207,54 185,90 202,90 195,120 220,82 203,82"
          className={`${lowEnergy ? styles.energyBoltLow : styles.energyBolt} ${eating ? styles.energyBoltActive : ''}`}
        />
      </g>
    </svg>
  )
}

/** Animated Duolingo flat-vector explorer compass above layered Namib dunes. */
export function CompassScene({ walkedRatio }: { readonly walkedRatio: number }) {
  const clamped = Math.max(0, Math.min(1, walkedRatio))
  const markerX = Math.round(52 + clamped * 176)

  return (
    <svg viewBox="0 0 280 164" className={styles.svg} aria-hidden="true" data-scene="compass">
      <rect x="26" y="142" width="228" height="12" rx="6" className={styles.pillShadow} />
      <path d="M36 142 Q96 90 156 142 Z" className={styles.duneBack} />
      <path d="M108 142 Q180 84 244 142 Z" className={styles.duneFront} />

      <circle cx="140" cy="68" r="46" className={styles.compassRim} />
      <circle cx="140" cy="64" r="46" className={styles.compassBezel} />
      <circle cx="140" cy="64" r="34" className={styles.compassFace} />
      <circle cx="140" cy="36" r="3" className={styles.compassTick} />
      <circle cx="140" cy="92" r="3" className={styles.compassTick} />
      <circle cx="112" cy="64" r="3" className={styles.compassTick} />
      <circle cx="168" cy="64" r="3" className={styles.compassTick} />

      <g transform="translate(140 64)">
        <g className={styles.needleGroup}>
          <circle cx="0" cy="0" r="26" className={styles.rotorOrigin} />
          <polygon points="0,-24 8,0 -8,0" className={styles.needleNorth} />
          <polygon points="0,24 8,0 -8,0" className={styles.needleSouth} />
          <circle cx="0" cy="0" r="4.5" className={styles.compassBezel} />
        </g>
      </g>

      <circle cx={markerX} cy="134" r="8" className={styles.checkBadge} />
    </svg>
  )
}
