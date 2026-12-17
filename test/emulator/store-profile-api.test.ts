import type { Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { clearStores, PLATFORM_ADMIN_EMAIL, seedStore, startServer, type TestServer } from './helpers/server'

// Store profile over HTTP (docs/features/10-store-profile-and-quote-pdf.md). Fictitious data only.
// No storage bucket is configured in tests: logo uploads answer 503 logoUnavailable.

let server: TestServer
let db: Firestore

const ANA = 'ana.admin@example.com' // admin of loja-a
const BIA = 'bia.funcionaria@example.com' // employee of loja-a
const CAIO = 'caio.loja.b@example.com' // admin of loja-b
const NEW = 'nova.pessoa@example.com'

const profileBody = (overrides: Record<string, unknown> = {}) => ({
  displayName: 'Loja Exemplo',
  document: '00000000000191',
  phone: '11900000000',
  email: 'contato@lojaexemplo.com.br',
  address: 'Rua das Flores, 100',
  website: '',
  validityDays: 10,
  defaultNotes: 'Pagamento na entrega.',
  pdfColor: 'blue',
  revision: 0,
  ...overrides
})

beforeAll(async () => {
  server = await startServer('/api/store/profile')
  db = getFirestoreFor('demo-orcaflex')
}, 40_000)

beforeEach(async () => {
  await clearStores(db)
  await seedStore(db, 'loja-a', [{ email: ANA, role: 'admin' }, { email: BIA, role: 'employee' }])
  await seedStore(db, 'loja-b', [{ email: CAIO, role: 'admin' }])
})

afterAll(async () => {
  server?.stop()
  if (db) await clearStores(db)
  await resetFirestoreForTests()
})

describe('who may call', () => {
  it('lets any member read and only admins write', async () => {
    expect((await server.callAs(BIA, 'GET', '/api/store/profile')).status).toBe(200)
    expect(await server.callAs(BIA, 'PUT', '/api/store/profile', profileBody())).toEqual({ status: 403, body: { reason: 'forbidden' } })
    expect(await server.callAs(BIA, 'PUT', '/api/store/logo', { dataUrl: 'x' })).toEqual({ status: 403, body: { reason: 'forbidden' } })
    expect(await server.callAs(BIA, 'DELETE', '/api/store/logo')).toEqual({ status: 403, body: { reason: 'forbidden' } })
    for (const email of [NEW, PLATFORM_ADMIN_EMAIL]) {
      expect((await server.callAs(email, 'GET', '/api/store/profile')).body).toEqual({ reason: 'noStore' })
    }
  })
})

describe('profile', () => {
  it('starts with the store name and 7 days, then saves with revision checks', async () => {
    expect(await server.callAs(ANA, 'GET', '/api/store/profile')).toEqual({
      status: 200,
      body: {
        logoUploads: false,
        profile: { displayName: 'Loja loja-a', document: '', phone: '', email: '', address: '', website: '', validityDays: 7, defaultNotes: '', pdfColor: 'teal', hasLogo: false, revision: 0 }
      }
    })
    const saved = await server.callAs(ANA, 'PUT', '/api/store/profile', profileBody())
    expect(saved).toMatchObject({ status: 200, body: { displayName: 'Loja Exemplo', validityDays: 10, revision: 1, hasLogo: false } })
    expect(await server.callAs(ANA, 'PUT', '/api/store/profile', profileBody())).toEqual({ status: 409, body: { reason: 'conflict' } })
    // Another store does not see it.
    expect((await server.callAs(CAIO, 'GET', '/api/store/profile')).body).toMatchObject({ profile: { displayName: 'Loja loja-b', revision: 0 } })
  })

  it('answers 400 for bad bodies and invalid fields', async () => {
    expect(await server.callAs(ANA, 'PUT', '/api/store/profile', { ...profileBody(), hasLogo: true })).toEqual({ status: 400, body: { reason: 'badRequest' } })
    const invalid = await server.callAs(ANA, 'PUT', '/api/store/profile', profileBody({ document: '123', validityDays: 0 }))
    expect(invalid).toEqual({ status: 400, body: { reason: 'invalid', errors: { document: 'Informe um CPF ou CNPJ válido.', validityDays: 'Use um número de 1 a 365.' } } })
  })

  it('refuses logo uploads until storage is configured', async () => {
    expect(await server.callAs(ANA, 'PUT', '/api/store/logo', { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' })).toEqual({ status: 503, body: { reason: 'logoUnavailable' } })
    expect(await server.callAs(ANA, 'GET', '/api/store/logo')).toEqual({ status: 404, body: { reason: 'notFound' } })
  })

  it('copies the validity and notes into new quotes', async () => {
    await server.callAs(ANA, 'PUT', '/api/store/profile', profileBody())
    const reply = await server.callAs(BIA, 'POST', '/api/quotes', {
      customer: { name: 'Maria Souza', phone: '11900000001' },
      lines: [{ id: 'l1', origin: { kind: 'custom' }, name: 'Kit', quantity: 1, items: [{ itemId: 'i1', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 1 }] }]
    })
    expect(reply.status).toBe(201)
    expect(reply.body).toMatchObject({ notes: 'Pagamento na entrega.', validUntil: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
  })
})
