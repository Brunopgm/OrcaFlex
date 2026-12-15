import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import type { Catalog } from '../../../shared/catalog/types'
import type { Quote } from '../../../shared/quotes/types'

// The E2E tests run against the Firestore and Auth emulators (playwright.config.ts), never a real
// Firebase project. These helpers set up and read Firestore directly with the Admin SDK, using the
// same documents the server writes (server/catalog, server/quotes). Fictitious data only.

export const PROJECT_ID = 'demo-orcaflex'
export const FIRESTORE_HOST = '127.0.0.1:8080'
export const AUTH_HOST = '127.0.0.1:9099'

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
  for (const { id, ...item } of catalog.items) batch.set(db().collection('items').doc(id), item)
  for (const { id, ...model } of catalog.models) batch.set(db().collection('models').doc(id), model)
  await batch.commit()
}

/** Saves quotes with their own ids and numbers, and the counter after the highest number. */
export async function seedQuotes(quotes: Quote[]): Promise<void> {
  const batch = db().batch()
  for (const { id, ...quote } of quotes) batch.set(db().collection('quotes').doc(id), JSON.parse(JSON.stringify(quote)))
  batch.set(db().collection('counters').doc('quotes'), { lastNumber: Math.max(0, ...quotes.map(quote => quote.number)) })
  await batch.commit()
}

/** The saved quotes in Firestore, by number. */
export async function storedQuotes(): Promise<Quote[]> {
  const snapshot = await db().collection('quotes').get()
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Quote).sort((a, b) => a.number - b.number)
}

/** Deletes every model, as another person would (the screen is not told). */
export async function deleteAllModels(): Promise<void> {
  const docs = await db().collection('models').listDocuments()
  await Promise.all(docs.map(doc => doc.delete()))
}

/** Changes an item's price directly, as another person would. */
export async function setItemPrice(itemId: string, priceCents: number): Promise<void> {
  await db().collection('items').doc(itemId).update({ priceCents })
}
