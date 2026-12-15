import type { ExternalChange } from './external-change'
import type { Catalog, Item, ItemInput, Model, ModelInput } from '#shared/catalog/types'
import type { ItemErrors, ModelErrors } from '#shared/catalog/validation'
import type { CatalogResult, RecordRef } from '#shared/catalog/results'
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

// Result types live in shared/ so the server routes use the same contract.
export type { CatalogFailure, CatalogResult, RecordRef } from '#shared/catalog/results'
