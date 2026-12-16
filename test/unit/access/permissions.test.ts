import { describe, expect, it } from 'vitest'
import { canEditCatalog, canEditQuote, creatorLabel } from '#shared/access/permissions'
import type { Me, Role } from '#shared/access/types'

// Fictitious people only.
const member = (role: Role, email = 'bia@example.com'): Me =>
  ({ email, name: 'Bia', kind: 'member', store: { name: 'Loja', role, status: 'active' } })

describe('canEditCatalog', () => {
  it('is true only for store admins', () => {
    expect(canEditCatalog(member('admin'))).toBe(true)
    expect(canEditCatalog(member('employee'))).toBe(false)
    expect(canEditCatalog({ email: 'p@example.com', name: '', kind: 'platformAdmin' })).toBe(false)
    expect(canEditCatalog(null)).toBe(false)
  })
})

describe('canEditQuote', () => {
  const bias = { createdBy: { email: 'bia@example.com', name: 'Bia' } }
  const caios = { createdBy: { email: 'caio@example.com' } }

  it('lets admins edit any quote, including ones without a creator', () => {
    expect(canEditQuote(member('admin'), caios)).toBe(true)
    expect(canEditQuote(member('admin'), {})).toBe(true)
  })

  it('lets employees edit only their own quotes, ignoring email case', () => {
    expect(canEditQuote(member('employee', 'Bia@Example.com'), bias)).toBe(true)
    expect(canEditQuote(member('employee'), caios)).toBe(false)
    expect(canEditQuote(member('employee'), {})).toBe(false)
    expect(canEditQuote(null, bias)).toBe(false)
  })
})

describe('creatorLabel', () => {
  it('shows the name, else the email, else a dash', () => {
    expect(creatorLabel({ createdBy: { email: 'bia@example.com', name: 'Bia' } })).toBe('Bia')
    expect(creatorLabel({ createdBy: { email: 'bia@example.com' } })).toBe('bia@example.com')
    expect(creatorLabel({})).toBe('—')
  })
})
