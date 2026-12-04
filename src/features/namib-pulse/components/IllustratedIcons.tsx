import type { JourneyStepId, MascotMood } from '../types.ts'

interface StepIllustrationProps {
  readonly stepId: JourneyStepId
}

/** Flat-3D colored SVG illustrations for Duolingo-style path nodes. */
export function StepIllustration({ stepId }: StepIllustrationProps) {
  if (stepId === 'camp-check') {
    return (
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <rect x="6" y="15" width="24" height="14" rx="4" fill="var(--namib-gold)" stroke="var(--namib-ink)" strokeWidth="2" />
        <polygon points="18,6 4,17 32,17" fill="var(--namib-bg)" stroke="var(--namib-ink)" strokeWidth="2" />
      </svg>
    )
  }
  if (stepId === 'pack-prep') {
    return (
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <rect x="8" y="10" width="20" height="20" rx="6" fill="var(--namib-blue)" stroke="var(--namib-ink)" strokeWidth="2" />
        <rect x="13" y="6" width="10" height="5" rx="2" fill="var(--namib-gold)" stroke="var(--namib-ink)" strokeWidth="2" />
        <rect x="12" y="18" width="12" height="7" rx="2" fill="var(--namib-bg)" />
      </svg>
    )
  }
  if (stepId === 'dune-stress') {
    return (
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <path d="M18 30 C9 23 5 17 5 12 A6.5 6.5 0 0 1 18 10 A6.5 6.5 0 0 1 31 12 C31 17 27 23 18 30 Z" fill="var(--namib-red)" stroke="var(--namib-ink)" strokeWidth="2" />
      </svg>
    )
  }
  if (stepId === 'thirst-hunger') {
    return (
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <path d="M18 5 C24 14 28 19 28 24 A10 10 0 0 1 8 24 C8 19 12 14 18 5 Z" fill="var(--namib-blue)" stroke="var(--namib-ink)" strokeWidth="2" />
        <circle cx="15" cy="24" r="3" fill="var(--namib-bg)" />
      </svg>
    )
  }
  if (stepId === 'desert-nav') {
    return (
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="13" fill="var(--namib-bg)" stroke="var(--namib-ink)" strokeWidth="2" />
        <polygon points="18,8 22,18 18,28 14,18" fill="var(--namib-amber)" stroke="var(--namib-ink)" strokeWidth="1.5" />
      </svg>
    )
  }
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M10 8 H26 V16 A8 8 0 0 1 10 16 Z" fill="var(--namib-gold)" stroke="var(--namib-ink)" strokeWidth="2" />
      <rect x="13" y="25" width="10" height="5" rx="2" fill="var(--namib-gold-dark)" />
    </svg>
  )
}

/** Colored Heart, Drop, Bolt, Thermometer and Watch HUD icons. */
export function MetricIcon({ kind }: { readonly kind: 'heart' | 'drop' | 'bolt' | 'temp' | 'watch' }) {
  if (kind === 'heart') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21 C5 16 2 11 2 7.5 A5 5 0 0 1 12 6 A5 5 0 0 1 22 7.5 C22 11 19 16 12 21 Z" fill="var(--namib-red)" />
      </svg>
    )
  }
  if (kind === 'drop') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2 C17 9 19 13 19 16 A7 7 0 0 1 5 16 C5 13 7 9 12 2 Z" fill="var(--namib-blue)" />
      </svg>
    )
  }
  if (kind === 'bolt') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="var(--namib-gold)" />
      </svg>
    )
  }
  if (kind === 'temp') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="9" y="3" width="6" height="13" rx="3" fill="var(--namib-amber)" />
        <circle cx="12" cy="18" r="5" fill="var(--namib-red)" />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="4" width="14" height="16" rx="4" fill="var(--namib-watch-bezel)" stroke="var(--namib-green)" strokeWidth="2" />
      <circle cx="12" cy="12" r="3" fill="var(--namib-green)" />
    </svg>
  )
}

/** Expressive illustrated QrX16 robot companion avatar beside the S-path. */
export function QrX16Avatar({ mood }: { readonly mood: MascotMood }) {
  const eye = mood === 'alert' ? 'var(--namib-red)' : mood === 'attentive' ? 'var(--namib-amber)' : 'var(--namib-green)'
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={`Mascotte QrX16 ${mood}`}>
      <line x1="36" y1="6" x2="36" y2="16" stroke="var(--namib-ink)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="36" cy="6" r="5" fill={eye} />
      <rect x="14" y="16" width="44" height="40" rx="14" fill="var(--namib-purple)" stroke="var(--namib-ink)" strokeWidth="3" />
      <rect x="20" y="25" width="32" height="18" rx="7" fill="var(--namib-watch-screen)" />
      <circle cx="30" cy="34" r="4" fill={eye} />
      <circle cx="42" cy="34" r="4" fill={eye} />
      <path d={mood === 'alert' ? 'M29 48 L36 44 L43 48' : 'M29 46 Q36 51 43 46'} fill="none" stroke="var(--namib-ink)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
