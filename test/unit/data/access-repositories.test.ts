import { describe, expect, it, vi } from 'vitest'
import { createApiClient, type Fetch } from '~/data/api-client'
import { createApiAccountRepository } from '~/data/api-account-repository'
import { createApiTeamRepository } from '~/data/api-team-repository'
import { createApiStoresAdminRepository } from '~/data/api-stores-admin-repository'
import { accessFailureMessage } from '~/data/failure-messages'

// Account, team and stores-admin repositories with a fake fetch. Fictitious people only.

type Reply = { status: number, body?: unknown } | Error

function setup(replies: Reply[]) {
  const calls: Array<{ url: string, method: string, body?: unknown }> = []
  const fetch: Fetch = vi.fn(async (url, init) => {
    calls.push({ url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(init.body) })
    const reply = replies.shift()
    if (!reply) throw new Error('no reply scripted')
    if (reply instanceof Error) throw reply
    return { status: reply.status, text: async () => (reply.body === undefined ? '' : JSON.stringify(reply.body)) }
  })
  const client = createApiClient({ fetch, idToken: async () => 'a.b.c' })
  return {
    calls,
    account: createApiAccountRepository(client),
    team: createApiTeamRepository(client),
    stores: createApiStoresAdminRepository(client)
  }
}

const member = { email: 'bia@example.com', role: 'employee', addedAt: '2026-12-16T10:00:00.000Z', revision: 1 }
const store = { id: 's1', name: 'Loja Teste', status: 'active', createdAt: '2026-12-16T10:00:00.000Z', revision: 1, adminEmails: ['ana@example.com'] }

describe('account', () => {
  it('reads who the person is', async () => {
    const me = { email: 'ana@example.com', name: 'Ana', kind: 'none' }
    expect(await setup([{ status: 200, body: me }]).account.me()).toEqual({ status: 'ok', me })
  })

  it('reports load failures', async () => {
    expect(await setup([{ status: 401 }]).account.me()).toEqual({ status: 'unauthenticated' })
    expect(await setup([{ status: 200, body: { kind: 'x' } }]).account.me()).toEqual({ status: 'serverError' })
    expect(await setup([new Error('offline')]).account.me()).toEqual({ status: 'loadFailed' })
  })

  it('sends and withdraws a store request', async () => {
    const s = setup([{ status: 201, body: { storeName: 'Loja', status: 'pending' } }, { status: 204 }])
    expect(await s.account.requestStore('Loja')).toEqual({ ok: true, value: { storeName: 'Loja', status: 'pending' } })
    expect(await s.account.cancelRequest()).toEqual({ ok: true, value: undefined })
    expect(s.calls).toEqual([
      { url: '/api/store-requests', method: 'POST', body: { storeName: 'Loja' } },
      { url: '/api/store-requests/mine', method: 'DELETE', body: undefined }
    ])
  })

  it('passes on name errors and conflicts', async () => {
    const errors = { name: 'Já existe uma loja com esse nome.' }
    expect(await setup([{ status: 400, body: { reason: 'invalid', errors } }]).account.requestStore('Loja')).toEqual({ ok: false, reason: 'invalid', errors })
    expect(await setup([{ status: 409, body: { reason: 'conflict' } }]).account.requestStore('Loja')).toEqual({ ok: false, reason: 'conflict' })
  })
})

describe('team', () => {
  it('loads, adds, changes and removes', async () => {
    const s = setup([
      { status: 200, body: { members: [member] } },
      { status: 201, body: member },
      { status: 200, body: { ...member, role: 'admin', revision: 2 } },
      { status: 204 }
    ])
    expect(await s.team.load()).toEqual({ status: 'ok', members: [member] })
    expect(await s.team.addMember({ email: member.email, role: 'employee' })).toEqual({ ok: true, value: member })
    expect((await s.team.changeRole(member.email, 'admin', 1)).ok).toBe(true)
    expect(await s.team.removeMember(member.email, 2)).toEqual({ ok: true, value: undefined })
    expect(s.calls.map(call => `${call.method} ${call.url}`)).toEqual([
      'GET /api/team',
      'POST /api/team',
      'PUT /api/team/bia%40example.com',
      'DELETE /api/team/bia%40example.com?revision=2'
    ])
    expect(s.calls[2]!.body).toEqual({ role: 'admin', revision: 1 })
  })

  it('maps the access reasons', async () => {
    expect((await setup([{ status: 403, body: { reason: 'forbidden' } }]).team.load()).status).toBe('forbidden')
    expect((await setup([{ status: 403, body: { reason: 'noStore' } }]).team.load()).status).toBe('noStore')
    expect(await setup([{ status: 409, body: { reason: 'lastAdmin' } }]).team.removeMember('a@example.com', 1)).toEqual({ ok: false, reason: 'lastAdmin' })
    expect(await setup([{ status: 409, body: { reason: 'unavailable' } }]).team.addMember({ email: 'a@example.com', role: 'admin' })).toEqual({ ok: false, reason: 'unavailable' })
  })

  it('refuses reasons with the wrong status, and bad replies', async () => {
    expect(await setup([{ status: 500, body: { reason: 'lastAdmin' } }]).team.removeMember('a@example.com', 1)).toEqual({ ok: false, reason: 'saveFailed' })
    expect(await setup([{ status: 201, body: { email: 1 } }]).team.addMember({ email: 'a@example.com', role: 'admin' })).toEqual({ ok: false, reason: 'saveFailed' })
  })
})

describe('stores admin', () => {
  it('loads and acts on requests and stores', async () => {
    const s = setup([
      { status: 200, body: { requests: [], stores: [store] } },
      { status: 201, body: store },
      { status: 204 },
      { status: 200, body: { ...store, status: 'suspended', revision: 2 } },
      { status: 200, body: store }
    ])
    expect(await s.stores.load()).toEqual({ status: 'ok', overview: { requests: [], stores: [store] } })
    expect(await s.stores.approve({ id: 'u/1', storeName: 'Loja Teste', createdAt: '2026-12-16T10:00:00.000Z' })).toEqual({ ok: true, value: store })
    expect(s.calls[1]!.body).toEqual({ storeName: 'Loja Teste', createdAt: '2026-12-16T10:00:00.000Z' })
    expect(await s.stores.reject('u1')).toEqual({ ok: true, value: undefined })
    expect((await s.stores.setStatus('s1', 'suspended', 1)).ok).toBe(true)
    expect((await s.stores.addAdmin('s1', 'novo@example.com')).ok).toBe(true)
    expect(s.calls.map(call => `${call.method} ${call.url}`)).toEqual([
      'GET /api/admin/stores',
      'POST /api/admin/store-requests/u%2F1/approve',
      'POST /api/admin/store-requests/u1/reject',
      'PUT /api/admin/stores/s1',
      'POST /api/admin/stores/s1/admins'
    ])
  })

  it('maps nameTaken and forbidden', async () => {
    expect(await setup([{ status: 409, body: { reason: 'nameTaken' } }]).stores.approve({ id: 'u1', storeName: 'Loja', createdAt: '2026-12-16T10:00:00.000Z' })).toEqual({ ok: false, reason: 'nameTaken' })
    expect((await setup([{ status: 403, body: { reason: 'forbidden' } }]).stores.load()).status).toBe('forbidden')
  })
})

describe('accessFailureMessage', () => {
  it.each([
    ['lastAdmin', 'A loja precisa de pelo menos um administrador.'],
    ['unavailable', 'Este e-mail não pode ser adicionado.'],
    ['nameTaken', 'Já existe uma loja com esse nome.']
  ] as const)('explains %s in pt-BR', (reason, message) => {
    expect(accessFailureMessage({ ok: false, reason })).toBe(message)
  })
})
