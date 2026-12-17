import { formatBRL } from '../money'
import type { Item, Model, PricingUnit } from './types'

const UNIT_LABELS: Record<PricingUnit, string> = { perSquareMeter: 'Por m²', perMeter: 'Por metro', perUnit: 'Por unidade' }
const UNIT_SUFFIXES: Record<PricingUnit, string> = { perSquareMeter: 'm²', perMeter: 'm', perUnit: 'un' }

export function pricingUnitLabel(unit: PricingUnit): string {
  return UNIT_LABELS[unit]
}

export function pricingUnitSuffix(unit: PricingUnit): string {
  return UNIT_SUFFIXES[unit]
}

/** e.g. "R$ 180,00 / m²", "R$ 35,00 / m" or "R$ 45,00 / un". */
export function priceWithUnit(item: Pick<Item, 'pricingUnit' | 'priceCents'>): string {
  return `${formatBRL(item.priceCents)} / ${UNIT_SUFFIXES[item.pricingUnit]}`
}

/** Chip labels for a model's items with their quantity always shown, e.g. "4 × Roldanas", "1 × Vidro A". */
export function modelItemLabels(model: Pick<Model, 'items'>, items: readonly Item[]): string[] {
  return model.items.map((entry) => {
    const name = items.find(item => item.id === entry.itemId)?.name ?? 'Item removido'
    return `${entry.quantity} × ${name}`
  })
}
