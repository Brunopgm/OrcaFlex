import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import type { Firestore } from 'firebase-admin/firestore'

// Shared by the HTTP tests: starts the built Nuxt server (.output, from `npm run build`, which
// `npm run test:emulator` runs first) on a free port, talking to the Firestore emulator.

const SERVER = '.output/server/index.mjs'

export interface Reply {
  status: number
  // Parsed JSON from the server; the assertions check its shape.
  body: Record<string, unknown> & { items?: unknown, models?: unknown, quotes?: unknown } | null
}

export interface TestServer {
  call: (method: string, path: string, body?: unknown, raw?: string) => Promise<Reply>
  stop: () => void
}

export function requireEmulator(): void {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_HOST is not set: run these tests with `npm run test:emulator`.')
  }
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

/** Starts the server and waits until it answers; `probePath` must answer 405 without Firestore. */
export async function startServer(probePath = '/api/catalog'): Promise<TestServer> {
  requireEmulator()
  if (!existsSync(SERVER)) throw new Error(`${SERVER} is missing: run \`npm run build\` first.`)

  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  let log = ''
  const child: ChildProcess = spawn(process.execPath, [SERVER], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', NUXT_FIREBASE_PROJECT_ID: 'demo-orcaflex' },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  child.stdout?.on('data', chunk => (log += chunk))
  child.stderr?.on('data', chunk => (log += chunk))

  async function call(method: string, path: string, body?: unknown, raw?: string): Promise<Reply> {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: body !== undefined || raw !== undefined ? { 'content-type': 'application/json' } : {},
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body))
    })
    const text = await response.text()
    return { status: response.status, body: text ? JSON.parse(text) : null }
  }

  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${base}${probePath}`, { method: 'PATCH' })).status === 405) {
        return { call, stop: () => child.kill() }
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
