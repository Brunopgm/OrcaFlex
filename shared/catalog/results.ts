// Results of catalog operations: the contract shared by the data-access interface
// (app/data/catalog-repository.ts) and the catalog API (server/api/catalog).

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
