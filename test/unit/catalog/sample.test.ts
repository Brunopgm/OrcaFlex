import { describe, expect, it } from 'vitest'
import { sampleCatalog } from '#shared/catalog/sample'
import { formatBRL } from '#shared/money'

describe('sampleCatalog', () => {
  it('has the 9 items from the spec with their prices', () => {
    const items = sampleCatalog().items.map(item => [item.name, item.pricingUnit, formatBRL(item.priceCents)])
    expect(items).toEqual([
      ['Vidro A', 'perSquareMeter', 'R$ 180,00'],
      ['Vidro B', 'perSquareMeter', 'R$ 240,00'],
      ['Tela mosquiteira', 'perSquareMeter', 'R$ 90,00'],
      ['Kit de instalação padrão', 'perUnit', 'R$ 45,00'],
      ['Kit de instalação Versolik', 'perUnit', 'R$ 85,00'],
      ['Fechadura/trinco', 'perUnit', 'R$ 32,00'],
      ['Trilho', 'perUnit', 'R$ 60,00'],
      ['Roldanas', 'perUnit', 'R$ 28,00'],
      ['Puxador', 'perUnit', 'R$ 18,00']
    ])
  })

  it('has the 4 models with Roldanas x 4 in both Stanley models', () => {
    const catalog = sampleCatalog()
    const nameOf = (id: string) => catalog.items.find(item => item.id === id)?.name
    const models = catalog.models.map(model => [
      model.name,
      model.items.map(entry => `${nameOf(entry.itemId)} x ${entry.quantity}`)
    ])
    expect(models).toEqual([
      ['Janela Padrão', ['Vidro A x 1', 'Kit de instalação padrão x 1', 'Fechadura/trinco x 1']],
      ['Janela Versolik', ['Vidro A x 1', 'Kit de instalação Versolik x 1', 'Fechadura/trinco x 1']],
      ['Janela Stanley', ['Vidro A x 1', 'Trilho x 1', 'Roldanas x 4', 'Fechadura/trinco x 1']],
      ['Janela Stanley com tela', ['Vidro A x 1', 'Tela mosquiteira x 1', 'Trilho x 1', 'Roldanas x 4', 'Fechadura/trinco x 1']]
    ])
  })

  it('starts every record at revision 1 with no fixed price', () => {
    const catalog = sampleCatalog()
    expect([...catalog.items, ...catalog.models].every(entry => entry.revision === 1)).toBe(true)
    expect(catalog.models.every(model => model.fixedPriceCents === undefined)).toBe(true)
  })

  it('returns a fresh copy each time', () => {
    const first = sampleCatalog()
    first.items[0]!.name = 'changed'
    expect(sampleCatalog().items[0]!.name).toBe('Vidro A')
  })
})
