/** Where the app goes after sign-in when no (safe) page was asked for. */
export const DEFAULT_PATH = '/orcamentos'

const MAX_LENGTH = 2048

/**
 * The page to open after sign-in, from the login page's `redirect` query. Only paths inside this
 * app are accepted (no other site, no protocol-relative `//`, no backslash or control characters,
 * not the login page itself); anything else opens the home page, so the link cannot be used to
 * send someone elsewhere (open redirect).
 */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string' || value.length > MAX_LENGTH) return DEFAULT_PATH
  if (!value.startsWith('/') || value.startsWith('//')) return DEFAULT_PATH
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001F\u007F]/.test(value)) return DEFAULT_PATH
  const path = value.split(/[?#]/)[0]!
  if (path === '/login' || path.startsWith('/login/')) return DEFAULT_PATH
  return value
}
