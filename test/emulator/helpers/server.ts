import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import type { Firestore } from 'firebase-admin/firestore'

// Shared by the HTTP tests: starts the built Nuxt server (.output, from `npm run build`, which
// `npm run test:emulator` runs first) on a free port, talking to the Firestore and Auth emulators.
// `call` signs in first (a fictitious emulator user) and sends its ID token, as the app does;
// `callWithHeaders` sends exactly the headers given, to test the sign-in check itself.

const SERVER = '.output/server/index.mjs'

export interface Reply {
  status: number
  // Parsed JSON from the server; the assertions check its shape.
  body: Record<string, unknown> & { items?: unknown, models?: unknown, quotes?: unknown } | null
}

export interface TestServer {
  call: (method: string, path: string, body?: unknown, raw?: string) => Promise<Reply>
  callWithHeaders: (headers: Record<string, string>, method: string, path: string, body?: unknown) => Promise<Reply>
  baseUrl: string
  stop: () => void
}

const PROJECT_ID = 'demo-orcaflex'
/** The fictitious platform admin the test server is configured with (ADR 0007). */
export const PLATFORM_ADMIN_EMAIL = 'plataforma.teste@example.com'

export function requireEmulator(): void {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_HOST or FIREBASE_AUTH_EMULATOR_HOST is not set: run these tests with `npm run test:emulator`.')
  }
}

let people = 0

/**
 * Signs a fictitious person in to the Auth emulator **with Google** (the emulator accepts an
 * unsigned Google ID token) and returns their Firebase ID token. The same email always gets the
 * same account; a new email creates one.
 */
export async function signIn(email = `pessoa.teste+${Date.now()}.${people++}@example.com`, name = 'Pessoa Teste'): Promise<string> {
  requireEmulator()
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST
  const googleToken = JSON.stringify({ sub: `google-${email}`, email, email_verified: true, name })
  const response = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      postBody: `id_token=${encodeURIComponent(googleToken)}&providerId=google.com`,
      requestUri: 'http://127.0.0.1',
      returnIdpCredential: true,
      returnSecureToken: true
    })
  })
  const body = await response.json() as { idToken?: string }
  if (!response.ok || !body.idToken) throw new Error(`Auth emulator Google sign-in failed (${response.status})`)
  return body.idToken
}

/** Creates a fictitious email-and-password user (not Google): the API must refuse it. */
export async function signInWithPassword(email = `senha.teste+${Date.now()}@example.com`): Promise<string> {
  requireEmulator()
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST
  const response = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'senha-de-teste', returnSecureToken: true })
  })
  const body = await response.json() as { idToken?: string }
  if (!response.ok || !body.idToken) throw new Error(`Auth emulator sign-up failed (${response.status})`)
  return body.idToken
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => resolve(port))
    })
  })
}

/** Starts the server and waits until it answers; `probePath` must answer 401 (no sign-in) without Firestore. */
export async function startServer(probePath = '/api/catalog'): Promise<TestServer> {
  requireEmulator()
  if (!existsSync(SERVER)) throw new Error(`${SERVER} is missing: run \`npm run build\` first.`)

  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  let log = ''
  const child: ChildProcess = spawn(process.execPath, [SERVER], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', NUXT_FIREBASE_PROJECT_ID: PROJECT_ID, NUXT_PLATFORM_ADMIN_EMAIL: PLATFORM_ADMIN_EMAIL },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  child.stdout?.on('data', chunk => (log += chunk))
  child.stderr?.on('data', chunk => (log += chunk))

  async function send(headers: Record<string, string>, method: string, path: string, body?: unknown, raw?: string): Promise<Reply> {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: body !== undefined || raw !== undefined ? { ...headers, 'content-type': 'application/json' } : headers,
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body))
    })
    const text = await response.text()
    return { status: response.status, body: text ? JSON.parse(text) : null }
  }

  let token: string | undefined
  async function call(method: string, path: string, body?: unknown, raw?: string): Promise<Reply> {
    token ??= await signIn()
    return send({ authorization: `Bearer ${token}` }, method, path, body, raw)
  }
  const callWithHeaders: TestServer['callWithHeaders'] = (headers, method, path, body) => send(headers, method, path, body)

  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${base}${probePath}`, { method: 'PATCH' })).status === 401) {
        return { call, callWithHeaders, baseUrl: base, stop: () => child.kill() }
      }
    }
    catch {
      // not listening yet
    }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  child.kill()
  throw new Error(`Nuxt server did not start:\n${log}`)
}

/** Deletes every document of the given collections. */
export async function clearCollections(db: Firestore, names: readonly string[]): Promise<void> {
  for (const name of names) {
    const docs = await db.collection(name).listDocuments()
    await Promise.all(docs.map(doc => doc.delete()))
  }
}
