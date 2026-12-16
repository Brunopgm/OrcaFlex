import { isValidEmail } from '../quotes/phone'

/** RFC 5321 limit for a whole address. */
export const MAX_EMAIL_LENGTH = 254

/**
 * The email as it is stored and compared (trimmed, lower case), which is also the member's
 * Firestore document ID, or null when it is not an email or cannot be a document ID.
 */
export function emailKey(email: unknown): string | null {
  if (typeof email !== 'string') return null
  const key = email.trim().toLowerCase()
  if (key.length > MAX_EMAIL_LENGTH || key.includes('/') || !isValidEmail(key)) return null
  return key
}

/** True when both are emails and the same one, ignoring case and surrounding spaces. */
export function isSameEmail(a: unknown, b: unknown): boolean {
  const left = emailKey(a)
  return left !== null && left === emailKey(b)
}
