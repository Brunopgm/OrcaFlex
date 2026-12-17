import { describe, expect, it } from 'vitest'
import { parseNewQuote, parseQuoteUpdate } from '../../../server/quotes/request'
import { padraoLine, quoteInput } from '../quotes/fixtures'

// Fictitious customer data only.
const input = quoteInput()
const line = padraoLine()

const withLine = (change: Record<string, unknown>) => ({ ...input, lines: [{ ...line, ...change }] })
const withItem = (change: Record<string, unknown>) => withLine({ items: [{ ...line.items[0], ...change }] })

describe('parseNewQuote', () => {
  it('accepts a quote as the screen sends it', () => {
    expect(parseNewQuote(JSON.parse(JSON.stringify(input)))).toEqual({ ok: true, value: input })
  })

  it('accepts an email and a custom line', () => {
    const custom = { id: 'line-2', origin: { kind: 'custom' }, name: 'Produto', items: [{ itemId: 'a', name: 'Item', pricingUnit: 'perUnit', priceCents: 100, quantity: 2 }], quantity: 1 }
    const body = { customer: { ...input.customer, email: 'maria@exemplo.com' }, lines: [line, custom] }
    expect(parseNewQuote(body)).toEqual({ ok: true, value: body })
  })

  it('leaves business rules to the shared validation', () => {
    // Bad phone, zero quantity and missing measurements are shaped correctly: the store answers `invalid`.
    const unmeasured = line.items.map(({ widthCm: _w, lengthCm: _l, ...item }) => item)
    expect(parseNewQuote({ customer: { name: '', phone: '1' }, lines: [{ ...line, quantity: 0, items: unmeasured }] }).ok).toBe(true)
  })

  it.each([
    ['not an object', 'text'],
    ['extra top-level field', { ...input, totalCents: 1 }],
    ['revision on create', { ...input, revision: 1 }],
    ['missing customer', { lines: input.lines }],
    ['customer extra field', { ...input, customer: { ...input.customer, cpf: '000' } }],
    ['phone as number', { ...input, customer: { name: 'Maria', phone: 11900000001 } }],
    ['email not text', { ...input, customer: { ...input.customer, email: 1 } }],
    ['lines not a list', { ...input, lines: {} }],
    ['too many lines', { ...input, lines: Array.from({ length: 201 }, (_, i) => ({ ...line, id: `l${i}` })) }],
    ['line extra field', withLine({ subtotalCents: 1 })],
    ['line id empty', withLine({ id: '' })],
    ['quantity as text', withLine({ quantity: '2' })],
    ['line-level width (before step 9)', withLine({ widthCm: 100 })],
    ['line-level length (before step 9)', withLine({ lengthCm: 120 })],
    ['item width as text', withItem({ widthCm: '100' })],
    ['item length as text', withItem({ lengthCm: '120' })],
    ['fixed price null', withLine({ fixedPriceCents: null })],
    ['unknown origin kind', withLine({ origin: { kind: 'other' } })],
    ['model origin without id', withLine({ origin: { kind: 'model' } })],
    ['custom origin with extra field', withLine({ origin: { kind: 'custom', modelId: 'x' } })],
    ['items not a list', withLine({ items: 'x' })],
    ['item extra field', withItem({ cost: 1 })],
    ['item price as text', withItem({ priceCents: '100' })],
    ['item price not finite', withItem({ priceCents: Number.POSITIVE_INFINITY })],
    ['item unit not text', withItem({ pricingUnit: 1 })]
  ])('refuses %s', (_label, body) => {
    expect(parseNewQuote(body)).toEqual({ ok: false })
  })
})

describe('parseQuoteUpdate', () => {
  it('accepts the input with a revision', () => {
    expect(parseQuoteUpdate({ ...input, revision: 4 })).toEqual({ ok: true, value: { input, revision: 4 } })
  })

  it.each([undefined, 0, 1.5, '2'])('refuses revision %s', (revision) => {
    expect(parseQuoteUpdate({ ...input, revision })).toEqual({ ok: false })
  })
})
