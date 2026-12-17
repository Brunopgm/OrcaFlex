import { describe, expect, it } from 'vitest'
import { createApiHistoryRepository } from '~/data/api-history-repository'
import type { ApiClient, ApiReply } from '~/data/api-client'

// `HistoryRepository` over `/api/history` (ADR 0008). Fictitious people only.

function repository(reply: ApiReply | null) {
  const calls: string[] = []
  const client: ApiClient = { request: async (method, path) => { calls.push(`${method} ${path}`); return reply } }
  return { history: createApiHistoryRepository(client), calls }
}

const entry = {
  id: 'h1',
  entity: 'quote',
  entityId: 'q1',
  label: 'Orçamento 1',
  action: 'created',
  at: '2026-12-16T10:00:00.000Z',
  by: { name: 'Bia', role: 'employee' },
  changes: [{ kind: 'field', field: 'totalCents', from: null, to: 100 }]
}

describe('createApiHistoryRepository', () => {
  it('asks for one record and returns its entries', async () => {
    const { history, calls } = repository({ status: 200, body: { entries: [entry] } })
    expect(await history.load('quote', 'q 1')).toEqual({ status: 'ok', entries: [entry] })
    expect(calls).toEqual(['GET /api/history?entity=quote&id=q+1'])
  })

  it('reports an empty history', async () => {
    expect(await repository({ status: 200, body: { entries: [] } }).history.load('item', 'i1')).toEqual({ status: 'empty', entries: [] })
  })

  it.each([
    ['an unexpected reply', { status: 200, body: { entries: [{ ...entry, action: 'hacked' }] } }, 'serverError'],
    ['a server error', { status: 500, body: { reason: 'saveFailed' } }, 'serverError'],
    ['no store', { status: 403, body: { reason: 'noStore' } }, 'noStore'],
    ['an expired sign-in', { status: 401, body: { reason: 'unauthenticated' } }, 'unauthenticated'],
    ['no connection', null, 'loadFailed']
  ] as const)('maps %s', async (_label, reply, status) => {
    expect(await repository(reply).history.load('model', 'm1')).toEqual({ status, entries: [] })
  })
})
