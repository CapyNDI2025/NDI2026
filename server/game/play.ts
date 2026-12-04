import { EXPEDITION_PROFILES } from '../../src/features/namib-flow/defaults.ts'
import { canValidateCurrentCard } from '../../src/features/namib-flow/logic.ts'
import type {
  CardId,
  ConnectedDevice,
  EvacuationDestination,
  ExpeditionProfileId,
  FatigueLevel,
  HydrationLevel,
} from '../../src/features/namib-flow/types.ts'
import { clean } from '../terminal/ansi.ts'
import { applyCardAction, needsRecharge } from './cards.ts'
import { CAMP_IDS } from './day.ts'
import type { HqAction } from './hq.ts'
import { INCIDENT_LABELS } from './labels.ts'
import { restart, sleep } from './night.ts'
import { applyOutingAction, replyForm } from './outing.ts'
import { accept, refuse } from './result.ts'
import type { GameAction, GameResult, RunState } from './types.ts'

/** Commande proposée à l'écran, prête à copier dans `curl -d`. */
export interface ActionHint {
  readonly label: string
  readonly form: string
}

type Parsed = GameAction | { readonly error: string }

/** Valeurs françaises de `curl -d` ; des `Map` pour qu'aucune clé héritée (`constructor`…) ne passe pour une valeur. */
const FATIGUES: ReadonlyMap<string, FatigueLevel> = new Map([['frais', 'fresh'], ['fatigue', 'tired'], ['epuise', 'exhausted']])
const HYDRATIONS: ReadonlyMap<string, HydrationLevel> = new Map([['bonne', 'good'], ['moyenne', 'moderate'], ['faible', 'low']])
const PROFILES: ReadonlyMap<string, ExpeditionProfileId> = new Map([['reco', 'recon-3h'], ['raid', 'raid-4d']])
const ITEMS: ReadonlyMap<string, string> = new Map([
  ['eau', 'water'], ['vivres', 'food'], ['connectique', 'connectors'], ['secours', 'first-aid'], ['tout', 'tout'],
])
const DEVICES: ReadonlyMap<string, ConnectedDevice['id']> = new Map([['smartphone', 'smartphone'], ['radio', 'radio'], ['qrx16', 'qrx16']])
const DESTINATIONS: ReadonlyMap<string, EvacuationDestination> = new Map([['camp', 'camp'], ['heliport', 'helipad']])
const HQ_ACTIONS: ReadonlyMap<string, HqAction> = new Map([['ravitailler', 'ravitailler'], ['helico', 'helico']])

const SIMPLE: ReadonlyMap<string, GameAction> = new Map(
  (['valider', 'reporter', 'avancer', 'acquitter', 'vivant', 'dormir', 'recommencer'] as const).map((kind) => [kind, { kind }]),
)
/** Systèmes réparables : un `Set`, pour qu'aucune clé héritée ne passe pour un système. */
const SYSTEMS: ReadonlySet<string> = new Set(CAMP_IDS)

/** Valeur française d'une valeur interne : les tables ci-dessus sont bijectives, un seul mot correspond. */
function french<T>(table: ReadonlyMap<string, T>, value: T): string {
  return [...table].filter(([, internal]) => internal === value).map(([word]) => word).join('')
}

function lookup<T>(form: URLSearchParams, key: string, table: ReadonlyMap<string, T>): T | undefined {
  return table.get(form.get(key) ?? '')
}

function orError<T>(value: T | undefined, example: string, build: (value: T) => GameAction): Parsed {
  return value === undefined ? { error: example } : build(value)
}

function parseSante(form: URLSearchParams): Parsed {
  const fatigue = lookup(form, 'fatigue', FATIGUES)
  const hydration = lookup(form, 'hydratation', HYDRATIONS)
  if (fatigue === undefined || hydration === undefined) {
    return { error: 'action=sante&fatigue=frais|fatigue|epuise&hydratation=bonne|moyenne|faible' }
  }
  return { kind: 'sante', fatigue, hydration }
}

function parseReparer(form: URLSearchParams): Parsed {
  const system = clean(form.get('systeme') ?? '').trim()
  return SYSTEMS.has(system) ? { kind: 'reparer', system } : { error: 'action=reparer&systeme=solar (ou wind, qrx16, ch2019)' }
}

const PARSERS: ReadonlyMap<string, (form: URLSearchParams) => Parsed> = new Map([
  ['sante', parseSante],
  ['reparer', parseReparer],
  ['sortie', (form) => orError(lookup(form, 'profil', PROFILES), 'action=sortie&profil=reco|raid', (profile) => ({ kind: 'sortie', profile }))],
  ['cocher', (form) => orError(lookup(form, 'objet', ITEMS), 'action=cocher&objet=eau|vivres|connectique|secours|tout', (item) => ({ kind: 'cocher', item }))],
  ['recharger', (form) => orError(lookup(form, 'appareil', DEVICES), 'action=recharger&appareil=smartphone|radio|qrx16', (device) => ({ kind: 'recharger', device }))],
  ['evacuer', (form) => orError(lookup(form, 'vers', DESTINATIONS), 'action=evacuer&vers=camp|heliport', (to) => ({ kind: 'evacuer', to }))],
])

/** Lit `action=` et ses paramètres français ; une valeur absente ou inconnue renvoie l'exemple de la bonne commande. */
export function parseGameAction(form: URLSearchParams): Parsed {
  const name = form.get('action') ?? ''
  const simple = SIMPLE.get(name)
  if (simple) return simple
  const parser = PARSERS.get(name)
  return parser ? parser(form) : { error: 'action=valider (ou une commande de « Que faire maintenant »)' }
}

/** Intervention du QG : `action=ravitailler|helico&aventurier=<n>`. */
export function parseHqAction(form: URLSearchParams): { readonly action: HqAction; readonly number: string } | { readonly error: string } {
  const action = lookup(form, 'action', HQ_ACTIONS)
  const number = form.get('aventurier') ?? ''
  if (action === undefined || !/^\d{1,4}$/.test(number)) return { error: 'action=ravitailler&aventurier=1 (ou action=helico)' }
  return { action, number }
}

function missionOver(run: RunState): boolean {
  return run.phase === 'mission-over'
}

function dayOver(run: RunState, action: GameAction, nowIso: string): GameResult {
  if (action.kind !== 'dormir') return refuse(run, 'Journée terminée. Commande : action=dormir')
  const next = sleep(run, nowIso)
  const message = missionOver(next) ? 'Mission accomplie ! Voici ton bilan.' : `Jour ${next.day}/${next.totalDays} : debout !`
  return accept(next, message)
}

/** Aiguille l'action selon la phase ; `recommencer` est toujours possible. */
export function applyGameAction(run: RunState, action: GameAction, nowIso: string): GameResult {
  if (action.kind === 'recommencer') return accept(restart(run, nowIso), `Nouvelle partie : jour 1/${run.totalDays}.`)
  if (missionOver(run)) return refuse(run, 'Mission accomplie : la partie est finie. Commande : action=recommencer')
  if (run.phase === 'cards') return applyCardAction(run, action, nowIso)
  if (run.phase === 'outing') return applyOutingAction(run, action, nowIso)
  return dayOver(run, action, nowIso)
}

function hint(label: string, form: string): ActionHint {
  return { label, form }
}

/** `valider` n'est proposé que s'il passerait maintenant. */
function validateHint(run: RunState, label: string): readonly ActionHint[] {
  return canValidateCurrentCard(run.mission).ok ? [hint(label, 'action=valider')] : []
}

function healthHints(run: RunState): readonly ActionHint[] {
  const { fatigue, hydration } = run.condition
  const form = `action=sante&fatigue=${french(FATIGUES, fatigue)}&hydratation=${french(HYDRATIONS, hydration)}`
  const declare = run.mission.health.confirmed ? [] : [hint('Déclarer ton état mesuré par QrX16', form)]
  return [...declare, ...validateHint(run, 'Valider le bilan santé')]
}

function campHints(run: RunState): readonly ActionHint[] {
  const broken = run.mission.campSystems.filter((system) => system.status === 'anomaly')
  const repairs = broken.map((system) => hint(`Réparer : ${system.label}`, `action=reparer&systeme=${system.id}`))
  return [...repairs, ...validateHint(run, 'Valider le camp')]
}

function expeditionHints(run: RunState): readonly ActionHint[] {
  const current = run.mission.expeditionProfile
  const others = [...PROFILES.values()].filter((profile) => profile !== current)
  const choices = others.map((profile) => hint(`Choisir : ${EXPEDITION_PROFILES[profile].label}`, `action=sortie&profil=${french(PROFILES, profile)}`))
  return [...validateHint(run, `Valider : ${EXPEDITION_PROFILES[current].label}`), ...choices]
}

function packHints(run: RunState): readonly ActionHint[] {
  const { mission } = run
  const check = mission.physicalItems.some((item) => !item.checked) ? [hint('Cocher tout le paquetage', 'action=cocher&objet=tout')] : []
  const low = mission.connectedDevices.filter(needsRecharge)
  const recharges = low.map((device) => hint(`Recharger : ${device.label}`, `action=recharger&appareil=${french(DEVICES, device.id)}`))
  return [...check, ...recharges, ...validateHint(run, 'Valider le paquetage')]
}

function goHints(run: RunState): readonly ActionHint[] {
  return [...validateHint(run, 'Partir (GO)'), hint('Reporter la sortie (NO-GO)', 'action=reporter')]
}

/** Par étape du matin, dans l'ordre de progression : la première commande fait toujours avancer la partie. */
const CARD_HINTS: Readonly<Record<Exclude<CardId, 'raid-cockpit'>, (run: RunState) => readonly ActionHint[]>> = {
  'health-check': healthHints,
  'camp-maintenance': campHints,
  'expedition-select': expeditionHints,
  'pack-check': packHints,
  'go-no-go': goHints,
}

function evacuateHint(to: EvacuationDestination, label: string): ActionHint {
  return hint(label, `action=evacuer&vers=${french(DESTINATIONS, to)}`)
}

function outingHints(run: RunState): readonly ActionHint[] {
  const camp = evacuateHint('camp', 'Évacuer vers le camp')
  if (run.incident === null) return [hint(`Avancer (${run.mission.raidProgressPct} %)`, 'action=avancer'), camp]
  const reply = hint(`Répondre à l’imprévu : ${INCIDENT_LABELS[run.incident.type]}`, replyForm(run.incident))
  return [reply, camp, evacuateHint('helipad', 'Évacuer vers l’héliport')]
}

/** Les seules commandes acceptées maintenant, valeurs prêtes, la plus utile en premier. */
export function availableActions(run: RunState): readonly ActionHint[] {
  if (missionOver(run)) return [hint('Recommencer une partie', 'action=recommencer')]
  if (run.phase === 'day-over') return [hint('Dormir : passer au jour suivant', 'action=dormir')]
  const card = run.mission.currentCard
  // La sortie (phase `outing`) se tient toujours au cockpit, la seule étape que le matin ne connaît pas.
  if (card === 'raid-cockpit') return outingHints(run)
  const alert = run.mission.activeAlert
  if (alert) return [hint(`Acquitter l’alerte : ${alert.title}`, 'action=acquitter')]
  return CARD_HINTS[card](run)
}
