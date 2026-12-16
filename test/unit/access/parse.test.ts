import { describe, expect, it } from 'vitest'
import { parseMe, parseMembers, parseStoresOverview } from '#shared/access/parse'

describe('parseMe', () => {
  it('reads the platform admin', () => {
    expect(parseMe({ email: 'p@example.com', name: 'P', kind: 'platformAdmin' }))
      .toEqual({ email: 'p@example.com', name: 'P', kind: 'platformAdmin' })
  })

  it('reads a store member', () => {
    const me = { email: 'a@example.com', name: '', kind: 'member', store: { name: 'Loja', role: 'admin', status: 'active' } }
    expect(parseMe(me)).toEqual(me)
  })

  it('reads someone without a store, with or without a request', () => {
    expect(parseMe({ email: 'a@example.com', name: 'A', kind: 'none' })).toEqual({ email: 'a@example.com', name: 'A', kind: 'none' })
    const pending = { email: 'a@example.com', name: 'A', kind: 'none', request: { storeName: 'Loja', status: 'pending' } }
    expect(parseMe(pending)).toEqual(pending)
  })

  it('refuses anything else and drops unknown fields', () => {
    expect(parseMe(null)).toBeNull()
    expect(parseMe({ email: 'a@example.com', name: 'A', kind: 'owner' })).toBeNull()
    expect(parseMe({ email: 'a@example.com', name: 'A', kind: 'member' })).toBeNull()
    expect(parseMe({ email: 'a@example.com', name: 'A', kind: 'member', store: { name: 'L', role: 'boss', status: 'active' } })).toBeNull()
    expect(parseMe({ email: 'a@example.com', name: 'A', kind: 'none', extra: 1 })).toEqual({ email: 'a@example.com', name: 'A', kind: 'none' })
  })
})

describe('parseMembers', () => {
  it('reads a team', () => {
    const team = [{ email: 'a@example.com', name: 'A', role: 'admin', addedAt: '2026-12-16T10:00:00.000Z', revision: 1 }]
    expect(parseMembers({ members: team })).toEqual(team)
  })

  it('refuses bad entries', () => {
    expect(parseMembers({ members: [{ email: 'a@example.com', role: 'admin', addedAt: 'x', revision: 0 }] })).toBeNull()
    expect(parseMembers({})).toBeNull()
  })
})

describe('parseStoresOverview', () => {
  it('reads stores and requests', () => {
    const overview = {
      requests: [{ id: 'u1', storeName: 'Loja', requesterEmail: 'a@example.com', requesterName: 'A', status: 'pending', createdAt: '2026-12-16T10:00:00.000Z' }],
      stores: [{ id: 's1', name: 'Loja', status: 'active', createdAt: '2026-12-16T10:00:00.000Z', revision: 1, adminEmails: ['a@example.com'] }]
    }
    expect(parseStoresOverview(overview)).toEqual(overview)
  })

  it('refuses bad entries', () => {
    expect(parseStoresOverview({ requests: [], stores: [{ id: 's1', name: 'Loja', status: 'closed', createdAt: 'x', revision: 1, adminEmails: [] }] })).toBeNull()
  })
})
