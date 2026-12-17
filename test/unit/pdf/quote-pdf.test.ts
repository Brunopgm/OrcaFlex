import { describe, expect, it } from 'vitest'
import type { Quote } from '#shared/quotes/types'
import { parseQuotes } from '#shared/quotes/parse'
import { quoteDocument } from '~/pdf/quote-document'
import { pdfFileName, quotePdfModel, type PdfStore } from '~/pdf/quote-model'
import { sampleQuote } from '~/pdf/sample-quote'

// The quote PDF content (docs/features/10-store-profile-and-quote-pdf.md). Fictitious data only.

const store: PdfStore = {
  displayName: 'Loja Exemplo',
  document: '00000000000191',
  phone: '1140000000',
  email: 'contato@lojaexemplo.com.br',
  address: 'Rua das Flores, 100',
  website: 'instagram.com/lojaexemplo',
  validityDays: 7,
  defaultNotes: 'Pagamento na entrega.',
  pdfColor: 'blue'
}

const quote = (overrides: Partial<Quote> = {}): Quote => ({ ...sampleQuote(new Date('2026-12-17T15:00:00Z')), ...overrides })

describe('quotePdfModel', () => {
  it('shows the store, dates, customer, items with measures and total', () => {
    const model = quotePdfModel(quote({ validUntil: '2026-12-27', notes: 'Notas deste orçamento.' }), store)
    expect(model).toMatchObject({
      color: '#1D4ED8',
      store: { name: 'Loja Exemplo', lines: ['CNPJ 00.000.000/0001-91', '(11) 4000-0000', 'contato@lojaexemplo.com.br · instagram.com/lojaexemplo', 'Rua das Flores, 100'] },
      number: 'Nº 12',
      date: '17/12/2026',
      validUntil: '27/12/2026',
      customer: { name: 'Maria Souza', contact: '(11) 90000-0001 · maria.souza@example.com' },
      notes: 'Notas deste orçamento.',
      fileName: 'Orcamento-12.pdf'
    })
    expect(model.products[0]).toEqual({
      title: '2 × Janela Padrão',
      items: ['1 × Vidro A — 1,00 × 1,20 m', '1 × Kit de instalação', '1 × Fechadura'],
      unitPrice: 'R$ 293,00',
      subtotal: 'R$ 586,00',
      fixedPrice: false
    })
    expect(model.products[1]!.items[0]).toBe('2 × Perfil de alumínio — 2,40 m')
  })

  it('leaves out empty store fields and keeps a quote\'s frozen validity and notes', () => {
    const onlyName = { ...store, document: '', phone: '', email: '', website: '', address: '', defaultNotes: 'Atual' }
    const model = quotePdfModel(quote({ validUntil: '2026-12-20' }), onlyName)
    expect(model.store.lines).toEqual([])
    expect(model.validUntil).toBe('20/12/2026')
    // Frozen without notes: the store's current notes do not appear.
    expect(model.notes).toBe('')
  })

  it('uses the store\'s current validity and notes for quotes saved before step 10', () => {
    const model = quotePdfModel(quote(), store)
    expect(model.validUntil).toBe('24/12/2026')
    expect(model.notes).toBe('Pagamento na entrega.')
  })

  it('names the file without customer data', () => {
    expect(pdfFileName({ number: 7 })).toBe('Orcamento-7.pdf')
  })
})

describe('quoteDocument', () => {
  it('is A4, with the logo only when there is one, and text nodes only', () => {
    const model = quotePdfModel(quote(), { ...store, displayName: '<b>Loja</b>' })
    const withLogo = JSON.stringify(quoteDocument(model, 'data:image/png;base64,iVBORw0KGgo='))
    const without = JSON.stringify(quoteDocument(model))
    expect(quoteDocument(model).pageSize).toBe('A4')
    expect(withLogo).toContain('"image":"data:image/png;base64,iVBORw0KGgo="')
    expect(without).not.toContain('"image"')
    expect(without).toContain('"text":"<b>Loja</b>"')
    expect(without).toContain('OBSERVAÇÕES')
    expect(JSON.stringify(quoteDocument({ ...model, notes: '' }))).not.toContain('OBSERVAÇÕES')
  })
})

describe('stored quote fields', () => {
  it('reads validUntil and notes, and refuses malformed ones', () => {
    const saved = { ...quote(), validUntil: '2026-12-24', notes: 'Pagamento na entrega.' }
    expect(parseQuotes({ quotes: [saved] })).toEqual([saved])
    expect(parseQuotes({ quotes: [{ ...saved, validUntil: '24/12/2026' }] })).toBeNull()
    expect(parseQuotes({ quotes: [{ ...saved, notes: 'x'.repeat(1001) }] })).toBeNull()
  })
})
