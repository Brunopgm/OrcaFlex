import { describe, expect, it } from 'vitest'
import { itemErrors, MAX_NAME_LENGTH, MESSAGES, modelErrors } from '#shared/catalog/validation'
import { sampleCatalog } from '../../support/sample-catalog'
import { MAX_CENTS } from '#shared/money'
import type { ItemInput, ModelInput } from '#shared/catalog/types'

const catalog = sampleCatalog()
const vidroA = catalog.items.find(item => item.name === 'Vidro A')!
const roldanas = catalog.items.find(item => item.name === 'Roldanas')!
const padrao = catalog.models.find(model => model.name === 'Janela Padrão')!

const item = (overrides: Partial<ItemInput> = {}): ItemInput => ({
  name: 'Vidro temperado',
  pricingUnit: 'perSquareMeter',
  priceCents: 30000,
  ...overrides
})

const model = (overrides: Partial<ModelInput> = {}): ModelInput => ({
  name: 'Janela nova',
  items: [{ itemId: vidroA.id, quantity: 1 }, { itemId: roldanas.id, quantity: 4 }],
  ...overrides
})

describe('itemErrors', () => {
  it('accepts a valid item', () => {
    expect(itemErrors(item(), catalog.items)).toEqual({})
  })

  it.each(['', '   '])('requires a name (%j)', (name) => {
    expect(itemErrors(item({ name }), catalog.items)).toEqual({ name: MESSAGES.itemNameRequired })
  })

  it('rejects a duplicate name ignoring case, accents and spaces', () => {
    expect(itemErrors(item({ name: ' vídro a ' }), catalog.items)).toEqual({ name: MESSAGES.itemNameTaken })
  })

  it('allows keeping its own name when editing', () => {
    expect(itemErrors(item({ name: 'Vidro A' }), catalog.items, vidroA.id)).toEqual({})
  })

  it.each([-1, 1.5, MAX_CENTS + 1, Number.NaN, Number.POSITIVE_INFINITY])('rejects price %s', (priceCents) => {
    expect(itemErrors(item({ priceCents }), catalog.items)).toEqual({ priceCents: MESSAGES.priceInvalid })
  })

  it('accepts a zero price', () => {
    expect(itemErrors(item({ priceCents: 0 }), catalog.items)).toEqual({})
  })

  it('rejects an unknown pricing unit', () => {
    const input = { ...item(), pricingUnit: 'perKilo' } as unknown as ItemInput
    expect(itemErrors(input, catalog.items)).toEqual({ pricingUnit: MESSAGES.pricingUnitRequired })
  })
})

describe('modelErrors', () => {
  it('accepts a valid model', () => {
    expect(modelErrors(model(), catalog)).toEqual({})
  })

  it('requires a name', () => {
    expect(modelErrors(model({ name: ' ' }), catalog)).toEqual({ name: MESSAGES.modelNameRequired })
  })

  it('rejects a duplicate model name, but not when editing that model', () => {
    expect(modelErrors(model({ name: 'janela padrao' }), catalog)).toEqual({ name: MESSAGES.modelNameTaken })
    expect(modelErrors(model({ name: 'janela padrao' }), catalog, padrao.id)).toEqual({})
  })

  it('allows a model with the same name as an item', () => {
    expect(modelErrors(model({ name: 'Vidro A' }), catalog)).toEqual({})
  })

  it('requires at least one item', () => {
    expect(modelErrors(model({ items: [] }), catalog)).toEqual({ items: MESSAGES.modelItemsRequired })
  })

  it('rejects the same item twice', () => {
    const items = [{ itemId: vidroA.id, quantity: 1 }, { itemId: vidroA.id, quantity: 1 }]
    expect(modelErrors(model({ items }), catalog)).toEqual({ items: MESSAGES.modelItemRepeated })
  })

  it('rejects an item that is not in the catalog', () => {
    expect(modelErrors(model({ items: [{ itemId: 'missing', quantity: 1 }] }), catalog)).toEqual({ items: MESSAGES.modelItemUnknown })
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects per-unit quantity %s', (quantity) => {
    const items = [{ itemId: roldanas.id, quantity }]
    expect(modelErrors(model({ items }), catalog)).toEqual({ items: MESSAGES.quantityInvalid })
  })

  it('accepts pieces of a per-m² item and refuses quantities outside 1 to 999', () => {
    expect(modelErrors(model({ items: [{ itemId: vidroA.id, quantity: 2 }] }), catalog)).toEqual({})
    expect(modelErrors(model({ items: [{ itemId: vidroA.id, quantity: 1000 }] }), catalog)).toEqual({ items: MESSAGES.quantityInvalid })
    expect(modelErrors(model({ items: [{ itemId: vidroA.id, quantity: 0 }] }), catalog)).toEqual({ items: MESSAGES.quantityInvalid })
  })

  it('accepts an optional fixed price of 0 or more', () => {
    expect(modelErrors(model({ fixedPriceCents: 0 }), catalog)).toEqual({})
    expect(modelErrors(model({ fixedPriceCents: 150000 }), catalog)).toEqual({})
  })

  it.each([-1, 2.5, MAX_CENTS + 1])('rejects fixed price %s', (fixedPriceCents) => {
    expect(modelErrors(model({ fixedPriceCents }), catalog)).toEqual({ fixedPriceCents: MESSAGES.priceInvalid })
  })
})

describe('name length', () => {
  it('allows names up to 80 characters, ignoring surrounding spaces', () => {
    expect(MAX_NAME_LENGTH).toBe(80)
    expect(itemErrors(item({ name: `  ${'a'.repeat(80)}  ` }), catalog.items)).toEqual({})
    expect(modelErrors(model({ name: 'm'.repeat(80) }), catalog)).toEqual({})
  })

  it('rejects longer item and model names', () => {
    expect(itemErrors(item({ name: 'a'.repeat(81) }), catalog.items)).toEqual({ name: MESSAGES.nameTooLong })
    expect(modelErrors(model({ name: 'm'.repeat(81) }), catalog)).toEqual({ name: MESSAGES.nameTooLong })
    expect(MESSAGES.nameTooLong).toBe('O nome pode ter no máximo 80 caracteres.')
  })
})
