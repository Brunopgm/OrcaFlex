import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { quoteInput } from '../unit/quotes/fixtures'
import { clearStores, seedStore, startServer, type Reply, type TestServer } from './helpers/server'

// Store isolation over HTTP (ADR 0007, docs/features/07-stores-and-roles.md): a member of store B
// can neither see nor change anything of store A through any catalog or quotes route, and people
// without an active store reach nothing. Fictitious people and data only.

let server: TestServer
let db: Firestore

const ANA = 'ana.loja.a@example.com' // admin of store A
// Admin of store B: an admin passes every role check (ADR 0008), so only the store scoping stops him.
const BRUNO = 'bruno.loja.b@example.com'
const NOBODY = 'sem.loja@example.com'
const SUSPENDED = 'suspensa@example.com'
const PLATFORM = 'plataforma.teste@example.com'

const glass = { name: 'Vidro temperado 8 mm', pricingUnit: 'perSquareMeter', priceCents: 18000 }
const quote = () => JSON.parse(JSON.stringify(quoteInput()))

function value(reply: Reply, status: number) {
  expect(reply.status).toBe(status)
  return reply.body as unknown as { id: string, revision: number, number?: number }
}

/** Store A's records, made by Ana. */
async function storeARecords() {
  const item = value(await server.callAs(ANA, 'POST', '/api/catalog/items', glass), 201)
  const model = value(await server.callAs(ANA, 'POST', '/api/catalog/models', { name: 'Janela A', items: [{ itemId: item.id, quantity: 1 }] }), 201)
  const saved = value(await server.callAs(ANA, 'POST', '/api/quotes', quote()), 201)
  return { item, model, saved }
}

beforeAll(async () => {
  server = await startServer()
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(async () => {
  await clearStores(db)
  await seedStore(db, 'loja-a', [{ email: ANA, role: 'admin' }])
  await seedStore(db, 'loja-b', [{ email: BRUNO, role: 'admin' }])
  await seedStore(db, 'loja-suspensa', [{ email: SUSPENDED, role: 'admin' }], 'suspended')
})

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('between stores', () => {
  it('lists only the caller\'s own catalog and quotes', async () => {
    await storeARecords()
    expect(await server.callAs(BRUNO, 'GET', '/api/catalog')).toEqual({ status: 200, body: { items: [], models: [] } })
    expect(await server.callAs(BRUNO, 'GET', '/api/quotes')).toEqual({ status: 200, body: { quotes: [] } })
    expect(value(await server.callAs(ANA, 'GET', '/api/catalog'), 200)).toMatchObject({ items: [{ name: glass.name }] })
  })

  it('cannot change or delete another store\'s records by id (404, nothing changed)', async () => {
    const { item, model, saved } = await storeARecords()
    const notFound = { status: 404, body: { reason: 'notFound' } }

    expect(await server.callAs(BRUNO, 'PUT', `/api/catalog/items/${item.id}`, { ...glass, priceCents: 1, revision: item.revision })).toEqual(notFound)
    expect(await server.callAs(BRUNO, 'PUT', `/api/catalog/models/${model.id}`, { name: 'X', items: [{ itemId: item.id, quantity: 1 }], revision: model.revision })).toEqual(notFound)
    expect(await server.callAs(BRUNO, 'PUT', `/api/quotes/${saved.id}`, { ...quote(), revision: saved.revision })).toEqual(notFound)
    expect(await server.callAs(BRUNO, 'DELETE', `/api/catalog/models/${model.id}?revision=${model.revision}`)).toEqual(notFound)
    expect(await server.callAs(BRUNO, 'DELETE', `/api/catalog/items/${item.id}?revision=${item.revision}`)).toEqual(notFound)

    const after = value(await server.callAs(ANA, 'GET', '/api/catalog'), 200) as unknown as { items: { priceCents: number }[], models: unknown[] }
    expect(after.items).toEqual([expect.objectContaining({ priceCents: glass.priceCents })])
    expect(after.models).toHaveLength(1)
    const quotes = value(await server.callAs(ANA, 'GET', '/api/quotes'), 200) as unknown as { quotes: { revision: number }[] }
    expect(quotes.quotes).toEqual([expect.objectContaining({ revision: 1 })])
  })

  it('cannot read another store\'s history (ADR 0008)', async () => {
    const { item, model, saved } = await storeARecords()
    for (const [entity, id] of [['item', item.id], ['model', model.id], ['quote', saved.id]]) {
      expect(await server.callAs(BRUNO, 'GET', `/api/history?entity=${entity}&id=${id}`)).toEqual({ status: 200, body: { entries: [] } })
      expect(value(await server.callAs(ANA, 'GET', `/api/history?entity=${entity}&id=${id}`), 200)).toMatchObject({ entries: [{ action: 'created' }] })
    }
  })

  it('cannot build a model from another store\'s item', async () => {
    const { item } = await storeARecords()
    const reply = await server.callAs(BRUNO, 'POST', '/api/catalog/models', { name: 'Janela B', items: [{ itemId: item.id, quantity: 1 }] })
    expect(reply.status).toBe(400)
  })

  it('numbers quotes per store, each from 1', async () => {
    const a1 = value(await server.callAs(ANA, 'POST', '/api/quotes', quote()), 201)
    const a2 = value(await server.callAs(ANA, 'POST', '/api/quotes', quote()), 201)
    const b1 = value(await server.callAs(BRUNO, 'POST', '/api/quotes', quote()), 201)
    expect([a1.number, a2.number, b1.number]).toEqual([1, 2, 1])
  })

  it('keeps each store\'s data under its own path', async () => {
    await storeARecords()
    expect((await db.collection('stores').doc('loja-a').collection('quotes').get()).size).toBe(1)
    expect((await db.collection('stores').doc('loja-b').collection('quotes').get()).size).toBe(0)
    expect((await db.collection('quotes').get()).size).toBe(0)
  })
})

describe('without an active store', () => {
  const ROUTES = [
    ['GET', '/api/catalog'],
    ['POST', '/api/catalog/items'],
    ['PUT', '/api/catalog/items/abc'],
    ['DELETE', '/api/catalog/items/abc?revision=1'],
    ['POST', '/api/catalog/models'],
    ['PUT', '/api/catalog/models/abc'],
    ['DELETE', '/api/catalog/models/abc?revision=1'],
    ['GET', '/api/quotes'],
    ['POST', '/api/quotes'],
    ['PUT', '/api/quotes/abc'],
    ['GET', '/api/history?entity=item&id=abc']
  ] as const
  const noStore = { status: 403, body: { reason: 'noStore' } }

  it.each(ROUTES)('%s %s → 403 noStore for someone with no store, a suspended store or the platform admin', async (method, path) => {
    const body = method === 'POST' || method === 'PUT' ? {} : undefined
    for (const email of [NOBODY, SUSPENDED, PLATFORM]) {
      expect(await server.callAs(email, method, path, body)).toEqual(noStore)
    }
  })

  it('applies a removal on the next request', async () => {
    expect((await server.callAs(BRUNO, 'GET', '/api/quotes')).status).toBe(200)
    await db.collection('members').doc(BRUNO).delete()
    expect(await server.callAs(BRUNO, 'GET', '/api/quotes')).toEqual(noStore)
  })

  it('applies a suspension on the next request', async () => {
    expect((await server.callAs(ANA, 'GET', '/api/quotes')).status).toBe(200)
    await db.collection('stores').doc('loja-a').update({ status: 'suspended' })
    expect(await server.callAs(ANA, 'GET', '/api/quotes')).toEqual(noStore)
  })
})
