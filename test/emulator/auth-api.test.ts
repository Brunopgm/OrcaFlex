import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { resetFirestoreForTests } from '../../server/utils/firestore'
import { signIn, signInWithPassword, startServer, type TestServer } from './helpers/server'

// Sign-in check over HTTP (docs/features/03c-screens-on-api-and-login.md): the built server
// against the Auth and Firestore emulators. Every /api path refuses a request without a valid
// Firebase ID token before any route runs. Fictitious users only.

let server: TestServer

/** An unsigned JWT like the Auth emulator's, with chosen claims (the emulator skips signatures, not claims). */
function fakeToken(claims: Record<string, unknown>): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const payload = {
    iss: 'https://securetoken.google.com/demo-orcaflex',
    aud: 'demo-orcaflex',
    sub: 'fake-user',
    user_id: 'fake-user',
    auth_time: now - 10,
    iat: now - 10,
    exp: now + 3600,
    ...claims
  }
  return `${part({ alg: 'none', typ: 'JWT' })}.${part(payload)}.`
}

const ROUTES = [
  ['GET', '/api/catalog'],
  ['POST', '/api/catalog/items'],
  ['PUT', '/api/catalog/items/abc'],
  ['DELETE', '/api/catalog/items/abc?revision=1'],
  ['POST', '/api/catalog/models'],
  ['PUT', '/api/catalog/models/abc'],
  ['DELETE', '/api/catalog/models/abc?revision=1'],
  ['GET', '/api/quotes'],
  ['POST', '/api/quotes'],
  ['PUT', '/api/quotes/abc'],
  ['PATCH', '/api/quotes'],
  ['GET', '/api/unknown'],
  ['GET', '/API/catalog']
] as const

const UNAUTHENTICATED = { status: 401, body: { reason: 'unauthenticated' } }

beforeAll(async () => {
  server = await startServer()
}, 40_000)

afterAll(async () => {
  server?.stop()
  await resetFirestoreForTests()
})

describe('without a valid sign-in', () => {
  it.each(ROUTES)('%s %s without a token → 401', async (method, path) => {
    expect(await server.callWithHeaders({}, method, path, method === 'POST' || method === 'PUT' ? {} : undefined)).toEqual(UNAUTHENTICATED)
  })

  it.each([
    ['another scheme', 'Basic dXNlcjpzZW5oYQ=='],
    ['a malformed token', 'Bearer not-a-token'],
    ['a token for another project', `Bearer ${fakeToken({ aud: 'outro-projeto', iss: 'https://securetoken.google.com/outro-projeto' })}`],
    ['an expired token', `Bearer ${fakeToken({ iat: 1_700_000_000, auth_time: 1_700_000_000, exp: 1_700_003_600 })}`]
  ])('refuses %s', async (_case, authorization) => {
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/catalog')).toEqual(UNAUTHENTICATED)
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/quotes')).toEqual(UNAUTHENTICATED)
  })

  it('refuses a sign-in that is not Google (email and password)', async () => {
    const authorization = `Bearer ${await signInWithPassword()}`
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/catalog')).toEqual(UNAUTHENTICATED)
  })

  it('refuses a real Google sign-in whose email is not verified', async () => {
    // Issued by the Auth emulator for an existing user, so only the email_verified check can refuse it.
    const authorization = `Bearer ${await signIn(`nao.verificado+${Date.now()}@example.com`, 'Não Verificado', false)}`
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/catalog')).toEqual(UNAUTHENTICATED)
  })

  it('serves pages without a token (the app guards them itself)', async () => {
    const reply = await fetch(`${server.baseUrl}/login`)
    expect(reply.status).toBe(200)
  })
})

describe('with a valid sign-in', () => {
  it('passes the sign-in check; store data then needs a store (ADR 0007)', async () => {
    const authorization = `Bearer ${await signIn()}`
    const noStore = { status: 403, body: { reason: 'noStore' } }
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/catalog')).toEqual(noStore)
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/quotes')).toEqual(noStore)
    expect(await server.callWithHeaders({ authorization }, 'GET', '/api/unknown')).toEqual({ status: 404, body: { reason: 'notFound' } })
  })
})

