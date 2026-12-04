// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../../src/features/account-lifecycle/types.ts'
import type { RunState } from '../game/types.ts'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { eveningRun, leaRun } from '../testing/terminal-runs.ts'
import { aventurierView } from './aventurier.ts'
import { requireAccount } from './dossiers.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'
const LEA = 'demo-member'
const PAUSED = 'demo-paused'
const PENDING = 'demo-pending'

function account(id: string): Account {
  return requireAccount(demoState(), id)
}

/** La fiche visible, déjà contrôlée : texte brut, 80 colonnes au plus. */
function sheet(dossier: Account, notice: readonly string[] = [], run: RunState | null = null): string {
  return expectTerminalText(stillText(aventurierView(SITE, demoState(), dossier, notice, run)))
}

describe('aventurierView, the dossier', () => {
  it('shows the profile, the requester tracker and the history', () => {
    const text = sheet(account(LEA))

    expect(text).toContain('Aventurier n°1')
    expect(text).toContain('LÉA MARTIN')
    expect(text).toContain('Explorateur ou exploratrice')
    expect(text).toContain('121 jours')
    expect(text).toMatch(/Matériel {4}Téléphone satellite, Balise GPS de détresse, Panneau solaire\n {14}portable\n/)
    expect(text).toMatch(/\[✓\] Validation du compte/)
    expect(text).toMatch(/\[▸\] Prise en main/)
    expect(text).toMatch(/Compte actif +Camille Durand \(QG\)/)
    expect(text).not.toContain('Motif du QG')
  })

  it('marks a paused review and explains why', () => {
    const text = sheet(account(PAUSED))

    expect(text).toMatch(/\[‖\] Examen par le QG/)
    expect(text).toContain('Motif du QG : Balise GPS en rupture : commande lancée')
  })

  it('marks a review still waiting for the HQ, with a short status in the history', () => {
    const text = sheet(account(PENDING))

    expect(text).toMatch(/\[…\] Examen par le QG/)
    expect(text).toMatch(/En attente du QG +Noé Petit\n/)
  })

  it('wraps a long motivation and copes with missing equipment', () => {
    const base = account(PENDING)
    const long = { ...base, request: { ...base.request, equipment: [], motivation: 'Relevés météo '.repeat(12) } }
    const text = sheet(long)

    expect(text).toContain('Matériel    aucun')
    expect(text.split('\n').filter((line) => line.includes('Relevés météo')).length).toBeGreaterThan(1)
  })
})

describe('aventurierView, notices, decisions and the game', () => {
  it('opens with a confirmation notice and lists the decisions the HQ can take', () => {
    const text = sheet(account(PENDING), ['✓ Décision enregistrée.'])

    expect(text).toMatch(/\n\n  ✓ Décision enregistrée\.\n\n▌ DOSSIER\n/)
    expect(text).toContain('DÉCISIONS DU QG')
    expect(text).toContain(`curl -sL -d "action=examiner" ${SITE}/aventurier/3`)
  })

  it('opens the « Partie » block of an active account with its day, score, discoveries and play command', () => {
    const run = eveningRun('success', { day: 3 })
    const found = { ...run, stats: { ...run.stats, discoveries: ['Géode', 'Oasis cachée'], points: 30 } }
    const text = sheet(account(LEA), [], found)

    expect(text).toMatch(/▌ PARTIE\n {2}Jour {8}3\/7 · Soirée\n {2}Bilan {7}Score 30 · Bleu du désert\n {2}Découvertes Géode, Oasis cachée\n/)
    expect(text).toContain(`curl -sL ${SITE}/aventurier/1/journee`)
    expect(sheet(account(LEA), [], leaRun())).toContain('Découvertes aucune pour l’instant')
  })

  it('invites an active account without a run to play, and shows no game to a dossier that cannot play', () => {
    const fresh = sheet(account(LEA))
    const paused = sheet(account(PAUSED), [], leaRun())

    expect(fresh).toContain('Pas encore de partie : la première action crée le jour 1.')
    expect(fresh).toContain('Jouer la journée')
    expect(paused).not.toContain('PARTIE')
    expect(paused).not.toContain('Jouer la journée')
  })
})
