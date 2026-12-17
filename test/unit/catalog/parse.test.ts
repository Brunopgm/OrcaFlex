import { describe, expect, it } from 'vitest'
import { parseCatalog } from '#shared/catalog/parse'
import type { Catalog } from '#shared/catalog/types'
import { sampleCatalog } from '../../support/sample-catalog'

describe('parseCatalog', () => {
  it('accepts a valid catalog', () => {
    expect(parseCatalog(sampleCatalog())).toEqual(sampleCatalog())
  })

  it('drops unknown fields', () => {
    const catalog = sampleCatalog()
    const withExtra = { ...catalog, extra: 1, items: catalog.items.map(item => ({ ...item, html: '<b>x</b>' })) }
    expect(parseCatalog(withExtra)).toEqual(sampleCatalog())
  })

  it('keeps a valid fixed price', () => {
    const catalog = sampleCatalog()
    catalog.models[0]!.fixedPriceCents = 150000
    expect(parseCatalog(catalog)?.models[0]?.fixedPriceCents).toBe(150000)
  })

  it.each([
    ['null', null],
    ['an array', []],
    ['missing models', { items: [] }],
    ['a blank item name', { items: [{ id: 'a', name: ' ', pricingUnit: 'perUnit', priceCents: 1, revision: 1 }], models: [] }],
    ['a model without items', { items: [], models: [{ id: 'm', name: 'M', items: [], revision: 1 }] }],
    ['a quantity of 0', {
      items: [{ id: 'a', name: 'A', pricingUnit: 'perUnit', priceCents: 1, revision: 1 }],
      models: [{ id: 'm', name: 'M', items: [{ itemId: 'a', quantity: 0 }], revision: 1 }]
    }],
    ['a negative fixed price', {
      items: [{ id: 'a', name: 'A', pricingUnit: 'perUnit', priceCents: 1, revision: 1 }],
      models: [{ id: 'm', name: 'M', items: [{ itemId: 'a', quantity: 1 }], fixedPriceCents: -5, revision: 1 }]
    }]
  ])('rejects %s', (_label, data) => {
    expect(parseCatalog(data)).toBeNull()
  })
  // The same rules as a save (shared/catalog/validation.ts), so stored data can never hold
  // what the screens would refuse.
  it.each([
    ['an item name over 80 characters', (c: Catalog) => { c.items[0]!.name = 'x'.repeat(81) }],
    ['two items with the same name', (c: Catalog) => { c.items[1]!.name = ` ${c.items[0]!.name.toUpperCase()} ` }],
    ['two models with the same name', (c: Catalog) => { c.models[1]!.name = c.models[0]!.name }],
    ['a model name over 80 characters', (c: Catalog) => { c.models[0]!.name = 'x'.repeat(81) }],
    ['an item quantity of 1000 in a model', (c: Catalog) => { c.models[0]!.items[0]!.quantity = 1000 }],
    ['an unknown pricing unit', (c: Catalog) => { (c.items[0] as { pricingUnit: string }).pricingUnit = 'perKilo' }],
    ['the same item twice in a model', (c: Catalog) => { c.models[0]!.items.push({ itemId: 'item-puxador', quantity: 1 }, { itemId: 'item-puxador', quantity: 2 }) }]
  ])('rejects %s', (_label, corrupt) => {
    const catalog = sampleCatalog()
    corrupt(catalog)
    expect(parseCatalog(catalog)).toBeNull()
  })
})
