import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { clearStores, PLATFORM_ADMIN_EMAIL, seedStore, startServer, type TestServer } from './helpers/server'

// A store's team over HTTP (docs/features/07-stores-and-roles.md, "Equipe"). Fictitious people only.

let server: TestServer
let db: Firestore

const ANA = 'ana.admin@example.com' // admin of loja-a
const BIA = 'bia.funcionaria@example.com' // employee of loja-a
const CAIO = 'caio.loja.b@example.com' // admin of loja-b
const NEW = 'nova.pessoa@example.com'

const asAna = (method: string, path: string, body?: unknown) => server.callAs(ANA, method, path, body)
const path = (email: string) => `/api/team/${encodeURIComponent(email)}`

beforeAll(async () => {
  server = await startServer('/api/team')
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(async () => {
  await clearStores(db)
  await seedStore(db, 'loja-a', [{ email: ANA, role: 'admin' }, { email: BIA, role: 'employee' }])
  await seedStore(db, 'loja-b', [{ email: CAIO, role: 'admin' }])
})

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('who may call', () => {
  const ROUTES = [['GET', '/api/team'], ['POST', '/api/team'], ['PUT', path(BIA)], ['DELETE', `${path(BIA)}?revision=1`]] as const

  it.each(ROUTES)('%s %s → 403 forbidden for an employee', async (method, route) => {
    expect(await server.callAs(BIA, method, route, method === 'POST' || method === 'PUT' ? {} : undefined)).toEqual({ status: 403, body: { reason: 'forbidden' } })
  })

  it.each(ROUTES)('%s %s → 403 noStore without a store, and for the platform admin', async (method, route) => {
    for (const email of [NEW, PLATFORM_ADMIN_EMAIL]) {
      expect((await server.callAs(email, method, route, method === 'POST' || method === 'PUT' ? {} : undefined)).body).toEqual({ reason: 'noStore' })
    }
  })
})

describe('GET /api/team', () => {
  it('lists only the caller\'s store, with names once people have signed in', async () => {
    await server.callAs(BIA, 'GET', '/api/me')
    expect(await asAna('GET', '/api/team')).toEqual({
      status: 200,
      body: {
        members: [
          { email: ANA, name: 'Pessoa Teste', role: 'admin', addedAt: expect.any(String), revision: 1 },
          { email: BIA, name: 'Pessoa Teste', role: 'employee', addedAt: expect.any(String), revision: 1 }
        ]
      }
    })
  })
})

describe('POST /api/team', () => {
  it('pre-authorises an email; that person then reaches the store with the role given', async () => {
    expect(await asAna('POST', '/api/team', { email: ' Nova.Pessoa@Example.com ', role: 'employee' }))
      .toEqual({ status: 201, body: { email: NEW, role: 'employee', addedAt: expect.any(String), revision: 1 } })
    expect((await server.callAs(NEW, 'GET', '/api/me')).body).toMatchObject({ kind: 'member', store: { name: 'Loja loja-a', role: 'employee' } })
    expect((await server.callAs(NEW, 'GET', '/api/catalog')).status).toBe(200)
    expect((await server.callAs(NEW, 'GET', '/api/team')).body).toEqual({ reason: 'forbidden' })
  })

  it('refuses, neutrally, an email of another store, with a pending request or of the platform admin', async () => {
    await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja Nova' })
    const unavailable = { status: 409, body: { reason: 'unavailable' } }
    expect(await asAna('POST', '/api/team', { email: CAIO, role: 'employee' })).toEqual(unavailable)
    expect(await asAna('POST', '/api/team', { email: NEW, role: 'employee' })).toEqual(unavailable)
    expect(await asAna('POST', '/api/team', { email: PLATFORM_ADMIN_EMAIL, role: 'admin' })).toEqual(unavailable)
    expect((await db.collection('members').doc(CAIO).get()).get('storeId')).toBe('loja-b')
  })

  it('refuses someone already in the team, a bad email or role', async () => {
    expect(await asAna('POST', '/api/team', { email: BIA, role: 'admin' }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { email: 'Essa pessoa já está na equipe.' } } })
    expect(await asAna('POST', '/api/team', { email: 'x', role: 'dono' }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { email: 'Informe um e-mail válido.', role: 'Escolha a função.' } } })
    expect(await asAna('POST', '/api/team', { email: NEW, role: 'admin', storeId: 'loja-b' })).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('PUT /api/team/:emailKey', () => {
  it('changes a role, which applies on the person\'s next request', async () => {
    expect(await asAna('PUT', path(BIA), { role: 'admin', revision: 1 }))
      .toEqual({ status: 200, body: expect.objectContaining({ email: BIA, role: 'admin', revision: 2 }) })
    expect((await server.callAs(BIA, 'GET', '/api/team')).status).toBe(200)
    expect(await asAna('PUT', path(BIA), { role: 'employee', revision: 1 })).toEqual({ status: 409, body: { reason: 'conflict' } })
  })

  it('never demotes the last admin, themself included', async () => {
    expect(await asAna('PUT', path(ANA), { role: 'employee', revision: 1 })).toEqual({ status: 409, body: { reason: 'lastAdmin' } })
  })

  it('cannot reach a member of another store (404, nothing changed)', async () => {
    expect(await asAna('PUT', path(CAIO), { role: 'employee', revision: 1 })).toEqual({ status: 404, body: { reason: 'notFound' } })
    expect((await db.collection('members').doc(CAIO).get()).get('role')).toBe('admin')
  })

  it('refuses a key that is not a normalised email', async () => {
    expect(await asAna('PUT', `/api/team/${encodeURIComponent('BIA.funcionaria@example.com')}`, { role: 'admin', revision: 1 })).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('DELETE /api/team/:emailKey', () => {
  it('removes a person, who loses access on their next request', async () => {
    expect((await server.callAs(BIA, 'GET', '/api/quotes')).status).toBe(200)
    expect(await asAna('DELETE', `${path(BIA)}?revision=1`)).toEqual({ status: 204, body: null })
    expect(await server.callAs(BIA, 'GET', '/api/quotes')).toEqual({ status: 403, body: { reason: 'noStore' } })
  })

  it('never removes the last admin; an admin may leave when another stays', async () => {
    expect(await asAna('DELETE', `${path(ANA)}?revision=1`)).toEqual({ status: 409, body: { reason: 'lastAdmin' } })
    await asAna('PUT', path(BIA), { role: 'admin', revision: 1 })
    expect(await asAna('DELETE', `${path(ANA)}?revision=1`)).toEqual({ status: 204, body: null })
  })

  it('cannot remove a member of another store, and checks the revision', async () => {
    expect(await asAna('DELETE', `${path(CAIO)}?revision=1`)).toEqual({ status: 404, body: { reason: 'notFound' } })
    expect(await asAna('DELETE', `${path(BIA)}?revision=7`)).toEqual({ status: 409, body: { reason: 'conflict' } })
  })
})
