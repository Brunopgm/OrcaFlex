import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { storeCollection } from '../../server/access/collections'
import {
  deleteItem,
  deleteModel,
  ITEMS,
  loadCatalog,
  MODELS,
  saveItem,
  saveModel
} from '../../server/catalog/firestore-catalog'
import type { Item, ItemInput, Model } from '#shared/catalog/types'
import { HISTORY } from '../../server/history/firestore-history'
import { storeAccess } from './helpers/actors'

// Runs only inside `npm run test:emulator`. Fictitious catalog data only.

let db: Firestore

const glass: ItemInput = { name: 'Vidro temperado 8 mm', pricingUnit: 'perSquareMeter', priceCents: 18000 }
const roller: ItemInput = { name: 'Roldana', pricingUnit: 'perUnit', priceCents: 450 }

// Every catalog belongs to a store (ADR 0007); these tests use one.
const STORE = 'loja-teste'
const ADMIN = storeAccess(STORE, 'admin', 'admin.teste@example.com', 'Admin Teste')

async function clear() {
  await db.recursiveDelete(db.collection('stores'))
}

async function created<T>(promise: Promise<{ ok: true, value: T } | { ok: false }>): Promise<T> {
  const result = await promise
  if (!result.ok) throw new Error(`expected success, got ${JSON.stringify(result)}`)
  return result.value
}

async function modelWith(items: Item[], name = 'Janela de teste'): Promise<Model> {
  return created(saveModel(db, ADMIN, { name, items: items.map(item => ({ itemId: item.id, quantity: item.pricingUnit === 'perUnit' ? 4 : 1 })) }))
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_HOST is not set: run these tests with `npm run test:emulator`.')
  }
  db = getFirestoreFor('demo-orcaflex')
})

beforeEach(clear)

afterAll(async () => {
  await clear()
  await resetFirestoreForTests()
})

describe('load', () => {
  it('reports an empty catalog', async () => {
    expect(await loadCatalog(db, STORE)).toEqual({ status: 'empty', catalog: { items: [], models: [] } })
  })

  it('returns stored items and models', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    const model = await modelWith([item])
    expect(await loadCatalog(db, STORE)).toEqual({ status: 'ok', catalog: { items: [item], models: [model] } })
  })

  it('lists items and models by name, whatever their document ids', async () => {
    for (const name of ['Vidro B', 'água-furtada', 'Vidro A', 'Kit 10', 'Kit 2']) {
      await created(saveItem(db, ADMIN, { name, pricingUnit: 'perUnit', priceCents: 100 }))
    }
    const { catalog } = await loadCatalog(db, STORE)
    expect(catalog.items.map(item => item.name)).toEqual(['água-furtada', 'Kit 2', 'Kit 10', 'Vidro A', 'Vidro B'])
  })

  it('refuses corrupted data', async () => {
    await storeCollection(db, STORE, ITEMS).doc('broken').set({ name: 'Quebrado', pricingUnit: 'perUnit', priceCents: 'x', revision: 1 })
    await expect(loadCatalog(db, STORE)).rejects.toThrow('Stored catalog failed validation.')
  })
})

describe('items', () => {
  it('creates at revision 1 with a trimmed name', async () => {
    const item = await created(saveItem(db, ADMIN, { ...glass, name: '  Vidro temperado 8 mm  ' }))
    expect(item).toMatchObject({ ...glass, revision: 1 })
    expect((await storeCollection(db, STORE, ITEMS).doc(item.id).get()).data()).toEqual({ ...glass, revision: 1 })
  })

  it('updates and increases the revision', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    const updated = await created(saveItem(db, ADMIN, { ...glass, priceCents: 19000 }, { id: item.id, revision: 1 }))
    expect(updated).toEqual({ ...item, priceCents: 19000, revision: 2 })
  })

  it.each([
    ['same name', 'Vidro temperado 8 mm'],
    ['other case and spaces', '  VIDRO TEMPERADO 8 MM '],
    ['other accents', 'Vídro temperado 8 mm']
  ])('refuses a duplicate name (%s)', async (_label, name) => {
    await created(saveItem(db, ADMIN, glass))
    expect(await saveItem(db, ADMIN, { ...glass, name })).toEqual({ ok: false, reason: 'invalid', errors: { name: 'Já existe um item com esse nome' } })
  })

  it('refuses invalid fields with the shared messages', async () => {
    const result = await saveItem(db, ADMIN, { name: '', pricingUnit: 'other' as never, priceCents: -1 })
    expect(result).toMatchObject({ ok: false, reason: 'invalid' })
    expect(Object.keys((result as { errors: object }).errors).sort()).toEqual(['name', 'priceCents', 'pricingUnit'])
  })

  it('refuses a stale save and a missing record', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    await created(saveItem(db, ADMIN, { ...glass, priceCents: 1 }, { id: item.id, revision: 1 }))
    expect(await saveItem(db, ADMIN, glass, { id: item.id, revision: 1 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await saveItem(db, ADMIN, glass, { id: 'missing', revision: 1 })).toEqual({ ok: false, reason: 'notFound' })
  })

  it('locks the pricing unit while a model uses the item', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    await modelWith([item])
    expect(await saveItem(db, ADMIN, { ...glass, pricingUnit: 'perUnit' }, { id: item.id, revision: 1 }))
      .toEqual({ ok: false, reason: 'unitLocked', models: ['Janela de teste'] })
  })

  it('deletes, and refuses stale, missing and in-use deletes', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    const used = await created(saveItem(db, ADMIN, roller))
    await modelWith([used])

    expect(await deleteItem(db, ADMIN, { id: item.id, revision: 2 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await deleteItem(db, ADMIN, { id: used.id, revision: 1 })).toEqual({ ok: false, reason: 'inUse', models: ['Janela de teste'] })
    expect(await deleteItem(db, ADMIN, { id: item.id, revision: 1 })).toEqual({ ok: true, value: undefined })
    expect(await deleteItem(db, ADMIN, { id: item.id, revision: 1 })).toEqual({ ok: false, reason: 'notFound' })
    expect((await storeCollection(db, STORE, ITEMS).doc(item.id).get()).exists).toBe(false)
  })

  it('lets exactly one of two concurrent saves win', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    const target = { id: item.id, revision: 1 }
    const results = await Promise.all([
      saveItem(db, ADMIN, { ...glass, priceCents: 1 }, target),
      saveItem(db, ADMIN, { ...glass, priceCents: 2 }, target)
    ])
    expect(results.filter(result => result.ok)).toHaveLength(1)
    expect(results.filter(result => !result.ok)).toEqual([{ ok: false, reason: 'conflict' }])
  })

  it('fails the write when stored data is corrupted', async () => {
    await storeCollection(db, STORE, ITEMS).doc('broken').set({ name: 'Quebrado', pricingUnit: 'perUnit', priceCents: 'x', revision: 1 })
    expect(await saveItem(db, ADMIN, glass)).toEqual({ ok: false, reason: 'saveFailed' })
  })
})

describe('models', () => {
  it('creates, sets and removes a fixed price', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    const model = await created(saveModel(db, ADMIN, { name: 'Janela de teste', items: [{ itemId: item.id, quantity: 1 }], fixedPriceCents: 50000 }))
    expect(model).toMatchObject({ fixedPriceCents: 50000, revision: 1 })

    const plain = await created(saveModel(db, ADMIN, { name: 'Janela de teste', items: [{ itemId: item.id, quantity: 1 }] }, { id: model.id, revision: 1 }))
    expect(plain).toEqual({ id: model.id, name: 'Janela de teste', items: [{ itemId: item.id, quantity: 1 }], revision: 2 })
    expect((await storeCollection(db, STORE, MODELS).doc(model.id).get()).data()).not.toHaveProperty('fixedPriceCents')
  })

  it('refuses a duplicate name, unknown and repeated items', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    await modelWith([item])
    expect(await saveModel(db, ADMIN, { name: ' janela DE teste ', items: [{ itemId: item.id, quantity: 1 }] }))
      .toEqual({ ok: false, reason: 'invalid', errors: { name: 'Já existe um modelo com esse nome' } })
    expect(await saveModel(db, ADMIN, { name: 'Outra', items: [{ itemId: 'missing', quantity: 1 }] }))
      .toEqual({ ok: false, reason: 'invalid', errors: { items: 'Um dos itens não existe mais no cadastro.' } })
    expect(await saveModel(db, ADMIN, { name: 'Outra', items: [{ itemId: item.id, quantity: 1 }, { itemId: item.id, quantity: 1 }] }))
      .toEqual({ ok: false, reason: 'invalid', errors: { items: 'Cada item só pode aparecer uma vez no modelo.' } })
  })

  it('deletes, and refuses stale and missing deletes', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    const model = await modelWith([item])
    expect(await deleteModel(db, ADMIN, { id: model.id, revision: 2 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await deleteModel(db, ADMIN, { id: model.id, revision: 1 })).toEqual({ ok: true, value: undefined })
    expect(await deleteModel(db, ADMIN, { id: model.id, revision: 1 })).toEqual({ ok: false, reason: 'notFound' })
    // With the model gone, the item can be deleted.
    expect(await deleteItem(db, ADMIN, { id: item.id, revision: 1 })).toEqual({ ok: true, value: undefined })
  })
})

describe('history (ADR 0008)', () => {
  const entries = async () => (await storeCollection(db, STORE, HISTORY).get()).docs.map(doc => doc.data())

  it('records item and model creates, edits and deletes with who did them', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    await created(saveItem(db, ADMIN, { ...glass, priceCents: 19000 }, { id: item.id, revision: 1 }))
    const model = await modelWith([item])
    await deleteModel(db, ADMIN, { id: model.id, revision: 1 })
    await deleteItem(db, ADMIN, { id: item.id, revision: 2 })

    const stored = await entries()
    // Writes a millisecond apart could share `at`, so compare without relying on their order.
    expect(stored.map(entry => `${entry.entity} ${entry.action}`).sort()).toEqual([
      'item created', 'item deleted', 'item updated', 'model created', 'model deleted'
    ])
    const find = (entity: string, action: string) => stored.find(entry => entry.entity === entity && entry.action === action)!
    expect(find('item', 'updated')).toMatchObject({
      entityId: item.id,
      label: glass.name,
      by: { email: 'admin.teste@example.com', name: 'Admin Teste', role: 'admin' },
      changes: [{ kind: 'field', field: 'priceCents', from: 18000, to: 19000 }]
    })
    expect(find('model', 'created').changes).toContainEqual({ kind: 'partAdded', name: glass.name, quantity: 1 })
  })

  it('records nothing for refused writes', async () => {
    const item = await created(saveItem(db, ADMIN, glass))
    await modelWith([item])
    await saveItem(db, ADMIN, glass)
    await saveItem(db, ADMIN, glass, { id: item.id, revision: 7 })
    await deleteItem(db, ADMIN, { id: item.id, revision: 1 })
    expect(await entries()).toHaveLength(2)
  })
})
