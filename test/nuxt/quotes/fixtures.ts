import { lineFromModel, newDraftLine } from '#shared/quotes/snapshot'
import { sampleCatalog } from '../../support/sample-catalog'
import type { DraftLine } from '#shared/quotes/types'

const catalog = sampleCatalog()

export function draftLine(modelId: string, overrides: Partial<DraftLine> = {}): DraftLine {
  const model = catalog.models.find(entry => entry.id === modelId)!
  return { ...newDraftLine(lineFromModel(model, catalog.items), `line-${modelId}`), ...overrides }
}

export function unitOnlyLine(overrides: Partial<DraftLine> = {}): DraftLine {
  return {
    id: 'line-kit',
    origin: { kind: 'custom' },
    name: 'Kit avulso',
    items: [{ itemId: 'item-roldanas', name: 'Roldanas', pricingUnit: 'perUnit', priceCents: 2800, quantity: 4 }],
    quantityText: '1',
    widthText: '',
    lengthText: '',
    ...overrides
  }
}
