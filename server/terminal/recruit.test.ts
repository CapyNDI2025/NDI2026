// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { curlPost, startStation, withoutStaff } from '../testing/terminal-http.ts'
import { expectTerminalText, liveGame, liveService } from '../testing/terminal.ts'
import { recruit } from './recruit.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'
const NAME = 'Ada Lovelace'
const ADA = new URLSearchParams({ nom: NAME, role: 'science', jours: '5' })

describe('POST /nouveau', () => {
  it('creates an active character, validated by the HQ, on day 1 of its mission', async () => {
    const service = liveService()
    const { url, game } = await startStation(service)

    const created = await curlPost(`${url}/nouveau`, ADA.toString())

    expect(created.status).toBe(201)
    expect(created.raw).not.toContain('\u001b[12A')
    expect(created.text).toContain('Ada Lovelace · Jour 1/5')
    expect(created.text).toContain('Perso créé : aventurier n°4, validé par le QG.')
    expect(created.text).toContain('Étape 1/6 · Bilan santé matinal')
    const account = service.snapshot().state.accounts.find((candidate) => candidate.request.fullName === NAME)
    expect(account?.status).toBe('active')
    expect(game.find(account?.id ?? '')).toMatchObject({ day: 1, totalDays: 5, phase: 'cards', role: 'scientist' })
  })

  it('keeps the confirmation within 80 columns behind the long public Funnel address', () => {
    const { status, view } = recruit('https://pixelpostmortem-hq.tail2479d8.ts.net:10000', liveService(), liveGame(), ADA)
    const text = expectTerminalText(stillText(view))

    expect(status).toBe(201)
    expect(text).toContain('Le site l’affiche déjà en direct :\n  https://pixelpostmortem-hq.tail2479d8.ts.net:10000/acces\n')
  })

  it('cleans and truncates a hostile name, and keeps every line within 80 columns', async () => {
    const nom = `Mal\u001b[31mlory\u001b[2J 🐍🔥 ${'Z'.repeat(200)}`
    const body = new URLSearchParams({ nom, role: 'exploration', jours: '3' }).toString()

    const created = await curlPost(`${(await startStation()).url}/nouveau`, body)

    expect(created.status).toBe(201)
    expect(created.raw).not.toContain('\u001b[31mlory')
    expect(created.raw).not.toContain('\u001b[2J')
    expect(created.raw).not.toContain('🐍')
    expect(created.raw).not.toContain('🔥')
    expect(created.text).toContain('MAL[31MLORY[2J ZZZ')
    expect(created.text).not.toContain('Z'.repeat(40))
    expect(created.text).toMatch(/Mal\[31mlory\[2J Z+… · Jour 1\/3/)
  })

  it('accepts the same name twice: two characters, two numbers', async () => {
    const { url, game } = await startStation()

    expect((await curlPost(`${url}/nouveau`, ADA.toString())).status).toBe(201)
    const again = await curlPost(`${url}/nouveau`, ADA.toString())

    expect(again.status).toBe(201)
    expect(again.text).toContain('aventurier n°5')
    expect(game.all()).toHaveLength(2)
  })
})

describe('POST /nouveau refusals', () => {
  it.each(['2', '31', '99', 'abc', '007', ''])('refuses jours=%s with 400 and creates nothing', async (jours) => {
    const service = liveService()
    const { url, game } = await startStation(service)

    const refused = await curlPost(`${url}/nouveau`, new URLSearchParams({ nom: NAME, jours }).toString())

    expect(refused.status).toBe(400)
    expect(refused.text).toContain('Perso non créé.')
    expect(refused.text).toContain('Durée invalide')
    expect(refused.text).toMatch(/ {2}Exemple : nom=Ada&role=science&jours=7 /)
    expect(service.snapshot().state.accounts).toHaveLength(3)
    expect(game.all()).toEqual([])
  })

  it('refuses a name made only of emoji with 400', async () => {
    const refused = await curlPost(`${(await startStation()).url}/nouveau`, new URLSearchParams({ nom: '🐍🔥' }).toString())

    expect(refused.status).toBe(400)
    expect(refused.text).toContain('Indiquez votre nom')
  })
})

describe('recruit', () => {
  it('refuses with 409 when the HQ has no administrator', () => {
    const refused = recruit(SITE, withoutStaff(), liveGame(), ADA)

    expect(refused.status).toBe(409)
    expect(expectTerminalText(stillText(refused.view))).toContain('Membre du QG inconnu.')
  })

  it('refuses with 409 when the HQ cannot validate the dossier, and starts no run', () => {
    const game = liveGame()
    const stuck = { ...liveService(), dispatch: () => ({ ok: false as const, error: 'forbidden' as const }) }

    const refused = recruit(SITE, stuck, game, ADA)

    expect(refused.status).toBe(409)
    expect(expectTerminalText(stillText(refused.view))).toContain('Le QG n’a pas pu valider le perso.')
    expect(game.all()).toEqual([])
  })
})
