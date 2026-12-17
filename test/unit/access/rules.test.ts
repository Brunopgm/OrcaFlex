import { describe, expect, it } from 'vitest'
import { emailKey, isSameEmail } from '#shared/access/email'
import { memberInputErrors, storeNameErrors, storeNameKey } from '#shared/access/validation'
import { memberChangeFailure } from '#shared/access/rules'
import type { Member } from '#shared/access/types'

describe('emailKey', () => {
  it('trims and lower-cases', () => {
    expect(emailKey('  Pessoa.Teste@Example.COM ')).toBe('pessoa.teste@example.com')
  })

  it('refuses text that is not an email', () => {
    expect(emailKey('')).toBeNull()
    expect(emailKey('pessoa')).toBeNull()
    expect(emailKey('pessoa@exemplo')).toBeNull()
    expect(emailKey('pes soa@example.com')).toBeNull()
  })

  it('refuses characters a Firestore document ID cannot hold, and very long emails', () => {
    expect(emailKey('a/b@example.com')).toBeNull()
    expect(emailKey(`${'a'.repeat(250)}@example.com`)).toBeNull()
  })

  it('refuses non-strings', () => {
    expect(emailKey(undefined)).toBeNull()
    expect(emailKey(42)).toBeNull()
  })

  it('compares emails ignoring case and spaces', () => {
    expect(isSameEmail(' A@Example.com', 'a@example.com')).toBe(true)
    expect(isSameEmail('a@example.com', 'b@example.com')).toBe(false)
    expect(isSameEmail('', '')).toBe(false)
  })
})

describe('storeNameErrors', () => {
  it('requires a name', () => {
    expect(storeNameErrors('   ')).toEqual({ name: 'Informe o nome da loja.' })
  })

  it('limits the length to 80 characters', () => {
    expect(storeNameErrors('a'.repeat(80))).toEqual({})
    expect(storeNameErrors('a'.repeat(81)).name).toMatch('80')
  })

  it('keys names ignoring case, accents and spaces', () => {
    expect(storeNameKey('  Vidraçaria São João ')).toBe(storeNameKey('vidracaria sao joao'))
  })

  it('makes keys that are valid Firestore document IDs', () => {
    expect(storeNameKey('Vidros / Box')).not.toContain('/')
    expect(storeNameKey('..')).not.toBe('..')
    expect(storeNameKey('__x__')).not.toMatch(/^__.*__$/)
  })
})

describe('memberInputErrors', () => {
  it('accepts an email and a role', () => {
    expect(memberInputErrors({ email: 'pessoa@example.com', role: 'employee' })).toEqual({})
  })

  it('refuses a bad email or role', () => {
    expect(memberInputErrors({ email: 'x', role: 'admin' })).toEqual({ email: 'Informe um e-mail válido.' })
    expect(memberInputErrors({ email: 'a@example.com', role: 'owner' as never })).toEqual({ role: 'Escolha a função.' })
  })
})

describe('memberChangeFailure', () => {
  const member = (email: string, role: Member['role']): Member => ({ email, role, addedAt: '2026-12-16T00:00:00.000Z', revision: 1 })
  const team = [member('ana@example.com', 'admin'), member('bia@example.com', 'employee')]

  it('blocks removing or demoting the last admin', () => {
    expect(memberChangeFailure(team, 'ana@example.com', null)).toBe('lastAdmin')
    expect(memberChangeFailure(team, 'ana@example.com', 'employee')).toBe('lastAdmin')
  })

  it('allows it when another admin remains', () => {
    const two = [...team, member('caio@example.com', 'admin')]
    expect(memberChangeFailure(two, 'ana@example.com', null)).toBeUndefined()
    expect(memberChangeFailure(two, 'ana@example.com', 'employee')).toBeUndefined()
  })

  it('allows changes to employees and keeping an admin an admin', () => {
    expect(memberChangeFailure(team, 'bia@example.com', null)).toBeUndefined()
    expect(memberChangeFailure(team, 'bia@example.com', 'admin')).toBeUndefined()
    expect(memberChangeFailure(team, 'ana@example.com', 'admin')).toBeUndefined()
  })
})
