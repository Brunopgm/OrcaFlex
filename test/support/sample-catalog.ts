import type { Catalog, Item, Model } from '../../shared/catalog/types'

const ITEMS: readonly Item[] = [
  { id: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, revision: 1 },
  { id: 'item-vidro-b', name: 'Vidro B', pricingUnit: 'perSquareMeter', priceCents: 24000, revision: 1 },
  { id: 'item-tela-mosquiteira', name: 'Tela mosquiteira', pricingUnit: 'perSquareMeter', priceCents: 9000, revision: 1 },
  { id: 'item-kit-padrao', name: 'Kit de instalação padrão', pricingUnit: 'perUnit', priceCents: 4500, revision: 1 },
  { id: 'item-kit-versolik', name: 'Kit de instalação Versolik', pricingUnit: 'perUnit', priceCents: 8500, revision: 1 },
  { id: 'item-fechadura', name: 'Fechadura/trinco', pricingUnit: 'perUnit', priceCents: 3200, revision: 1 },
  { id: 'item-trilho', name: 'Trilho', pricingUnit: 'perUnit', priceCents: 6000, revision: 1 },
  { id: 'item-roldanas', name: 'Roldanas', pricingUnit: 'perUnit', priceCents: 2800, revision: 1 },
  { id: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, revision: 1 }
]

const one = (itemId: string) => ({ itemId, quantity: 1 })

const MODELS: readonly Model[] = [
  { id: 'model-padrao', name: 'Janela Padrão', items: [one('item-vidro-a'), one('item-kit-padrao'), one('item-fechadura')], revision: 1 },
  { id: 'model-versolik', name: 'Janela Versolik', items: [one('item-vidro-a'), one('item-kit-versolik'), one('item-fechadura')], revision: 1 },
  {
    id: 'model-stanley',
    name: 'Janela Stanley',
    items: [one('item-vidro-a'), one('item-trilho'), { itemId: 'item-roldanas', quantity: 4 }, one('item-fechadura')],
    revision: 1
  },
  {
    id: 'model-stanley-tela',
    name: 'Janela Stanley com tela',
    items: [one('item-vidro-a'), one('item-tela-mosquiteira'), one('item-trilho'), { itemId: 'item-roldanas', quantity: 4 }, one('item-fechadura')],
    revision: 1
  }
]

/** Test fixture: the catalog of the approved layout (the app itself starts empty). Returns a new copy on every call. */
export function sampleCatalog(): Catalog {
  return structuredClone({ items: [...ITEMS], models: [...MODELS] })
}
