import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { clearStores, PLATFORM_ADMIN_EMAIL, seedStore, startServer, type TestServer } from './helpers/server'

// The signed-in person's own account over HTTP (docs/features/07-stores-and-roles.md): GET /api/me
// for every situation, and store requests. Fictitious people only.

let server: TestServer
let db: Firestore

const ANA = 'ana.conta@example.com'
const NEW = 'nova.loja@example.com'

beforeAll(async () => {
  server = await startServer('/api/me')
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(async () => {
  await clearStores(db)
  await seedStore(db, 'loja-a', [{ email: ANA, role: 'employee' }])
})

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('GET /api/me', () => {
  it('names the platform admin', async () => {
    expect(await server.callAs(PLATFORM_ADMIN_EMAIL, 'GET', '/api/me'))
      .toEqual({ status: 200, body: { email: PLATFORM_ADMIN_EMAIL, name: 'Pessoa Teste', kind: 'platformAdmin' } })
  })

  it('gives a member their store, role and status', async () => {
    expect(await server.callAs(ANA, 'GET', '/api/me')).toEqual({
      status: 200,
      body: { email: ANA, name: 'Pessoa Teste', kind: 'member', store: { name: 'Loja loja-a', role: 'employee', status: 'active' } }
    })
    await db.collection('stores').doc('loja-a').update({ status: 'suspended' })
    expect((await server.callAs(ANA, 'GET', '/api/me')).body).toMatchObject({ kind: 'member', store: { status: 'suspended' } })
  })

  it('reports no store, then the pending and the rejected request', async () => {
    expect((await server.callAs(NEW, 'GET', '/api/me')).body).toEqual({ email: NEW, name: 'Pessoa Teste', kind: 'none' })
    await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Vidraçaria Nova' })
    expect((await server.callAs(NEW, 'GET', '/api/me')).body).toMatchObject({ kind: 'none', request: { storeName: 'Vidraçaria Nova', status: 'pending' } })
    const [request] = (await db.collection('storeRequests').get()).docs
    await request!.ref.update({ status: 'rejected' })
    expect((await server.callAs(NEW, 'GET', '/api/me')).body).toMatchObject({ kind: 'none', request: { status: 'rejected' } })
  })
})

describe('POST /api/store-requests', () => {
  it('stores a pending request with the requester\'s Google email and name', async () => {
    expect(await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: '  Vidraçaria Nova ' }))
      .toEqual({ status: 201, body: { storeName: 'Vidraçaria Nova', status: 'pending' } })
    const docs = (await db.collection('storeRequests').get()).docs
    expect(docs.map(doc => doc.data())).toEqual([
      { storeName: 'Vidraçaria Nova', requesterEmail: NEW, requesterName: 'Pessoa Teste', status: 'pending', createdAt: expect.any(String) }
    ])
  })

  it('refuses a second pending request, a member and the platform admin (409 conflict)', async () => {
    await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja Um' })
    const conflict = { status: 409, body: { reason: 'conflict' } }
    expect(await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja Dois' })).toEqual(conflict)
    expect(await server.callAs(ANA, 'POST', '/api/store-requests', { storeName: 'Loja Três' })).toEqual(conflict)
    expect(await server.callAs(PLATFORM_ADMIN_EMAIL, 'POST', '/api/store-requests', { storeName: 'Loja Quatro' })).toEqual(conflict)
  })

  it('lets a rejected requester ask again', async () => {
    await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja Um' })
    const [request] = (await db.collection('storeRequests').get()).docs
    await request!.ref.update({ status: 'rejected' })
    expect((await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja Dois' })).status).toBe(201)
  })

  it('refuses an empty, too long or taken name (400 invalid)', async () => {
    expect(await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: ' ' }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { name: 'Informe o nome da loja.' } } })
    expect((await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'a'.repeat(81) })).status).toBe(400)
    expect(await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'LOJA LOJA-A' }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { name: 'Já existe uma loja com esse nome.' } } })
  })

  it('refuses a malformed body (400 badRequest)', async () => {
    expect(await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja', storeId: 'loja-a' }))
      .toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('DELETE /api/store-requests/mine', () => {
  it('withdraws the caller\'s own request only', async () => {
    await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Loja Um' })
    expect(await server.callAs(ANA, 'DELETE', '/api/store-requests/mine')).toEqual({ status: 404, body: { reason: 'notFound' } })
    expect((await db.collection('storeRequests').get()).size).toBe(1)
    expect(await server.callAs(NEW, 'DELETE', '/api/store-requests/mine')).toEqual({ status: 204, body: null })
    expect((await db.collection('storeRequests').get()).size).toBe(0)
  })
})
