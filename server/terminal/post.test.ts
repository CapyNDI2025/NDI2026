// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import type { GameService } from '../game/service.ts'
import { CURL, curlGet, curlPost, FORM, playUntil, startStation, withoutStaff } from '../testing/terminal-http.ts'
import { liveService } from '../testing/terminal.ts'
import { adminId } from './actions.ts'

const EXAMINE = 'action=examiner'
const APPROVE = 'action=valider'
const PENDING_SHEET = '/aventurier/3'
const LEA = 'demo-member'
const NOT_FOUND = 'Dossier introuvable.'
const HEALTHY = 'action=sante&fatigue=frais&hydratation=bonne'
const ADA_SCIENCE = 'nom=Ada Lovelace&role=science&jours=7'

/** Partie de l'aventurier créé par `/nouveau` (le seul à jouer dans ces tests). */
function onlyRun(game: GameService) {
  const [run] = game.all()
  if (run === undefined) throw new Error('Aucune partie')
  return run
}

describe('HQ decisions on /aventurier/<n>', () => {
  it('walks a dossier through the HQ decisions, without animation', async () => {
    const { url } = await startStation()

    const reviewed = await curlPost(`${url}${PENDING_SHEET}`, EXAMINE)
    expect(reviewed.status).toBe(200)
    expect(reviewed.raw).not.toContain('\u001b[12A')
    expect(reviewed.text).toContain(`Le site l’affiche déjà en direct :\n  ${url}/acces\n`)
    expect(reviewed.text).toContain('✓ Décision « examiner » enregistrée par Camille Durand (QG).')
    expect(reviewed.text).toContain("● En cours d'examen")

    const approved = await curlPost(`${url}${PENDING_SHEET}`, APPROVE)
    expect(approved.text).toContain('● Compte actif')
    expect(approved.text).not.toContain('DÉCISIONS DU QG')
  })

  it.each([
    [PENDING_SHEET, 'action=reprendre', 409, 'statut actuel du dossier'],
    [PENDING_SHEET, 'action=refuser', 400, 'Un motif est obligatoire'],
    [PENDING_SHEET, 'action=effacer', 400, 'Action inconnue.'],
    ['/aventurier/99', APPROVE, 404, NOT_FOUND],
  ])('refuses POST %s %s with %i', async (path, body, status, message) => {
    const refused = await curlPost(`${(await startStation()).url}${path}`, body)

    expect(refused.status).toBe(status)
    expect(refused.text).toContain('Transmission refusée')
    expect(refused.text).toContain(message)
  })

  it('answers 404 when the HQ has no administrator to decide', async () => {
    const refused = await curlPost(`${(await startStation(withoutStaff())).url}/aventurier/3`, EXAMINE)

    expect(refused.status).toBe(404)
    expect(refused.text).toContain(NOT_FOUND)
  })
})

describe('failures on /aventurier/<n>', () => {
  it('does not hide a storage failure behind a refusal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const broken = { ...liveService(), dispatch: () => { throw new Error('disque plein') } }

    expect((await curlPost(`${(await startStation(broken)).url}/aventurier/3`, EXAMINE)).status).toBe(500)
  })

  it('refuses a non-form body, and writes where no action is expected', async () => {
    const { url } = await startStation()
    const json = await fetch(`${url}${PENDING_SHEET}`, { method: 'POST', headers: CURL, body: '{}' })

    expect(json.status).toBe(415)
    expect(await json.text()).toContain('curl -d')
    for (const path of ['/equipe', '/postuler', '/aventurier', '/aventurier/3/x', '/aventurier/3/journee/x', '/qg/1', '/nouveau/1', '/']) {
      expect((await fetch(url + path, { method: 'POST', headers: FORM, body: 'nom=Ada' })).status).toBe(405)
    }
  })
})

describe('playing a day on /aventurier/<n>/journee', () => {
  it('plays a whole 3-day mission from curl, then refuses anything but recommencer', async () => {
    const { url, game } = await startStation()
    expect((await curlPost(`${url}/nouveau`, 'nom=Ada Lovelace&role=science&jours=3')).status).toBe(201)

    const last = await playUntil(`${url}/aventurier/4/journee`, (text) => text.includes('Mission accomplie'), 200)
    const finished = onlyRun(game)
    const refused = await curlPost(`${url}/aventurier/4/journee`, APPROVE)

    expect(last).toContain('Ada Lovelace · Jour 3/3')
    expect(last).toMatch(/Jours vécus +3/)
    expect(last).toContain('curl -sL -d "action=recommencer"')
    expect(refused.status).toBe(409)
    expect(refused.text).toContain('Mission accomplie : la partie est finie.')
    expect(refused.text).toContain('curl -sL -d "action=recommencer"')
    expect(onlyRun(game)).toBe(finished)
  })

  it('refuses to sleep in the morning with 409, lists the commands and leaves the run unchanged', async () => {
    const { url, game } = await startStation()
    expect((await curlPost(`${url}/aventurier/1/journee`, HEALTHY)).status).toBe(200)
    const before = game.find(LEA)

    const refused = await curlPost(`${url}/aventurier/1/journee`, 'action=dormir')

    expect(refused.status).toBe(409)
    expect(refused.text).toContain('Pas maintenant')
    expect(refused.text).toContain('QUE FAIRE MAINTENANT')
    expect(game.find(LEA)).toBe(before)
  })
})

describe('unreadable commands on /aventurier/<n>/journee', () => {
  it('refuses a repair without a system or with an unknown one with 400 and the right example', async () => {
    const { url } = await startStation()

    const missing = await curlPost(`${url}/aventurier/1/journee`, 'action=reparer')
    const unknown = await curlPost(`${url}/aventurier/1/journee`, 'action=reparer&systeme=lune')

    expect(missing.status).toBe(400)
    expect(missing.text).toContain('Commande inconnue. Exemple : action=reparer&systeme=solar')
    expect(unknown.status).toBe(400)
    expect(unknown.text).toContain('Commande inconnue. Exemple : action=reparer&systeme=solar')
  })

  it('refuses an unknown action with 400 and creates no run', async () => {
    const { url, game } = await startStation()

    const refused = await curlPost(`${url}/aventurier/1/journee`, 'action=voler')

    expect(refused.status).toBe(400)
    expect(refused.text).toContain('Commande inconnue. Exemple : action=valider')
    expect(refused.text).toContain('QUE FAIRE MAINTENANT')
    expect(game.find(LEA)).toBeNull()
  })
})

describe('dossiers that do not play on /aventurier/<n>/journee', () => {
  it('makes a dossier that is not active wait for the HQ with 409', async () => {
    const waiting = await curlPost(`${(await startStation()).url}/aventurier/3/journee`, APPROVE)

    expect(waiting.status).toBe(409)
    expect(waiting.text).toContain('Dossier en attente du QG')
    expect(waiting.text).toContain('curl -sL -d "action=examiner"')
  })

  it('answers an unknown number with 404', async () => {
    const unknown = await curlPost(`${(await startStation()).url}/aventurier/99/journee`, APPROVE)

    expect(unknown.status).toBe(404)
    expect(unknown.text).toContain(NOT_FOUND)
  })

  it('keeps playing while a closure is scheduled, then says the dossier is closed with 409', async () => {
    const service = liveService()
    const { url } = await startStation(service)
    const { state, now } = service.snapshot()
    const admin = adminId(state) ?? ''
    expect(service.dispatch(LEA, { type: 'schedule_closure', closeAt: now + 3 * DAY_MS, retention: 'standard' }, admin)).toEqual({ ok: true })
    expect((await curlPost(`${url}/aventurier/1/journee`, HEALTHY)).status).toBe(200)

    expect(service.advanceClock(admin, 4 * DAY_MS)).toEqual({ ok: true })
    const closed = await curlPost(`${url}/aventurier/1/journee`, APPROVE)
    const read = await curlGet(`${url}/aventurier/1/journee?fixe`)

    expect(closed.status).toBe(409)
    expect(closed.text).toContain('Dossier fermé')
    expect(read.text).toContain('Dossier fermé')
    expect(read.text).not.toContain('DÉCISIONS DU QG')
  })
})

describe('HQ helicopter on /qg', () => {
  it('lists a live incident with its helicopter, counts a wrong reply, then rescues the adventurer', async () => {
    const { url, game } = await startStation()
    await curlPost(`${url}/nouveau`, 'nom=Ada Lovelace&role=exploration&jours=30')
    await playUntil(`${url}/aventurier/4/journee`, (text) => text.includes('Répondre à l’imprévu'), 400)

    const room = await curlGet(`${url}/qg?fixe`)
    expect(room.text).toContain('1 imprévu(s) actif(s)')
    expect(room.text).toContain(`curl -sL -d "action=helico&aventurier=4" ${url}/qg`)

    const wrong = await curlPost(`${url}/aventurier/4/journee`, 'action=avancer')
    expect(wrong.status).toBe(409)
    expect(onlyRun(game).incident?.mistakes).toBe(1)

    const rescue = await curlPost(`${url}/qg`, 'action=helico&aventurier=4')
    expect(rescue.status).toBe(200)
    expect(rescue.text).toContain('Aventurier n°4 : Hélicoptère du QG : aventurier récupéré.')
    expect(rescue.text).toContain('Aucun imprévu en cours')
    expect(onlyRun(game).phase).toBe('day-over')
    expect((await curlGet(`${url}/aventurier/4/journee?fixe`)).text).toContain('Récupéré par l’hélicoptère du QG')
    expect((await curlPost(`${url}/qg`, 'action=helico&aventurier=4')).status).toBe(409)
  })
})

describe('HQ resupplies and refusals on /qg', () => {
  it('drops one resupply per day and refuses the second with 409', async () => {
    const { url } = await startStation()
    await curlPost(`${url}/nouveau`, ADA_SCIENCE)

    const first = await curlPost(`${url}/qg`, 'action=ravitailler&aventurier=4')
    const second = await curlPost(`${url}/qg`, 'action=ravitailler&aventurier=4')

    expect(first.status).toBe(200)
    expect(first.text).toContain('Aventurier n°4 : Largage du QG reçu.')
    expect(second.status).toBe(409)
    expect(second.text).toContain('Ravitaillement déjà largué aujourd’hui.')
    expect(second.text).toContain('SALLE DU QG')
  })

  it.each([
    ['action=helico&aventurier=99', 404, 'Aucune partie pour l’aventurier n°99.'],
    ['action=ravitailler&aventurier=1', 404, 'Aucune partie pour l’aventurier n°1.'],
    ['action=bombarder&aventurier=1', 400, 'Commande inconnue. Exemple : action=ravitailler&aventurier=1'],
    ['action=helico', 400, 'Commande inconnue.'],
  ])('answers POST /qg %s with %i', async (body, status, message) => {
    const reply = await curlPost(`${(await startStation()).url}/qg`, body)

    expect(reply.status).toBe(status)
    expect(reply.text).toContain(message)
    expect(reply.text).toContain('SALLE DU QG')
  })
})

describe('a run created by /nouveau on the read screens', () => {
  it('shows the new run in the register and on the sheet', async () => {
    const { url } = await startStation()
    await curlPost(`${url}/nouveau`, ADA_SCIENCE)

    const register = await curlGet(`${url}/equipe?fixe`)
    const sheet = await curlGet(`${url}/aventurier/4?fixe`)

    expect(register.text).toMatch(/ 1 +Léa Martin +lea\.martin +● Compte actif +— +—\n/)
    expect(register.text).toMatch(/ 4 +Ada Lovelace +ada\.lovelace +● Compte actif +1\/7 +Santé\n/)
    expect(sheet.text).toMatch(/▌ PARTIE\n {2}Jour {8}1\/7 · Santé\n/)
  })
})
