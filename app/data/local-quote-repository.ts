import { parseQuotes } from '#shared/quotes/parse'
import { priceLine, quoteTotal } from '#shared/quotes/pricing'
import type { Quote, QuoteInput, QuoteLine } from '#shared/quotes/types'
import { quoteInputErrors } from '#shared/quotes/validation'
import type { QuoteFailure, QuoteRepository } from './quote-repository'
import { readVersioned, writeVersioned } from './versioned-store'
import type { KeyValueStorage, VersionedSchema } from './versioned-store'

export const QUOTES_KEY = 'orcaflex.quotes'
export const QUOTES_BACKUP_KEY = 'orcaflex.quotes.backup'

interface StoredQuotes { quotes: Quote[] }

const schema: VersionedSchema<StoredQuotes> = {
  key: QUOTES_KEY,
  backupKey: QUOTES_BACKUP_KEY,
  version: 1,
  initial: () => ({ quotes: [] }),
  parse: (data) => {
    const quotes = parseQuotes(data)
    return quotes ? { quotes } : null
  }
}

export interface LocalQuoteOptions {
  storage: KeyValueStorage
  events: EventTarget
  newId?: () => string
  now?: () => Date
}

export function createLocalQuoteRepository(options: LocalQuoteOptions): QuoteRepository {
  const { storage, events, newId = () => crypto.randomUUID(), now = () => new Date() } = options
  let savingDisabled = false

  /** Re-reads the latest stored quotes; never touches storage while saving is disabled. */
  function latest(): StoredQuotes | QuoteFailure {
    if (savingDisabled) return { ok: false, reason: 'savingDisabled' }
    const result = readVersioned(storage, schema)
    if (result.status === 'savingDisabled') {
      savingDisabled = true
      return { ok: false, reason: 'savingDisabled' }
    }
    if (result.status === 'reset') return { ok: false, reason: 'dataReset' }
    return result.value
  }

  return {
    async load() {
      const result = readVersioned(storage, schema)
      savingDisabled = result.status === 'savingDisabled'
      return { status: result.status, quotes: result.value.quotes }
    },

    async saveQuote(input, target) {
      const stored = latest()
      if ('ok' in stored) return stored

      const errors = quoteInputErrors(input)
      if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

      const current = target ? stored.quotes.find(quote => quote.id === target.id) : undefined
      if (target && !current) return { ok: false, reason: 'notFound' }
      if (target && current!.revision !== target.revision) return { ok: false, reason: 'conflict' }

      const { customer, lines } = cleanInput(input)
      const quote: Quote = {
        id: current?.id ?? newId(),
        number: current?.number ?? Math.max(0, ...stored.quotes.map(entry => entry.number)) + 1,
        createdAt: current?.createdAt ?? now().toISOString(),
        customer,
        lines,
        totalCents: quoteTotal(lines.map(line => priceLine(line)!.subtotalCents)).totalCents,
        revision: (current?.revision ?? 0) + 1
      }

      const quotes = current ? stored.quotes.map(entry => entry.id === quote.id ? quote : entry) : [...stored.quotes, quote]
      return writeVersioned(storage, schema, { quotes }) ? { ok: true, value: quote } : { ok: false, reason: 'saveFailed' }
    },

    onExternalChange(callback) {
      const listener = (event: Event) => {
        if ((event as StorageEvent).key === QUOTES_KEY) callback()
      }
      events.addEventListener('storage', listener)
      return () => events.removeEventListener('storage', listener)
    }
  }
}

/** Keeps only the known fields of the (already validated) input. */
function cleanInput(input: QuoteInput): QuoteInput {
  const { name, phone, email } = input.customer
  const customer = email === undefined ? { name: name.trim(), phone } : { name: name.trim(), phone, email: email.trim() }
  const lines = input.lines.map((line): QuoteLine => {
    const clean: QuoteLine = {
      id: line.id,
      origin: line.origin.kind === 'model' ? { kind: 'model', modelId: line.origin.modelId } : { kind: 'custom' },
      name: line.name.trim(),
      items: line.items.map(({ itemId, name: itemName, pricingUnit, priceCents, quantity }) => ({ itemId, name: itemName, pricingUnit, priceCents, quantity })),
      quantity: line.quantity
    }
    if (line.fixedPriceCents !== undefined) clean.fixedPriceCents = line.fixedPriceCents
    if (line.widthCm !== undefined) clean.widthCm = line.widthCm
    if (line.lengthCm !== undefined) clean.lengthCm = line.lengthCm
    return clean
  })
  return { customer, lines }
}
