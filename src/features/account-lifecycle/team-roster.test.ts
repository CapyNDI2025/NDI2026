import { describe, expect, it } from 'vitest'
import { NOW, makeAccount, makeRequest } from '../../test/lifecycle-fixtures.ts'
import { seedState } from './seed.ts'
import { MISSION_MEMBER_ID, rosterMembers } from './team-roster.ts'
import type { AccountStatus } from './types.ts'

const lea = (status: AccountStatus) => makeAccount({ id: MISSION_MEMBER_ID, status })

describe('rosterMembers', () => {
  it('reprend les vrais comptes de la démo, avec les libellés de rôle et de statut existants', () => {
    expect(rosterMembers(seedState(NOW).accounts)).toEqual([
      {
        id: 'demo-member',
        name: 'Léa Martin',
        role: 'Explorateur ou exploratrice',
        status: 'active',
        statusLabel: 'Compte actif',
        onMission: true,
      },
      { id: 'demo-paused', name: 'Inès Roux', role: 'Médecin', status: 'paused', statusLabel: 'En pause', onMission: false },
      {
        id: 'demo-pending',
        name: 'Noé Petit',
        role: 'Scientifique',
        status: 'submitted',
        statusLabel: 'En attente de prise en charge',
        onMission: false,
      },
    ])
  })

  it('met Léa en tête tant que sa mission dure, puis classe les autres par nom', () => {
    const accounts = [
      makeAccount({ id: 'zoe', request: makeRequest({ fullName: 'Zoé Blanc' }) }),
      makeAccount({ id: 'amir', request: makeRequest({ fullName: 'Amir Haddad' }) }),
      lea('closure_scheduled'),
    ]
    expect(rosterMembers(accounts).map(({ id, onMission }) => [id, onMission])).toEqual([
      [MISSION_MEMBER_ID, true],
      ['amir', false],
      ['zoe', false],
    ])
  })

  it.each<AccountStatus>(['submitted', 'paused', 'rejected', 'closed'])(
    "ne présente pas Léa en mission quand son compte est « %s »",
    (status) => {
      expect(rosterMembers([lea(status)])[0]?.onMission).toBe(false)
    },
  )
})
