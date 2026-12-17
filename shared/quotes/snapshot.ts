import type { Item, Model, ModelItem } from '../catalog/types'
import { formatMeters } from './measures'
import type { DraftItem, DraftLine, LineItemSnapshot, LineProduct } from './types'

/** A custom product entry: an item with its quantity and, for measured items, its measures. */
export interface CustomEntry extends ModelItem {
  widthCm?: number
  lengthCm?: number
}

/** Freezes a model and its items' current prices into a product line (quantities from the model). */
export function lineFromModel(model: Model, items: readonly Item[]): LineProduct {
  const product: LineProduct = {
    origin: { kind: 'model', modelId: model.id },
    name: model.name,
    items: snapshotItems(model.items, items)
  }
  if (model.fixedPriceCents !== undefined) product.fixedPriceCents = model.fixedPriceCents
  return product
}

/** Freezes a custom product (picked items with quantities and measures). Never has a fixed price. */
export function lineFromCustom(name: string, entries: readonly CustomEntry[], items: readonly Item[]): LineProduct {
  return { origin: { kind: 'custom' }, name: name.trim(), items: snapshotItems(entries, items) }
}

/** A line as added to the quote being built: quantity 1; item measures as given, or to fill in. */
export function newDraftLine(product: LineProduct, id: string): DraftLine {
  const { items, ...rest } = structuredClone(product)
  return { ...rest, id, items: items.map(draftItem), quantityText: '1' }
}

/** A frozen item as editable fields (quantity and measures as text). */
export function draftItem({ quantity, widthCm, lengthCm, ...snapshot }: LineItemSnapshot): DraftItem {
  return {
    ...snapshot,
    quantityText: String(quantity),
    widthText: widthCm === undefined ? '' : formatMeters(widthCm),
    lengthText: lengthCm === undefined ? '' : formatMeters(lengthCm)
  }
}

function snapshotItems(entries: readonly CustomEntry[], items: readonly Item[]): LineItemSnapshot[] {
  return entries.flatMap((entry) => {
    const item = items.find(candidate => candidate.id === entry.itemId)
    if (!item) return []
    const snapshot: LineItemSnapshot = {
      itemId: item.id,
      name: item.name,
      pricingUnit: item.pricingUnit,
      priceCents: item.priceCents,
      quantity: entry.quantity
    }
    if (item.pricingUnit === 'perSquareMeter' && entry.widthCm !== undefined) snapshot.widthCm = entry.widthCm
    if (item.pricingUnit !== 'perUnit' && entry.lengthCm !== undefined) snapshot.lengthCm = entry.lengthCm
    return [snapshot]
  })
}
