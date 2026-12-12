export type PricingUnit = 'perSquareMeter' | 'perUnit'

export const PRICING_UNITS: readonly PricingUnit[] = ['perSquareMeter', 'perUnit']

export interface Item {
  id: string
  name: string
  pricingUnit: PricingUnit
  /** Price per m² or per unit, in integer cents. */
  priceCents: number
  /** Increases on every save; used to refuse stale saves. */
  revision: number
}

export interface ModelItem {
  itemId: string
  /** Units per window for per-unit items; always 1 for per-m² items. */
  quantity: number
}

export interface Model {
  id: string
  name: string
  items: ModelItem[]
  /** When set, replaces the sum of the model's items. Integer cents. */
  fixedPriceCents?: number
  revision: number
}

export interface Catalog {
  items: Item[]
  models: Model[]
}

export type ItemInput = Pick<Item, 'name' | 'pricingUnit' | 'priceCents'>

export type ModelInput = Pick<Model, 'name' | 'items' | 'fixedPriceCents'>
