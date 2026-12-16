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
  /** The server or the network failed (or answered something unexpected); nothing was saved. */
  | { ok: false, reason: 'saveFailed' }
  /** The sign-in is missing or expired (HTTP 401); nothing was saved. */
  | { ok: false, reason: 'unauthenticated' }
  /** The person has no active store any more (HTTP 403, ADR 0007); nothing was saved. */
  | { ok: false, reason: 'noStore' }
  /** The person's role does not allow this (HTTP 403, ADR 0008): an employee changing the catalog or another person's quote. */
  | { ok: false, reason: 'forbidden' }

export type CatalogResult<T, E = never> = { ok: true, value: T } | CatalogFailure<E>
