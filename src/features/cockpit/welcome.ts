import { Backpack, IdCard, ListChecks, RadioTower, Watch, type LucideIcon } from 'lucide-react'
import { ACTOR_ROLE_LABELS, STATUS_LABELS } from '../account-lifecycle/labels.ts'
import { seedState } from '../account-lifecycle/seed.ts'
import type { CockpitVisitor } from './types.ts'

interface CockpitTile {
  readonly href: string
  readonly title: string
  readonly text: string
  readonly icon: LucideIcon
}

type TileId = 'voyage' | 'montre' | 'hq' | 'acces' | 'decathlon'

/** Les axes du sujet 2018, chacun branché sur l'écran qui y répond. */
export const TILES: Readonly<Record<TileId, CockpitTile>> = {
  voyage: { href: '/voyage', icon: ListChecks, title: 'Check-list & paquetage', text: 'Vérifier le camp, peser le sac, valider les étapes du jour.' },
  montre: { href: '/montre', icon: Watch, title: 'Cockpit portable — montre NamibPulse X1', text: 'Pouls, eau, énergie et alertes au poignet de Léa.' },
  hq: { href: '/hq', icon: RadioTower, title: 'Télé-assistance vie — Star Command', text: "Le QG suit la vigilance de l'explorateur en direct." },
  acces: { href: '/acces', icon: IdCard, title: "Comptes de l'expédition", text: 'Demander un accès, le faire valider, préparer son départ.' },
  decathlon: { href: '/decathlon', icon: Backpack, title: 'Équipement', text: 'Le matériel partenaire pour tenir dans le désert.' },
}

interface CockpitWelcome {
  readonly greeting: string
  readonly message: string
  readonly cta: { readonly label: string; readonly href: string }
  readonly tiles: readonly TileId[]
}

type Audience = CockpitVisitor['kind'] | 'guest'

/** Le chef de mission suit son équipe (LeadView de /acces : arrivées, prises en main, départs) ; /hq est la télémétrie de Léa. */
const BY_AUDIENCE: Readonly<Record<Audience, Omit<CockpitWelcome, 'greeting'>>> = {
  guest: { message: "Connectez-vous avec un compte de démonstration pour retrouver votre rôle dans l'expédition.", cta: { label: 'Se connecter', href: '/acces' }, tiles: ['acces', 'voyage', 'montre', 'hq', 'decathlon'] },
  member: { message: 'Jour 47 dans le Namib : votre check-list et votre paquetage vous attendent.', cta: { label: 'Reprendre ma traversée', href: '/voyage' }, tiles: ['voyage', 'montre', 'decathlon', 'hq', 'acces'] },
  lead: { message: 'Votre équipe vous attend : arrivées à accueillir, prises en main à relancer, départs à préparer.', cta: { label: 'Suivre mon équipe', href: '/acces' }, tiles: ['acces', 'hq', 'voyage', 'montre', 'decathlon'] },
  admin: { message: "Star Command veille sur Léa et sur les demandes d'accès de l'expédition.", cta: { label: 'Ouvrir Star Command', href: '/hq' }, tiles: ['hq', 'acces', 'montre', 'voyage', 'decathlon'] },
  pending: { message: "Votre demande est en cours d'examen par le QG : un message vous attendra dès sa validation.", cta: { label: 'Suivre ma demande', href: '/acces' }, tiles: ['acces', 'voyage', 'decathlon', 'montre', 'hq'] },
  paused: { message: 'Votre accès est en pause : le QG vous recontactera. Vos données restent conservées.', cta: { label: "Voir l'état de mon compte", href: '/acces' }, tiles: ['acces', 'decathlon', 'voyage', 'montre', 'hq'] },
}

/** Salut, appel à l'action et ordre des tuiles selon le visiteur. */
export function welcomeFor(visitor: CockpitVisitor | null): CockpitWelcome {
  if (visitor === null) return { greeting: 'Bienvenue au cockpit', ...BY_AUDIENCE.guest }
  return { greeting: `Bonjour ${visitor.displayName}`, ...BY_AUDIENCE[visitor.kind] }
}

const DEMO = seedState(0)

/** Comptes de démonstration, lus dans le jeu de données du QG : aucun mot de passe. */
export const DEMO_ACCOUNTS: readonly { readonly id: string; readonly name: string; readonly label: string }[] = [
  ...DEMO.staff.map((member) => ({ id: member.id, name: member.displayName, label: ACTOR_ROLE_LABELS[member.role] })),
  ...DEMO.accounts.map(({ id, login, request, status }) => ({ id, name: login === null ? request.fullName : `${request.fullName} (${login})`, label: STATUS_LABELS[status] })),
]
