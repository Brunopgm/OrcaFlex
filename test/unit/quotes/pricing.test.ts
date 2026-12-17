import { describe, expect, it } from 'vitest'
import { hasMeasures, itemCostCents, needsMeasurements, priceLine, quoteTotal } from '#shared/quotes/pricing'
import type { LineItemSnapshot } from '#shared/quotes/types'
import { MAX_CENTS } from '#shared/money'

const vidroA = (widthCm?: number, lengthCm?: number, quantity = 1): LineItemSnapshot => ({
  itemId: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, quantity,
  ...(widthCm === undefined ? {} : { widthCm }),
  ...(lengthCm === undefined ? {} : { lengthCm })
})
const perfil = (lengthCm?: number, quantity = 1): LineItemSnapshot => ({
  itemId: 'item-perfil', name: 'Perfil de alumínio', pricingUnit: 'perMeter', priceCents: 2500, quantity,
  ...(lengthCm === undefined ? {} : { lengthCm })
})
const kit = (priceCents: number, quantity = 1): LineItemSnapshot =>
  ({ itemId: `kit-${priceCents}`, name: 'Kit', pricingUnit: 'perUnit', priceCents, quantity })

describe('priceLine', () => {
  it('reproduces the layout example', () => {
    expect(priceLine({ items: [vidroA(100, 120), kit(4500), kit(3200)], quantity: 2 }))
      .toEqual({ unitCents: 29300, subtotalCents: 58600, overLimit: false })
    expect(priceLine({ items: [vidroA(120, 150), kit(8500), kit(3200)], quantity: 1 }))
      .toEqual({ unitCents: 44100, subtotalCents: 44100, overLimit: false })
  })

  it('multiplies per-unit items by their quantity', () => {
    expect(priceLine({ items: [kit(2800, 4)], quantity: 3 })).toEqual({ unitCents: 11200, subtotalCents: 33600, overLimit: false })
  })

  it('prices each per-m² item with its own measures and pieces', () => {
    // 2 panes of 1,00 × 1,20 m (2,40 m²) + 1 pane of 0,50 × 1,20 m (0,60 m²) at R$ 180,00 / m² = R$ 540,00
    const fixedPane = { ...vidroA(50, 120), itemId: 'item-vidro-fixo' }
    expect(priceLine({ items: [vidroA(100, 120, 2), fixedPane], quantity: 1 })?.unitCents).toBe(54000)
  })

  it('prices per-metre items by length and pieces', () => {
    // 2 × 2,40 m × R$ 25,00 = R$ 120,00; + 4 × R$ 28,00
    expect(priceLine({ items: [perfil(240, 2), kit(2800, 4)], quantity: 3 }))
      .toEqual({ unitCents: 23200, subtotalCents: 69600, overLimit: false })
  })

  it('rounds half up once per line, not per unit', () => {
    // 1 cm × 5 cm of R$ 1,00/m² = 0,05 cent per unit; × 10 = 0,5 cent → 1 cent.
    const cheap = { ...vidroA(1, 5), priceCents: 100 }
    expect(priceLine({ items: [cheap], quantity: 10 }))
      .toEqual({ unitCents: 0, subtotalCents: 1, overLimit: false })
    // 0,049 cent × 10 = 0,49 → 0.
    expect(priceLine({ items: [{ ...cheap, priceCents: 98 }], quantity: 10 })?.subtotalCents).toBe(0)
  })

  it('uses the fixed price and ignores measurements', () => {
    expect(priceLine({ items: [vidroA(300, 300), kit(4500)], fixedPriceCents: 150000, quantity: 2 }))
      .toEqual({ unitCents: 150000, subtotalCents: 300000, overLimit: false })
    expect(priceLine({ items: [vidroA(), kit(4500)], fixedPriceCents: 150000, quantity: 1 })?.subtotalCents).toBe(150000)
  })

  it('cannot price a line until every measured item has its measures', () => {
    expect(priceLine({ items: [vidroA(), kit(4500)], quantity: 1 })).toBeNull()
    expect(priceLine({ items: [vidroA(100)], quantity: 1 })).toBeNull()
    expect(priceLine({ items: [vidroA(100, 120), perfil()], quantity: 1 })).toBeNull()
  })

  it('computes the largest inputs exactly and flags them over the limit', () => {
    const huge = { ...vidroA(1000, 1000, 999), priceCents: MAX_CENTS }
    const result = priceLine({ items: [huge], quantity: 999 })!
    expect(result.unitCents).toBe(MAX_CENTS * 100 * 999)
    expect(result.subtotalCents).toBe(MAX_CENTS * 100 * 999 * 999)
    expect(result.overLimit).toBe(true)
  })

  it('accepts a subtotal of exactly the limit', () => {
    expect(priceLine({ items: [kit(MAX_CENTS)], quantity: 1 })?.overLimit).toBe(false)
    expect(priceLine({ items: [kit(MAX_CENTS)], quantity: 2 })?.overLimit).toBe(true)
  })
})

describe('itemCostCents', () => {
  it('gives one item cost in one product, or null without measures', () => {
    expect(itemCostCents(vidroA(100, 120, 2))).toBe(43200)
    expect(itemCostCents(perfil(240, 2))).toBe(12000)
    expect(itemCostCents(kit(2800, 4))).toBe(11200)
    expect(itemCostCents(perfil())).toBeNull()
  })
})

describe('needsMeasurements and hasMeasures', () => {
  it('is true when the line has a per-m² or per-metre item, even with a fixed price', () => {
    expect(needsMeasurements([vidroA(), kit(100)])).toBe(true)
    expect(needsMeasurements([perfil()])).toBe(true)
    expect(needsMeasurements([kit(100)])).toBe(false)
  })

  it('asks width and length per m², length per metre, nothing per unit', () => {
    expect(hasMeasures(vidroA(100))).toBe(false)
    expect(hasMeasures(vidroA(100, 120))).toBe(true)
    expect(hasMeasures(perfil(240))).toBe(true)
    expect(hasMeasures(kit(100))).toBe(true)
  })
})

describe('quoteTotal', () => {
  it('adds the subtotals and flags a total over the limit', () => {
    expect(quoteTotal([58600, 44100])).toEqual({ totalCents: 102700, overLimit: false })
    expect(quoteTotal([MAX_CENTS, 1])).toEqual({ totalCents: MAX_CENTS + 1, overLimit: true })
    expect(quoteTotal([])).toEqual({ totalCents: 0, overLimit: false })
  })
})
