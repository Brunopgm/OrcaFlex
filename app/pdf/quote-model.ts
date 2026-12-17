import { formatBRL } from '#shared/money'
import { itemMeasureLabel } from '#shared/quotes/measures'
import { formatPhone } from '#shared/quotes/phone'
import { priceLine } from '#shared/quotes/pricing'
import type { Quote } from '#shared/quotes/types'
import { documentLabel } from '#shared/store/document'
import { PDF_COLOR_HEX, type StoreProfileInput } from '#shared/store/types'
import { addDays, brazilDate, formatDate } from '#shared/store/validation'

// What a quote PDF shows (docs/features/10-store-profile-and-quote-pdf.md), as plain texts. The
// PDF (quote-document.ts) and the preview on "Dados da loja" both draw this, so they match.
// Customer data is shown, never logged.

export interface PdfProduct {
  title: string
  items: string[]
  unitPrice: string
  subtotal: string
  fixedPrice: boolean
}

export interface QuotePdfModel {
  color: string
  store: {
    name: string
    /** Filled-in contact lines only, in order: document, phone, e-mail · site, address. */
    lines: string[]
  }
  number: string
  date: string
  validUntil: string
  customer: { name: string, contact: string }
  products: PdfProduct[]
  total: string
  notes: string
  fileName: string
}

/** The store data a PDF uses (validity and notes come from the quote when it has them). */
export type PdfStore = Pick<StoreProfileInput, 'displayName' | 'document' | 'phone' | 'email' | 'address' | 'website' | 'validityDays' | 'defaultNotes' | 'pdfColor'>

/** The PDF file name: no customer data in it (it shows in share sheets and downloads). */
export function pdfFileName(quote: Pick<Quote, 'number'>): string {
  return `Orcamento-${quote.number}.pdf`
}

export function quotePdfModel(quote: Quote, store: PdfStore): QuotePdfModel {
  const createdOn = brazilDate(new Date(quote.createdAt))
  // Quotes saved before step 10 have no frozen validity or notes: use the store's current ones.
  const validUntil = quote.validUntil ?? addDays(createdOn, store.validityDays)
  const notes = (quote.validUntil === undefined ? quote.notes ?? store.defaultNotes : quote.notes ?? '').trim()

  const contact = [formatPhone(quote.customer.phone), quote.customer.email].filter(Boolean).join(' · ')
  const storeLines = [
    documentLabel(store.document),
    store.phone ? formatPhone(store.phone) : '',
    [store.email, store.website].filter(Boolean).join(' · '),
    store.address
  ].filter(Boolean)

  return {
    color: PDF_COLOR_HEX[store.pdfColor],
    store: { name: store.displayName, lines: storeLines },
    number: `Nº ${quote.number}`,
    date: formatDate(createdOn),
    validUntil: formatDate(validUntil),
    customer: { name: quote.customer.name, contact },
    products: quote.lines.map((line) => {
      const price = priceLine(line)
      return {
        title: `${line.quantity} × ${line.name}`,
        items: line.items.map((item) => {
          const measures = itemMeasureLabel(item)
          return `${item.quantity} × ${item.name}${measures ? ` — ${measures}` : ''}`
        }),
        unitPrice: price ? formatBRL(price.unitCents) : '—',
        subtotal: price ? formatBRL(price.subtotalCents) : '—',
        fixedPrice: line.fixedPriceCents !== undefined
      }
    }),
    total: formatBRL(quote.totalCents),
    notes,
    fileName: pdfFileName(quote)
  }
}
