// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../../src/features/account-lifecycle/types.ts'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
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
})
