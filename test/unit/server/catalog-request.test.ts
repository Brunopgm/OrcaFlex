import { describe, expect, it } from 'vitest'
import {
  parseItemUpdate,
  parseModelUpdate,
  parseNewItem,
  parseNewModel,
  parseRecordId,
  parseRevision
} from '../../../server/catalog/request'

const item = { name: 'Vidro temperado 8 mm', pricingUnit: 'perSquareMeter', priceCents: 18000 }
const model = { name: 'Janela de teste', items: [{ itemId: 'abc', quantity: 1 }] }

describe('parseNewItem', () => {
  it('accepts the expected shape', () => {
    expect(parseNewItem(item)).toEqual({ ok: true, value: item })
  })

  it('leaves business rules to the shared validation', () => {
    // Empty name, unknown unit and negative price are shaped correctly: the store answers `invalid`.
    expect(parseNewItem({ name: '', pricingUnit: 'other', priceCents: -1 }).ok).toBe(true)
  })

  it.each([
    ['not an object', 'text'],
    ['an array', [item]],
    ['null', null],
    ['missing field', { name: 'x', pricingUnit: 'perUnit' }],
    ['extra field', { ...item, id: 'abc' }],
    ['revision on create', { ...item, revision: 1 }],
    ['name not text', { ...item, name: 5 }],
    ['unit not text', { ...item, pricingUnit: 1 }],
    ['price as text', { ...item, priceCents: '18000' }],
    ['price not finite', { ...item, priceCents: Number.NaN }]
  ])('refuses %s', (_label, body) => {
    expect(parseNewItem(body)).toEqual({ ok: false })
  })
})

describe('parseItemUpdate', () => {
  it('accepts the input with a revision', () => {
    expect(parseItemUpdate({ ...item, revision: 3 })).toEqual({ ok: true, value: { input: item, revision: 3 } })
  })

  it.each([undefined, 0, -1, 1.5, '3'])('refuses revision %s', (revision) => {
    expect(parseItemUpdate({ ...item, revision })).toEqual({ ok: false })
  })
})

describe('parseNewModel', () => {
  it('accepts a model without a fixed price', () => {
    expect(parseNewModel(model)).toEqual({ ok: true, value: model })
  })

  it('accepts a fixed price', () => {
    expect(parseNewModel({ ...model, fixedPriceCents: 50000 })).toEqual({ ok: true, value: { ...model, fixedPriceCents: 50000 } })
  })

  it.each([
    ['items not a list', { ...model, items: 'abc' }],
    ['item entry not an object', { ...model, items: ['abc'] }],
    ['item entry with extra field', { ...model, items: [{ itemId: 'abc', quantity: 1, price: 1 }] }],
    ['item id not text', { ...model, items: [{ itemId: 1, quantity: 1 }] }],
    ['quantity as text', { ...model, items: [{ itemId: 'abc', quantity: '1' }] }],
    ['fixed price null', { ...model, fixedPriceCents: null }],
    ['extra field', { ...model, revision: 1 }]
  ])('refuses %s', (_label, body) => {
    expect(parseNewModel(body)).toEqual({ ok: false })
  })
})

describe('parseModelUpdate', () => {
  it('accepts the input with a revision', () => {
    expect(parseModelUpdate({ ...model, revision: 2 })).toEqual({ ok: true, value: { input: model, revision: 2 } })
  })

  it('refuses a missing revision', () => {
    expect(parseModelUpdate(model)).toEqual({ ok: false })
  })
})

describe('parseRecordId', () => {
  it.each(['abc', 'A1_b-2', 'x'.repeat(128)])('accepts %s', (id) => {
    expect(parseRecordId(id)).toEqual({ ok: true, value: id })
  })

  it.each([undefined, '', 'a/b', 'a b', '..', 'x'.repeat(129), 5])('refuses %s', (id) => {
    expect(parseRecordId(id)).toEqual({ ok: false })
  })
})

describe('parseRevision', () => {
  it('reads the query value', () => {
    expect(parseRevision('7')).toEqual({ ok: true, value: 7 })
  })

  it.each([undefined, '', '0', '-1', '1.5', 'abc', ['1', '2'], '9'.repeat(16)])('refuses %s', (value) => {
    expect(parseRevision(value)).toEqual({ ok: false })
  })
})
