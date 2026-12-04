import { describe, expect, it } from 'vitest'
import { ADMIN, LEAD, makeAccount, makeRequest, NOW, STAFF } from '../../test/lifecycle-fixtures.ts'
import { DAY_MS, ONBOARDING_STEP_IDS } from './config.ts'
import {
  notificationForAcknowledgement,
  notificationForEvent,
  notificationForSubmission,
  reminderNotification,
} from './notifications.ts'
import type { LifecycleEvent } from './types.ts'

const CLOSE_AT = NOW + 10 * DAY_MS
const PAUSE_REASON = 'Certificat manquant'
const account = makeAccount({ status: 'active', login: 'lea.martin' })
const scheduled = makeAccount({
  status: 'closure_scheduled',
  closure: { closeAt: CLOSE_AT, retention: 'extended', reminderSentAt: null },
})
const everyone = [account.id, ADMIN.id, LEAD.id]
const SCHEDULE: LifecycleEvent = { type: 'schedule_closure', closeAt: CLOSE_AT, retention: 'extended' }
const text = (lines: readonly string[]): string => lines.join('\n')

describe('notificationForSubmission', () => {
  it('prévient uniquement les admins', () => {
    const n = notificationForSubmission(makeAccount(), STAFF, 'n1', NOW)
    expect(n).toMatchObject({ id: 'n1', at: NOW, kind: 'request_received', accountId: 'account-1', to: [ADMIN.id] })
    expect(text(n.lines)).toContain('Léa Martin')
  })
})

describe('notificationForAcknowledgement', () => {
  it('accuse réception au demandeur seul, en le nommant', () => {
    const n = notificationForAcknowledgement(makeAccount(), 'n0', NOW)
    expect(n).toMatchObject({
      id: 'n0',
      at: NOW,
      kind: 'request_acknowledged',
      accountId: 'account-1',
      to: ['account-1'],
      subject: 'Demande bien reçue',
    })
    expect(n.lines[0]).toBe('Bonjour Léa Martin,')
    expect(text(n.lines)).toContain('Prochaine étape')
  })
})

describe('notificationForEvent : membre seul', () => {
  const cases: readonly [LifecycleEvent, string][] = [
    [{ type: 'start_review' }, 'review_started'],
    [{ type: 'pause', reason: PAUSE_REASON }, 'request_paused'],
    [{ type: 'resume' }, 'request_resumed'],
    [{ type: 'reject', reason: 'Mission hors périmètre' }, 'request_rejected'],
  ]
  it.each(cases)('%j prévient le membre uniquement', (event, kind) => {
    const n = notificationForEvent(event, account, STAFF, 'n2', NOW)
    expect(n.kind).toBe(kind)
    expect(n.to).toEqual([account.id])
    expect(n.accountId).toBe(account.id)
  })

  it('inclut le motif de pause et de refus', () => {
    const paused = notificationForEvent({ type: 'pause', reason: PAUSE_REASON }, account, STAFF, 'n', NOW)
    const rejected = notificationForEvent({ type: 'reject', reason: 'Hors périmètre' }, account, STAFF, 'n', NOW)
    expect(text(paused.lines)).toContain(PAUSE_REASON)
    expect(text(rejected.lines)).toContain('Hors périmètre')
  })
})

describe('notificationForEvent : membre, admins et chefs', () => {
  it('récapitulatif d\'activation complet', () => {
    const n = notificationForEvent({ type: 'approve' }, account, STAFF, 'n3', NOW)
    expect(n.kind).toBe('activation_recap')
    expect(n.to).toEqual(everyone)
    const body = text(n.lines)
    expect(body).toContain('Identifiant : lea.martin')
    expect(body).toContain('Accès : cockpit de mission, check-lists, télé-assistance')
    expect(body).toContain('Équipement attribué : Téléphone satellite, Balise GPS de détresse')
    expect(body).toContain(`Prochaines étapes : compléter la prise en main (${ONBOARDING_STEP_IDS.length} étapes)`)
  })

  it('équipement vide : aucun', () => {
    const bare = makeAccount({ login: 'lea.martin', request: makeRequest({ equipment: [] }) })
    expect(text(notificationForEvent({ type: 'approve' }, bare, STAFF, 'n', NOW).lines)).toContain(
      'Équipement attribué : aucun',
    )
  })

  it('identifiant absent : valeur de repli', () => {
    const noLogin = makeAccount()
    expect(text(notificationForEvent({ type: 'approve' }, noLogin, STAFF, 'n', NOW).lines)).toContain(
      'Identifiant : à définir',
    )
  })

  it('fermeture programmée : date et conservation', () => {
    const n = notificationForEvent(SCHEDULE, scheduled, STAFF, 'n4', NOW)
    expect(n.kind).toBe('closure_scheduled')
    expect(n.to).toEqual(everyone)
    expect(text(n.lines)).toContain('14 décembre 2026')
    expect(text(n.lines)).toContain('Longue : 1 an')
  })

  it('annulation de fermeture', () => {
    const n = notificationForEvent({ type: 'cancel_closure' }, account, STAFF, 'n5', NOW)
    expect(n.kind).toBe('closure_cancelled')
    expect(n.to).toEqual(everyone)
    expect(text(n.lines)).toContain('Compte actif')
  })

  it('fermeture : date de purge', () => {
    const closed = makeAccount({ status: 'closed', purgeAt: NOW + 30 * DAY_MS })
    const n = notificationForEvent({ type: 'close' }, closed, STAFF, 'n6', NOW)
    expect(n.kind).toBe('account_closed')
    expect(n.to).toEqual(everyone)
    expect(text(n.lines)).toContain('3 janvier 2027')
  })

  it.each<[LifecycleEvent, string]>([
    [{ type: 'approve' }, "Récapitulatif d'activation : Léa Martin"],
    [SCHEDULE, 'Fermeture programmée : Léa Martin'],
    [{ type: 'cancel_closure' }, 'Fermeture annulée : Léa Martin'],
    [{ type: 'close' }, 'Compte fermé : Léa Martin'],
  ])('%j : le sujet nomme le compte, « %s »', (event, subject) => {
    expect(notificationForEvent(event, scheduled, STAFF, 'n', NOW).subject).toBe(subject)
  })

  it('sans plan de fermeture, signale une échéance non précisée', () => {
    const n = notificationForEvent({ type: 'schedule_closure', closeAt: NOW, retention: 'standard' }, makeAccount(), STAFF, 'n', NOW)
    expect(text(n.lines)).toContain("L'échéance n'est pas encore précisée.")
  })

  it('fermeture sans date de purge : repli sur l\'instant courant', () => {
    const n = notificationForEvent({ type: 'close' }, makeAccount(), STAFF, 'n', NOW)
    expect(text(n.lines)).toContain('4 décembre 2026')
  })
})

describe('reminderNotification', () => {
  it('prévient membre, admins et chefs avec la date', () => {
    const n = reminderNotification(scheduled, STAFF, 'n7', NOW)
    expect(n).toMatchObject({ kind: 'closure_reminder', to: everyone, id: 'n7', at: NOW })
    expect(n.subject).toBe('Rappel : fermeture de Léa Martin le 14 décembre 2026')
    expect(text(n.lines)).toContain('14 décembre 2026')
  })

  it('sans plan de fermeture, utilise l\'instant courant', () => {
    expect(text(reminderNotification(account, STAFF, 'n', NOW).lines)).toContain('4 décembre 2026')
  })
})
