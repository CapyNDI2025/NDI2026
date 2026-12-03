import { CARD_ORDER, EXPEDITION_PROFILES, createEventId } from './defaults.ts'
import type {
  ActiveAlert,
  AlertType,
  CardId,
  EventSeverity,
  ExpeditionProfileId,
  HealthSnapshot,
  MascotMood,
  MissionEvent,
  NamibMissionState,
  PackRequirements,
  VigilanceLevel,
  WeatherState,
} from './types.ts'

const MAX_EVENTS = 30

const CARD_MASCOT_MESSAGES: Readonly<Record<CardId, string>> = {
  'health-check': 'Bonjour explorateur. Dis-moi comment tu te sens d’un tap avant le départ.',
  'camp-maintenance': 'Vérifions les systèmes du camp. Chaque voyant doit être au vert.',
  'expedition-select': 'Choisis ta sortie du jour. J’ajuste automatiquement l’eau et l’énergie.',
  'pack-check': 'Radio et ma batterie sont suivies. Coche ton matériel physique.',
  'go-no-go': 'J’ai croisé météo, paquetage et forme physique pour ta décision.',
  'raid-cockpit': 'Cap verrouillé. Je veille sur ton itinéraire et tes constantes.',
}

const ALERT_TEMPLATES: Readonly<Record<AlertType, Omit<ActiveAlert, 'id' | 'triggeredAt'>>> = {
  snake: {
    type: 'snake',
    title: 'Alerte Serpent — Sentinelle CH2019',
    summary: 'Vipère heurtante détectée par CH2019 à proximité du camp.',
    zoneOrDetail: 'Zone à éviter : secteur Est · périmètre panneaux solaires (rayon 15 m).',
    actions: ['Rester sur la plateforme centrale', 'Ne pas approcher les panneaux Est', 'Attendre confirmation CH2019'],
    confirmLabel: 'CONFIRMER MISE EN SÉCURITÉ',
  },
  storm: {
    type: 'storm',
    title: 'Orage imminent & Tempête de sable',
    summary: 'Front orageux à 12 km · rafales > 65 km/h. Sortie déconseillée.',
    zoneOrDetail: 'Météo dégradée : report de sortie recommandé.',
    actions: ['Arrimer les panneaux et le matériel léger', 'Couper les liaisons exposées', 'Se replier dans l’abri étanche'],
    confirmLabel: 'ABRI SÉCURISÉ — CONTINUER',
  },
  heatstroke: {
    type: 'heatstroke',
    title: 'Risque critique de coup de chaleur',
    summary: 'Chaleur extrême + faible hygrométrie + fatigue détectée.',
    zoneOrDetail: 'Pause hydratation guidée obligatoire avant toute reprise.',
    actions: ['Passer immédiatement à l’ombre', 'Boire 500 ml avec électrolytes', 'Attendre 3 min la baisse du pouls'],
    confirmLabel: 'PAUSE HYDRATATION EFFECTUÉE',
  },
}

/** Prepends a mission event and caps history length to 30 entries. */
export function appendMissionEvent(
  events: readonly MissionEvent[],
  source: MissionEvent['source'],
  severity: EventSeverity,
  message: string,
  timestamp: string,
): readonly MissionEvent[] {
  const entry: MissionEvent = { id: createEventId('evt'), timestamp, source, severity, message }
  return [entry, ...events].slice(0, MAX_EVENTS)
}

/** Creates an alert payload from its canonical template. */
export function buildAlert(alertType: AlertType, nowIso: string): ActiveAlert {
  return { id: createEventId('alert'), triggeredAt: nowIso, ...ALERT_TEMPLATES[alertType] }
}

/** Computes water, food and energy requirements adjusted for heat and low humidity. */
export function computePackRequirements(profileId: ExpeditionProfileId, weather: WeatherState): PackRequirements {
  const profile = EXPEDITION_PROFILES[profileId]
  const heatFactor = weather.airTempC >= 42 || weather.humidityPct <= 15 ? 1.25 : 1
  return {
    waterLiters: Math.round(profile.baseWaterLiters * heatFactor * 2) / 2,
    foodRations: profile.baseRations,
    energyWh: Math.round(profile.baseEnergyWh * heatFactor),
  }
}

/** Computes explorer vigilance level from health, reaction latency and immobility. */
export function computeVigilanceLevel(
  health: HealthSnapshot,
  lastReactionMs: number,
  immobileSeconds: number,
  deadManActive: boolean,
): VigilanceLevel {
  if (deadManActive || immobileSeconds >= 45 || lastReactionMs >= 9000) {
    return 'critical'
  }
  if (health.fatigue === 'exhausted' || lastReactionMs >= 4500 || immobileSeconds >= 20) {
    return 'fatigue'
  }
  return 'normal'
}

/** Cross-checks pack readiness, weather hazard and physiology to issue GO or NO-GO. */
export function evaluateGoNoGo(state: NamibMissionState): {
  readonly decision: 'GO' | 'NO_GO'
  readonly reasons: readonly string[]
} {
  const reasons: string[] = []
  const lowDevice = state.connectedDevices.find((d) => d.batteryPct < 25 || d.status === 'anomaly')
  if (lowDevice) {
    reasons.push(`Batterie critique sur ${lowDevice.label} (${lowDevice.batteryPct} %).`)
  }
  if (state.physicalItems.some((item) => !item.checked)) {
    reasons.push('Le paquetage physique n’est pas complet.')
  }
  if (state.weather.stormImminent || state.weather.risk === 'critical') {
    reasons.push('Alerte orage ou météo critique dans le secteur.')
  }
  if (state.health.fatigue === 'exhausted' && state.health.hydration === 'low' && state.weather.airTempC >= 42) {
    reasons.push('Risque élevé de coup de chaleur : repos et hydratation requis.')
  }
  return { decision: reasons.length === 0 ? 'GO' : 'NO_GO', reasons }
}

/** Returns QrX16 mood and short 1-2 sentence guidance matching current mission risk. */
export function getMascotGuidance(state: NamibMissionState): {
  readonly mood: MascotMood
  readonly message: string
} {
  if (state.deadMan.active || state.activeAlert) {
    return {
      mood: 'alert',
      message: state.deadMan.active
        ? 'Alerte vie active ! Confirme que tu es conscient maintenant.'
        : 'Danger immédiat détecté. Applique les consignes avant de poursuivre.',
    }
  }
  if (state.evacuation.active) {
    return { mood: 'alert', message: 'Rappel QrX16 engagé. Garde ton calme, je guide le retour.' }
  }
  if (state.currentCard === 'go-no-go') {
    const verdict = evaluateGoNoGo(state)
    return verdict.decision === 'NO_GO'
      ? { mood: 'alert', message: 'Conditions dangereuses : je recommande de reporter le départ.' }
      : { mood: 'calm', message: 'Tous les voyants sont au vert. Départ autorisé.' }
  }
  if (state.vigilance !== 'normal' || state.campSystems.some((s) => s.status === 'anomaly')) {
    return { mood: 'attentive', message: 'Reste concentré : une anomalie ou une fatigue demande ton attention.' }
  }
  return { mood: 'calm', message: CARD_MASCOT_MESSAGES[state.currentCard] }
}

/** Updates explorer health and triggers heatstroke alert when critical criteria combine. */
export function applyHealthUpdate(state: NamibMissionState, patch: Partial<HealthSnapshot>, nowIso: string): NamibMissionState {
  const health: HealthSnapshot = { ...state.health, ...patch, confirmed: true }
  const vigilance = computeVigilanceLevel(health, state.lastReactionMs, state.immobileSeconds, state.deadMan.active)
  const heatDanger = health.fatigue === 'exhausted' && health.hydration === 'low' && state.weather.airTempC >= 42 && state.weather.humidityPct <= 15
  const activeAlert = heatDanger && !state.activeAlert ? buildAlert('heatstroke', nowIso) : state.activeAlert
  return {
    ...state,
    health,
    vigilance,
    activeAlert,
    feedback: null,
    events: appendMissionEvent(state.events, 'explorer', heatDanger ? 'critical' : 'info', `Bilan santé : ${health.fatigue}, hydratation ${health.hydration}, ${health.heartRateBpm} bpm.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Resolves a camp system anomaly to nominal status. */
export function resolveCampSystem(state: NamibMissionState, systemId: string, nowIso: string): NamibMissionState {
  const campSystems = state.campSystems.map((sys) => (sys.id === systemId ? { ...sys, status: 'ok' as const, detail: 'Nominal · vérifié à l’instant' } : sys))
  return { ...state, campSystems, feedback: null, events: appendMissionEvent(state.events, 'explorer', 'success', `Système ${systemId} remis à niveau nominal.`, nowIso), updatedAt: nowIso }
}

/** Selects expedition profile and recalculates heat-adjusted pack requirements. */
export function selectExpeditionProfile(state: NamibMissionState, profileId: ExpeditionProfileId, nowIso: string): NamibMissionState {
  return {
    ...state,
    expeditionProfile: profileId,
    requirements: computePackRequirements(profileId, state.weather),
    feedback: null,
    events: appendMissionEvent(state.events, 'explorer', 'info', `Profil sélectionné : ${EXPEDITION_PROFILES[profileId].label}.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Toggles a physical pack checklist tile. */
export function togglePhysicalItem(state: NamibMissionState, itemId: string, nowIso: string): NamibMissionState {
  const physicalItems = state.physicalItems.map((item) => (item.id === itemId ? { ...item, checked: !item.checked } : item))
  return { ...state, physicalItems, feedback: null, updatedAt: nowIso }
}

/** Switches a critical connected device onto backup cell (85%). */
export function restoreConnectedDevice(state: NamibMissionState, deviceId: 'smartphone' | 'radio' | 'qrx16', nowIso: string): NamibMissionState {
  const connectedDevices = state.connectedDevices.map((dev) => (dev.id === deviceId ? { ...dev, batteryPct: 85, status: 'ok' as const } : dev))
  return { ...state, connectedDevices, feedback: null, events: appendMissionEvent(state.events, 'explorer', 'success', `Batterie secours activée sur ${deviceId} (85 %).`, nowIso), updatedAt: nowIso }
}

/** Records user tap latency and updates vigilance score. */
export function recordReactionTime(state: NamibMissionState, reactionMs: number, nowIso: string): NamibMissionState {
  const clamped = Math.max(100, Math.round(reactionMs))
  return { ...state, lastReactionMs: clamped, vigilance: computeVigilanceLevel(state.health, clamped, state.immobileSeconds, state.deadMan.active), updatedAt: nowIso }
}

/** Checks whether the active card satisfies all safety prerequisites to continue. */
export function canValidateCurrentCard(state: NamibMissionState): { readonly ok: boolean; readonly blocker: string | null } {
  if (state.currentCard === 'camp-maintenance') {
    const anomaly = state.campSystems.find((s) => s.status === 'anomaly')
    if (anomaly) {
      return { ok: false, blocker: `Anomalie bloquante : ${anomaly.label} (${anomaly.detail}).` }
    }
  }
  if (state.currentCard === 'pack-check') {
    const verdict = evaluateGoNoGo({ ...state, weather: { ...state.weather, stormImminent: false, risk: 'normal' } })
    const packIssue = verdict.reasons.find((r) => r.includes('Batterie') || r.includes('paquetage'))
    if (packIssue) {
      return { ok: false, blocker: packIssue }
    }
  }
  if (state.currentCard === 'go-no-go') {
    const verdict = evaluateGoNoGo(state)
    if (verdict.decision === 'NO_GO') {
      return { ok: false, blocker: verdict.reasons[0] ?? 'Conditions défavorables : départ bloqué.' }
    }
  }
  return { ok: true, blocker: null }
}

/** Validates the current card and displays either green success or red blocking drawer. */
export function validateCurrentCard(state: NamibMissionState, nowIso: string): NamibMissionState {
  const check = canValidateCurrentCard(state)
  if (!check.ok) {
    return {
      ...state,
      feedback: { tone: 'danger', title: 'Anomalie bloquante', detail: check.blocker ?? 'Action requise.' },
      events: appendMissionEvent(state.events, 'system', 'warning', `Validation bloquée (${state.currentCard}) : ${check.blocker}`, nowIso),
      updatedAt: nowIso,
    }
  }
  const health = state.currentCard === 'health-check' ? { ...state.health, confirmed: true } : state.health
  return {
    ...state,
    health,
    feedback: {
      tone: 'success',
      title: 'Étape validée',
      detail: state.currentCard === 'go-no-go' ? 'GO confirmé : sortie autorisée par QrX16.' : 'Protocole conforme · prêt pour la suite.',
    },
    events: appendMissionEvent(state.events, 'explorer', 'success', `Carte validée : ${state.currentCard}.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Advances from the validated card to the next step in the Duolingo-like flow. */
export function continueToNextCard(state: NamibMissionState, nowIso: string): NamibMissionState {
  const idx = CARD_ORDER.indexOf(state.currentCard)
  const nextCard = CARD_ORDER[Math.min(idx + 1, CARD_ORDER.length - 1)] ?? state.currentCard
  const enteringRaid = nextCard === 'raid-cockpit' && state.currentCard !== 'raid-cockpit'
  const gps = enteringRaid ? { ...state.gps, campDistanceKm: 1.4, helipadDistanceKm: 2.1, waypointLabel: 'Crête Erg Sud · Secteur B' } : state.gps
  return { ...state, currentCard: nextCard, gps, feedback: null, expeditionPostponed: false, raidProgressPct: enteringRaid ? 20 : state.raidProgressPct, updatedAt: nowIso }
}

/** Postpones departure on NO-GO and logs safe stand-down to HQ. */
export function postponeExpedition(state: NamibMissionState, nowIso: string): NamibMissionState {
  return {
    ...state,
    currentCard: 'health-check',
    expeditionPostponed: true,
    feedback: { tone: 'success', title: 'Départ reporté', detail: 'Décision transmise à Star Command. Restez à l’abri au camp.' },
    events: appendMissionEvent(state.events, 'explorer', 'warning', 'Sortie reportée par mesure de sécurité (NO-GO).', nowIso),
    updatedAt: nowIso,
  }
}

/** Advances simulated raid navigation progress on card 6. */
export function advanceRaidStep(state: NamibMissionState, nowIso: string): NamibMissionState {
  const raidProgressPct = Math.min(100, state.raidProgressPct + 25)
  const campDistanceKm = Number((state.gps.campDistanceKm + 0.8).toFixed(1))
  const helipadDistanceKm = Number(Math.max(0.4, state.gps.helipadDistanceKm - 0.5).toFixed(1))
  return {
    ...state,
    raidProgressPct,
    gps: { ...state.gps, campDistanceKm, helipadDistanceKm },
    events: appendMissionEvent(state.events, 'explorer', 'info', `Progression raid : ${raidProgressPct} % (${campDistanceKm} km du camp).`, nowIso),
    updatedAt: nowIso,
  }
}
