import { describe, expect, it } from 'vitest'
import {
  parseAdminEmail,
  parseEmailKeyParam,
  parseMemberInput,
  parseRoleChange,
  parseStoreRequest,
  parseStoreStatusChange
} from '../../../server/access/request'

describe('access request bodies', () => {
  it('reads a store request', () => {
    expect(parseStoreRequest({ storeName: 'Loja' })).toEqual({ ok: true, value: 'Loja' })
    expect(parseStoreRequest({ storeName: 1 })).toEqual({ ok: false })
    expect(parseStoreRequest({ storeName: 'Loja', storeId: 'x' })).toEqual({ ok: false })
    expect(parseStoreRequest({ storeName: 'a'.repeat(1001) })).toEqual({ ok: false })
  })

  it('reads a new member', () => {
    expect(parseMemberInput({ email: 'a@example.com', role: 'employee' })).toEqual({ ok: true, value: { email: 'a@example.com', role: 'employee' } })
    expect(parseMemberInput({ email: 'a@example.com' })).toEqual({ ok: false })
    expect(parseMemberInput({ email: 'a@example.com', role: 'admin', storeId: 'outra' })).toEqual({ ok: false })
  })

  it('reads a role change', () => {
    expect(parseRoleChange({ role: 'admin', revision: 2 })).toEqual({ ok: true, value: { role: 'admin', revision: 2 } })
    expect(parseRoleChange({ role: 'owner', revision: 2 })).toEqual({ ok: false })
    expect(parseRoleChange({ role: 'admin', revision: 0 })).toEqual({ ok: false })
  })

  it('reads a store status change', () => {
    expect(parseStoreStatusChange({ status: 'suspended', revision: 1 })).toEqual({ ok: true, value: { status: 'suspended', revision: 1 } })
    expect(parseStoreStatusChange({ status: 'deleted', revision: 1 })).toEqual({ ok: false })
    expect(parseStoreStatusChange({ status: 'active' })).toEqual({ ok: false })
  })

  it('reads a recovery admin email', () => {
    expect(parseAdminEmail({ email: 'a@example.com' })).toEqual({ ok: true, value: 'a@example.com' })
    expect(parseAdminEmail({ email: ['a@example.com'] })).toEqual({ ok: false })
  })
})

describe('parseEmailKeyParam', () => {
  it('reads an encoded, already normalised email', () => {
    expect(parseEmailKeyParam('ana%40example.com')).toEqual({ ok: true, value: 'ana@example.com' })
    expect(parseEmailKeyParam('ana@example.com')).toEqual({ ok: true, value: 'ana@example.com' })
  })

  it('refuses anything else', () => {
    expect(parseEmailKeyParam('Ana%40example.com')).toEqual({ ok: false })
    expect(parseEmailKeyParam('%E0%A4%A')).toEqual({ ok: false })
    expect(parseEmailKeyParam('..')).toEqual({ ok: false })
    expect(parseEmailKeyParam(undefined)).toEqual({ ok: false })
  })
})
