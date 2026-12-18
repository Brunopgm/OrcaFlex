import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore'
import type { AccessResult } from '#shared/access/results'
import { parseStoreProfile } from '#shared/store/parse'
import { defaultProfile, type StoreProfile, type StoreProfileInput } from '#shared/store/types'
import { profileErrors, type ProfileErrors } from '#shared/store/validation'
import { PROFILE, SETTINGS, STORES } from '../access/collections'
import type { StoreScope } from '../access/guards'
import { describeError } from '../log'

// A store's profile on Firestore: `stores/{storeId}/settings/profile` (step 10). `storeId` comes
// only from the caller's access. Store admins write it; any member reads it (PDFs). The profile
// holds business contact data shown on every PDF; it is still never logged.

/** A stored profile failed validation; nothing is returned or changed. */
export class CorruptProfileError extends Error {
  override name = 'CorruptProfileError'
}

function profileRef(db: Firestore, storeId: string): DocumentReference {
  if (!storeId) throw new Error('A store ID is required.')
  return db.collection(STORES).doc(storeId).collection(SETTINGS).doc(PROFILE)
}

function fromSnapshot(snapshot: { exists: boolean, data(): unknown }, storeName: () => Promise<string>): Promise<StoreProfile> | StoreProfile {
  if (!snapshot.exists) return storeName().then(defaultProfile)
  const profile = parseStoreProfile(snapshot.data())
  if (!profile) throw new CorruptProfileError('Stored store profile failed validation.')
  return profile
}

async function storeName(db: Firestore, storeId: string, tx?: Transaction): Promise<string> {
  const ref = db.collection(STORES).doc(storeId)
  const store = tx ? await tx.get(ref) : await ref.get()
  const name = store.get('name')
  return typeof name === 'string' ? name : ''
}

/** The store's profile; a store that never saved one gets its name and the defaults (revision 0). */
export async function loadProfile(db: Firestore, storeId: string): Promise<StoreProfile> {
  return fromSnapshot(await profileRef(db, storeId).get(), () => storeName(db, storeId))
}

/** The quote defaults inside a transaction (read before any write): validity days and notes. */
export async function quoteDefaults(tx: Transaction, db: Firestore, storeId: string): Promise<Pick<StoreProfile, 'validityDays' | 'defaultNotes'>> {
  const snapshot = await tx.get(profileRef(db, storeId))
  const profile = await fromSnapshot(snapshot, async () => '')
  return { validityDays: profile.validityDays, defaultNotes: profile.defaultNotes }
}

function stored(profile: StoreProfile, store: StoreScope, now: Date) {
  return { ...profile, updatedAt: now.toISOString(), updatedBy: store.actor.email }
}

async function transaction<T, E = never>(db: Firestore, label: string, run: (tx: Transaction) => Promise<AccessResult<T, E>>): Promise<AccessResult<T, E>> {
  try {
    return await db.runTransaction(run)
  }
  catch (error) {
    console.error(`[store-profile] ${label} failed:`, describeError(error))
    return { ok: false, reason: 'saveFailed' }
  }
}

async function current(tx: Transaction, db: Firestore, storeId: string): Promise<StoreProfile> {
  return fromSnapshot(await tx.get(profileRef(db, storeId)), () => storeName(db, storeId, tx))
}

/** Saves the profile if `revision` is still current (0 for a store that never saved one). Keeps the logo flag. */
export function saveProfile(
  db: Firestore,
  store: StoreScope,
  input: StoreProfileInput,
  revision: number,
  now: () => Date = () => new Date()
): Promise<AccessResult<StoreProfile, ProfileErrors>> {
  const errors = profileErrors(input)
  if (Object.keys(errors).length > 0) return Promise.resolve({ ok: false, reason: 'invalid', errors })

  return transaction<StoreProfile, ProfileErrors>(db, 'save', async (tx) => {
    const profile = await current(tx, db, store.storeId)
    if (profile.revision !== revision) return { ok: false, reason: 'conflict' }
    const saved: StoreProfile = { ...input, hasLogo: profile.hasLogo, revision: profile.revision + 1 }
    tx.set(profileRef(db, store.storeId), stored(saved, store, now()))
    return { ok: true, value: saved }
  })
}

/** Records that the store has (or no longer has) a logo, after the file was saved or removed. */
export function setHasLogo(
  db: Firestore,
  store: StoreScope,
  hasLogo: boolean,
  now: () => Date = () => new Date()
): Promise<AccessResult<StoreProfile>> {
  return transaction<StoreProfile>(db, 'logo', async (tx) => {
    const profile = await current(tx, db, store.storeId)
    const saved: StoreProfile = { ...profile, hasLogo, revision: profile.revision + 1 }
    tx.set(profileRef(db, store.storeId), stored(saved, store, now()))
    return { ok: true, value: saved }
  })
}
