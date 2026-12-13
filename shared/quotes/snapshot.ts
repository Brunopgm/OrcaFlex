import type { Item, Model, ModelItem } from '../catalog/types'
import type { DraftLine, LineItemSnapshot, LineProduct } from './types'

/** Freezes a model and its items' current prices into a product line. */
export function lineFromModel(model: Model, items: readonly Item[]): LineProduct {
  const product: LineProduct = {
    origin: { kind: 'model', modelId: model.id },
    name: model.name,
    items: snapshotItems(model.items, items)
  }
  if (model.fixedPriceCents !== undefined) product.fixedPriceCents = model.fixedPriceCents
  return product
}

/** Freezes a custom product (picked items with per-unit quantities). Never has a fixed price. */
export function lineFromCustom(name: string, entries: readonly ModelItem[], items: readonly Item[]): LineProduct {
  return { origin: { kind: 'custom' }, name: name.trim(), items: snapshotItems(entries, items) }
}

/** A line as added to the quote being built: quantity 1, measurements to fill in. */
export function newDraftLine(product: LineProduct, id: string): DraftLine {
  return { ...structuredClone(product), id, quantityText: '1', widthText: '', lengthText: '' }
}

function snapshotItems(entries: readonly ModelItem[], items: readonly Item[]): LineItemSnapshot[] {
  return entries.flatMap((entry) => {
    const item = items.find(candidate => candidate.id === entry.itemId)
    if (!item) return []
    return [{
      itemId: item.id,
      name: item.name,
      pricingUnit: item.pricingUnit,
      priceCents: item.priceCents,
      quantity: item.pricingUnit === 'perSquareMeter' ? 1 : entry.quantity
    }]
  })
}
