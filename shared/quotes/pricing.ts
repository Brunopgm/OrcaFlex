import { MAX_CENTS } from '../money'
import type { LineItemSnapshot } from './types'

export interface LinePriceInput {
  items: readonly LineItemSnapshot[]
  fixedPriceCents?: number
  quantity: number
  widthCm?: number
  lengthCm?: number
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

/** Width × length is asked when the line has a per-m² item (even with a fixed price). */
export function needsMeasurements(items: readonly LineItemSnapshot[]): boolean {
  return items.some(item => item.pricingUnit === 'perSquareMeter')
}

/**
 * Prices one line with exact integer arithmetic (values can pass Number.MAX_SAFE_INTEGER).
 * Returns null while a line that needs measurements has none.
 */
export function priceLine(line: LinePriceInput): LinePrice | null {
  let unitScaled: bigint
  if (line.fixedPriceCents !== undefined) {
    unitScaled = BigInt(line.fixedPriceCents) * SCALE
  }
  else {
    const needsArea = needsMeasurements(line.items)
    if (needsArea && (line.widthCm === undefined || line.lengthCm === undefined)) return null
    const areaCm2 = needsArea ? BigInt(line.widthCm!) * BigInt(line.lengthCm!) : 0n

    unitScaled = line.items.reduce((sum, item) => sum + (item.pricingUnit === 'perSquareMeter'
      ? BigInt(item.priceCents) * areaCm2
      : BigInt(item.priceCents) * BigInt(item.quantity) * SCALE), 0n)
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
