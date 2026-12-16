import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { emailKey } from '#shared/access/email'
import { parseMember } from '#shared/access/parse'
import type { AccessResult } from '#shared/access/results'
import { memberChangeFailure } from '#shared/access/rules'
import type { Member, MemberInput, Role } from '#shared/access/types'
import { MESSAGES, memberInputErrors, type MemberErrors } from '#shared/access/validation'
import { MEMBERS } from './collections'
import { emailAvailability, newMemberData } from './membership'

// A store's team, managed by its admins (docs/features/07-stores-and-roles.md, "Equipe").
// `storeId` always comes from the caller's access. Emails and names are never logged.

/** A stored member record is broken; nothing is returned or changed. */
export class CorruptTeamError extends Error {
  override name = 'CorruptTeamError'
}

async function readTeam(db: Firestore, storeId: string, tx?: Transaction): Promise<Member[]> {
  const query = db.collection(MEMBERS).where('storeId', '==', storeId)
  const snapshot = tx ? await tx.get(query) : await query.get()
  return snapshot.docs.map((doc) => {
    const member = parseMember({ ...doc.data(), email: doc.id })
    if (!member) throw new CorruptTeamError('Stored member failed validation.')
    return member
  }).sort((a, b) => a.email.localeCompare(b.email))
}

async function transaction<T, E = never>(db: Firestore, label: string, run: (tx: Transaction) => Promise<AccessResult<T, E>>): Promise<AccessResult<T, E>> {
  try {
    return await db.runTransaction(run)
  }
  catch (error) {
    console.error(`[team] ${label} failed:`, error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error')
    return { ok: false, reason: 'saveFailed' }
  }
}

export function loadTeam(db: Firestore, storeId: string): Promise<Member[]> {
  return readTeam(db, storeId)
}

/** Pre-authorises an email in this store; it joins when that Google account signs in. */
export function addMember(
  db: Firestore,
  storeId: string,
  input: MemberInput,
  addedBy: string,
  platformAdminEmail: string,
  now: () => Date = () => new Date()
): Promise<AccessResult<Member, MemberErrors>> {
  const errors = memberInputErrors(input)
  const key = emailKey(input.email)
  if (Object.keys(errors).length > 0 || !key) return Promise.resolve({ ok: false, reason: 'invalid', errors })

  return transaction<Member, MemberErrors>(db, 'add', async (tx) => {
    const availability = await emailAvailability(tx, db, key, storeId, platformAdminEmail)
    if (availability.kind === 'sameStore') return { ok: false, reason: 'invalid', errors: { email: MESSAGES.alreadyInTeam } }
    if (availability.kind === 'unavailable') return { ok: false, reason: 'unavailable' }
    const data = newMemberData(key, storeId, input.role, addedBy, now())
    tx.set(db.collection(MEMBERS).doc(key), data)
    return { ok: true, value: { email: key, role: data.role, addedAt: data.addedAt, revision: 1 } }
  })
}

/**
 * Changes a member's role (`newRole`) or removes them (`null`), checking the revision the admin
 * saw and that the store keeps an admin. A member of another store is `notFound` here.
 */
function changeMember(db: Firestore, storeId: string, key: string, newRole: Role | null, revision: number): Promise<AccessResult<Member | undefined>> {
  return transaction<Member | undefined>(db, newRole ? 'role change' : 'remove', async (tx) => {
    const team = await readTeam(db, storeId, tx)
    const current = team.find(member => member.email === key)
    if (!current) return { ok: false, reason: 'notFound' }
    if (current.revision !== revision) return { ok: false, reason: 'conflict' }
    if (memberChangeFailure(team, key, newRole)) return { ok: false, reason: 'lastAdmin' }

    const ref = db.collection(MEMBERS).doc(key)
    if (newRole === null) {
      tx.delete(ref)
      return { ok: true, value: undefined }
    }
    if (current.role === newRole) return { ok: true, value: current }
    tx.update(ref, { role: newRole, revision: revision + 1 })
    return { ok: true, value: { ...current, role: newRole, revision: revision + 1 } }
  })
}

export function changeMemberRole(db: Firestore, storeId: string, key: string, role: Role, revision: number) {
  return changeMember(db, storeId, key, role, revision) as Promise<AccessResult<Member>>
}

export function removeMember(db: Firestore, storeId: string, key: string, revision: number) {
  return changeMember(db, storeId, key, null, revision) as Promise<AccessResult<undefined>>
}
