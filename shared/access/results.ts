// Results of account, team and store-admin operations: the contract shared by the data-access
// interfaces (app/data) and the API (server/api/me, store-requests, team, admin).

export type AccessFailure<E = never> =
  | { ok: false, reason: 'invalid', errors: E }
  /** The record changed since it was opened, or the person's situation changed (reload `me`). */
  | { ok: false, reason: 'conflict' }
  | { ok: false, reason: 'notFound' }
  /** A store always keeps at least one admin. */
  | { ok: false, reason: 'lastAdmin' }
  /** The email cannot be added (another store, a pending request, the platform admin): neutral on purpose. */
  | { ok: false, reason: 'unavailable' }
  /** Another store already has this name (found while approving). */
  | { ok: false, reason: 'nameTaken' }
  /** The person has no active store (HTTP 403). */
  | { ok: false, reason: 'noStore' }
  /** The person's role does not allow this (HTTP 403). */
  | { ok: false, reason: 'forbidden' }
  | { ok: false, reason: 'saveFailed' }
  | { ok: false, reason: 'unauthenticated' }

export type AccessResult<T, E = never> = { ok: true, value: T } | AccessFailure<E>
