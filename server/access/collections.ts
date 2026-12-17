import type { Firestore } from 'firebase-admin/firestore'

// Firestore layout for stores (ADR 0007). Each store's own data lives under `stores/{storeId}/`;
// nothing outside these helpers builds a store path.

export const STORES = 'stores'
/** `members/{emailKey}`: the store and role of one email (one store per email). */
export const MEMBERS = 'members'
/** `storeRequests/{uid}`: one request per Google account. */
export const STORE_REQUESTS = 'storeRequests'
/** `storeNames/{storeNameKey}`: keeps store names unique. */
export const STORE_NAMES = 'storeNames'

/** `stores/{storeId}/settings/{name}`: one store's settings documents, e.g. its profile (step 10). */
export const SETTINGS = 'settings'
export const PROFILE = 'profile'

/** A collection inside one store, e.g. `stores/{storeId}/items`. */
export function storeCollection(db: Firestore, storeId: string, name: string) {
  if (!storeId) throw new Error('A store ID is required.')
  return db.collection(STORES).doc(storeId).collection(name)
}
