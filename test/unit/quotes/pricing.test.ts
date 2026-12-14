import { describe, expect, it } from 'vitest'
import { needsMeasurements, priceLine, quoteTotal } from '#shared/quotes/pricing'
import type { LineItemSnapshot } from '#shared/quotes/types'
import { MAX_CENTS } from '#shared/money'

const vidroA: LineItemSnapshot = { itemId: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, quantity: 1 }
const kit = (priceCents: number, quantity = 1): LineItemSnapshot =>
  ({ itemId: `kit-${priceCents}`, name: 'Kit', pricingUnit: 'perUnit', priceCents, quantity })

const padrao = [vidroA, kit(4500), kit(3200)]
const versolik = [vidroA, kit(8500), kit(3200)]

describe('priceLine', () => {
  it('reproduces the layout example', () => {
    expect(priceLine({ items: padrao, quantity: 2, widthCm: 100, lengthCm: 120 }))
      .toEqual({ unitCents: 29300, subtotalCents: 58600, overLimit: false })
    expect(priceLine({ items: versolik, quantity: 1, widthCm: 120, lengthCm: 150 }))
      .toEqual({ unitCents: 44100, subtotalCents: 44100, overLimit: false })
  })

  it('multiplies per-unit items by their quantity', () => {
    expect(priceLine({ items: [kit(2800, 4)], quantity: 3 })).toEqual({ unitCents: 11200, subtotalCents: 33600, overLimit: false })
  })

  it('rounds half up once per line, not per unit', () => {
    // 1 cm × 5 cm of R$ 1,00/m² = 0,05 cent per unit; × 10 = 0,5 cent → 1 cent.
    const cheap = { ...vidroA, priceCents: 100 }
    expect(priceLine({ items: [cheap], quantity: 10, widthCm: 1, lengthCm: 5 }))
      .toEqual({ unitCents: 0, subtotalCents: 1, overLimit: false })
    // 0,049 cent × 10 = 0,49 → 0.
    expect(priceLine({ items: [{ ...cheap, priceCents: 98 }], quantity: 10, widthCm: 1, lengthCm: 5 })?.subtotalCents).toBe(0)
  })

  it('uses the fixed price and ignores measurements', () => {
    expect(priceLine({ items: padrao, fixedPriceCents: 150000, quantity: 2, widthCm: 300, lengthCm: 300 }))
      .toEqual({ unitCents: 150000, subtotalCents: 300000, overLimit: false })
    expect(priceLine({ items: padrao, fixedPriceCents: 150000, quantity: 1 })?.subtotalCents).toBe(150000)
  })

  it('cannot price a line with per-m² items until it has measurements', () => {
    expect(priceLine({ items: padrao, quantity: 1 })).toBeNull()
    expect(priceLine({ items: padrao, quantity: 1, widthCm: 100 })).toBeNull()
  })

  it('computes the largest inputs exactly and flags them over the limit', () => {
    const huge = { ...vidroA, priceCents: MAX_CENTS }
    const result = priceLine({ items: [huge], quantity: 999, widthCm: 1000, lengthCm: 1000 })!
    expect(result.unitCents).toBe(MAX_CENTS * 100)
    expect(result.subtotalCents).toBe(MAX_CENTS * 100 * 999)
    expect(result.overLimit).toBe(true)
  })

  it('accepts a subtotal of exactly the limit', () => {
    expect(priceLine({ items: [kit(MAX_CENTS)], quantity: 1 })?.overLimit).toBe(false)
    expect(priceLine({ items: [kit(MAX_CENTS)], quantity: 2 })?.overLimit).toBe(true)
  })
})

describe('needsMeasurements', () => {
  it('is true when the line has a per-m² item, even with a fixed price', () => {
    expect(needsMeasurements(padrao)).toBe(true)
    expect(needsMeasurements([kit(100)])).toBe(false)
  })
})

describe('quoteTotal', () => {
  it('adds the subtotals and flags a total over the limit', () => {
    expect(quoteTotal([58600, 44100])).toEqual({ totalCents: 102700, overLimit: false })
    expect(quoteTotal([MAX_CENTS, 1])).toEqual({ totalCents: MAX_CENTS + 1, overLimit: true })
    expect(quoteTotal([])).toEqual({ totalCents: 0, overLimit: false })
  })
})
