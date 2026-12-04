import { describe, expect, it } from 'vitest'
import { fakeStorage, throwingStorage } from '../../test/fake-storage.ts'
import { ADMIN, LEAD, NOW, STAFF, makeAccount } from '../../test/lifecycle-fixtures.ts'
import {
  countUnread,
  directoryNames,
  filterInbox,
  formatFullDate,
  markRead,
  readReadIds,
  recipientsLabel,
  splitAccess,
  toggled,
  unreadLabel,
} from './inbox-view.ts'
import type { InboxFilter } from './inbox-view.ts'
import type { Notification, NotificationKind } from './types.ts'

const KEY = 'ndi2026.account-lifecycle.inbox-read.account-1'
const MEMBER = makeAccount()

function message(id: string, kind: NotificationKind, lines: readonly string[] = []): Notification {
  return { id, at: NOW, kind, accountId: MEMBER.id, to: [MEMBER.id], subject: id, lines }
}

const INBOX: readonly Notification[] = [
  message('ack', 'request_acknowledged'),
  message('paused', 'request_paused'),
  message('resumed', 'request_resumed'),
  message('rejected', 'request_rejected'),
  message('recap', 'activation_recap'),
  message('scheduled', 'closure_scheduled'),
  message('cancelled', 'closure_cancelled'),
  message('reminder', 'closure_reminder'),
  message('closed', 'account_closed'),
]

const idsOf = (list: readonly Notification[]) => list.map((item) => item.id)
const NONE: ReadonlySet<string> = new Set()

describe('read state', () => {
  it('reads the ids saved for the user, keeping only strings', () => {
    const storage = fakeStorage({ [KEY]: JSON.stringify(['ack', 3, 'recap']) })
    expect([...readReadIds(storage, MEMBER.id)]).toEqual(['ack', 'recap'])
  })

  it.each([
    ['nothing saved', fakeStorage()],
    ['invalid JSON', fakeStorage({ [KEY]: '{' })],
    ['an object instead of a list', fakeStorage({ [KEY]: '{"ack":true}' })],
    ['a blocked storage', throwingStorage()],
  ])('starts with nothing read for %s', (_case, storage) => {
    expect(readReadIds(storage, MEMBER.id).size).toBe(0)
  })

  it('adds the marked ids and saves them under the user key', () => {
    const storage = fakeStorage()
    const read = markRead(storage, MEMBER.id, new Set(['ack']), ['recap', 'ack'])
    expect([...read]).toEqual(['ack', 'recap'])
    expect(storage.items.get(KEY)).toBe('["ack","recap"]')
    expect([...readReadIds(storage, ADMIN.id)]).toEqual([])
  })

  it('still marks in memory when the storage refuses the write', () => {
    expect([...markRead(throwingStorage(), MEMBER.id, NONE, ['ack'])]).toEqual(['ack'])
  })

  it('counts unread messages and words the counter', () => {
    expect(countUnread(INBOX, new Set(['ack', 'recap']))).toBe(7)
    expect([0, 1, 2].map(unreadLabel)).toEqual(['tout est lu', '1 non lu', '2 non lus'])
  })

  it('toggles an id in a new set', () => {
    const open = new Set(['ack'])
    expect([...toggled(open, 'recap')]).toEqual(['ack', 'recap'])
    expect([...toggled(open, 'ack')]).toEqual([])
    expect([...open]).toEqual(['ack'])
  })
})

describe('filterInbox', () => {
  it.each<[InboxFilter, readonly string[]]>([
    ['all', idsOf(INBOX)],
    ['decisions', ['paused', 'rejected', 'recap']],
    ['closure', ['scheduled', 'reminder', 'closed']],
  ])('keeps the %s messages in order', (filter, expected) => {
    expect(idsOf(filterInbox(INBOX, filter, { read: NONE, open: NONE }))).toEqual(expected)
  })

  it('keeps unread messages, and the open ones so a message read on opening stays in view', () => {
    const read = new Set(idsOf(INBOX).filter((id) => id !== 'paused'))
    expect(idsOf(filterInbox(INBOX, 'unread', { read, open: new Set(['recap']) }))).toEqual(['paused', 'recap'])
  })
})

describe('recipientsLabel', () => {
  const names = directoryNames(STAFF, [MEMBER])
  const everyone = [MEMBER.id, ADMIN.id, LEAD.id]

  it('names staff and accounts, and points out the reader', () => {
    expect(recipientsLabel(everyone, names, ADMIN.id)).toBe('Léa Martin, Camille Durand (vous), Sacha Morel')
  })

  it('says « vous » for an unnamed reader and counts the other unknown recipients', () => {
    const empty = directoryNames()
    expect(recipientsLabel(everyone, empty, MEMBER.id)).toBe('vous, 2 autres destinataires')
    expect(recipientsLabel([MEMBER.id, 'ghost'], names, '')).toBe('Léa Martin, 1 autre destinataire')
  })
})

describe('splitAccess', () => {
  const lines = ['Bonjour Léa,', 'Identifiant : lea.martin', 'Accès : cockpit', 'Équipement attribué : aucun', 'Prochaines étapes : 4']

  it('moves the access lines of an activation recap into their own box', () => {
    expect(splitAccess(message('recap', 'activation_recap', lines))).toEqual({
      prose: ['Bonjour Léa,', 'Prochaines étapes : 4'],
      access: [
        { label: 'Identifiant', value: 'lea.martin' },
        { label: 'Accès', value: 'cockpit' },
        { label: 'Équipement attribué', value: 'aucun' },
      ],
    })
  })

  it('leaves the lines of any other message untouched', () => {
    expect(splitAccess(message('ack', 'request_acknowledged', lines))).toEqual({ prose: lines, access: [] })
  })
})

it('formats the full date of a message in Paris time', () => {
  expect(formatFullDate(NOW)).toBe('vendredi 4 décembre 2026 à 03:00')
})
