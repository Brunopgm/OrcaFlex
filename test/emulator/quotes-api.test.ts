import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { storeCollection } from '../../server/access/collections'
import { QUOTES } from '../../server/quotes/firestore-quotes'
import { CUSTOMER_MESSAGES } from '#shared/quotes/validation'
import { padraoLine, quoteInput } from '../unit/quotes/fixtures'
import { clearStores, seedStore, startServer, TEST_STORE, type TestServer } from './helpers/server'

// End to end over HTTP: the built Nuxt server against the Firestore emulator
// (helpers/server.ts). Covers every quotes route and error. Fictitious customers only.

let server: TestServer
let db: Firestore

const call: TestServer['call'] = (...args) => server.call(...args)
async function clear() {
  await clearStores(db)
  await seedStore(db)
}
const body = () => JSON.parse(JSON.stringify(quoteInput()))

async function create() {
  const reply = await call('POST', '/api/quotes', body())
  expect(reply.status).toBe(201)
  return reply.body as unknown as { id: string, number: number, createdAt: string, revision: number }
}

beforeAll(async () => {
  server = await startServer('/api/quotes')
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(clear)

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('GET /api/quotes', () => {
  it('returns no quotes, then the saved ones', async () => {
    expect(await call('GET', '/api/quotes')).toEqual({ status: 200, body: { quotes: [] } })
    const quote = await create()
    expect(await call('GET', '/api/quotes')).toEqual({ status: 200, body: { quotes: [quote] } })
  })

  it('answers 500 saveFailed when a stored quote is corrupted', async () => {
    const quote = await create()
    await storeCollection(db, TEST_STORE, QUOTES).doc(quote.id).update({ totalCents: 1 })
    expect(await call('GET', '/api/quotes')).toEqual({ status: 500, body: { reason: 'saveFailed' } })
  })
})

describe('POST /api/quotes', () => {
  it('creates with number, date and total from the server (201)', async () => {
    const quote = await create()
    expect(quote).toMatchObject({ number: 1, totalCents: 58600, revision: 1, customer: { name: 'Maria Souza', phone: '11900000001' } })
    expect(Number.isNaN(Date.parse(quote.createdAt))).toBe(false)
    expect((await create()).number).toBe(2)
  })

  it('refuses an invalid customer (400 invalid) with pt-BR messages', async () => {
    expect(await call('POST', '/api/quotes', { ...body(), customer: { name: 'Maria', phone: '119' } }))
      .toEqual({ status: 400, body: { reason: 'invalid', errors: { phone: CUSTOMER_MESSAGES.phoneInvalid } } })
  })

  it.each([
    ['a client total', { ...quoteInput(), totalCents: 1 }, undefined],
    ['a missing customer', { lines: [padraoLine()] }, undefined],
    ['not JSON', undefined, '{'],
    ['an empty body', undefined, '']
  ])('refuses %s (400 badRequest)', async (_label, input, raw) => {
    expect(await call('POST', '/api/quotes', input, raw)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })

  it('refuses a body over 64 KB (400 badRequest)', async () => {
    const big = { ...body(), customer: { name: 'x'.repeat(70_000), phone: '11900000001' } }
    expect(await call('POST', '/api/quotes', big)).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('PUT /api/quotes/:id', () => {
  it('edits (200), keeping number and date', async () => {
    const quote = await create()
    const reply = await call('PUT', `/api/quotes/${quote.id}`, { ...body(), lines: [{ ...padraoLine(), quantity: 1 }], revision: 1 })
    expect(reply.status).toBe(200)
    expect(reply.body).toMatchObject({ id: quote.id, number: 1, createdAt: quote.createdAt, totalCents: 29300, revision: 2 })
  })

  it('refuses a stale revision (409), a missing quote (404) and a bad request (400)', async () => {
    const quote = await create()
    await call('PUT', `/api/quotes/${quote.id}`, { ...body(), revision: 1 })
    expect(await call('PUT', `/api/quotes/${quote.id}`, { ...body(), revision: 1 })).toEqual({ status: 409, body: { reason: 'conflict' } })
    expect(await call('PUT', '/api/quotes/missing', { ...body(), revision: 1 })).toEqual({ status: 404, body: { reason: 'notFound' } })
    expect(await call('PUT', `/api/quotes/${quote.id}`, body())).toEqual({ status: 400, body: { reason: 'badRequest' } })
    expect(await call('PUT', '/api/quotes/a.b', { ...body(), revision: 1 })).toEqual({ status: 400, body: { reason: 'badRequest' } })
  })
})

describe('fallbacks', () => {
  it.each([
    ['DELETE', '/api/quotes'],
    ['PATCH', '/api/quotes'],
    ['GET', '/api/quotes/abc'],
    ['DELETE', '/api/quotes/abc']
  ])('%s %s → 405', async (method, path) => {
    expect(await call(method, path)).toEqual({ status: 405, body: { reason: 'methodNotAllowed' } })
  })
})
