import { describe, expect, it } from 'vitest'
import { platformAdminOnly, storeAdminOnly, storeMemberOnly, type Access } from '../../../server/access/guards'
import { failure, toResponse } from '../../../server/http'

const member = (role: 'admin' | 'employee', storeStatus: 'active' | 'suspended' = 'active'): Access =>
  ({ kind: 'member', storeId: 'loja-1', role, storeStatus })
// Fictitious person.
const user = { email: ' Ana.Teste@Example.com ', name: 'Ana Teste' }
const scope = (role: 'admin' | 'employee') => ({ storeId: 'loja-1', role, actor: { email: 'ana.teste@example.com', name: 'Ana Teste', role } })

describe('storeMemberOnly', () => {
  it('gives an active store\'s member their store', () => {
    expect(storeMemberOnly(member('employee'), user)).toEqual({ ok: true, value: scope('employee') })
    expect(storeMemberOnly(member('admin'), user)).toEqual({ ok: true, value: scope('admin') })
  })

  it('leaves the name out when the account has none', () => {
    const result = storeMemberOnly(member('admin'), { email: 'ana@example.com' })
    expect(result).toEqual({ ok: true, value: { storeId: 'loja-1', role: 'admin', actor: { email: 'ana@example.com', role: 'admin' } } })
  })

  it('refuses a request without a signed-in email', () => {
    expect(storeMemberOnly(member('admin'), undefined)).toEqual({ ok: false, reason: 'noStore' })
  })

  it.each([
    ['nobody resolved', undefined],
    ['no store', { kind: 'none' } as Access],
    ['the platform admin', { kind: 'platformAdmin' } as Access],
    ['a suspended store', member('admin', 'suspended')]
  ])('refuses %s with noStore', (_case, access) => {
    expect(storeMemberOnly(access, user)).toEqual({ ok: false, reason: 'noStore' })
  })
})

describe('storeAdminOnly', () => {
  it('lets a store admin in', () => {
    expect(storeAdminOnly(member('admin'), user)).toEqual({ ok: true, value: scope('admin') })
  })

  it('refuses an employee with forbidden', () => {
    expect(storeAdminOnly(member('employee'), user)).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('refuses people without an active store with noStore', () => {
    expect(storeAdminOnly({ kind: 'none' }, user)).toEqual({ ok: false, reason: 'noStore' })
    expect(storeAdminOnly(member('admin', 'suspended'), user)).toEqual({ ok: false, reason: 'noStore' })
  })
})

describe('platformAdminOnly', () => {
  it('lets only the platform admin in', () => {
    expect(platformAdminOnly({ kind: 'platformAdmin' })).toEqual({ ok: true, value: undefined })
    expect(platformAdminOnly(member('admin'))).toEqual({ ok: false, reason: 'forbidden' })
    expect(platformAdminOnly({ kind: 'none' })).toEqual({ ok: false, reason: 'forbidden' })
    expect(platformAdminOnly(undefined)).toEqual({ ok: false, reason: 'forbidden' })
  })
})

describe('access HTTP statuses', () => {
  it.each([
    ['noStore', 403],
    ['forbidden', 403],
    ['lastAdmin', 409],
    ['unavailable', 409],
    ['nameTaken', 409]
  ])('maps %s to %i', (reason, status) => {
    expect(toResponse({ ok: false, reason })).toEqual({ status, body: { reason } })
  })

  it('maps a missing platform admin setting to notConfigured', () => {
    expect(failure('notConfigured').status).toBe(500)
  })
})
