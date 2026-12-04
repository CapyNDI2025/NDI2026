import type {
  AccountStatus,
  ActorRole,
  EquipmentId,
  ExpeditionRole,
  LifecycleEventType,
  RetentionPolicy,
} from './types.ts'

export const STATUS_LABELS: Readonly<Record<AccountStatus, string>> = {
  submitted: 'En attente de prise en charge',
  in_review: "En cours d'examen",
  paused: 'En pause',
  rejected: 'Refusée',
  active: 'Compte actif',
  closure_scheduled: 'Fermeture programmée',
  closed: 'Compte fermé',
}

export const RETENTION_LABELS: Readonly<Record<RetentionPolicy, string>> = {
  standard: 'Standard : 30 jours',
  extended: 'Longue : 1 an',
}

export const EXPEDITION_ROLE_LABELS: Readonly<Record<ExpeditionRole, string>> = {
  explorer: 'Explorateur ou exploratrice',
  medic: 'Médecin',
  logistician: 'Logistique',
  scientist: 'Scientifique',
}

export const EQUIPMENT_LABELS: Readonly<Record<EquipmentId, string>> = {
  'satellite-phone': 'Téléphone satellite',
  'gps-beacon': 'Balise GPS de détresse',
  'medical-kit': 'Trousse médicale',
  'solar-panel': 'Panneau solaire portable',
}

export const ACTOR_ROLE_LABELS: Readonly<Record<ActorRole, string>> = {
  admin: 'QG : administration',
  lead: 'Chef ou cheffe de mission',
  member: "Membre d'expédition",
  system: 'Automatique',
}

export const EVENT_LABELS: Readonly<Record<LifecycleEventType, string>> = {
  start_review: 'Prendre en charge',
  pause: 'Mettre en pause',
  resume: 'Reprendre',
  approve: 'Valider',
  reject: 'Refuser',
  schedule_closure: 'Programmer la fermeture',
  cancel_closure: 'Annuler la fermeture',
  close: 'Fermer le compte',
}
