import { withDraftMeasures, withMeasures } from '../../support/measures'
import { describe, expect, it } from 'vitest'
import { CUSTOMER_MESSAGES, customProductErrors, draftLineState, QUOTE_MESSAGES, quoteFromDraft, quoteInputErrors } from '#shared/quotes/validation'
import { lineFromModel, newDraftLine } from '#shared/quotes/snapshot'
import { sampleCatalog } from '../../support/sample-catalog'
import { MESSAGES } from '#shared/catalog/validation'
import { MEASURE_MESSAGES, QUANTITY_MESSAGES } from '#shared/quotes/measures'
import { MAX_CENTS } from '#shared/money'
import type { Draft, DraftLine, QuoteInput } from '#shared/quotes/types'

const catalog = sampleCatalog()
const padrao = (overrides: Partial<DraftLine> = {}, widthText = '1,00', lengthText = '1,20'): DraftLine => withDraftMeasures({
  ...newDraftLine(lineFromModel(catalog.models[0]!, catalog.items), 'line-1'),
  quantityText: '2',
  ...overrides
}, widthText, lengthText)
const kitOnly = (overrides: Partial<DraftLine> = {}): DraftLine => ({
  id: 'line-2',
  origin: { kind: 'custom' },
  name: 'Kit avulso',
  items: [{ itemId: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantityText: '1', widthText: '', lengthText: '' }],
  quantityText: '1',
  ...overrides
})
const draft = (overrides: Partial<Draft> = {}): Draft => ({
  customer: { name: 'Maria Souza', phone: '(11) 90000-0001', email: '' },
  lines: [padrao()],
  ...overrides
})

describe('draftLineState', () => {
  it('prices a valid line', () => {
    const state = draftLineState(padrao())
    expect(state.errors).toEqual({})
    expect(state.price).toEqual({ unitCents: 29300, subtotalCents: 58600, overLimit: false })
    expect(state.line).toEqual(withMeasures({ ...lineFromModel(catalog.models[0]!, catalog.items), id: 'line-1', quantity: 2 }, 100, 120))
  })

  it('reports each invalid field and has no price', () => {
    const state = draftLineState(padrao({ quantityText: '0' }, '', '12'))
    expect(state.errors).toEqual({ quantity: QUANTITY_MESSAGES.invalid, items: { 0: { width: MEASURE_MESSAGES.required, length: MEASURE_MESSAGES.range } } })
    expect(state.price).toBeNull()
    expect(state.line).toBeUndefined()
  })

  it('ignores measurements typed into per-unit items', () => {
    const line = kitOnly()
    const state = draftLineState({ ...line, items: [{ ...line.items[0]!, widthText: 'lixo' }] })
    expect(state.errors).toEqual({})
    expect(state.line).toEqual({
      id: 'line-2', origin: { kind: 'custom' }, name: 'Kit avulso', quantity: 1,
      items: [{ itemId: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 1 }]
    })
  })

  it('reads item quantities, also of per-m² items, and asks only the length per metre', () => {
    const line = padrao()
    const twoPanes = { ...line, items: line.items.map((item, at) => at === 0 ? { ...item, quantityText: '2' } : item) }
    expect(draftLineState(twoPanes).line?.items[0]).toMatchObject({ quantity: 2, widthCm: 100, lengthCm: 120 })

    const profile = kitOnly({ items: [{ itemId: 'item-perfil', name: 'Perfil', pricingUnit: 'perMeter', priceCents: 2500, quantityText: '1000', widthText: '', lengthText: '' }] })
    expect(draftLineState(profile).errors).toEqual({ items: { 0: { quantity: QUANTITY_MESSAGES.invalid, length: MEASURE_MESSAGES.required } } })
  })

  it('flags a subtotal over the limit', () => {
    const expensive = kitOnly({ items: [{ ...kitOnly().items[0]!, priceCents: MAX_CENTS }], quantityText: '2' })
    expect(draftLineState(expensive).errors).toEqual({ subtotal: QUOTE_MESSAGES.subtotalOverLimit })
  })
})

describe('quoteFromDraft', () => {
  it('builds the quote input with the phone as digits and without an empty email', () => {
    const result = quoteFromDraft(draft())
    expect(result).toEqual({
      ok: true,
      input: { customer: { name: 'Maria Souza', phone: '11900000001' }, lines: [draftLineState(padrao()).line] },
      totalCents: 58600
    })
  })

  it('trims the customer and keeps a valid email', () => {
    const result = quoteFromDraft(draft({ customer: { name: ' Maria ', phone: '11900000001', email: ' maria@exemplo.com ' } }))
    expect(result.ok && result.input.customer).toEqual({ name: 'Maria', phone: '11900000001', email: 'maria@exemplo.com' })
  })

  it('collects customer, line and quote errors', () => {
    const result = quoteFromDraft(draft({ customer: { name: ' ', phone: '9000-0001', email: 'maria@' }, lines: [] }))
    expect(result).toEqual({
      ok: false,
      errors: {
        customer: { name: CUSTOMER_MESSAGES.nameRequired, phone: CUSTOMER_MESSAGES.phoneInvalid, email: CUSTOMER_MESSAGES.emailInvalid },
        lines: {},
        quote: QUOTE_MESSAGES.linesRequired
      }
    })
  })

  it('requires the phone and reports invalid lines by id', () => {
    const result = quoteFromDraft(draft({ customer: { name: 'Maria', phone: '', email: '' }, lines: [padrao({}, '')] }))
    expect(result).toEqual({
      ok: false,
      errors: { customer: { phone: CUSTOMER_MESSAGES.phoneRequired }, lines: { 'line-1': { items: { 0: { width: MEASURE_MESSAGES.required } } } } }
    })
  })

  it('flags a total over the limit', () => {
    const half = kitOnly({ items: [{ ...kitOnly().items[0]!, priceCents: MAX_CENTS }] })
    const result = quoteFromDraft(draft({ lines: [half, { ...half, id: 'line-3' }] }))
    expect(result.ok === false && result.errors.quote).toBe(QUOTE_MESSAGES.totalOverLimit)
  })

  it('limits the customer name to 80 characters', () => {
    const result = quoteFromDraft(draft({ customer: { name: 'a'.repeat(81), phone: '11900000001', email: '' } }))
    expect(result.ok === false && result.errors.customer.name).toBe(MESSAGES.nameTooLong)
  })
})

describe('quoteInputErrors (untrusted input, e.g. from another client)', () => {
  const valid = (): QuoteInput => {
    const result = quoteFromDraft(draft())
    if (!result.ok) throw new Error('fixture')
    return result.input
  }

  it('accepts a valid quote', () => {
    expect(quoteInputErrors(valid())).toEqual({})
  })

  it.each([
    ['a formatted phone', (input: QuoteInput) => { input.customer.phone = '(11) 90000-0001' }, 'phone'],
    ['an invalid email', (input: QuoteInput) => { input.customer.email = 'x' }, 'email'],
    ['no lines', (input: QuoteInput) => { input.lines = [] }, 'lines'],
    ['quantity 0', (input: QuoteInput) => { input.lines[0]!.quantity = 0 }, 'lines'],
    ['a missing width', (input: QuoteInput) => { delete input.lines[0]!.items[0]!.widthCm }, 'lines'],
    ['a width over 10 m', (input: QuoteInput) => { input.lines[0]!.items[0]!.widthCm = 1001 }, 'lines'],
    ['a width on a per-unit item', (input: QuoteInput) => { input.lines[0]!.items[1]!.widthCm = 100 }, 'lines'],
    ['an item quantity of 1000', (input: QuoteInput) => { input.lines[0]!.items[0]!.quantity = 1000 }, 'lines'],
    ['a negative item price', (input: QuoteInput) => { input.lines[0]!.items[0]!.priceCents = -1 }, 'lines'],
    ['a line without items', (input: QuoteInput) => { input.lines[0]!.items = [] }, 'lines'],
    ['a blank line name', (input: QuoteInput) => { input.lines[0]!.name = ' ' }, 'lines'],
    ['repeated line ids', (input: QuoteInput) => { input.lines.push({ ...input.lines[0]! }) }, 'lines']
  ])('refuses %s', (_label, change, field) => {
    const input = valid()
    change(input)
    expect(Object.keys(quoteInputErrors(input))).toEqual([field])
  })

  it('refuses a total over the limit', () => {
    const input = valid()
    input.lines = [{ id: 'a', origin: { kind: 'custom' }, name: 'X', items: [{ itemId: 'i', name: 'I', pricingUnit: 'perUnit', priceCents: MAX_CENTS, quantity: 1 }], quantity: 1 }]
    input.lines.push({ ...input.lines[0]!, id: 'b' })
    expect(quoteInputErrors(input)).toEqual({ total: QUOTE_MESSAGES.totalOverLimit })
  })
})

describe('customProductErrors', () => {
  it('accepts a named product with items', () => {
    expect(customProductErrors('Janela', [{ itemId: 'item-puxador', quantity: 2 }], catalog.items)).toEqual({})
  })

  it('requires a name of at most 80 characters and at least one item', () => {
    expect(customProductErrors(' ', [], catalog.items)).toEqual({ name: QUOTE_MESSAGES.productNameRequired, items: MESSAGES.modelItemsRequired })
    expect(customProductErrors('a'.repeat(81), [{ itemId: 'item-puxador', quantity: 1 }], catalog.items).name).toBe(MESSAGES.nameTooLong)
  })

  it('refuses repeated items, unknown items and bad quantities', () => {
    expect(customProductErrors('X', [{ itemId: 'item-puxador', quantity: 1 }, { itemId: 'item-puxador', quantity: 1 }], catalog.items).items)
      .toBe(MESSAGES.modelItemRepeated)
    expect(customProductErrors('X', [{ itemId: 'nope', quantity: 1 }], catalog.items).items).toBe(MESSAGES.modelItemUnknown)
    expect(customProductErrors('X', [{ itemId: 'item-puxador', quantity: 0 }], catalog.items).items).toBe(MESSAGES.quantityInvalid)
  })
})

describe('messages', () => {
  it('are in pt-BR', () => {
    expect(CUSTOMER_MESSAGES).toEqual({
      nameRequired: 'Informe o nome do cliente.',
      phoneRequired: 'Informe o telefone.',
      phoneInvalid: 'Informe o telefone com DDD, ex.: (11) 90000-0001.',
      emailInvalid: 'Informe um e-mail válido, ex.: nome@exemplo.com.'
    })
    expect(QUOTE_MESSAGES).toEqual({
      linesRequired: 'Adicione pelo menos um produto.',
      subtotalOverLimit: 'O subtotal passa de R$ 1.000.000,00.',
      totalOverLimit: 'O total passa de R$ 1.000.000,00.',
      productNameRequired: 'Informe o nome do produto.',
      invalidLines: 'Confira os produtos destacados.'
    })
  })
})
