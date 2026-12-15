import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { ITEMS, MODELS } from '../../server/catalog/firestore-catalog'

// End to end over HTTP: the built Nuxt server (.output, from `npm run build`, which
// `npm run test:emulator` runs first) on a free port, talking to the Firestore emulator.
// Covers every route and every error the spec lists. Fictitious data only.

const SERVER = '.output/server/index.mjs'

let server: ChildProcess
let base: string
let db: Firestore
let serverLog = ''

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => resolve(port))
    })
  })
}

async function waitForServer(): Promise<void> {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      // A 405 needs no Firestore, so it only tells that the server is listening.
      const response = await fetch(`${base}/api/catalog`, { method: 'PATCH' })
      if (response.status === 405) return
    }
    catch {
      // not listening yet
    }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error(`Nuxt server did not start:\n${serverLog}`)
}

interface Reply {
  status: number
  // Parsed JSON from the server; the assertions check its shape.
  body: Record<string, unknown> & { items?: unknown, models?: unknown } | null
}

async function call(method: string, path: string, body?: unknown, raw?: string): Promise<Reply> {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: body !== undefined || raw !== undefined ? { 'content-type': 'application/json' } : {},
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body))
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

async function clear() {
  for (const name of [ITEMS, MODELS]) {
    const docs = await db.collection(name).listDocuments()
    await Promise.all(docs.map(doc => doc.delete()))
  }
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
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_HOST is not set: run these tests with `npm run test:emulator`.')
  }
  if (!existsSync(SERVER)) throw new Error(`${SERVER} is missing: run \`npm run build\` first.`)

  db = getFirestoreFor('demo-orcaflex')
  const port = await freePort()
  base = `http://127.0.0.1:${port}`
  server = spawn(process.execPath, [SERVER], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      NUXT_FIREBASE_PROJECT_ID: 'demo-orcaflex'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  server.stdout?.on('data', chunk => (serverLog += chunk))
  server.stderr?.on('data', chunk => (serverLog += chunk))
  await waitForServer()
}, 40_000)

beforeEach(clear)

afterAll(async () => {
  server?.kill()
  if (db) await clear()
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
    await db.collection(ITEMS).doc('broken').set({ name: 'Quebrado', pricingUnit: 'perUnit', priceCents: 'x', revision: 1 })
    expect(await call('GET', '/api/catalog')).toEqual({ status: 500, body: { reason: 'saveFailed' } })
  })
})

describe('POST /api/catalog/items', () => {
  it('creates an item (201) stored in Firestore', async () => {
    const item = await createItem(glass)
    expect(item).toEqual({ id: expect.any(String), ...glass, revision: 1 })
    expect((await db.collection(ITEMS).doc(item.id).get()).data()).toEqual({ ...glass, revision: 1 })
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
    expect((await db.collection(ITEMS).doc(item.id).get()).exists).toBe(false)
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
