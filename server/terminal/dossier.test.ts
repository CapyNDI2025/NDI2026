// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../../src/features/account-lifecycle/types.ts'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { dossierScreen } from './dossier.ts'

const SITE = 'https://namib.example.org'

function account(id: string): Account {
  const found = demoState().accounts.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(id)
  return found
}

describe('dossierScreen', () => {
  it('shows the profile, the requester tracker and the history', () => {
    const text = expectTerminalText(dossierScreen(SITE, demoState(), account('demo-member')))

    expect(text).toContain('Dossier n°1')
    expect(text).toContain('LÉA MARTIN · EXPLORATEUR OU EXPLORATRICE')
    expect(text).toContain('(121 jours)')
    expect(text).toMatch(/Matériel {4}Téléphone satellite, Balise GPS de détresse, Panneau solaire\n {14}portable\n/)
    expect(text).toMatch(/\[✓\] Validation du compte/)
    expect(text).toMatch(/\[▸\] Prise en main/)
    expect(text).toMatch(/Compte actif +Camille Durand \(QG\)/)
    expect(text).toMatch(/En attente de prise en charge +Léa Martin/)
    expect(text).not.toContain('Motif du QG')
  })

  it('explains why a paused request is blocked', () => {
    const text = expectTerminalText(dossierScreen(SITE, demoState(), account('demo-paused')))

    expect(text).toMatch(/\[‖\] Examen par le QG/)
    expect(text).toContain('Motif du QG : Balise GPS en rupture : commande lancée')
  })

  it('wraps a long motivation and copes with missing equipment', () => {
    const base = account('demo-pending')
    const long = { ...base, request: { ...base.request, equipment: [], motivation: 'Relevés météo '.repeat(12) } }
    const text = expectTerminalText(dossierScreen(SITE, demoState(), long))

    expect(text).toContain('Matériel    aucun')
    expect(text.split('\n').filter((line) => line.includes('Relevés météo')).length).toBeGreaterThan(1)
  })

  it('opens with a confirmation notice and lists the decisions the HQ can take', () => {
    const text = expectTerminalText(dossierScreen(SITE, demoState(), account('demo-pending'), ['✓ Décision enregistrée.']))

    expect(text).toMatch(/Dossier n°3 │\n╰─+╯\n\n  ✓ Décision enregistrée\.\n\n▌ NOÉ PETIT/)
    expect(text).toContain('DÉCISIONS DU QG')
    expect(text).toContain(`curl -sL -d "action=examiner" ${SITE}/dossier/3`)
  })
})
