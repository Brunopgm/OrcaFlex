import { describe, expect, it } from 'vitest'
import { parseCatalog } from '#shared/catalog/parse'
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
})
