import type { Item, Model, PricingUnit } from './types'

/** Models that contain the item, in catalog order. */
export function modelsUsingItem(itemId: string, models: readonly Model[]): Model[] {
  return models.filter(model => model.items.some(entry => entry.itemId === itemId))
}

/** An item may switch between per m² and per unit only while no model uses it. */
export function canChangePricingUnit(item: Item, newUnit: PricingUnit, models: readonly Model[]): boolean {
  return item.pricingUnit === newUnit || modelsUsingItem(item.id, models).length === 0
}

/** Message shown when an item can't be deleted because these models use it. */
export function deleteBlockedMessage(modelNames: readonly string[]): string {
  return `Este item não pode ser excluído porque é usado ${usedIn(modelNames)}.`
}

/** Message shown when an item's pricing unit can't change because these models use it. */
export function unitLockedMessage(modelNames: readonly string[]): string {
  return `A cobrança não pode mudar enquanto o item for usado ${usedIn(modelNames)}.`
}

function usedIn(modelNames: readonly string[]): string {
  const label = modelNames.length === 1 ? 'no modelo' : 'nos modelos'
  return `${label}: ${modelNames.join(', ')}`
}
