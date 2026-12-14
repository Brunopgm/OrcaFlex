import type { ExternalChange } from './external-change'
import type { Catalog, Item, ItemInput, Model, ModelInput } from '#shared/catalog/types'
import type { ItemErrors, ModelErrors } from '#shared/catalog/validation'
import type { ReadStatus } from './versioned-store'

/**
 * Data-access interface for the catalog. Phase 1: localStorage. Firebase phase: server/api.
 * This is the future API contract: report any change to operations or result types.
 */
export interface CatalogRepository {
  load(): Promise<CatalogLoad>
  /** Creates an item, or updates `target` when given. */
  saveItem(input: ItemInput, target?: RecordRef): Promise<CatalogResult<Item, ItemErrors>>
  deleteItem(target: RecordRef): Promise<CatalogResult<undefined>>
  /** Creates a model, or updates `target` when given. */
  saveModel(input: ModelInput, target?: RecordRef): Promise<CatalogResult<Model, ModelErrors>>
  deleteModel(target: RecordRef): Promise<CatalogResult<undefined>>
  /** Calls back when another tab changes the catalog. Returns an unsubscribe function. */
  onExternalChange(callback: (change: ExternalChange) => void): () => void
}

export interface CatalogLoad {
  status: ReadStatus
  catalog: Catalog
}

/** The record being edited or deleted, with the revision the user saw. */
export interface RecordRef {
  id: string
  revision: number
}

export type CatalogFailure<E = never> =
  | { ok: false, reason: 'invalid', errors: E }
  /** The record changed since it was opened (stale save). */
  | { ok: false, reason: 'conflict' }
  /** The record no longer exists. */
  | { ok: false, reason: 'notFound' }
  /** The item is used by these models (blocked delete). */
  | { ok: false, reason: 'inUse', models: string[] }
  /** The item's pricing unit can't change while these models use it. */
  | { ok: false, reason: 'unitLocked', models: string[] }
  /** Storage refused the write (full or blocked). */
  | { ok: false, reason: 'saveFailed' }
  /** Unreadable data could not be backed up, so saving is off until the data can be read again. */
  | { ok: false, reason: 'savingDisabled' }
  /** Stored data had become unreadable: it was backed up, the catalog emptied, and nothing was changed. */
  | { ok: false, reason: 'dataReset' }

export type CatalogResult<T, E = never> = { ok: true, value: T } | CatalogFailure<E>
