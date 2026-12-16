import type { Firestore } from 'firebase-admin/firestore'
import { emailKey } from '#shared/access/email'
import type { AccessResult } from '#shared/access/results'
import { REQUEST_STATUSES, type Me, type RequestStatus } from '#shared/access/types'
import { MESSAGES, storeNameErrors, storeNameKey, type StoreNameErrors } from '#shared/access/validation'
import type { AuthUser } from '../auth/verify'
import type { Access } from './guards'
import { MEMBERS, STORE_NAMES, STORE_REQUESTS, STORES } from './collections'

// The signed-in person's own account (docs/features/07-stores-and-roles.md): who they are to
// OrcaFlex, and their request to register a store. Emails and names are never logged.

/** `GET /api/me`. */
export async function loadMe(db: Firestore, user: AuthUser, access: Access): Promise<Me> {
  const base = { email: user.email, name: user.name ?? '' }
  if (access.kind === 'platformAdmin') return { ...base, kind: 'platformAdmin' }

  if (access.kind === 'member') {
    const store = await db.collection(STORES).doc(access.storeId).get()
    return { ...base, kind: 'member', store: { name: String(store.get('name') ?? ''), role: access.role, status: access.storeStatus } }
  }

  const request = await db.collection(STORE_REQUESTS).doc(user.uid).get()
  const storeName = request.get('storeName')
  const status = request.get('status')
  if (!request.exists || typeof storeName !== 'string' || !(REQUEST_STATUSES as readonly unknown[]).includes(status)) {
    return { ...base, kind: 'none' }
  }
  return { ...base, kind: 'none', request: { storeName, status: status as RequestStatus } }
}

/**
 * Sends (or, after a rejection, sends again) a request to register a store. Only for someone with
 * no store and no pending request (`conflict` otherwise: their situation changed, reload `me`).
 */
export async function requestStore(
  db: Firestore,
  user: AuthUser,
  access: Access,
  storeName: string,
  now: () => Date = () => new Date()
): Promise<AccessResult<{ storeName: string, status: 'pending' }, StoreNameErrors>> {
  if (access.kind !== 'none') return { ok: false, reason: 'conflict' }
  const errors = storeNameErrors(storeName)
  if (errors.name) return { ok: false, reason: 'invalid', errors }
  const key = emailKey(user.email)
  if (!key) return { ok: false, reason: 'conflict' }
  const name = storeName.trim()

  try {
    return await db.runTransaction(async (tx) => {
      const requestRef = db.collection(STORE_REQUESTS).doc(user.uid)
      const [member, request, taken] = await Promise.all([
        tx.get(db.collection(MEMBERS).doc(key)),
        tx.get(requestRef),
        tx.get(db.collection(STORE_NAMES).doc(storeNameKey(name)))
      ])
      if (member.exists || request.get('status') === 'pending') return { ok: false, reason: 'conflict' } as const
      if (taken.exists) return { ok: false, reason: 'invalid', errors: { name: MESSAGES.storeNameTaken } } as const

      tx.set(requestRef, {
        storeName: name,
        requesterEmail: key,
        requesterName: user.name ?? '',
        status: 'pending',
        createdAt: now().toISOString()
      })
      return { ok: true, value: { storeName: name, status: 'pending' } } as const
    })
  }
  catch (error) {
    console.error('[account] store request failed:', error instanceof Error ? error.name : 'unknown error')
    return { ok: false, reason: 'saveFailed' }
  }
}

/** Withdraws the person's own request (pending or rejected). */
export async function cancelStoreRequest(db: Firestore, user: AuthUser): Promise<AccessResult<undefined>> {
  try {
    return await db.runTransaction(async (tx) => {
      const ref = db.collection(STORE_REQUESTS).doc(user.uid)
      if (!(await tx.get(ref)).exists) return { ok: false, reason: 'notFound' } as const
      tx.delete(ref)
      return { ok: true, value: undefined } as const
    })
  }
  catch (error) {
    console.error('[account] cancel request failed:', error instanceof Error ? error.name : 'unknown error')
    return { ok: false, reason: 'saveFailed' }
  }
}
