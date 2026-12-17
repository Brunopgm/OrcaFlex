import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import type { Catalog } from '../../../shared/catalog/types'
import type { Quote } from '../../../shared/quotes/types'

// The E2E tests run against the Firestore and Auth emulators (playwright.config.ts), never a real
// Firebase project. These helpers set up and read Firestore directly with the Admin SDK, using the
// same documents the server writes (server/catalog, server/quotes, server/access). Every catalog and
// quote belongs to a store (ADR 0007): by default the test store. Fictitious data only.

export const PROJECT_ID = 'demo-orcaflex'
export const FIRESTORE_HOST = '127.0.0.1:8080'
export const AUTH_HOST = '127.0.0.1:9099'

/** The store the signed-in test people work in. */
export const TEST_STORE = { id: 'loja-teste', name: 'Loja Teste' }

/** A collection inside a store, as the server builds it. */
function inStore(name: string, storeId = TEST_STORE.id) {
  return db().collection('stores').doc(storeId).collection(name)
}

/** Creates an active (or suspended) store with these members, as an approval would. */
export async function seedStore(
  store: { id: string, name: string },
  members: { email: string, role: 'admin' | 'employee' }[],
  status: 'active' | 'suspended' = 'active'
): Promise<void> {
  const nameKey = `k_${encodeURIComponent(store.name.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR'))}`
  const batch = db().batch()
  batch.set(db().collection('stores').doc(store.id), { name: store.name, nameKey, status, createdAt: '2026-12-16T10:00:00.000Z', approvedBy: 'plataforma', revision: 1 })
  batch.set(db().collection('storeNames').doc(nameKey), { storeId: store.id })
  for (const { email, role } of members) {
    batch.set(db().collection('members').doc(email), { email, storeId: store.id, role, addedAt: '2026-12-16T10:00:00.000Z', addedBy: 'plataforma', revision: 1 })
  }
  await batch.commit()
}

function db(): Firestore {
  process.env.FIRESTORE_EMULATOR_HOST ??= FIRESTORE_HOST
  const app = getApps().find(entry => entry.name === 'e2e') ?? initializeApp({ projectId: PROJECT_ID }, 'e2e')
  return getFirestore(app)
}

/** Deletes every Firestore document (catalog, quotes and the quote counter). Signed-in users stay. */
export async function resetFirestore(): Promise<void> {
  const response = await fetch(`http://${FIRESTORE_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, { method: 'DELETE' })
  if (!response.ok) throw new Error(`Could not clear the Firestore emulator (${response.status})`)
}

/** Saves a catalog with its own ids, as the API would have stored it. */
export async function seedCatalog(catalog: Catalog): Promise<void> {
  const batch = db().batch()
  for (const { id, ...item } of catalog.items) batch.set(inStore('items').doc(id), item)
  for (const { id, ...model } of catalog.models) batch.set(inStore('models').doc(id), model)
  await batch.commit()
}

/** Saves quotes with their own ids and numbers, and the counter after the highest number, in a store. */
export async function seedQuotes(quotes: Quote[], storeId = TEST_STORE.id): Promise<void> {
  const batch = db().batch()
  for (const { id, ...quote } of quotes) batch.set(inStore('quotes', storeId).doc(id), JSON.parse(JSON.stringify(quote)))
  batch.set(inStore('counters', storeId).doc('quotes'), { lastNumber: Math.max(0, ...quotes.map(quote => quote.number)) })
  await batch.commit()
}

/** The saved quotes in Firestore, by number. */
export async function storedQuotes(): Promise<Quote[]> {
  const snapshot = await inStore('quotes').get()
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Quote).sort((a, b) => a.number - b.number)
}

/** Deletes every model, as another person would (the screen is not told). */
export async function deleteAllModels(): Promise<void> {
  const docs = await inStore('models').listDocuments()
  await Promise.all(docs.map(doc => doc.delete()))
}

/** Changes an item's price directly, as another person would. */
export async function setItemPrice(itemId: string, priceCents: number): Promise<void> {
  await inStore('items').doc(itemId).update({ priceCents })
}

/** The store ids in Firestore, and each one's status. */
export async function storedStores(): Promise<Record<string, string>> {
  const snapshot = await db().collection('stores').get()
  return Object.fromEntries(snapshot.docs.map(doc => [doc.id, String(doc.get('status'))]))
}
