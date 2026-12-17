import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { resolveAccess } from '../../server/access/resolve'
import { MEMBERS, STORES } from '../../server/access/collections'

// Runs only inside `npm run test:emulator`. Fictitious people only.

let db: Firestore
const PLATFORM = 'plataforma.teste@example.com'
const person = (email: string, name?: string) => ({ uid: `uid-${email}`, email, ...(name ? { name } : {}) })

async function clear() {
  for (const name of [MEMBERS, STORES]) await db.recursiveDelete(db.collection(name))
}

async function store(id: string, status = 'active') {
  await db.collection(STORES).doc(id).set({ name: `Loja ${id}`, nameKey: `k_loja-${id}`, status, createdAt: '2026-12-16T10:00:00.000Z', revision: 1 })
}

async function member(email: string, storeId: string, role = 'employee') {
  await db.collection(MEMBERS).doc(email).set({ email, storeId, role, addedAt: '2026-12-16T10:00:00.000Z', addedBy: 'admin', revision: 1 })
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with `npm run test:emulator`.')
  db = getFirestoreFor('demo-orcaflex')
})

beforeEach(clear)

afterAll(async () => {
  await clear()
  await resetFirestoreForTests()
})

describe('resolveAccess', () => {
  it('recognises the platform admin by the configured email, any case', async () => {
    expect(await resolveAccess(db, person('Plataforma.Teste@Example.com'), PLATFORM)).toEqual({ kind: 'platformAdmin' })
  })

  it('gives a member their store and role', async () => {
    await store('a')
    await member('ana@example.com', 'a', 'admin')
    expect(await resolveAccess(db, person('ANA@example.com'), PLATFORM))
      .toEqual({ kind: 'member', storeId: 'a', role: 'admin', storeStatus: 'active' })
  })

  it('reports a suspended store', async () => {
    await store('a', 'suspended')
    await member('ana@example.com', 'a')
    expect(await resolveAccess(db, person('ana@example.com'), PLATFORM))
      .toEqual({ kind: 'member', storeId: 'a', role: 'employee', storeStatus: 'suspended' })
  })

  it('gives nobody to an unknown email', async () => {
    expect(await resolveAccess(db, person('desconhecido@example.com'), PLATFORM)).toEqual({ kind: 'none' })
  })

  it('gives nobody when the member record or its store is broken, without logging the email', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await member('ana@example.com', 'sumiu')
    expect(await resolveAccess(db, person('ana@example.com'), PLATFORM)).toEqual({ kind: 'none' })
    await store('a')
    await member('bia@example.com', 'a', 'dono')
    expect(await resolveAccess(db, person('bia@example.com'), PLATFORM)).toEqual({ kind: 'none' })
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/ana@|bia@/)
    log.mockRestore()
  })

  it('records the uid and Google name on first sign-in', async () => {
    await store('a')
    await member('ana@example.com', 'a')
    await resolveAccess(db, person('ana@example.com', 'Ana Teste'), PLATFORM)
    const stored = (await db.collection(MEMBERS).doc('ana@example.com').get()).data()
    expect(stored).toMatchObject({ uid: 'uid-ana@example.com', name: 'Ana Teste', revision: 1 })
  })
})
