import type { Item, Model, PricingUnit } from './types'

/** Models that contain the item, in catalog order. */
export function modelsUsingItem(itemId: string, models: readonly Model[]): Model[] {
  return models.filter(model => model.items.some(entry => entry.itemId === itemId))
}

/** An item may switch between per m² and per unit only while no model uses it. */
export function canChangePricingUnit(item: Item, newUnit: PricingUnit, models: readonly Model[]): boolean {
  return item.pricingUnit === newUnit || modelsUsingItem(item.id, models).length === 0
}

/** Message shown when an item can't be deleted because models use it. */
export function deleteBlockedMessage(models: readonly Model[]): string {
  const names = models.map(model => model.name).join(', ')
  const label = models.length === 1 ? 'no modelo' : 'nos modelos'
  return `Este item não pode ser excluído porque é usado ${label}: ${names}.`
}
