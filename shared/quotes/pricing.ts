import type { PricingUnit } from '../catalog/types'
import { MAX_CENTS } from '../money'
import type { LineItemSnapshot } from './types'

export interface LinePriceInput {
  items: readonly LineItemSnapshot[]
  fixedPriceCents?: number
  quantity: number
}

export interface LinePrice {
  /** One unit, rounded half up (display only). */
  unitCents: number
  /** Unit value × quantity, rounded half up once. */
  subtotalCents: number
  /** True when the subtotal exceeds R$ 1.000.000,00. */
  overLimit: boolean
}

const SCALE = 10_000n

/** Per-m² and per-metre items are measured: each piece has its own measures (step 9). */
export function isMeasured(unit: PricingUnit): boolean {
  return unit !== 'perUnit'
}

/** True when the product has an item that needs measures (even with a fixed price). */
export function needsMeasurements(items: readonly Pick<LineItemSnapshot, 'pricingUnit'>[]): boolean {
  return items.some(item => isMeasured(item.pricingUnit))
}

/** Per-m² items need width and length; per-metre items need length; per-unit items none. */
export function hasMeasures(item: Pick<LineItemSnapshot, 'pricingUnit' | 'widthCm' | 'lengthCm'>): boolean {
  if (item.pricingUnit === 'perSquareMeter') return item.widthCm !== undefined && item.lengthCm !== undefined
  if (item.pricingUnit === 'perMeter') return item.lengthCm !== undefined
  return true
}

/**
 * One item's cost in one product, in cents × 10 000 (exact): price × quantity for per-unit items,
 * price × width × length (m²) × pieces, or price × length (m) × pieces. Null without its measures.
 */
function itemScaled(item: LineItemSnapshot): bigint | null {
  if (!hasMeasures(item)) return null
  const price = BigInt(item.priceCents)
  const quantity = BigInt(item.quantity)
  // cm² × price = cents × 10 000 per m²; cm × 100 × price = cents × 10 000 per metre.
  if (item.pricingUnit === 'perSquareMeter') return price * BigInt(item.widthCm!) * BigInt(item.lengthCm!) * quantity
  if (item.pricingUnit === 'perMeter') return price * BigInt(item.lengthCm!) * 100n * quantity
  return price * quantity * SCALE
}

/** One item's cost in one product, rounded half up (display only), or null without measures. */
export function itemCostCents(item: LineItemSnapshot): number | null {
  const scaled = itemScaled(item)
  return scaled === null ? null : Number(roundHalfUp(scaled, SCALE))
}

/**
 * Prices one line with exact integer arithmetic (values can pass Number.MAX_SAFE_INTEGER).
 * Returns null while a measured item has no measures (unless the model's fixed price applies).
 */
export function priceLine(line: LinePriceInput): LinePrice | null {
  let unitScaled: bigint
  if (line.fixedPriceCents !== undefined) {
    unitScaled = BigInt(line.fixedPriceCents) * SCALE
  }
  else {
    unitScaled = 0n
    for (const item of line.items) {
      const cost = itemScaled(item)
      if (cost === null) return null
      unitScaled += cost
    }
  }

  const subtotal = roundHalfUp(unitScaled * BigInt(line.quantity), SCALE)
  return {
    unitCents: Number(roundHalfUp(unitScaled, SCALE)),
    subtotalCents: Number(subtotal),
    overLimit: subtotal > BigInt(MAX_CENTS)
  }
}

export function quoteTotal(subtotals: readonly number[]): { totalCents: number, overLimit: boolean } {
  const totalCents = subtotals.reduce((sum, value) => sum + value, 0)
  return { totalCents, overLimit: totalCents > MAX_CENTS }
}

/** Non-negative division rounded half up. */
function roundHalfUp(value: bigint, divisor: bigint): bigint {
  return (value * 2n + divisor) / (divisor * 2n)
}
