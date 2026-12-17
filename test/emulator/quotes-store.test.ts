import { FieldValue, type Firestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'
import { storeCollection } from '../../server/access/collections'
import { COUNTERS, loadQuotes, QUOTE_COUNTER, QUOTES, saveQuote } from '../../server/quotes/firestore-quotes'
import type { Quote, QuoteLine } from '#shared/quotes/types'
import { CUSTOMER_MESSAGES, QUOTE_MESSAGES } from '#shared/quotes/validation'
import { padraoLine, quoteInput } from '../unit/quotes/fixtures'
import { requireEmulator } from './helpers/server'
import { storeAccess } from './helpers/actors'
import { HISTORY } from '../../server/history/firestore-history'

// Runs only inside `npm run test:emulator`. Fictitious customers only.

let db: Firestore
// Every quote belongs to a store (ADR 0007); these tests use one.
const STORE = 'loja-teste'
const ADMIN = storeAccess(STORE, 'admin', 'admin.teste@example.com', 'Admin Teste')
const EMPLOYEE = storeAccess(STORE, 'employee', 'funcionario.teste@example.com', 'Funcionário Teste')
const OTHER_EMPLOYEE = storeAccess(STORE, 'employee', 'outro.teste@example.com', 'Outro Teste')
const clear = () => db.recursiveDelete(db.collection('stores'))
const fixedNow = () => new Date('2026-12-14T12:00:00.000Z')

/** Model line priced by its fixed price × quantity (custom products cannot have a fixed price). */
function fixedLine(id: string, fixedPriceCents: number, quantity = 1): QuoteLine {
  return {
    id,
    origin: { kind: 'model', modelId: 'model-a' },
    name: 'Modelo de teste',
    items: [{ itemId: 'item-a', name: 'Item', pricingUnit: 'perUnit', priceCents: 100, quantity: 1 }],
    fixedPriceCents,
    quantity
  }
}

async function created(promise: ReturnType<typeof saveQuote>): Promise<Quote> {
  const result = await promise
  if (!result.ok) throw new Error(`expected success, got ${JSON.stringify(result)}`)
  return result.value
}

beforeAll(() => {
  requireEmulator()
  db = getFirestoreFor('demo-orcaflex')
})

beforeEach(clear)

afterAll(async () => {
  await clear()
  await resetFirestoreForTests()
})

describe('create', () => {
  it('numbers quotes 1, 2, … and computes the total', async () => {
    const first = await created(saveQuote(db, ADMIN, quoteInput(), undefined, fixedNow))
    expect(first).toMatchObject({ number: 1, createdAt: '2026-12-14T12:00:00.000Z', totalCents: 58600, revision: 1 })
    expect((await created(saveQuote(db, ADMIN, quoteInput()))).number).toBe(2)
    expect((await storeCollection(db, STORE, COUNTERS).doc(QUOTE_COUNTER).get()).data()).toEqual({ lastNumber: 2 })
  })

  it('stores the quote without its id and trims names', async () => {
    const input = quoteInput({ customer: { name: '  Maria Souza ', phone: '11900000001', email: ' maria@exemplo.com ' } })
    const quote = await created(saveQuote(db, ADMIN, input))
    expect(quote.customer).toEqual({ name: 'Maria Souza', phone: '11900000001', email: 'maria@exemplo.com' })
    const { id: _id, ...data } = quote
    expect((await storeCollection(db, STORE, QUOTES).doc(quote.id).get()).data()).toEqual(data)
  })

  // Ten transactions retry against one counter: on a slow emulator (e.g. Java in a container)
  // this takes longer than Vitest's default 5 s, and a timeout would let the still-running
  // creates leak into the next test. Hence the longer limit.
  it('gives concurrent creates different consecutive numbers', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => saveQuote(db, ADMIN, quoteInput())))
    expect(results.every(result => result.ok)).toBe(true)
    const numbers = results.map(result => (result as { value: Quote }).value.number).sort((a, b) => a - b)
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  }, 30_000)

  it.each([
    ['empty name', quoteInput({ customer: { name: ' ', phone: '11900000001' } }), { name: CUSTOMER_MESSAGES.nameRequired }],
    ['bad phone', quoteInput({ customer: { name: 'Maria', phone: '119' } }), { phone: CUSTOMER_MESSAGES.phoneInvalid }],
    ['bad email', quoteInput({ customer: { name: 'Maria', phone: '11900000001', email: 'x' } }), { email: CUSTOMER_MESSAGES.emailInvalid }],
    ['no lines', quoteInput({ lines: [] }), { lines: QUOTE_MESSAGES.linesRequired }],
    ['repeated line id', quoteInput({ lines: [padraoLine('a'), padraoLine('a')] }), { lines: QUOTE_MESSAGES.invalidLines }],
    ['missing measurements', quoteInput({ lines: [{ ...padraoLine(), items: padraoLine().items.map(({ widthCm: _w, ...item }) => item) }] }), { lines: QUOTE_MESSAGES.invalidLines }],
    ['a per-metre item without length', quoteInput({ lines: [{ id: 'p', origin: { kind: 'custom' }, name: 'Moldura', quantity: 1, items: [{ itemId: 'item-perfil', name: 'Perfil', pricingUnit: 'perMeter', priceCents: 2500, quantity: 2 }] }] }), { lines: QUOTE_MESSAGES.invalidLines }],
    ['subtotal over the limit', quoteInput({ lines: [fixedLine('a', 100_000_000, 2)] }), { lines: QUOTE_MESSAGES.subtotalOverLimit }],
    ['total over the limit', quoteInput({ lines: [fixedLine('a', 60_000_000), fixedLine('b', 60_000_000)] }), { total: QUOTE_MESSAGES.totalOverLimit }]
  ])('refuses %s (invalid) without writing', async (_label, input, errors) => {
    expect(await saveQuote(db, ADMIN, input)).toEqual({ ok: false, reason: 'invalid', errors })
    expect((await storeCollection(db, STORE, QUOTES).get()).size).toBe(0)
  })

  it('fails when the counter is corrupted', async () => {
    await storeCollection(db, STORE, COUNTERS).doc(QUOTE_COUNTER).set({ lastNumber: 'x' })
    expect(await saveQuote(db, ADMIN, quoteInput())).toEqual({ ok: false, reason: 'saveFailed' })
  })
})

describe('edit', () => {
  it('keeps number and createdAt, recomputes the total and adds 1 to the revision', async () => {
    const quote = await created(saveQuote(db, ADMIN, quoteInput(), undefined, fixedNow))
    const edited = await created(saveQuote(db, ADMIN, quoteInput({ lines: [{ ...padraoLine(), quantity: 1 }] }), { id: quote.id, revision: 1 }))
    expect(edited).toEqual({ ...quote, lines: [{ ...padraoLine(), quantity: 1 }], totalCents: 29300, revision: 2 })
  })

  it('refuses a stale revision and a missing quote', async () => {
    const quote = await created(saveQuote(db, ADMIN, quoteInput()))
    await created(saveQuote(db, ADMIN, quoteInput(), { id: quote.id, revision: 1 }))
    expect(await saveQuote(db, ADMIN, quoteInput(), { id: quote.id, revision: 1 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await saveQuote(db, ADMIN, quoteInput(), { id: 'missing', revision: 1 })).toEqual({ ok: false, reason: 'notFound' })
  })

  it('does not change the counter', async () => {
    const quote = await created(saveQuote(db, ADMIN, quoteInput()))
    await created(saveQuote(db, ADMIN, quoteInput(), { id: quote.id, revision: 1 }))
    expect((await storeCollection(db, STORE, COUNTERS).doc(QUOTE_COUNTER).get()).data()).toEqual({ lastNumber: 1 })
  })
})

describe('load', () => {
  it('returns no quotes, then the saved ones', async () => {
    expect(await loadQuotes(db, STORE)).toEqual([])
    const quote = await created(saveQuote(db, ADMIN, quoteInput()))
    expect(await loadQuotes(db, STORE)).toEqual([quote])
  })

  it('refuses a stored total that does not match the lines', async () => {
    const quote = await created(saveQuote(db, ADMIN, quoteInput()))
    await storeCollection(db, STORE, QUOTES).doc(quote.id).update({ totalCents: 1 })
    await expect(loadQuotes(db, STORE)).rejects.toThrow('Stored quotes failed validation.')
  })
})

describe('creator and permissions (ADR 0008)', () => {
  it('stores who created the quote and keeps it on edits by others', async () => {
    const quote = await created(saveQuote(db, EMPLOYEE, quoteInput()))
    expect(quote.createdBy).toEqual({ email: 'funcionario.teste@example.com', name: 'Funcionário Teste' })
    const edited = await created(saveQuote(db, ADMIN, quoteInput(), { id: quote.id, revision: 1 }))
    expect(edited.createdBy).toEqual(quote.createdBy)
  })

  it('lets an employee edit their own quote, not another person\'s', async () => {
    const own = await created(saveQuote(db, EMPLOYEE, quoteInput()))
    expect((await saveQuote(db, EMPLOYEE, quoteInput(), { id: own.id, revision: 1 })).ok).toBe(true)
    expect(await saveQuote(db, OTHER_EMPLOYEE, quoteInput(), { id: own.id, revision: 2 })).toEqual({ ok: false, reason: 'forbidden' })
    const admins = await created(saveQuote(db, ADMIN, quoteInput()))
    expect(await saveQuote(db, EMPLOYEE, quoteInput(), { id: admins.id, revision: 1 })).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('refuses another person\'s quote with forbidden even when the revision is stale', async () => {
    const admins = await created(saveQuote(db, ADMIN, quoteInput()))
    expect(await saveQuote(db, EMPLOYEE, quoteInput(), { id: admins.id, revision: 9 })).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('leaves quotes without a creator (saved before step 8) to admins', async () => {
    const quote = await created(saveQuote(db, ADMIN, quoteInput()))
    await storeCollection(db, STORE, QUOTES).doc(quote.id).update({ createdBy: FieldValue.delete() })
    expect((await loadQuotes(db, STORE))[0]!.createdBy).toBeUndefined()
    expect(await saveQuote(db, EMPLOYEE, quoteInput(), { id: quote.id, revision: 1 })).toEqual({ ok: false, reason: 'forbidden' })
    expect((await saveQuote(db, ADMIN, quoteInput(), { id: quote.id, revision: 1 })).ok).toBe(true)
  })
})

describe('history (ADR 0008)', () => {
  const entries = async () => (await storeCollection(db, STORE, HISTORY).get()).docs.map(doc => doc.data())

  it('records each create and edit with who did it, never the customer data', async () => {
    const quote = await created(saveQuote(db, EMPLOYEE, quoteInput(), undefined, fixedNow))
    await created(saveQuote(db, EMPLOYEE, quoteInput({ customer: { name: 'Maria Souza', phone: '11900000009' } }), { id: quote.id, revision: 1 }, fixedNow))
    const stored = await entries()
    expect(stored).toHaveLength(2)
    const byAction = Object.fromEntries(stored.map(entry => [entry.action, entry]))
    expect(byAction.created).toMatchObject({
      entity: 'quote',
      entityId: quote.id,
      label: `Orçamento ${quote.number}`,
      at: '2026-12-14T12:00:00.000Z',
      by: { email: 'funcionario.teste@example.com', name: 'Funcionário Teste', role: 'employee' }
    })
    expect(byAction.updated!.changes).toEqual([{ kind: 'customer', field: 'phone' }])
    expect(JSON.stringify(stored)).not.toContain('11900000009')
    expect(JSON.stringify(stored)).not.toContain('Maria Souza')
  })

  it('records nothing when the save is refused', async () => {
    const quote = await created(saveQuote(db, ADMIN, quoteInput()))
    await saveQuote(db, EMPLOYEE, quoteInput(), { id: quote.id, revision: 1 })
    await saveQuote(db, ADMIN, quoteInput(), { id: quote.id, revision: 9 })
    await saveQuote(db, ADMIN, quoteInput({ lines: [] }))
    expect(await entries()).toHaveLength(1)
  })
})
