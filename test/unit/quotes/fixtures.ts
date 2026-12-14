import { lineFromModel, newDraftLine } from '#shared/quotes/snapshot'
import { sampleCatalog } from '../../support/sample-catalog'
import type { Draft, QuoteInput, QuoteLine } from '#shared/quotes/types'

const catalog = sampleCatalog()

/** Janela Padrão, 2 × 1,00 × 1,20 m = R$ 586,00. Fictitious customer data only. */
export function padraoLine(id = 'line-1'): QuoteLine {
  return { ...lineFromModel(catalog.models[0]!, catalog.items), id, quantity: 2, widthCm: 100, lengthCm: 120 }
}

export function quoteInput(overrides: Partial<QuoteInput> = {}): QuoteInput {
  return { customer: { name: 'Maria Souza', phone: '11900000001' }, lines: [padraoLine()], ...overrides }
}

export function draftWithLine(): Draft {
  return {
    customer: { name: 'Maria', phone: '(11) 9000', email: '' },
    lines: [{ ...newDraftLine(lineFromModel(catalog.models[0]!, catalog.items), 'line-1'), quantityText: '2', widthText: '1,', lengthText: '' }]
  }
}
