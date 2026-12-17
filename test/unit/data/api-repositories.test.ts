import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from '~/data/api-client'
import type { Fetch } from '~/data/api-client'
import { createApiCatalogRepository } from '~/data/api-catalog-repository'
import { createApiQuoteRepository } from '~/data/api-quote-repository'
import type { Quote } from '#shared/quotes/types'
import { sampleCatalog } from '../../support/sample-catalog'
import { quoteInput } from '../quotes/fixtures'

// HTTP repositories with a fake fetch: request shape (method, path, token, body) and the mapping of
// every reply to a repository result. Fictitious data only.

const TOKEN = 'header.payload.signature'

function fakeServer(replies: Array<{ status: number, body?: unknown, raw?: string } | Error>) {
  const calls: Array<{ url: string, method: string, headers: Record<string, string>, body?: unknown }> = []
  const fetch: Fetch = vi.fn(async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body === undefined ? undefined : JSON.parse(init.body) })
    const reply = replies.shift()
    if (!reply) throw new Error('no reply scripted')
    if (reply instanceof Error) throw reply
    return { status: reply.status, text: async () => reply.raw ?? (reply.body === undefined ? '' : JSON.stringify(reply.body)) }
  })
  return { fetch, calls }
}

function repositories(replies: Parameters<typeof fakeServer>[0], token: string | null = TOKEN) {
  const server = fakeServer(replies)
  const client = createApiClient({ fetch: server.fetch, idToken: async () => token ?? undefined })
  return { ...server, catalog: createApiCatalogRepository(client), quotes: createApiQuoteRepository(client) }
}

const catalog = sampleCatalog()
const item = catalog.items[0]!
const model = catalog.models[0]!
const itemInput = { name: item.name, pricingUnit: item.pricingUnit, priceCents: item.priceCents }
const modelInput = { name: model.name, items: model.items }

function savedQuote(overrides: Partial<Quote> = {}): Quote {
  // Janela Padrão, 2 × 1,00 × 1,20 m = R$ 586,00 (see fixtures).
  return { id: 'q1', number: 1, createdAt: '2026-12-15T12:00:00.000Z', ...quoteInput(), totalCents: 58600, revision: 1, ...overrides }
}

describe('requests', () => {
  it('sends the ID token and JSON', async () => {
    const { calls, catalog: repo } = repositories([{ status: 201, body: item }])
    await repo.saveItem(itemInput)
    expect(calls[0]).toEqual({
      url: '/api/catalog/items',
      method: 'POST',
      headers: { 'authorization': `Bearer ${TOKEN}`, 'accept': 'application/json', 'content-type': 'application/json' },
      body: itemInput
    })
  })

  it.each([
    ['saveItem update', (r: ReturnType<typeof repositories>) => r.catalog.saveItem(itemInput, { id: 'a/b', revision: 3 }), 'PUT', '/api/catalog/items/a%2Fb', { ...itemInput, revision: 3 }],
    ['deleteItem', (r: ReturnType<typeof repositories>) => r.catalog.deleteItem({ id: 'i1', revision: 2 }), 'DELETE', '/api/catalog/items/i1?revision=2', undefined],
    ['saveModel create', (r: ReturnType<typeof repositories>) => r.catalog.saveModel(modelInput), 'POST', '/api/catalog/models', modelInput],
    ['saveModel update', (r: ReturnType<typeof repositories>) => r.catalog.saveModel(modelInput, { id: 'm1', revision: 1 }), 'PUT', '/api/catalog/models/m1', { ...modelInput, revision: 1 }],
    ['deleteModel', (r: ReturnType<typeof repositories>) => r.catalog.deleteModel({ id: 'm1', revision: 4 }), 'DELETE', '/api/catalog/models/m1?revision=4', undefined],
    ['saveQuote create', (r: ReturnType<typeof repositories>) => r.quotes.saveQuote(quoteInput()), 'POST', '/api/quotes', quoteInput()],
    ['saveQuote update', (r: ReturnType<typeof repositories>) => r.quotes.saveQuote(quoteInput(), { id: 'q1', revision: 5 }), 'PUT', '/api/quotes/q1', { ...quoteInput(), revision: 5 }]
  ] as const)('%s → %s %s', async (_name, run, method, url, body) => {
    const r = repositories([{ status: 500, body: { reason: 'saveFailed' } }])
    await run(r)
    expect(r.calls[0]).toMatchObject({ method, url })
    expect(r.calls[0]!.body).toEqual(body)
  })

  it('makes no request while signed out and reports it', async () => {
    const r = repositories([], null)
    expect(await r.catalog.saveItem(itemInput)).toEqual({ ok: false, reason: 'unauthenticated' })
    expect((await r.catalog.load()).status).toBe('unauthenticated')
    expect(r.calls).toEqual([])
  })
})

describe('catalog load', () => {
  it('returns the validated catalog', async () => {
    const { catalog: repo } = repositories([{ status: 200, body: catalog }])
    expect(await repo.load()).toEqual({ status: 'ok', catalog })
  })

  it('reports an empty catalog', async () => {
    const { catalog: repo } = repositories([{ status: 200, body: { items: [], models: [] } }])
    expect(await repo.load()).toEqual({ status: 'empty', catalog: { items: [], models: [] } })
  })

  it('reports no connection when the request never got a reply', async () => {
    const { catalog: repo } = repositories([new TypeError('Failed to fetch')])
    expect(await repo.load()).toEqual({ status: 'loadFailed', catalog: { items: [], models: [] } })
  })

  it.each([
    ['a server error', { status: 500, body: { reason: 'saveFailed' } }],
    ['a server that is not configured', { status: 500, body: { reason: 'notConfigured' } }],
    ['a body that is not JSON', { status: 200, raw: '<html>' }],
    ['an invalid catalog', { status: 200, body: { items: [{ id: 'x' }], models: [] } }]
  ])('reports a server error on %s', async (_case, reply) => {
    const { catalog: repo } = repositories([reply])
    expect(await repo.load()).toEqual({ status: 'serverError', catalog: { items: [], models: [] } })
  })
})

it('reports an expired sign-in on load', async () => {
  const r = repositories([{ status: 401, body: { reason: 'unauthenticated' } }, { status: 401, body: { reason: 'unauthenticated' } }])
  expect(await r.catalog.load()).toEqual({ status: 'unauthenticated', catalog: { items: [], models: [] } })
  expect(await r.quotes.load()).toEqual({ status: 'unauthenticated', quotes: [] })
})

describe('catalog changes', () => {
  it('returns the saved item and model', async () => {
    const r = repositories([{ status: 201, body: item }, { status: 200, body: { ...model, revision: 2 } }])
    expect(await r.catalog.saveItem(itemInput)).toEqual({ ok: true, value: item })
    expect(await r.catalog.saveModel(modelInput, { id: model.id, revision: 1 })).toEqual({ ok: true, value: { ...model, revision: 2 } })
  })

  it('accepts 204 on delete', async () => {
    const r = repositories([{ status: 204 }])
    expect(await r.catalog.deleteItem({ id: 'i1', revision: 1 })).toEqual({ ok: true, value: undefined })
  })

  it.each([
    [{ status: 400, body: { reason: 'invalid', errors: { name: 'Já existe um item com esse nome.', extra: 3 } } }, { ok: false, reason: 'invalid', errors: { name: 'Já existe um item com esse nome.' } }],
    [{ status: 409, body: { reason: 'conflict' } }, { ok: false, reason: 'conflict' }],
    [{ status: 404, body: { reason: 'notFound' } }, { ok: false, reason: 'notFound' }],
    [{ status: 409, body: { reason: 'inUse', models: ['Janela Padrão'] } }, { ok: false, reason: 'inUse', models: ['Janela Padrão'] }],
    [{ status: 409, body: { reason: 'unitLocked', models: ['Janela Padrão'] } }, { ok: false, reason: 'unitLocked', models: ['Janela Padrão'] }],
    [{ status: 401, body: { reason: 'unauthenticated' } }, { ok: false, reason: 'unauthenticated' }],
    [{ status: 401, raw: '' }, { ok: false, reason: 'unauthenticated' }],
    [{ status: 400, body: { reason: 'badRequest' } }, { ok: false, reason: 'saveFailed' }],
    [{ status: 500, body: { reason: 'notConfigured' } }, { ok: false, reason: 'saveFailed' }],
    [{ status: 405, body: { reason: 'methodNotAllowed' } }, { ok: false, reason: 'saveFailed' }],
    [{ status: 502, raw: 'Bad Gateway' }, { ok: false, reason: 'saveFailed' }],
    [{ status: 409, body: { reason: 'inUse', models: 'Janela' } }, { ok: false, reason: 'saveFailed' }],
    [{ status: 400, body: { reason: 'conflict' } }, { ok: false, reason: 'saveFailed' }],
    [{ status: 201, body: { id: 'x' } }, { ok: false, reason: 'saveFailed' }],
    [new TypeError('Failed to fetch'), { ok: false, reason: 'saveFailed' }]
  ])('maps %o', async (reply, expected) => {
    const r = repositories([reply])
    expect(await r.catalog.saveItem(itemInput)).toEqual(expected)
  })

  it('treats a token refresh failure as a failed save', async () => {
    const server = fakeServer([])
    const repo = createApiCatalogRepository(createApiClient({ fetch: server.fetch, idToken: () => Promise.reject(new Error('auth/network-request-failed')) }))
    expect(await repo.deleteModel({ id: 'm1', revision: 1 })).toEqual({ ok: false, reason: 'saveFailed' })
  })
})

describe('quotes', () => {
  it('loads validated quotes', async () => {
    const r = repositories([{ status: 200, body: { quotes: [savedQuote()] } }, { status: 200, body: { quotes: [] } }])
    expect(await r.quotes.load()).toEqual({ status: 'ok', quotes: [savedQuote()] })
    expect(await r.quotes.load()).toEqual({ status: 'empty', quotes: [] })
  })

  it('fails to load a quote whose total does not match its lines', async () => {
    const r = repositories([{ status: 200, body: { quotes: [savedQuote({ totalCents: 1 })] } }])
    expect(await r.quotes.load()).toEqual({ status: 'serverError', quotes: [] })
  })

  it('returns the saved quote', async () => {
    const r = repositories([{ status: 201, body: savedQuote() }])
    expect(await r.quotes.saveQuote(quoteInput())).toEqual({ ok: true, value: savedQuote() })
  })

  it.each([
    [{ status: 400, body: { reason: 'invalid', errors: { phone: 'Informe um telefone válido.' } } }, { ok: false, reason: 'invalid', errors: { phone: 'Informe um telefone válido.' } }],
    [{ status: 409, body: { reason: 'conflict' } }, { ok: false, reason: 'conflict' }],
    [{ status: 404, body: { reason: 'notFound' } }, { ok: false, reason: 'notFound' }],
    [{ status: 401, body: { reason: 'unauthenticated' } }, { ok: false, reason: 'unauthenticated' }],
    [{ status: 409, body: { reason: 'inUse', models: [] } }, { ok: false, reason: 'saveFailed' }],
    [{ status: 201, body: savedQuote({ totalCents: 1 }) }, { ok: false, reason: 'saveFailed' }]
  ])('maps %o', async (reply, expected) => {
    const r = repositories([reply])
    expect(await r.quotes.saveQuote(quoteInput(), { id: 'q1', revision: 1 })).toEqual(expected)
  })

  it('accepts the update only with 200', async () => {
    const r = repositories([{ status: 201, body: savedQuote() }])
    expect(await r.quotes.saveQuote(quoteInput(), { id: 'q1', revision: 1 })).toEqual({ ok: false, reason: 'saveFailed' })
  })
})

describe('no store (ADR 0007)', () => {
  const noStore = { status: 403, body: { reason: 'noStore' } }

  it('loads report noStore', async () => {
    expect((await repositories([noStore]).catalog.load()).status).toBe('noStore')
    expect((await repositories([noStore]).quotes.load()).status).toBe('noStore')
  })

  it('changes fail with noStore', async () => {
    expect(await repositories([noStore]).catalog.saveItem(itemInput)).toEqual({ ok: false, reason: 'noStore' })
    expect(await repositories([noStore]).quotes.saveQuote(quoteInput())).toEqual({ ok: false, reason: 'noStore' })
  })

  it('passes a role refusal on as forbidden (ADR 0008), and treats any other 403 as a server error', async () => {
    const forbidden = { status: 403, body: { reason: 'forbidden' } }
    expect((await repositories([forbidden]).catalog.load()).status).toBe('serverError')
    expect(await repositories([forbidden]).catalog.saveItem(itemInput)).toEqual({ ok: false, reason: 'forbidden' })
    expect(await repositories([forbidden]).quotes.saveQuote(quoteInput())).toEqual({ ok: false, reason: 'forbidden' })
    expect(await repositories([{ status: 403, body: { reason: 'other' } }]).catalog.saveItem(itemInput)).toEqual({ ok: false, reason: 'saveFailed' })
  })
})
