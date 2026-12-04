import { ONBOARDING_STEP_IDS } from './config.ts'
import type { Account, OnboardingStepId } from './types.ts'

interface OnboardingStep {
  readonly id: OnboardingStepId
  readonly title: string
  readonly description: string
}

const STEP_CONTENT: Readonly<Record<OnboardingStepId, Omit<OnboardingStep, 'id'>>> = {
  profile: {
    title: 'Compléter mon profil',
    description: "Précisez votre identité et vos compétences pour que le QG sache qui part dans le désert du Namib.",
  },
  'equipment-check': {
    title: 'Vérifier mon équipement',
    description: 'Contrôlez balise, téléphone satellite et trousse médicale avant le départ de la mission.',
  },
  'emergency-contact': {
    title: "Renseigner un contact d'urgence",
    description: "Indiquez la personne que le QG préviendra si votre balise ne donne plus signe de vie.",
  },
  'cockpit-tour': {
    title: 'Repérer la montre et la check-list',
    description: 'Ouvrez la Montre pour les alertes de télé-assistance et le Voyage pour la check-list : vos deux écrans de chaque jour dans le Namib.',
  },
}

export const ONBOARDING_STEPS: readonly OnboardingStep[] = ONBOARDING_STEP_IDS.map((id) => ({
  id,
  ...STEP_CONTENT[id],
}))

export function completeStep(account: Account, stepId: OnboardingStepId, now: number): Account {
  if (account.onboardingDone.includes(stepId)) {
    return account
  }
  return { ...account, onboardingDone: [...account.onboardingDone, stepId], updatedAt: now }
}

export function onboardingProgress(account: Account): {
  readonly done: number
  readonly total: number
  readonly next: OnboardingStepId | null
} {
  const next = ONBOARDING_STEP_IDS.find((id) => !account.onboardingDone.includes(id)) ?? null
  return {
    done: ONBOARDING_STEP_IDS.filter((id) => account.onboardingDone.includes(id)).length,
    total: ONBOARDING_STEP_IDS.length,
    next,
  }
}
