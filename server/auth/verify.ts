// Sign-in check for the API (docs/features/03c-screens-on-api-and-login.md): every request under
// /api must carry `Authorization: Bearer <Firebase ID token>`, verified by the Admin SDK. Since
// step 7 (ADR 0007) only Google sign-ins with a verified email are accepted: the email decides
// which store the person belongs to.

/** The signed-in user a request runs for (`event.context.user`). Personal data: never logged. */
export interface AuthUser {
  uid: string
  email: string
  /** Their Google name, when the token has one. */
  name?: string
}

/** The claims of a verified Firebase ID token that the check reads. */
export interface VerifiedToken {
  uid: string
  email?: string
  email_verified?: boolean
  name?: unknown
  firebase?: { sign_in_provider?: string }
}

/** Checks a Firebase ID token (signature, expiry, audience, revocation); throws when it is not valid. */
export type TokenVerifier = (token: string) => Promise<VerifiedToken>

// Firebase ID tokens are JWTs: base64url parts joined by dots. Anything else is refused unread.
const BEARER = /^Bearer ([\w-]+\.[\w-]+\.[\w-]*)$/
const MAX_HEADER_LENGTH = 4096

/** True for every path the API serves (any case, repeated slashes and dot segments resolved). */
export function requiresSignIn(path: string): boolean {
  let pathname: string
  try {
    const collapsed = path.replace(/\/{2,}/g, '/')
    pathname = decodeURIComponent(new URL(collapsed, 'http://localhost').pathname).toLowerCase()
  }
  catch {
    // Undecodable path: treat it as protected rather than guess.
    return true
  }
  return pathname === '/api' || pathname.startsWith('/api/')
}

/** The verified user, or undefined when the header is missing, malformed or the token is refused. */
export async function authenticate(header: string | undefined, verify: TokenVerifier): Promise<AuthUser | undefined> {
  if (!header || header.length > MAX_HEADER_LENGTH) return undefined
  const match = BEARER.exec(header)
  if (!match) return undefined
  try {
    const decoded = await verify(match[1]!)
    if (!decoded.uid || !decoded.email || decoded.email_verified !== true) return undefined
    if (decoded.firebase?.sign_in_provider !== 'google.com') {
      console.warn('[auth] token refused:', 'not-google')
      return undefined
    }
    const user: AuthUser = { uid: decoded.uid, email: decoded.email }
    return typeof decoded.name === 'string' && decoded.name.trim() ? { ...user, name: decoded.name } : user
  }
  catch (error) {
    // Never the token or the message (it can quote the token): only Firebase's error code.
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unknown'
    const response = typeof error === 'object' && error !== null && 'httpResponse' in error
      ? error.httpResponse
      : undefined
    const status = typeof response === 'object' && response !== null && 'status' in response
      ? response.status
      : undefined
    if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) {
      console.warn('[auth] token refused:', code, `http-${status}`)
    }
    else {
      console.warn('[auth] token refused:', code)
    }
    return undefined
  }
}
