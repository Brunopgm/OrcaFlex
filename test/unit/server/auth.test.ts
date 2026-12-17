import { afterEach, describe, expect, it, vi } from 'vitest'
import { authenticate, requiresSignIn } from '../../../server/auth/verify'
import { failure } from '../../../server/http'

// Fictitious users only.
const user = { uid: 'user-1', email: 'pessoa.teste@example.com' }

afterEach(() => {
  vi.restoreAllMocks()
})

describe('requiresSignIn', () => {
  it.each([
    '/api', '/api/', '/api/catalog', '/api/catalog/items/abc?revision=1', '/api/quotes',
    '/API/quotes', '//api/quotes', '/x/../api/quotes', '/api/unknown/path', '/api?x=1'
  ])('protects %s', (path) => {
    expect(requiresSignIn(path)).toBe(true)
  })

  it.each(['/', '/login', '/orcamentos', '/cadastros', '/_nuxt/entry.js', '/apis', '/favicon.ico', '/robots.txt'])(
    'leaves %s public',
    (path) => {
      expect(requiresSignIn(path)).toBe(false)
    }
  )
})

describe('authenticate', () => {
  /** What the Admin SDK returns for a verified Google sign-in (fictitious person). */
  const google = (extra: object = {}) => ({
    uid: 'user-1',
    email: 'pessoa.teste@example.com',
    email_verified: true,
    name: 'Pessoa Teste',
    firebase: { sign_in_provider: 'google.com' },
    ...extra
  })

  it('returns the verified Google user, with their name', async () => {
    const verify = vi.fn().mockResolvedValue(google())
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toEqual({ ...user, name: 'Pessoa Teste' })
    expect(verify).toHaveBeenCalledWith('abc.def.ghi')
  })

  it('accepts a Google user without a name', async () => {
    const verify = vi.fn().mockResolvedValue(google({ name: undefined }))
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toEqual(user)
  })

  it.each([
    ['without email', { email: undefined }],
    ['with an unverified email', { email_verified: false }],
    ['without email_verified', { email_verified: undefined }],
    ['signed in with a password', { firebase: { sign_in_provider: 'password' } }],
    ['signed in anonymously', { firebase: { sign_in_provider: 'anonymous' } }],
    ['with a custom token', { firebase: { sign_in_provider: 'custom' } }],
    ['without provider', { firebase: undefined }]
  ])('refuses a token %s', async (_case, extra) => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const verify = vi.fn().mockResolvedValue(google(extra))
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toBeUndefined()
    expect(JSON.stringify(log.mock.calls)).not.toContain('pessoa.teste')
  })

  it.each([
    undefined, '', 'abc.def.ghi', 'Basic abc', 'Bearer', 'Bearer ', 'Bearer  abc', 'bearer abc.def.ghi',
    'Bearer abc def', 'Bearer abc<script>', `Bearer ${'a'.repeat(5000)}`
  ])('refuses header %j without calling the verifier', async (header) => {
    const verify = vi.fn()
    await expect(authenticate(header, verify)).resolves.toBeUndefined()
    expect(verify).not.toHaveBeenCalled()
  })

  it('refuses a token the verifier rejects, logging only the error code', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const verify = vi.fn().mockRejectedValue(Object.assign(new Error('Firebase ID token has expired: abc.def.ghi'), { code: 'auth/id-token-expired' }))
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toBeUndefined()
    expect(log).toHaveBeenCalledWith('[auth] token refused:', 'auth/id-token-expired')
    expect(JSON.stringify(log.mock.calls)).not.toContain('abc.def.ghi')
  })

  it('logs only the HTTP status alongside an Auth error code when the SDK provides one', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const verify = vi.fn().mockRejectedValue(Object.assign(new Error('response includes private details'), {
      code: 'auth/internal-error',
      httpResponse: { status: 500, data: { message: 'private response details' } }
    }))

    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toBeUndefined()

    expect(log).toHaveBeenCalledWith('[auth] token refused:', 'auth/internal-error', 'http-500')
    expect(JSON.stringify(log.mock.calls)).not.toContain('private response details')
  })

  it('refuses a verified token without uid', async () => {
    const verify = vi.fn().mockResolvedValue(google({ uid: '' }))
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toBeUndefined()
  })
})

describe('unauthenticated response', () => {
  it('is 401 with the reason', () => {
    expect(failure('unauthenticated')).toEqual({ status: 401, body: { reason: 'unauthenticated' } })
  })
})
