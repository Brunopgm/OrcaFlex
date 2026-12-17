import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { parseStoredHistoryEntry, publicHistoryEntry } from '#shared/history/parse'
import type { HistoryEntity, HistoryEntry, StoredHistoryEntry } from '#shared/history/types'
import { storeCollection } from '../access/collections'
import type { StoreScope } from '../access/guards'

// Record history on Firestore (docs/features/08-permissions-and-history.md, ADR 0008):
// `stores/{storeId}/history/{autoId}`, append-only, written in the same transaction as the change.
// Entries hold member emails and names: nothing from them is ever logged.

export const HISTORY = 'history'
/** Enough for any record's life at this scale; the newest are kept. */
export const MAX_ENTRIES = 200

export class CorruptHistoryError extends Error {
  override name = 'CorruptHistoryError'
}

type NewEntry = Pick<StoredHistoryEntry, 'entity' | 'entityId' | 'label' | 'action' | 'changes'>

/** Adds one entry to the transaction; it commits (or fails) together with the change. */
export function recordHistory(tx: Transaction, db: Firestore, scope: StoreScope, entry: NewEntry, at: Date = new Date()): void {
  const stored: StoredHistoryEntry = { ...entry, at: at.toISOString(), by: scope.actor }
  tx.create(storeCollection(db, scope.storeId, HISTORY).doc(), stored)
}

/** One record's entries in this store, newest first, without the actors' emails. */
export async function loadHistory(db: Firestore, storeId: string, entity: HistoryEntity, entityId: string): Promise<HistoryEntry[]> {
  // Filter on entityId only (automatic single-field index); the entity is checked here.
  const snapshot = await storeCollection(db, storeId, HISTORY).where('entityId', '==', entityId).get()
  const entries: HistoryEntry[] = []
  for (const doc of snapshot.docs) {
    const stored = parseStoredHistoryEntry(doc.data())
    if (!stored) throw new CorruptHistoryError('A stored history entry failed validation.')
    if (stored.entity === entity) entries.push(publicHistoryEntry(doc.id, stored))
  }
  return entries.sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id)).slice(0, MAX_ENTRIES)
}
