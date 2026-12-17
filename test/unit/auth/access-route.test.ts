import { describe, expect, it } from 'vitest'
import { homeFor, leavesStoreData, routeFor } from '~/utils/access-route'
import type { Me } from '#shared/access/types'

const base = { email: 'pessoa@example.com', name: 'Pessoa' }
const platform: Me = { ...base, kind: 'platformAdmin' }
const admin: Me = { ...base, kind: 'member', store: { name: 'Loja', role: 'admin', status: 'active' } }
const employee: Me = { ...base, kind: 'member', store: { name: 'Loja', role: 'employee', status: 'active' } }
const suspended: Me = { ...base, kind: 'member', store: { name: 'Loja', role: 'admin', status: 'suspended' } }
const nobody: Me = { ...base, kind: 'none' }
const pending: Me = { ...base, kind: 'none', request: { storeName: 'Loja', status: 'pending' } }
const rejected: Me = { ...base, kind: 'none', request: { storeName: 'Loja', status: 'rejected' } }

describe('homeFor', () => {
  it.each([
    ['platform admin', platform, '/lojas'],
    ['store admin', admin, '/orcamentos'],
    ['employee', employee, '/orcamentos'],
    ['suspended store', suspended, '/acesso'],
    ['no store', nobody, '/cadastro-loja'],
    ['pending request', pending, '/acesso'],
    ['rejected request', rejected, '/acesso']
  ] as const)('sends the %s to %s', (_case, me, path) => {
    expect(homeFor(me)).toBe(path)
  })
})

describe('routeFor', () => {
  it('keeps people on pages their situation allows', () => {
    for (const path of ['/orcamentos', '/cadastros', '/equipe', '/loja']) expect(routeFor(admin, path)).toBeUndefined()
    for (const path of ['/orcamentos', '/cadastros']) expect(routeFor(employee, path)).toBeUndefined()
    expect(routeFor(platform, '/lojas')).toBeUndefined()
    expect(routeFor(nobody, '/cadastro-loja')).toBeUndefined()
    expect(routeFor(pending, '/acesso')).toBeUndefined()
    expect(routeFor(rejected, '/acesso')).toBeUndefined()
    expect(routeFor(rejected, '/cadastro-loja')).toBeUndefined()
    expect(routeFor(suspended, '/acesso')).toBeUndefined()
  })

  it('sends everyone else home', () => {
    expect(routeFor(employee, '/equipe')).toBe('/orcamentos')
    // Dados da loja: store admins only.
    expect(routeFor(employee, '/loja')).toBe('/orcamentos')
    expect(routeFor(admin, '/lojas')).toBe('/orcamentos')
    expect(routeFor(platform, '/orcamentos')).toBe('/lojas')
    expect(routeFor(platform, '/equipe')).toBe('/lojas')
    expect(routeFor(platform, '/loja')).toBe('/lojas')
    expect(routeFor(nobody, '/orcamentos')).toBe('/cadastro-loja')
    expect(routeFor(pending, '/cadastro-loja')).toBe('/acesso')
    expect(routeFor(suspended, '/orcamentos')).toBe('/acesso')
    expect(routeFor(admin, '/cadastro-loja')).toBe('/orcamentos')
    expect(routeFor(admin, '/acesso')).toBe('/orcamentos')
  })

  it('ignores case and a trailing slash', () => {
    expect(routeFor(employee, '/EQUIPE/')).toBe('/orcamentos')
    expect(routeFor(admin, '/Equipe/')).toBeUndefined()
  })

  it('without an answer from the server, allows only the access page', () => {
    expect(routeFor(null, '/acesso')).toBeUndefined()
    expect(routeFor(null, '/orcamentos')).toBe('/acesso')
  })
})

describe('leavesStoreData', () => {
  it('is true when someone on a store page no longer has an active store', () => {
    for (const me of [suspended, nobody, pending, rejected, platform, null]) {
      for (const path of ['/orcamentos', '/cadastros', '/equipe', '/loja', '/Orcamentos/']) expect(leavesStoreData(me, path)).toBe(true)
    }
  })

  it('is false while the store stays active, whatever the role', () => {
    for (const me of [admin, employee]) {
      for (const path of ['/orcamentos', '/cadastros', '/equipe']) expect(leavesStoreData(me, path)).toBe(false)
    }
  })

  it('is false away from store pages', () => {
    for (const path of ['/acesso', '/lojas', '/cadastro-loja', '/login']) expect(leavesStoreData(suspended, path)).toBe(false)
  })
})
