import { formatBRL } from '../money'
import type { Item, Model, PricingUnit } from './types'

const UNIT_LABELS: Record<PricingUnit, string> = { perSquareMeter: 'Por m²', perUnit: 'Por unidade' }
const UNIT_SUFFIXES: Record<PricingUnit, string> = { perSquareMeter: 'm²', perUnit: 'un' }

export function pricingUnitLabel(unit: PricingUnit): string {
  return UNIT_LABELS[unit]
}

export function pricingUnitSuffix(unit: PricingUnit): string {
  return UNIT_SUFFIXES[unit]
}

/** e.g. "R$ 180,00 / m²" or "R$ 45,00 / un". */
export function priceWithUnit(item: Pick<Item, 'pricingUnit' | 'priceCents'>): string {
  return `${formatBRL(item.priceCents)} / ${UNIT_SUFFIXES[item.pricingUnit]}`
}

/** Chip labels for a model's items, e.g. "Roldanas × 4" for per-unit quantities above 1. */
export function modelItemLabels(model: Pick<Model, 'items'>, items: readonly Item[]): string[] {
  return model.items.map((entry) => {
    const name = items.find(item => item.id === entry.itemId)?.name ?? 'Item removido'
    return entry.quantity > 1 ? `${name} × ${entry.quantity}` : name
  })
}
