import type { DraftLine, QuoteLine } from '#shared/quotes/types'

/** Gives every per-m² item of a saved line the same width × length (the layout before step 9). */
export function withMeasures<T extends Pick<QuoteLine, 'items'>>(line: T, widthCm: number, lengthCm: number): T {
  return {
    ...line,
    items: line.items.map(item => item.pricingUnit === 'perSquareMeter' ? { ...item, widthCm, lengthCm } : item)
  }
}

/** Types the same width and length into every per-m² item of a draft line. */
export function withDraftMeasures(line: DraftLine, widthText: string, lengthText: string): DraftLine {
  return {
    ...line,
    items: line.items.map(item => item.pricingUnit === 'perSquareMeter' ? { ...item, widthText, lengthText } : item)
  }
}
