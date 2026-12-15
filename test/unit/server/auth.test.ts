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
  it('returns the verified user', async () => {
    const verify = vi.fn().mockResolvedValue({ uid: 'user-1', email: 'pessoa.teste@example.com', name: 'x' })
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toEqual(user)
    expect(verify).toHaveBeenCalledWith('abc.def.ghi')
  })

  it('accepts a user without email', async () => {
    const verify = vi.fn().mockResolvedValue({ uid: 'user-2' })
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toEqual({ uid: 'user-2' })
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

  it('refuses a verified token without uid', async () => {
    const verify = vi.fn().mockResolvedValue({ uid: '' })
    await expect(authenticate('Bearer abc.def.ghi', verify)).resolves.toBeUndefined()
  })
})

describe('unauthenticated response', () => {
  it('is 401 with the reason', () => {
    expect(failure('unauthenticated')).toEqual({ status: 401, body: { reason: 'unauthenticated' } })
  })
})
