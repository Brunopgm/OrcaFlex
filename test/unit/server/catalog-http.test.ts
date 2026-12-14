import { describe, expect, it } from 'vitest'
import { failure, toResponse } from '../../../server/catalog/http'

describe('toResponse', () => {
  it('returns the value with the success status', () => {
    expect(toResponse({ ok: true, value: { id: 'a' } })).toEqual({ status: 200, body: { id: 'a' } })
    expect(toResponse({ ok: true, value: { id: 'a' } }, 201)).toEqual({ status: 201, body: { id: 'a' } })
  })

  it('sends no body on 204', () => {
    expect(toResponse({ ok: true, value: undefined }, 204)).toEqual({ status: 204, body: null })
  })

  it.each([
    [{ ok: false, reason: 'invalid', errors: { name: 'Informe o nome do item.' } }, 400, { reason: 'invalid', errors: { name: 'Informe o nome do item.' } }],
    [{ ok: false, reason: 'notFound' }, 404, { reason: 'notFound' }],
    [{ ok: false, reason: 'conflict' }, 409, { reason: 'conflict' }],
    [{ ok: false, reason: 'inUse', models: ['Janela de teste'] }, 409, { reason: 'inUse', models: ['Janela de teste'] }],
    [{ ok: false, reason: 'unitLocked', models: ['Janela de teste'] }, 409, { reason: 'unitLocked', models: ['Janela de teste'] }],
    [{ ok: false, reason: 'saveFailed' }, 500, { reason: 'saveFailed' }],
    [{ ok: false, reason: 'savingDisabled' }, 500, { reason: 'savingDisabled' }]
  ] as const)('maps %o to %i', (result, status, body) => {
    expect(toResponse(result as never)).toEqual({ status, body })
  })
})

describe('failure', () => {
  it('maps server-only reasons', () => {
    expect(failure('badRequest')).toEqual({ status: 400, body: { reason: 'badRequest' } })
    expect(failure('notConfigured')).toEqual({ status: 500, body: { reason: 'notConfigured' } })
  })
})

describe('methodNotAllowed reason', () => {
  it('maps to 405', () => {
    expect(failure('methodNotAllowed')).toEqual({ status: 405, body: { reason: 'methodNotAllowed' } })
  })
})
