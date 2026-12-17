import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { storeCollection } from '../../server/access/collections'
import { QUOTES } from '../../server/quotes/firestore-quotes'
import { quoteInput } from '../unit/quotes/fixtures'
import { clearStores, seedStore, startServer, type Reply, type TestServer } from './helpers/server'

// Employee permissions and record history over HTTP (ADR 0008,
// docs/features/08-permissions-and-history.md). Fictitious people and data only.

let server: TestServer
let db: Firestore

const ANA = 'ana.admin@example.com' // admin of loja-a
const BIA = 'bia.funcionaria@example.com' // employee of loja-a
const CAIO = 'caio.funcionario@example.com' // employee of loja-a

const glass = { name: 'Vidro temperado 8 mm', pricingUnit: 'perSquareMeter', priceCents: 18000 }
const quote = () => JSON.parse(JSON.stringify(quoteInput()))
const forbidden = { status: 403, body: { reason: 'forbidden' } }

function value(reply: Reply, status: number) {
  expect(reply.status).toBe(status)
  return reply.body as unknown as { id: string, revision: number, createdBy?: unknown, entries?: { action: string, by: unknown, changes: unknown[] }[] }
}

beforeAll(async () => {
  server = await startServer()
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(async () => {
  await clearStores(db)
  await seedStore(db, 'loja-a', [{ email: ANA, role: 'admin' }, { email: BIA, role: 'employee' }, { email: CAIO, role: 'employee' }])
})

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('employees and the catalog', () => {
  it('can read it but not create, change or delete anything (403, nothing changed)', async () => {
    const item = value(await server.callAs(ANA, 'POST', '/api/catalog/items', glass), 201)
    const model = value(await server.callAs(ANA, 'POST', '/api/catalog/models', { name: 'Janela A', items: [{ itemId: item.id, quantity: 1 }] }), 201)

    expect(value(await server.callAs(BIA, 'GET', '/api/catalog'), 200)).toMatchObject({ items: [{ id: item.id }], models: [{ id: model.id }] })
    expect(await server.callAs(BIA, 'POST', '/api/catalog/items', { ...glass, name: 'Outro' })).toEqual(forbidden)
    expect(await server.callAs(BIA, 'PUT', `/api/catalog/items/${item.id}`, { ...glass, priceCents: 1, revision: 1 })).toEqual(forbidden)
    expect(await server.callAs(BIA, 'DELETE', `/api/catalog/items/${item.id}?revision=1`)).toEqual(forbidden)
    expect(await server.callAs(BIA, 'POST', '/api/catalog/models', { name: 'Janela B', items: [{ itemId: item.id, quantity: 1 }] })).toEqual(forbidden)
    expect(await server.callAs(BIA, 'PUT', `/api/catalog/models/${model.id}`, { name: 'X', items: [{ itemId: item.id, quantity: 1 }], revision: 1 })).toEqual(forbidden)
    expect(await server.callAs(BIA, 'DELETE', `/api/catalog/models/${model.id}?revision=1`)).toEqual(forbidden)

    expect(value(await server.callAs(ANA, 'GET', '/api/catalog'), 200)).toMatchObject({ items: [{ priceCents: glass.priceCents }], models: [{ name: 'Janela A' }] })
  })

  it('applies a promotion on the next request', async () => {
    expect(await server.callAs(BIA, 'POST', '/api/catalog/items', glass)).toEqual(forbidden)
    await db.collection('members').doc(BIA).update({ role: 'admin' })
    expect((await server.callAs(BIA, 'POST', '/api/catalog/items', glass)).status).toBe(201)
  })
})

describe('employees and quotes', () => {
  it('save quotes, which record their creator', async () => {
    const saved = value(await server.callAs(BIA, 'POST', '/api/quotes', quote()), 201)
    expect(saved.createdBy).toEqual({ email: BIA, name: 'Pessoa Teste' })
    expect(value(await server.callAs(CAIO, 'GET', '/api/quotes'), 200)).toMatchObject({ quotes: [{ id: saved.id, createdBy: { email: BIA } }] })
  })

  it('edit only the quotes they created; admins edit any', async () => {
    const bias = value(await server.callAs(BIA, 'POST', '/api/quotes', quote()), 201)
    expect(await server.callAs(CAIO, 'PUT', `/api/quotes/${bias.id}`, { ...quote(), revision: 1 })).toEqual(forbidden)
    expect((await server.callAs(BIA, 'PUT', `/api/quotes/${bias.id}`, { ...quote(), revision: 1 })).status).toBe(200)
    expect((await server.callAs(ANA, 'PUT', `/api/quotes/${bias.id}`, { ...quote(), revision: 2 })).status).toBe(200)

    const anas = value(await server.callAs(ANA, 'POST', '/api/quotes', quote()), 201)
    expect(await server.callAs(BIA, 'PUT', `/api/quotes/${anas.id}`, { ...quote(), revision: 1 })).toEqual(forbidden)
    expect(await server.callAs(BIA, 'PUT', `/api/quotes/${anas.id}`, { ...quote(), revision: 9 })).toEqual(forbidden)
  })

  it('cannot claim a creator in the body', async () => {
    expect((await server.callAs(BIA, 'POST', '/api/quotes', { ...quote(), createdBy: { email: BIA } })).status).toBe(400)
  })

  it('cannot edit quotes saved before creators were recorded', async () => {
    const saved = value(await server.callAs(ANA, 'POST', '/api/quotes', quote()), 201)
    const { FieldValue } = await import('firebase-admin/firestore')
    await storeCollection(db, 'loja-a', QUOTES).doc(saved.id).update({ createdBy: FieldValue.delete() })
    expect(await server.callAs(BIA, 'PUT', `/api/quotes/${saved.id}`, { ...quote(), revision: 1 })).toEqual(forbidden)
    expect((await server.callAs(ANA, 'PUT', `/api/quotes/${saved.id}`, { ...quote(), revision: 1 })).status).toBe(200)
  })
})

describe('GET /api/history', () => {
  it('lists a record\'s changes newest first, by name and role, without emails', async () => {
    const item = value(await server.callAs(ANA, 'POST', '/api/catalog/items', glass), 201)
    value(await server.callAs(ANA, 'PUT', `/api/catalog/items/${item.id}`, { ...glass, priceCents: 19000, revision: 1 }), 200)

    const reply = value(await server.callAs(BIA, 'GET', `/api/history?entity=item&id=${item.id}`), 200)
    expect(reply.entries!.map(entry => entry.action)).toEqual(['updated', 'created'])
    expect(reply.entries![0]).toMatchObject({
      entity: 'item',
      entityId: item.id,
      label: glass.name,
      by: { name: 'Pessoa Teste', role: 'admin' },
      changes: [{ kind: 'field', field: 'priceCents', from: 18000, to: 19000 }]
    })
    expect(JSON.stringify(reply)).not.toContain('@example.com')
  })

  it('keeps a deleted record\'s history', async () => {
    const item = value(await server.callAs(ANA, 'POST', '/api/catalog/items', glass), 201)
    expect((await server.callAs(ANA, 'DELETE', `/api/catalog/items/${item.id}?revision=1`)).status).toBe(204)
    const reply = value(await server.callAs(ANA, 'GET', `/api/history?entity=item&id=${item.id}`), 200)
    expect(reply.entries!.map(entry => entry.action)).toEqual(['deleted', 'created'])
  })

  it('filters by entity', async () => {
    const item = value(await server.callAs(ANA, 'POST', '/api/catalog/items', glass), 201)
    expect(await server.callAs(ANA, 'GET', `/api/history?entity=model&id=${item.id}`)).toEqual({ status: 200, body: { entries: [] } })
  })

  it.each([
    '/api/history',
    '/api/history?entity=store&id=abc',
    '/api/history?entity=item',
    '/api/history?entity=item&id=a.b'
  ])('%s → 400 badRequest', async (path) => {
    expect(await server.callAs(ANA, 'GET', path)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })

  it('answers 405 for other methods', async () => {
    expect((await server.callAs(ANA, 'POST', '/api/history', {})).status).toBe(405)
  })
})
