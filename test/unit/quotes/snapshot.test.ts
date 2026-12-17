import { describe, expect, it } from 'vitest'
import { lineFromCustom, lineFromModel, newDraftLine } from '#shared/quotes/snapshot'
import { sampleCatalog } from '../../support/sample-catalog'

describe('lineFromModel', () => {
  it('copies the model items with their prices and quantities', () => {
    const { items, models } = sampleCatalog()
    const stanley = models.find(model => model.id === 'model-stanley')!

    expect(lineFromModel(stanley, items)).toEqual({
      origin: { kind: 'model', modelId: 'model-stanley' },
      name: 'Janela Stanley',
      items: [
        { itemId: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, quantity: 1 },
        { itemId: 'item-trilho', name: 'Trilho', pricingUnit: 'perUnit', priceCents: 6000, quantity: 1 },
        { itemId: 'item-roldanas', name: 'Roldanas', pricingUnit: 'perUnit', priceCents: 2800, quantity: 4 },
        { itemId: 'item-fechadura', name: 'Fechadura/trinco', pricingUnit: 'perUnit', priceCents: 3200, quantity: 1 }
      ]
    })
  })

  it('keeps the fixed price', () => {
    const { items, models } = sampleCatalog()
    expect(lineFromModel({ ...models[0]!, fixedPriceCents: 150000 }, items).fixedPriceCents).toBe(150000)
  })

  it('does not change when the catalog changes afterwards', () => {
    const catalog = sampleCatalog()
    const line = lineFromModel(catalog.models[0]!, catalog.items)
    catalog.items[0]!.priceCents = 1
    catalog.items[0]!.name = 'Outro'
    catalog.models[0]!.items[0]!.quantity = 9
    catalog.items.splice(0, 1)

    expect(line.items[0]).toEqual({ itemId: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, quantity: 1 })
  })
})

describe('lineFromCustom', () => {
  it('builds a custom product from picked items, trimming the name', () => {
    const { items } = sampleCatalog()
    expect(lineFromCustom('  Janela sob medida ', [{ itemId: 'item-vidro-b', quantity: 1 }, { itemId: 'item-puxador', quantity: 2 }], items)).toEqual({
      origin: { kind: 'custom' },
      name: 'Janela sob medida',
      items: [
        { itemId: 'item-vidro-b', name: 'Vidro B', pricingUnit: 'perSquareMeter', priceCents: 24000, quantity: 1 },
        { itemId: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 2 }
      ]
    })
  })

  it('keeps the pieces of per-m² items and their measures when given', () => {
    const { items } = sampleCatalog()
    expect(lineFromCustom('X', [{ itemId: 'item-vidro-b', quantity: 3 }], items).items[0]).toMatchObject({ quantity: 3 })
    expect(lineFromCustom('X', [{ itemId: 'item-vidro-b', quantity: 2, widthCm: 100, lengthCm: 120 }], items).items[0])
      .toMatchObject({ quantity: 2, widthCm: 100, lengthCm: 120 })
  })
})

describe('newDraftLine', () => {
  it('starts with quantity 1, the model item quantities and empty measurements', () => {
    const { items, models } = sampleCatalog()
    const product = lineFromModel(models[0]!, items)
    expect(newDraftLine(product, 'line-1')).toEqual({
      ...product,
      id: 'line-1',
      quantityText: '1',
      items: product.items.map(({ quantity, ...item }) => ({ ...item, quantityText: String(quantity), widthText: '', lengthText: '' }))
    })
  })
})
