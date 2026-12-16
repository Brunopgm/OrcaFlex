import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { isSameEmail } from '#shared/access/email'
import { parseMember } from '#shared/access/parse'
import type { Member } from '#shared/access/types'
import { MEMBERS, STORE_REQUESTS } from './collections'

// Shared by Equipe (store admins) and Lojas (platform admin): who may be added to a store.

/**
 * Whether `key` (a normalised email) can join `storeId`: `free`, already in this store
 * (`sameStore`, with their record), or `unavailable` (another store, a pending store request, or
 * the platform admin). The caller never learns which, so nothing about other stores leaks.
 */
export async function emailAvailability(
  tx: Transaction,
  db: Firestore,
  key: string,
  storeId: string,
  platformAdminEmail: string,
  /** The uid whose own pending request does not count (the one being approved). */
  ignoreRequestOf?: string
): Promise<{ kind: 'free' } | { kind: 'sameStore', member: Member } | { kind: 'unavailable' }> {
  if (isSameEmail(key, platformAdminEmail)) return { kind: 'unavailable' }
  const [member, pending] = await Promise.all([
    tx.get(db.collection(MEMBERS).doc(key)),
    tx.get(db.collection(STORE_REQUESTS).where('requesterEmail', '==', key).where('status', '==', 'pending').limit(2))
  ])
  if (member.exists) {
    const parsed = parseMember({ ...member.data(), email: key })
    if (member.get('storeId') !== storeId || !parsed) return { kind: 'unavailable' }
    return { kind: 'sameStore', member: parsed }
  }
  return pending.docs.some(doc => doc.id !== ignoreRequestOf) ? { kind: 'unavailable' } : { kind: 'free' }
}

/** The stored fields of a new member. */
export function newMemberData(key: string, storeId: string, role: Member['role'], addedBy: string, now: Date) {
  return { email: key, storeId, role, addedAt: now.toISOString(), addedBy, revision: 1 }
}
