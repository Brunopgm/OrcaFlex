export type PricingUnit = 'perSquareMeter' | 'perMeter' | 'perUnit'

export const PRICING_UNITS: readonly PricingUnit[] = ['perSquareMeter', 'perMeter', 'perUnit']

export interface Item {
  id: string
  name: string
  pricingUnit: PricingUnit
  /** Price per m², per metre or per unit, in integer cents. */
  priceCents: number
  /** Increases on every save; used to refuse stale saves. */
  revision: number
}

export interface ModelItem {
  itemId: string
  /** Units (per-unit items) or pieces (per-m² and per-metre items) in one product, 1–999. */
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
