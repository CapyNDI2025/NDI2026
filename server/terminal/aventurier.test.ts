// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../../src/features/account-lifecycle/types.ts'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { eveningRun, leaRun } from '../testing/terminal-runs.ts'
import { aventurierView } from './aventurier.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

function account(id: string): Account {
  const found = demoState().accounts.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(id)
  return found
}

describe('aventurierView', () => {
  it('shows the profile, the requester tracker and the history', () => {
    const text = expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-member'))))

    expect(text).toContain('Aventurier n°1')
    expect(text).toContain('LÉA MARTIN')
    expect(text).toContain('Explorateur ou exploratrice')
    expect(text).toContain('121 jours')
    expect(text).toMatch(/Matériel {4}Téléphone satellite, Balise GPS de détresse, Panneau solaire\n {14}portable\n/)
    expect(text).toMatch(/\[✓\] Compte validé/)
    expect(text).toMatch(/\[▸\] Prise en main/)
    expect(text).toMatch(/Compte actif +Camille Durand \(QG\)/)
    expect(text).not.toContain('Motif du QG')
  })

  it('explains why a paused request is blocked', () => {
    const text = expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-paused'))))

    expect(text).toMatch(/\[✗\] Examen par le QG/)
    expect(text).toContain('Motif du QG : Balise GPS en rupture : commande lancée')
  })

  it('wraps a long motivation and copes with missing equipment', () => {
    const base = account('demo-pending')
    const long = { ...base, request: { ...base.request, equipment: [], motivation: 'Relevés météo '.repeat(12) } }
    const text = expectTerminalText(stillText(aventurierView(SITE, demoState(), long)))

    expect(text).toContain('Matériel    aucun')
    expect(text.split('\n').filter((line) => line.includes('Relevés météo')).length).toBeGreaterThan(1)
  })

  it('opens with a confirmation notice and lists the decisions the HQ can take', () => {
    const text = expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-pending'), ['✓ Décision enregistrée.'])))

    expect(text).toMatch(/\n\n  ✓ Décision enregistrée\.\n\n▌ DOSSIER\n/)
    expect(text).toContain('DÉCISIONS DU QG')
    expect(text).toContain(`curl -sL -d "action=examiner" ${SITE}/aventurier/3`)
  })

  it('opens the « Partie » block of an active account with its day, score, discoveries and play command', () => {
    const run = eveningRun('success', { day: 3 })
    const found = { ...run, stats: { ...run.stats, discoveries: ['Géode', 'Oasis cachée'], points: 30 } }
    const text = expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-member'), [], found)))

    expect(text).toMatch(/▌ PARTIE\n {2}Jour {8}3\/7 · Soirée\n {2}Bilan {7}Score 30 · Bleu du désert\n {2}Découvertes Géode, Oasis cachée\n/)
    expect(text).toContain(`curl -sL ${SITE}/aventurier/1/journee`)
    expect(expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-member'), [], leaRun())))).toContain(
      'Découvertes aucune pour l’instant',
    )
  })

  it('invites an active account without a run to play, and shows no game to a dossier that cannot play', () => {
    const fresh = expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-member'))))
    const paused = expectTerminalText(stillText(aventurierView(SITE, demoState(), account('demo-paused'), [], leaRun())))

    expect(fresh).toContain('Pas encore de partie : la première action crée le jour 1.')
    expect(fresh).toContain('Jouer la journée')
    expect(paused).not.toContain('PARTIE')
    expect(paused).not.toContain('Jouer la journée')
  })
})
