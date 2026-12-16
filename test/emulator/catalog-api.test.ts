import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { storeCollection } from '../../server/access/collections'
import { ITEMS } from '../../server/catalog/firestore-catalog'
import { clearStores, seedStore, startServer, TEST_STORE, type TestServer } from './helpers/server'

// End to end over HTTP: the built Nuxt server against the Firestore emulator
// (helpers/server.ts). Covers every catalog route and every error the spec lists.
// Fictitious data only.

let server: TestServer
let db: Firestore

const call: TestServer['call'] = (...args) => server.call(...args)
async function clear() {
  await clearStores(db)
  await seedStore(db)
}

const glass = { name: 'Vidro temperado 8 mm', pricingUnit: 'perSquareMeter', priceCents: 18000 }
const roller = { name: 'Roldana', pricingUnit: 'perUnit', priceCents: 450 }

async function createItem(input: object) {
  const reply = await call('POST', '/api/catalog/items', input)
  expect(reply.status).toBe(201)
  return reply.body as unknown as { id: string, revision: number }
}

async function createModel(itemIds: string[], extra: object = {}) {
  const reply = await call('POST', '/api/catalog/models', {
    name: 'Janela de teste',
    items: itemIds.map(itemId => ({ itemId, quantity: 1 })),
    ...extra
  })
  expect(reply.status).toBe(201)
  return reply.body as unknown as { id: string, revision: number }
}

beforeAll(async () => {
  server = await startServer()
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(clear)

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('GET /api/catalog', () => {
  it('returns an empty catalog', async () => {
    expect(await call('GET', '/api/catalog')).toEqual({ status: 200, body: { items: [], models: [] } })
  })

  it('returns what was saved', async () => {
    const item = await createItem(glass)
    const model = await createModel([item.id])
    const reply = await call('GET', '/api/catalog')
    expect(reply.status).toBe(200)
    expect(reply.body?.items).toEqual([{ id: item.id, ...glass, revision: 1 }])
    expect(reply.body?.models).toEqual([{ id: model.id, name: 'Janela de teste', items: [{ itemId: item.id, quantity: 1 }], revision: 1 }])
  })

  it('answers 500 saveFailed when stored data is corrupted', async () => {
    await storeCollection(db, TEST_STORE, ITEMS).doc('broken').set({ name: 'Quebrado', pricingUnit: 'perUnit', priceCents: 'x', revision: 1 })
    expect(await call('GET', '/api/catalog')).toEqual({ status: 500, body: { reason: 'saveFailed' } })
  })
})

describe('POST /api/catalog/items', () => {
  it('creates an item (201) stored in Firestore', async () => {
    const item = await createItem(glass)
    expect(item).toEqual({ id: expect.any(String), ...glass, revision: 1 })
    expect((await storeCollection(db, TEST_STORE, ITEMS).doc(item.id).get()).data()).toEqual({ ...glass, revision: 1 })
  })

  it('refuses a duplicate name (400 invalid)', async () => {
    await createItem(glass)
    expect(await call('POST', '/api/catalog/items', { ...glass, name: ' VIDRO temperado 8 MM ' }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { name: 'Já existe um item com esse nome' } } })
  })

  it.each([
    ['missing field', { name: 'Sem preço' }, undefined],
    ['extra field', { ...glass, id: 'abc' }, undefined],
    ['not JSON', undefined, 'not json'],
    ['empty body', undefined, '']
  ])('refuses %s (400 badRequest)', async (_label, body, raw) => {
    expect(await call('POST', '/api/catalog/items', body, raw)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })

  it('refuses a body over 64 KB (400 badRequest)', async () => {
    expect(await call('POST', '/api/catalog/items', { ...glass, name: 'x'.repeat(70_000) }))
      .toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('PUT /api/catalog/items/:id', () => {
  it('updates (200) and increases the revision', async () => {
    const item = await createItem(glass)
    expect(await call('PUT', `/api/catalog/items/${item.id}`, { ...glass, priceCents: 19000, revision: 1 }))
      .toEqual({ status: 200, body: { id: item.id, ...glass, priceCents: 19000, revision: 2 } })
  })

  it('refuses a stale revision (409 conflict) and a missing item (404 notFound)', async () => {
    const item = await createItem(glass)
    await call('PUT', `/api/catalog/items/${item.id}`, { ...glass, revision: 1 })
    expect(await call('PUT', `/api/catalog/items/${item.id}`, { ...glass, revision: 1 })).toEqual({ status: 409, body: { reason: 'conflict' } })
    expect(await call('PUT', '/api/catalog/items/missing', { ...glass, revision: 1 })).toEqual({ status: 404, body: { reason: 'notFound' } })
  })

  it('locks the pricing unit while a model uses the item (409 unitLocked)', async () => {
    const item = await createItem(roller)
    await createModel([item.id])
    expect(await call('PUT', `/api/catalog/items/${item.id}`, { ...roller, pricingUnit: 'perSquareMeter', revision: 1 }))
      .toEqual({ status: 409, body: { reason: 'unitLocked', models: ['Janela de teste'] } })
  })

  it.each([
    ['no revision', 'abc', glass],
    ['bad id', 'a.b', { ...glass, revision: 1 }]
  ])('refuses %s (400 badRequest)', async (_label, id, body) => {
    expect(await call('PUT', `/api/catalog/items/${id}`, body)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('DELETE /api/catalog/items/:id', () => {
  it('deletes (204), then answers 404', async () => {
    const item = await createItem(glass)
    expect(await call('DELETE', `/api/catalog/items/${item.id}?revision=1`)).toEqual({ status: 204, body: null })
    expect((await storeCollection(db, TEST_STORE, ITEMS).doc(item.id).get()).exists).toBe(false)
    expect(await call('DELETE', `/api/catalog/items/${item.id}?revision=1`)).toEqual({ status: 404, body: { reason: 'notFound' } })
  })

  it('refuses an item used by a model (409 inUse), a stale revision (409) and a bad revision (400)', async () => {
    const item = await createItem(glass)
    await createModel([item.id])
    expect(await call('DELETE', `/api/catalog/items/${item.id}?revision=1`)).toEqual({ status: 409, body: { reason: 'inUse', models: ['Janela de teste'] } })
    expect(await call('DELETE', `/api/catalog/items/${item.id}?revision=2`)).toEqual({ status: 409, body: { reason: 'conflict' } })
    expect(await call('DELETE', `/api/catalog/items/${item.id}`)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('models', () => {
  it('POST creates (201), with and without a fixed price', async () => {
    const item = await createItem(glass)
    const fixed = await createModel([item.id], { fixedPriceCents: 50000 })
    expect(fixed).toMatchObject({ fixedPriceCents: 50000, revision: 1 })
    expect(await call('POST', '/api/catalog/models', { name: 'Outra', items: [{ itemId: item.id, quantity: 1 }] }))
      .toMatchObject({ status: 201, body: { name: 'Outra', revision: 1 } })
  })

  it('POST refuses an unknown item (400 invalid) and a bad shape (400 badRequest)', async () => {
    expect(await call('POST', '/api/catalog/models', { name: 'Outra', items: [{ itemId: 'missing', quantity: 1 }] }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { items: 'Um dos itens não existe mais no cadastro.' } } })
    expect(await call('POST', '/api/catalog/models', { name: 'Outra', items: 'abc' })).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })

  it('PUT removes the fixed price (200), then refuses the old revision (409)', async () => {
    const item = await createItem(glass)
    const model = await createModel([item.id], { fixedPriceCents: 50000 })
    const update = { name: 'Janela de teste', items: [{ itemId: item.id, quantity: 1 }], revision: 1 }
    expect(await call('PUT', `/api/catalog/models/${model.id}`, update))
      .toEqual({ status: 200, body: { id: model.id, name: 'Janela de teste', items: [{ itemId: item.id, quantity: 1 }], revision: 2 } })
    expect(await call('PUT', `/api/catalog/models/${model.id}`, update)).toEqual({ status: 409, body: { reason: 'conflict' } })
  })

  it('DELETE deletes (204) and frees the item', async () => {
    const item = await createItem(glass)
    const model = await createModel([item.id])
    expect(await call('DELETE', `/api/catalog/models/${model.id}?revision=1`)).toEqual({ status: 204, body: null })
    expect(await call('DELETE', `/api/catalog/models/${model.id}?revision=1`)).toEqual({ status: 404, body: { reason: 'notFound' } })
    expect(await call('DELETE', `/api/catalog/items/${item.id}?revision=1`)).toEqual({ status: 204, body: null })
  })
})

describe('fallbacks', () => {
  it.each([
    ['POST', '/api/catalog'],
    ['GET', '/api/catalog/items'],
    ['DELETE', '/api/catalog/models'],
    ['PATCH', '/api/catalog/items/abc'],
    ['GET', '/api/catalog/models/abc']
  ])('%s %s → 405', async (method, path) => {
    expect(await call(method, path)).toEqual({ status: 405, body: { reason: 'methodNotAllowed' } })
  })

  it('unknown /api path → 404 JSON', async () => {
    expect(await call('GET', '/api/nothing-here')).toEqual({ status: 404, body: { reason: 'notFound' } })
  })
})
