import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { byName } from '#shared/catalog/names'
import { parseCatalog } from '#shared/catalog/parse'
import { modelsUsingItem } from '#shared/catalog/rules'
import { itemErrors, modelErrors } from '#shared/catalog/validation'
import type { Catalog, Item, ItemInput, Model, ModelInput } from '#shared/catalog/types'
import type { CatalogFailure, CatalogResult, RecordRef } from '#shared/catalog/results'
import { itemChanges, modelChanges } from '#shared/history/diff'
import { storeCollection } from '../access/collections'
import type { StoreScope } from '../access/guards'
import { recordHistory } from '../history/firestore-history'
import { describeError } from '../log'

// Catalog store on Firestore (docs/features/03b-catalog-api.md). Every write is one
// transaction that re-reads the whole catalog and applies the shared rules to that
// fresh data, so uniqueness, blocked deletes, the unit lock and revisions cannot race.
// Each store has its own catalog under `stores/{storeId}/` (ADR 0007); `storeId` comes only
// from the caller's access, never from the request. Every write also records a history entry in
// the same transaction (ADR 0008), authored by `scope.actor`.

export const ITEMS = 'items'
export const MODELS = 'models'

/** A stored document failed `parseCatalog`; nothing is returned or changed. */
export class CorruptCatalogError extends Error {
  override name = 'CorruptCatalogError'
}

async function readCatalog(db: Firestore, storeId: string, tx?: Transaction): Promise<Catalog> {
  const items = storeCollection(db, storeId, ITEMS)
  const models = storeCollection(db, storeId, MODELS)
  const [itemDocs, modelDocs] = tx
    ? await Promise.all([tx.get(items), tx.get(models)])
    : await Promise.all([items.get(), models.get()])

  const catalog = parseCatalog({
    items: itemDocs.docs.map(doc => ({ ...doc.data(), id: doc.id })),
    models: modelDocs.docs.map(doc => ({ ...doc.data(), id: doc.id }))
  })
  if (!catalog) throw new CorruptCatalogError('Stored catalog failed validation.')
  // Firestore returns documents by id (random for new records): list them by name instead.
  return { items: catalog.items.sort(byName), models: catalog.models.sort(byName) }
}

function check<T extends { id: string, revision: number }>(list: T[], target: RecordRef): T | CatalogFailure {
  const current = list.find(entry => entry.id === target.id)
  if (!current) return { ok: false, reason: 'notFound' }
  if (current.revision !== target.revision) return { ok: false, reason: 'conflict' }
  return current
}

const isFailure = (value: object): value is CatalogFailure => 'ok' in value

type Write<T, E> = (tx: Transaction, catalog: Catalog) => CatalogResult<T, E>

/** Runs one transactional write. Corrupted data and Firestore errors become `saveFailed`. */
async function write<T, E = never>(db: Firestore, scope: StoreScope, run: Write<T, E>): Promise<CatalogResult<T, E>> {
  try {
    return await db.runTransaction(async tx => run(tx, await readCatalog(db, scope.storeId, tx)))
  }
  catch (error) {
    // Never log request data; the error name and message are enough to investigate.
    console.error('[catalog] write failed:', describeError(error))
    return { ok: false, reason: 'saveFailed' }
  }
}

export async function loadCatalog(db: Firestore, storeId: string): Promise<{ status: 'empty' | 'ok', catalog: Catalog }> {
  const catalog = await readCatalog(db, storeId)
  const empty = catalog.items.length === 0 && catalog.models.length === 0
  return { status: empty ? 'empty' : 'ok', catalog }
}

export function saveItem(db: Firestore, scope: StoreScope, input: ItemInput, target?: RecordRef) {
  const { storeId } = scope
  return write<Item, ReturnType<typeof itemErrors>>(db, scope, (tx, catalog) => {
    const current = target ? check(catalog.items, target) : undefined
    if (current && isFailure(current)) return current

    const errors = itemErrors(input, catalog.items, target?.id)
    if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

    if (current && current.pricingUnit !== input.pricingUnit) {
      const users = modelsUsingItem(current.id, catalog.models)
      if (users.length > 0) return { ok: false, reason: 'unitLocked', models: users.map(model => model.name) }
    }

    const ref = current ? storeCollection(db, storeId, ITEMS).doc(current.id) : storeCollection(db, storeId, ITEMS).doc()
    const item: Item = {
      id: ref.id,
      name: input.name.trim(),
      pricingUnit: input.pricingUnit,
      priceCents: input.priceCents,
      revision: (current?.revision ?? 0) + 1
    }
    const { id: _id, ...data } = item
    tx.set(ref, data)
    recordHistory(tx, db, scope, { entity: 'item', entityId: item.id, label: item.name, action: current ? 'updated' : 'created', changes: itemChanges(current, item) })
    return { ok: true, value: item }
  })
}

export function deleteItem(db: Firestore, scope: StoreScope, target: RecordRef) {
  const { storeId } = scope
  return write<undefined>(db, scope, (tx, catalog) => {
    const current = check(catalog.items, target)
    if (isFailure(current)) return current

    const users = modelsUsingItem(current.id, catalog.models)
    if (users.length > 0) return { ok: false, reason: 'inUse', models: users.map(model => model.name) }

    tx.delete(storeCollection(db, storeId, ITEMS).doc(current.id))
    recordHistory(tx, db, scope, { entity: 'item', entityId: current.id, label: current.name, action: 'deleted', changes: [] })
    return { ok: true, value: undefined }
  })
}

export function saveModel(db: Firestore, scope: StoreScope, input: ModelInput, target?: RecordRef) {
  const { storeId } = scope
  return write<Model, ReturnType<typeof modelErrors>>(db, scope, (tx, catalog) => {
    const current = target ? check(catalog.models, target) : undefined
    if (current && isFailure(current)) return current

    const errors = modelErrors(input, catalog, target?.id)
    if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

    const ref = current ? storeCollection(db, storeId, MODELS).doc(current.id) : storeCollection(db, storeId, MODELS).doc()
    const base = {
      name: input.name.trim(),
      items: input.items.map(entry => ({ itemId: entry.itemId, quantity: entry.quantity })),
      revision: (current?.revision ?? 0) + 1
    }
    // set() replaces the whole document, so a removed fixed price is removed in Firestore too.
    const data = input.fixedPriceCents === undefined ? base : { ...base, fixedPriceCents: input.fixedPriceCents }
    tx.set(ref, data)
    const model: Model = { id: ref.id, ...data }
    recordHistory(tx, db, scope, { entity: 'model', entityId: model.id, label: model.name, action: current ? 'updated' : 'created', changes: modelChanges(current, model, catalog.items) })
    return { ok: true, value: model }
  })
}

export function deleteModel(db: Firestore, scope: StoreScope, target: RecordRef) {
  const { storeId } = scope
  return write<undefined>(db, scope, (tx, catalog) => {
    const current = check(catalog.models, target)
    if (isFailure(current)) return current

    tx.delete(storeCollection(db, storeId, MODELS).doc(current.id))
    recordHistory(tx, db, scope, { entity: 'model', entityId: current.id, label: current.name, action: 'deleted', changes: [] })
    return { ok: true, value: undefined }
  })
}
