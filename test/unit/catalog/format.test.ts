import { describe, expect, it } from 'vitest'
import { modelItemLabels, pricingUnitLabel, priceWithUnit } from '#shared/catalog/format'
import { sampleCatalog } from '../../support/sample-catalog'

describe('catalog display labels', () => {
  it('names the pricing unit', () => {
    expect(pricingUnitLabel('perSquareMeter')).toBe('Por m²')
    expect(pricingUnitLabel('perUnit')).toBe('Por unidade')
  })

  it('shows the price with its unit', () => {
    expect(priceWithUnit({ pricingUnit: 'perSquareMeter', priceCents: 18000 })).toBe('R$ 180,00 / m²')
    expect(priceWithUnit({ pricingUnit: 'perUnit', priceCents: 4500 })).toBe('R$ 45,00 / un')
  })

  it('labels model items always as "n × name"', () => {
    const { items, models } = sampleCatalog()
    const stanley = models.find(model => model.id === 'model-stanley')!
    expect(modelItemLabels(stanley, items)).toEqual(['1 × Vidro A', '1 × Trilho', '4 × Roldanas', '1 × Fechadura/trinco'])
  })
})
