import type { H3Event } from 'h3'
import type { Firestore } from 'firebase-admin/firestore'
import type { Role, StoreStatus } from '#shared/access/types'
import type { AuthUser } from '../auth/verify'
import { failure, send, toResponse, withDb, type ApiResponse } from '../http'

// Who may call what (ADR 0007). The middleware resolves `event.context.access` on every /api
// request; routes pass through one of these guards before touching Firestore. Store routes take
// the store ID only from here, never from the request.

export type Access =
  | { kind: 'platformAdmin' }
  | { kind: 'member', storeId: string, role: Role, storeStatus: StoreStatus }
  | { kind: 'none' }

export interface StoreAccess {
  storeId: string
  role: Role
}

type Guarded<T> = { ok: true, value: T } | { ok: false, reason: 'noStore' | 'forbidden' }

/** A member of an active store; anyone else (also the platform admin) gets `noStore`. */
export function storeMemberOnly(access: Access | undefined): Guarded<StoreAccess> {
  if (access?.kind !== 'member' || access.storeStatus !== 'active') return { ok: false, reason: 'noStore' }
  return { ok: true, value: { storeId: access.storeId, role: access.role } }
}

/** An admin of an active store; an employee gets `forbidden`. */
export function storeAdminOnly(access: Access | undefined): Guarded<StoreAccess> {
  const member = storeMemberOnly(access)
  if (member.ok && member.value.role !== 'admin') return { ok: false, reason: 'forbidden' }
  return member
}

/** Only the platform admin. */
export function platformAdminOnly(access: Access | undefined): Guarded<undefined> {
  return access?.kind === 'platformAdmin' ? { ok: true, value: undefined } : { ok: false, reason: 'forbidden' }
}

/** Runs `run` with Firestore and the caller's store, or answers 403. */
export function withStore(event: H3Event, run: (db: Firestore, store: StoreAccess) => Promise<ApiResponse>): Promise<unknown> {
  return guarded(event, storeMemberOnly(event.context.access), run)
}

/** Like `withStore`, for store admins only. */
export function withStoreAdmin(event: H3Event, run: (db: Firestore, store: StoreAccess) => Promise<ApiResponse>): Promise<unknown> {
  return guarded(event, storeAdminOnly(event.context.access), run)
}

/** Runs `run` with Firestore for the platform admin, or answers 403. */
export function withPlatformAdmin(event: H3Event, run: (db: Firestore) => Promise<ApiResponse>): Promise<unknown> {
  return guarded(event, platformAdminOnly(event.context.access), db => run(db))
}

/** Runs `run` for any signed-in person (their own account: `me`, store requests). */
export function withPerson(event: H3Event, run: (db: Firestore, user: AuthUser, access: Access) => Promise<ApiResponse>): Promise<unknown> {
  const { user, access } = event.context
  // The middleware sets both on every /api request; missing means it did not run.
  if (!user || !access) return Promise.resolve(send(event, failure('unauthenticated')))
  return withDb(event, db => run(db, user, access))
}

async function guarded<T>(event: H3Event, check: Guarded<T>, run: (db: Firestore, value: T) => Promise<ApiResponse>): Promise<unknown> {
  if (!check.ok) return send(event, toResponse(check))
  return withDb(event, db => run(db, check.value))
}
