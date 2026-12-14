import { describe, expect, it } from 'vitest'
import { canChangePricingUnit, deleteBlockedMessage, modelsUsingItem, unitLockedMessage } from '#shared/catalog/rules'
import { sampleCatalog } from '../../support/sample-catalog'

const catalog = sampleCatalog()
const byName = (name: string) => catalog.items.find(item => item.name === name)!

describe('modelsUsingItem', () => {
  it('lists the models that use an item, in catalog order', () => {
    expect(modelsUsingItem(byName('Roldanas').id, catalog.models).map(model => model.name))
      .toEqual(['Janela Stanley', 'Janela Stanley com tela'])
  })

  it('is empty for an unused item', () => {
    expect(modelsUsingItem(byName('Puxador').id, catalog.models)).toEqual([])
  })
})

describe('canChangePricingUnit', () => {
  it('allows keeping the same unit even when used', () => {
    expect(canChangePricingUnit(byName('Vidro A'), 'perSquareMeter', catalog.models)).toBe(true)
  })

  it('blocks changing the unit of an item used by a model', () => {
    expect(canChangePricingUnit(byName('Vidro A'), 'perUnit', catalog.models)).toBe(false)
  })

  it('allows changing the unit of an unused item', () => {
    expect(canChangePricingUnit(byName('Puxador'), 'perSquareMeter', catalog.models)).toBe(true)
  })
})

describe('deleteBlockedMessage', () => {
  it('names the models that use the item', () => {
    const models = modelsUsingItem(byName('Roldanas').id, catalog.models).map(model => model.name)
    expect(deleteBlockedMessage(models))
      .toBe('Este item não pode ser excluído porque é usado nos modelos: Janela Stanley, Janela Stanley com tela.')
  })

  it('uses the singular for one model', () => {
    const models = modelsUsingItem(byName('Kit de instalação padrão').id, catalog.models).map(model => model.name)
    expect(deleteBlockedMessage(models))
      .toBe('Este item não pode ser excluído porque é usado no modelo: Janela Padrão.')
  })
})

describe('unitLockedMessage', () => {
  it('names the models that use the item', () => {
    expect(unitLockedMessage(['Janela Padrão']))
      .toBe('A cobrança não pode mudar enquanto o item for usado no modelo: Janela Padrão.')
    expect(unitLockedMessage(['A', 'B']))
      .toBe('A cobrança não pode mudar enquanto o item for usado nos modelos: A, B.')
  })
})
