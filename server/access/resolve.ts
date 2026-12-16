import type { DocumentReference, Firestore } from 'firebase-admin/firestore'
import { emailKey, isSameEmail } from '#shared/access/email'
import { ROLES, STORE_STATUSES, type Role, type StoreStatus } from '#shared/access/types'
import type { AuthUser } from '../auth/verify'
import type { Access } from './guards'
import { MEMBERS, STORES } from './collections'

/**
 * What the signed-in person may reach (ADR 0007), read on every request so removals, role
 * changes and suspensions apply at once. The platform admin is the configured email; anyone else
 * is what their `members/{emailKey}` record says, or nobody.
 */
export async function resolveAccess(db: Firestore, user: AuthUser, platformAdminEmail: string): Promise<Access> {
  if (isSameEmail(user.email, platformAdminEmail)) return { kind: 'platformAdmin' }

  const key = emailKey(user.email)
  if (!key) return { kind: 'none' }

  const memberRef = db.collection(MEMBERS).doc(key)
  const member = await memberRef.get()
  if (!member.exists) return { kind: 'none' }

  const storeId = member.get('storeId')
  const role = member.get('role')
  if (typeof storeId !== 'string' || !storeId || !(ROLES as readonly unknown[]).includes(role)) {
    // Never the email: only that a record failed.
    console.error('[access] member record is invalid')
    return { kind: 'none' }
  }

  const store = await db.collection(STORES).doc(storeId).get()
  const status = store.get('status')
  if (!store.exists || !(STORE_STATUSES as readonly unknown[]).includes(status)) {
    console.error('[access] member points to a missing or invalid store')
    return { kind: 'none' }
  }

  await rememberPerson(memberRef, member.get('uid'), member.get('name'), user)
  return { kind: 'member', storeId, role: role as Role, storeStatus: status as StoreStatus }
}

/**
 * Fills in the member's uid and Google name once they sign in (shown in Equipe). Best effort:
 * a failed write never blocks the request, and nothing personal is logged.
 */
async function rememberPerson(
  ref: DocumentReference,
  storedUid: unknown,
  storedName: unknown,
  user: AuthUser
): Promise<void> {
  const changes: Record<string, string> = {}
  if (storedUid !== user.uid) changes.uid = user.uid
  if (user.name && storedName !== user.name) changes.name = user.name
  if (Object.keys(changes).length === 0) return
  try {
    await ref.update(changes)
  }
  catch {
    console.warn('[access] could not record the member\'s name')
  }
}
