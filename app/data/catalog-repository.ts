import type { Catalog, Item, ItemInput, Model, ModelInput } from '#shared/catalog/types'
import type { ItemErrors, ModelErrors } from '#shared/catalog/validation'
import type { CatalogResult, RecordRef } from '#shared/catalog/results'

/**
 * Data-access interface for the catalog, served by `server/api/catalog` (step 3c).
 * This is the API contract seen by the screens: report any change to operations or result types.
 */
export interface CatalogRepository {
  load(): Promise<CatalogLoad>
  /** Creates an item, or updates `target` when given. */
  saveItem(input: ItemInput, target?: RecordRef): Promise<CatalogResult<Item, ItemErrors>>
  deleteItem(target: RecordRef): Promise<CatalogResult<undefined>>
  /** Creates a model, or updates `target` when given. */
  saveModel(input: ModelInput, target?: RecordRef): Promise<CatalogResult<Model, ModelErrors>>
  deleteModel(target: RecordRef): Promise<CatalogResult<undefined>>
}

/**
 * How a load from the server went: `ok`, `empty` (nothing saved yet), `unauthenticated` (the
 * sign-in is missing or expired, HTTP 401) or `loadFailed` (server or network unreachable, or an
 * unexpected reply). On both failures the data comes back empty.
 */
export type LoadStatus = 'ok' | 'empty' | 'unauthenticated' | 'loadFailed'

export interface CatalogLoad {
  status: LoadStatus
  catalog: Catalog
}

// Result types live in shared/ so the server routes use the same contract.
export type { CatalogFailure, CatalogResult, RecordRef } from '#shared/catalog/results'
