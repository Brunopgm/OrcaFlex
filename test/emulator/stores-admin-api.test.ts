import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { quoteInput } from '../unit/quotes/fixtures'
import { clearStores, PLATFORM_ADMIN_EMAIL, seedStore, startServer, type Reply, type TestServer } from './helpers/server'

// The platform admin's routes over HTTP (docs/features/07-stores-and-roles.md, "Lojas").
// Fictitious people only.

let server: TestServer
let db: Firestore

const PLATFORM = PLATFORM_ADMIN_EMAIL
const ANA = 'ana.admin@example.com' // admin of loja-a
const BIA = 'bia.funcionaria@example.com' // employee of loja-a
const NEW = 'nova.loja@example.com'
const OTHER = 'outra.pessoa@example.com'

const admin = (method: string, path: string, body?: unknown) => server.callAs(PLATFORM, method, path, body)

/** Each request as Lojas would show it (name and date), kept to send with the approval. */
const seen = new Map<string, { storeName: string, createdAt: string }>()

async function requestStore(email: string, storeName: string): Promise<string> {
  expect((await server.callAs(email, 'POST', '/api/store-requests', { storeName })).status).toBe(201)
  const doc = (await db.collection('storeRequests').where('requesterEmail', '==', email).get()).docs[0]!
  seen.set(doc.id, { storeName: doc.get('storeName'), createdAt: doc.get('createdAt') })
  return doc.id
}

/** Approves a request as it was shown when it was made. */
const approve = (uid: string) => admin('POST', `/api/admin/store-requests/${uid}/approve`, seen.get(uid) ?? { storeName: 'x', createdAt: 'x' })

function body<T>(reply: Reply, status: number): T {
  expect(reply.status).toBe(status)
  return reply.body as unknown as T
}

beforeAll(async () => {
  server = await startServer('/api/admin/stores')
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(async () => {
  await clearStores(db)
  await seedStore(db, 'loja-a', [{ email: ANA, role: 'admin' }, { email: BIA, role: 'employee' }])
})

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('who may call', () => {
  const ROUTES = [
    ['GET', '/api/admin/stores'],
    ['POST', '/api/admin/store-requests/abc/approve'],
    ['POST', '/api/admin/store-requests/abc/reject'],
    ['PUT', '/api/admin/stores/loja-a'],
    ['POST', '/api/admin/stores/loja-a/admins']
  ] as const

  it.each(ROUTES)('%s %s → 403 forbidden for store admins, employees and people without a store', async (method, path) => {
    const payload = method === 'GET' ? undefined : {}
    for (const email of [ANA, BIA, OTHER]) {
      expect(await server.callAs(email, method, path, payload)).toEqual({ status: 403, body: { reason: 'forbidden' } })
    }
  })
})

describe('GET /api/admin/stores', () => {
  it('lists pending requests and stores with their admins, and nothing of their catalog or quotes', async () => {
    const input = JSON.parse(JSON.stringify(quoteInput()))
    expect((await server.callAs(ANA, 'POST', '/api/quotes', input)).status).toBe(201)
    await requestStore(NEW, 'Vidraçaria Nova')
    const overview = body<{ requests: unknown[], stores: unknown[] }>(await admin('GET', '/api/admin/stores'), 200)
    expect(overview.requests).toEqual([expect.objectContaining({ storeName: 'Vidraçaria Nova', requesterEmail: NEW, status: 'pending' })])
    expect(overview.stores).toEqual([{ id: 'loja-a', name: 'Loja loja-a', status: 'active', createdAt: expect.any(String), revision: 1, adminEmails: [ANA] }])
    expect(JSON.stringify(overview)).not.toContain(input.customer.name)
    expect(JSON.stringify(overview)).not.toContain(input.customer.phone)
  })
})

describe('approving and rejecting', () => {
  it('approves: creates the store with the requester as admin, who then reaches it', async () => {
    const uid = await requestStore(NEW, 'Vidraçaria Nova')
    const store = body<{ id: string, name: string, adminEmails: string[] }>(await approve(uid), 201)
    expect(store).toMatchObject({ name: 'Vidraçaria Nova', status: 'active', revision: 1, adminEmails: [NEW] })
    expect((await db.collection('storeRequests').doc(uid).get()).exists).toBe(false)
    expect((await server.callAs(NEW, 'GET', '/api/me')).body).toMatchObject({ kind: 'member', store: { name: 'Vidraçaria Nova', role: 'admin' } })
    expect(await server.callAs(NEW, 'GET', '/api/quotes')).toEqual({ status: 200, body: { quotes: [] } })
  })

  it('refuses approving twice (404) and a decided request (409)', async () => {
    const uid = await requestStore(NEW, 'Vidraçaria Nova')
    await approve(uid)
    expect(await approve(uid)).toEqual({ status: 404, body: { reason: 'notFound' } })

    const other = await requestStore(OTHER, 'Outra Loja')
    expect(await admin('POST', `/api/admin/store-requests/${other}/reject`)).toEqual({ status: 204, body: null })
    expect(await approve(other)).toEqual({ status: 409, body: { reason: 'conflict' } })
  })

  it('refuses a request replaced after it was shown (409 conflict), and creates nothing', async () => {
    const uid = await requestStore(NEW, 'Vidraçaria Nova')
    const shown = seen.get(uid)!
    expect((await server.callAs(NEW, 'DELETE', '/api/store-requests/mine')).status).toBe(204)
    expect((await server.callAs(NEW, 'POST', '/api/store-requests', { storeName: 'Nome Diferente' })).status).toBe(201)
    expect(await admin('POST', `/api/admin/store-requests/${uid}/approve`, shown)).toEqual({ status: 409, body: { reason: 'conflict' } })
    expect((await db.collection('stores').where('name', '==', 'Nome Diferente').get()).size).toBe(0)
    expect((await db.collection('storeRequests').doc(uid).get()).get('status')).toBe('pending')
  })

  it.each([
    ['no body', undefined],
    ['a missing date', { storeName: 'Vidraçaria Nova' }],
    ['an extra field', { storeName: 'Vidraçaria Nova', createdAt: '2026-12-16T10:00:00.000Z', approve: true }]
  ])('refuses an approval with %s (400 badRequest)', async (_case, payload) => {
    const uid = await requestStore(NEW, 'Vidraçaria Nova')
    expect(await admin('POST', `/api/admin/store-requests/${uid}/approve`, payload)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })

  it('refuses a name another store took meanwhile (409 nameTaken)', async () => {
    const first = await requestStore(NEW, 'Vidraçaria Nova')
    const second = await requestStore(OTHER, 'VIDRACARIA NOVA')
    await approve(first)
    expect(await approve(second)).toEqual({ status: 409, body: { reason: 'nameTaken' } })
  })

  it('refuses a requester who joined a store meanwhile (409 unavailable)', async () => {
    const uid = await requestStore(NEW, 'Vidraçaria Nova')
    await db.collection('members').doc(NEW).set({ email: NEW, storeId: 'loja-a', role: 'employee', addedAt: '2026-12-16T10:00:00.000Z', addedBy: 'x', revision: 1 })
    expect(await approve(uid)).toEqual({ status: 409, body: { reason: 'unavailable' } })
  })

  it('rejects: the requester sees it', async () => {
    const uid = await requestStore(NEW, 'Vidraçaria Nova')
    await admin('POST', `/api/admin/store-requests/${uid}/reject`)
    expect((await server.callAs(NEW, 'GET', '/api/me')).body).toMatchObject({ kind: 'none', request: { status: 'rejected' } })
  })
})

describe('suspending and reactivating', () => {
  it('suspends, then reactivates, with revision checks', async () => {
    expect(body(await admin('PUT', '/api/admin/stores/loja-a', { status: 'suspended', revision: 1 }), 200)).toMatchObject({ status: 'suspended', revision: 2 })
    expect(await server.callAs(BIA, 'GET', '/api/quotes')).toEqual({ status: 403, body: { reason: 'noStore' } })
    expect(await admin('PUT', '/api/admin/stores/loja-a', { status: 'active', revision: 1 })).toEqual({ status: 409, body: { reason: 'conflict' } })
    expect(body(await admin('PUT', '/api/admin/stores/loja-a', { status: 'active', revision: 2 }), 200)).toMatchObject({ status: 'active', revision: 3 })
    expect((await server.callAs(BIA, 'GET', '/api/quotes')).status).toBe(200)
  })

  it('answers 404 for an unknown store and 400 for a bad body', async () => {
    expect(await admin('PUT', '/api/admin/stores/nao-existe', { status: 'suspended', revision: 1 })).toEqual({ status: 404, body: { reason: 'notFound' } })
    expect(await admin('PUT', '/api/admin/stores/loja-a', { status: 'deleted', revision: 1 })).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('recovery admin', () => {
  it('adds a new admin, or promotes an employee of that store', async () => {
    expect(body(await admin('POST', '/api/admin/stores/loja-a/admins', { email: ' Novo.Admin@Example.com ' }), 200))
      .toMatchObject({ adminEmails: [ANA, 'novo.admin@example.com'].sort() })
    expect(body(await admin('POST', '/api/admin/stores/loja-a/admins', { email: BIA }), 200))
      .toMatchObject({ adminEmails: [ANA, BIA, 'novo.admin@example.com'].sort() })
    expect((await server.callAs(BIA, 'GET', '/api/me')).body).toMatchObject({ store: { role: 'admin' } })
  })

  it('refuses, neutrally, an email of another store, with a pending request or of the platform admin', async () => {
    await seedStore(db, 'loja-b', [{ email: OTHER, role: 'employee' }])
    await requestStore(NEW, 'Vidraçaria Nova')
    const unavailable = { status: 409, body: { reason: 'unavailable' } }
    expect(await admin('POST', '/api/admin/stores/loja-a/admins', { email: OTHER })).toEqual(unavailable)
    expect(await admin('POST', '/api/admin/stores/loja-a/admins', { email: NEW })).toEqual(unavailable)
    expect(await admin('POST', '/api/admin/stores/loja-a/admins', { email: PLATFORM })).toEqual(unavailable)
  })

  it('refuses a bad email (400 invalid) and an unknown store (404)', async () => {
    expect(await admin('POST', '/api/admin/stores/loja-a/admins', { email: 'x' }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { email: 'Informe um e-mail válido.' } } })
    expect(await admin('POST', '/api/admin/stores/nao-existe/admins', { email: 'a@example.com' })).toEqual({ status: 404, body: { reason: 'notFound' } })
  })
})
