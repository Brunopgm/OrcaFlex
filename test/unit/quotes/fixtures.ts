import { withDraftMeasures, withMeasures } from '../../support/measures'
import { lineFromModel, newDraftLine } from '#shared/quotes/snapshot'
import { sampleCatalog } from '../../support/sample-catalog'
import type { Draft, QuoteInput, QuoteLine } from '#shared/quotes/types'

const catalog = sampleCatalog()

/** Janela Padrão, 2 × 1,00 × 1,20 m = R$ 586,00. Fictitious customer data only. */
export function padraoLine(id = 'line-1'): QuoteLine {
  return withMeasures({ ...lineFromModel(catalog.models[0]!, catalog.items), id, quantity: 2 }, 100, 120)
}

export function quoteInput(overrides: Partial<QuoteInput> = {}): QuoteInput {
  return { customer: { name: 'Maria Souza', phone: '11900000001' }, lines: [padraoLine()], ...overrides }
}

export function draftWithLine(): Draft {
  return {
    customer: { name: 'Maria', phone: '(11) 9000', email: '' },
    lines: [withDraftMeasures({ ...newDraftLine(lineFromModel(catalog.models[0]!, catalog.items), 'line-1'), quantityText: '2' }, '1,', '')]
  }
}
