import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { byName } from '#shared/catalog/names'
import { emailKey } from '#shared/access/email'
import { parseStoreRequest, parseStoreSummary } from '#shared/access/parse'
import type { AccessResult } from '#shared/access/results'
import type { StoreRequest, StoresOverview, StoreStatus, StoreSummary } from '#shared/access/types'
import { MESSAGES, storeNameKey } from '#shared/access/validation'
import { MEMBERS, STORE_NAMES, STORE_REQUESTS, STORES } from './collections'
import { emailAvailability, newMemberData } from './membership'
import { describeError } from '../log'

// The platform admin's side (docs/features/07-stores-and-roles.md, "Lojas"): store requests and
// stores. Never reads a store's catalog or quotes. Emails and names are never logged.

/** A stored store document is broken; nothing is returned or changed. */
export class CorruptStoresError extends Error {
  override name = 'CorruptStoresError'
}

function summary(id: string, data: Record<string, unknown> | undefined, adminEmails: string[]): StoreSummary {
  const store = parseStoreSummary({ ...data, id, adminEmails: [...adminEmails].sort() })
  if (!store) throw new CorruptStoresError('Stored store failed validation.')
  return store
}

async function adminsOf(db: Firestore, storeId: string, tx?: Transaction): Promise<string[]> {
  const query = db.collection(MEMBERS).where('storeId', '==', storeId).where('role', '==', 'admin')
  const snapshot = tx ? await tx.get(query) : await query.get()
  return snapshot.docs.map(doc => doc.id)
}

/** Pending requests (oldest first) and every store (by name) with its admins' emails. */
export async function loadStoresOverview(db: Firestore): Promise<StoresOverview> {
  const [requestDocs, storeDocs, adminDocs] = await Promise.all([
    db.collection(STORE_REQUESTS).where('status', '==', 'pending').get(),
    db.collection(STORES).get(),
    db.collection(MEMBERS).where('role', '==', 'admin').get()
  ])

  const requests = requestDocs.docs.map((doc) => {
    const request = parseStoreRequest({ ...doc.data(), id: doc.id })
    if (!request) throw new CorruptStoresError('Stored store request failed validation.')
    return request
  }).sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const admins = new Map<string, string[]>()
  for (const doc of adminDocs.docs) {
    const storeId = String(doc.get('storeId'))
    admins.set(storeId, [...(admins.get(storeId) ?? []), doc.id])
  }
  const stores = storeDocs.docs.map(doc => summary(doc.id, doc.data(), admins.get(doc.id) ?? [])).sort(byName)
  return { requests, stores }
}

async function transaction<T>(db: Firestore, label: string, run: (tx: Transaction) => Promise<AccessResult<T>>): Promise<AccessResult<T>> {
  try {
    return await db.runTransaction(run)
  }
  catch (error) {
    console.error(`[stores-admin] ${label} failed:`, describeError(error))
    return { ok: false, reason: 'saveFailed' }
  }
}

async function pendingRequest(tx: Transaction, db: Firestore, uid: string): Promise<AccessResult<StoreRequest>> {
  const snapshot = await tx.get(db.collection(STORE_REQUESTS).doc(uid))
  if (!snapshot.exists) return { ok: false, reason: 'notFound' }
  const request = parseStoreRequest({ ...snapshot.data(), id: uid })
  if (!request) throw new CorruptStoresError('Stored store request failed validation.')
  if (request.status !== 'pending') return { ok: false, reason: 'conflict' }
  return { ok: true, value: request }
}

/** The request as the platform admin saw it on Lojas. */
export interface SeenRequest {
  storeName: string
  createdAt: string
}

/**
 * Approves a pending request in one transaction: it must still be the request the platform admin
 * saw (same name and date; a cancelled and resent request is `conflict`), the name must still be
 * free and the requester must not have joined a store meanwhile. Creates the store, its name
 * reservation and the requester as its admin, and deletes the request.
 */
export function approveStoreRequest(
  db: Firestore,
  uid: string,
  seen: SeenRequest,
  approvedBy: string,
  platformAdminEmail: string,
  now: () => Date = () => new Date()
): Promise<AccessResult<StoreSummary>> {
  return transaction(db, 'approve', async (tx) => {
    const request = await pendingRequest(tx, db, uid)
    if (!request.ok) return request
    if (request.value.storeName !== seen.storeName || request.value.createdAt !== seen.createdAt) return { ok: false, reason: 'conflict' }
    const key = emailKey(request.value.requesterEmail)
    if (!key) throw new CorruptStoresError('Stored requester email is invalid.')

    const storeRef = db.collection(STORES).doc()
    const nameKey = storeNameKey(request.value.storeName)
    const nameRef = db.collection(STORE_NAMES).doc(nameKey)
    const [taken, availability] = await Promise.all([
      tx.get(nameRef),
      emailAvailability(tx, db, key, storeRef.id, platformAdminEmail, uid)
    ])
    if (taken.exists) return { ok: false, reason: 'nameTaken' }
    if (availability.kind !== 'free') return { ok: false, reason: 'unavailable' }

    const createdAt = now()
    const store = { name: request.value.storeName, nameKey, status: 'active', createdAt: createdAt.toISOString(), approvedBy, revision: 1 }
    tx.set(storeRef, store)
    tx.set(nameRef, { storeId: storeRef.id })
    tx.set(db.collection(MEMBERS).doc(key), newMemberData(key, storeRef.id, 'admin', approvedBy, createdAt))
    tx.delete(db.collection(STORE_REQUESTS).doc(uid))
    return { ok: true, value: summary(storeRef.id, store, [key]) }
  })
}

/** Rejects a pending request; the requester sees it and may ask again. */
export function rejectStoreRequest(db: Firestore, uid: string, now: () => Date = () => new Date()): Promise<AccessResult<undefined>> {
  return transaction(db, 'reject', async (tx) => {
    const request = await pendingRequest(tx, db, uid)
    if (!request.ok) return request
    tx.update(db.collection(STORE_REQUESTS).doc(uid), { status: 'rejected', decidedAt: now().toISOString() })
    return { ok: true, value: undefined }
  })
}

/** Suspends or reactivates a store (revision checked). Its data is kept either way. */
export function setStoreStatus(db: Firestore, storeId: string, status: StoreStatus, revision: number): Promise<AccessResult<StoreSummary>> {
  return transaction(db, 'status', async (tx) => {
    const ref = db.collection(STORES).doc(storeId)
    const [snapshot, admins] = await Promise.all([tx.get(ref), adminsOf(db, storeId, tx)])
    if (!snapshot.exists) return { ok: false, reason: 'notFound' }
    const current = summary(storeId, snapshot.data(), admins)
    if (current.revision !== revision) return { ok: false, reason: 'conflict' }
    if (current.status === status) return { ok: true, value: current }
    tx.update(ref, { status, revision: revision + 1 })
    return { ok: true, value: { ...current, status, revision: revision + 1 } }
  })
}

/**
 * Recovery: makes `email` an admin of the store (adds them, or promotes an employee of that
 * store). Refused, without saying why, for an email of another store, with a pending request or
 * of the platform admin.
 */
export function addStoreAdmin(
  db: Firestore,
  storeId: string,
  email: string,
  addedBy: string,
  platformAdminEmail: string,
  now: () => Date = () => new Date()
): Promise<AccessResult<StoreSummary, { email?: string }>> {
  const key = emailKey(email)
  if (!key) return Promise.resolve({ ok: false, reason: 'invalid', errors: { email: MESSAGES.email } })
  return transaction<StoreSummary>(db, 'add admin', async (tx) => {
    const ref = db.collection(STORES).doc(storeId)
    const [snapshot, admins, availability] = await Promise.all([
      tx.get(ref),
      adminsOf(db, storeId, tx),
      emailAvailability(tx, db, key, storeId, platformAdminEmail)
    ])
    if (!snapshot.exists) return { ok: false, reason: 'notFound' }
    if (availability.kind === 'unavailable') return { ok: false, reason: 'unavailable' }

    const memberRef = db.collection(MEMBERS).doc(key)
    if (availability.kind === 'free') tx.set(memberRef, newMemberData(key, storeId, 'admin', addedBy, now()))
    else if (availability.member.role !== 'admin') tx.update(memberRef, { role: 'admin', revision: availability.member.revision + 1 })
    return { ok: true, value: summary(storeId, snapshot.data(), [...new Set([...admins, key])]) }
  }) as Promise<AccessResult<StoreSummary, { email?: string }>>
}
