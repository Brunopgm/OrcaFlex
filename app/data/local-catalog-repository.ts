import { modelsUsingItem } from '#shared/catalog/rules'
import { parseCatalog } from '#shared/catalog/parse'
import { sampleCatalog } from '#shared/catalog/sample'
import { itemErrors, modelErrors } from '#shared/catalog/validation'
import type { Catalog, Item, Model } from '#shared/catalog/types'
import type { CatalogFailure, CatalogRepository, CatalogResult, RecordRef } from './catalog-repository'
import { readVersioned, writeVersioned } from './versioned-store'
import type { KeyValueStorage, VersionedSchema } from './versioned-store'

export const CATALOG_KEY = 'orcaflex.catalog'
export const CATALOG_BACKUP_KEY = 'orcaflex.catalog.backup'

const schema: VersionedSchema<Catalog> = {
  key: CATALOG_KEY,
  backupKey: CATALOG_BACKUP_KEY,
  version: 1,
  initial: sampleCatalog,
  parse: data => parseCatalog(data)
}

export interface LocalCatalogOptions {
  storage: KeyValueStorage
  /** Source of `storage` events from other tabs (window in the browser). */
  events: EventTarget
  newId?: () => string
}

export function createLocalCatalogRepository(options: LocalCatalogOptions): CatalogRepository {
  const { storage, events, newId = () => crypto.randomUUID() } = options
  let savingDisabled = false

  /**
   * Re-reads the latest stored catalog before every change. Never touches storage while saving
   * is disabled (only load() can lift that), and refuses to apply a change on top of data that
   * had to be reset.
   */
  function latest(): Catalog | CatalogFailure {
    if (savingDisabled) return { ok: false, reason: 'savingDisabled' }
    const result = readVersioned(storage, schema)
    if (result.status === 'savingDisabled') {
      savingDisabled = true
      return { ok: false, reason: 'savingDisabled' }
    }
    if (result.status === 'reset') return { ok: false, reason: 'dataReset' }
    return result.value
  }

  function persist<T>(catalog: Catalog, value: T): CatalogResult<T, never> {
    return writeVersioned(storage, schema, catalog) ? { ok: true, value } : { ok: false, reason: 'saveFailed' }
  }

  function check<T extends { id: string, revision: number }>(list: T[], target: RecordRef): T | CatalogFailure {
    const current = list.find(entry => entry.id === target.id)
    if (!current) return { ok: false, reason: 'notFound' }
    if (current.revision !== target.revision) return { ok: false, reason: 'conflict' }
    return current
  }

  const isFailure = (value: object): value is CatalogFailure => 'ok' in value

  return {
    async load() {
      const result = readVersioned(storage, schema)
      savingDisabled = result.status === 'savingDisabled'
      return { status: result.status, catalog: result.value }
    },

    async saveItem(input, target) {
      const catalog = latest()
      if (isFailure(catalog)) return catalog

      const current = target ? check(catalog.items, target) : undefined
      if (current && isFailure(current)) return current

      const errors = itemErrors(input, catalog.items, target?.id)
      if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

      if (current && current.pricingUnit !== input.pricingUnit) {
        const users = modelsUsingItem(current.id, catalog.models)
        if (users.length > 0) return { ok: false, reason: 'unitLocked', models: users.map(model => model.name) }
      }

      const item: Item = {
        id: current?.id ?? newId(),
        name: input.name.trim(),
        pricingUnit: input.pricingUnit,
        priceCents: input.priceCents,
        revision: (current?.revision ?? 0) + 1
      }
      catalog.items = current ? catalog.items.map(entry => entry.id === item.id ? item : entry) : [...catalog.items, item]
      return persist(catalog, item)
    },

    async deleteItem(target) {
      const catalog = latest()
      if (isFailure(catalog)) return catalog

      const current = check(catalog.items, target)
      if (isFailure(current)) return current

      const users = modelsUsingItem(current.id, catalog.models)
      if (users.length > 0) return { ok: false, reason: 'inUse', models: users.map(model => model.name) }

      catalog.items = catalog.items.filter(entry => entry.id !== current.id)
      return persist(catalog, undefined)
    },

    async saveModel(input, target) {
      const catalog = latest()
      if (isFailure(catalog)) return catalog

      const current = target ? check(catalog.models, target) : undefined
      if (current && isFailure(current)) return current

      const errors = modelErrors(input, catalog, target?.id)
      if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

      const base = {
        id: current?.id ?? newId(),
        name: input.name.trim(),
        items: input.items.map(entry => ({ itemId: entry.itemId, quantity: entry.quantity }))
      }
      const revision = (current?.revision ?? 0) + 1
      const model: Model = input.fixedPriceCents === undefined
        ? { ...base, revision }
        : { ...base, fixedPriceCents: input.fixedPriceCents, revision }

      catalog.models = current ? catalog.models.map(entry => entry.id === model.id ? model : entry) : [...catalog.models, model]
      return persist(catalog, model)
    },

    async deleteModel(target) {
      const catalog = latest()
      if (isFailure(catalog)) return catalog

      const current = check(catalog.models, target)
      if (isFailure(current)) return current

      catalog.models = catalog.models.filter(entry => entry.id !== current.id)
      return persist(catalog, undefined)
    },

    onExternalChange(callback) {
      const listener = (event: Event) => {
        if ((event as StorageEvent).key === CATALOG_KEY) callback()
      }
      events.addEventListener('storage', listener)
      return () => events.removeEventListener('storage', listener)
    }
  }
}
