import { emailKey } from '#shared/access/email'
import { ROLES, STORE_STATUSES, type MemberInput, type Role, type StoreStatus } from '#shared/access/types'
import type { Parsed } from '../catalog/request'

// Strict parsing of untrusted request data for the access routes. Only the JSON shape is checked
// here; business rules stay in shared/access.

const bad = { ok: false } as const
const good = <T>(value: T): Parsed<T> => ({ ok: true, value })

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const hasOnly = (fields: Fields, allowed: readonly string[]) => Object.keys(fields).every(key => allowed.includes(key))
const isRevision = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1
/** Longer than any valid value: the business rules give the real message. */
const MAX_TEXT = 1000

const isText = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_TEXT
const isRole = (value: unknown): value is Role => (ROLES as readonly unknown[]).includes(value)

/** `{ storeName }` for a store request. */
export function parseStoreRequest(body: unknown): Parsed<string> {
  if (!isFields(body) || !hasOnly(body, ['storeName']) || !isText(body.storeName)) return bad
  return good(body.storeName)
}

/**
 * `{ storeName, createdAt }` of the store request the platform admin saw, sent with an approval so
 * a request replaced after it was shown is never approved unseen.
 */
export function parseApprovalCheck(body: unknown): Parsed<{ storeName: string, createdAt: string }> {
  if (!isFields(body) || !hasOnly(body, ['storeName', 'createdAt']) || !isText(body.storeName) || !isText(body.createdAt)) return bad
  return good({ storeName: body.storeName, createdAt: body.createdAt })
}

/** `{ email, role }` to add a person. The email is checked by the business rules. */
export function parseMemberInput(body: unknown): Parsed<MemberInput> {
  if (!isFields(body) || !hasOnly(body, ['email', 'role']) || !isText(body.email) || typeof body.role !== 'string') return bad
  return good({ email: body.email, role: body.role as Role })
}

/** `{ role, revision }` to change a person's role. */
export function parseRoleChange(body: unknown): Parsed<{ role: Role, revision: number }> {
  if (!isFields(body) || !hasOnly(body, ['role', 'revision']) || !isRole(body.role) || !isRevision(body.revision)) return bad
  return good({ role: body.role, revision: body.revision })
}

/** `{ status, revision }` to suspend or reactivate a store. */
export function parseStoreStatusChange(body: unknown): Parsed<{ status: StoreStatus, revision: number }> {
  if (!isFields(body) || !hasOnly(body, ['status', 'revision']) || !isRevision(body.revision)) return bad
  if (!(STORE_STATUSES as readonly unknown[]).includes(body.status)) return bad
  return good({ status: body.status as StoreStatus, revision: body.revision })
}

/** `{ email }` for the platform admin's recovery admin. */
export function parseAdminEmail(body: unknown): Parsed<string> {
  if (!isFields(body) || !hasOnly(body, ['email']) || !isText(body.email)) return bad
  return good(body.email)
}

/** A member's key from the path (`/api/team/:emailKey`, URL-encoded). */
export function parseEmailKeyParam(value: unknown): Parsed<string> {
  if (typeof value !== 'string' || value.length > MAX_TEXT) return bad
  let decoded: string
  try {
    decoded = decodeURIComponent(value)
  }
  catch {
    return bad
  }
  const key = emailKey(decoded)
  return key && key === decoded ? good(key) : bad
}
