import type { Firestore } from 'firebase-admin/firestore'
import { parseQuotes } from '#shared/quotes/parse'
import { priceLine, quoteTotal } from '#shared/quotes/pricing'
import type { QuoteResult } from '#shared/quotes/results'
import { cleanQuoteInput } from '#shared/quotes/saved'
import type { Quote, QuoteInput } from '#shared/quotes/types'
import { quoteInputErrors } from '#shared/quotes/validation'
import type { RecordRef } from '#shared/catalog/results'
import { storeCollection } from '../access/collections'

// Saved quotes on Firestore (docs/features/03d-quotes-api.md). Quotes hold personal data:
// nothing from them is ever logged. Each store has its own quotes and quote numbers under
// `stores/{storeId}/` (ADR 0007); `storeId` comes only from the caller's access.

export const QUOTES = 'quotes'
export const COUNTERS = 'counters'
/** `stores/{storeId}/counters/quotes.lastNumber`: the last quote number handed out in that store. */
export const QUOTE_COUNTER = 'quotes'

/** Concurrent creates all compete for the counter; give them room to retry. */
const MAX_ATTEMPTS = 25

/** A stored quote or the counter failed validation; nothing is returned or changed. */
export class CorruptQuotesError extends Error {
  override name = 'CorruptQuotesError'
}

function parseStored(docs: { id: string, data: () => unknown }[]): Quote[] {
  const quotes = parseQuotes({ quotes: docs.map(doc => ({ ...(doc.data() as object), id: doc.id })) })
  if (!quotes) throw new CorruptQuotesError('Stored quotes failed validation.')
  return quotes
}

export async function loadQuotes(db: Firestore, storeId: string): Promise<Quote[]> {
  const snapshot = await storeCollection(db, storeId, QUOTES).get()
  return parseStored(snapshot.docs)
}

/** What is stored: the quote without its id (the document ID). */
function stored(quote: Quote): Omit<Quote, 'id'> {
  const { id: _id, ...data } = quote
  return data
}

/**
 * Creates a quote (number from the counter, createdAt = now) or updates `target` (keeps id,
 * number and createdAt). The total is always computed here from the lines.
 */
export async function saveQuote(
  db: Firestore,
  storeId: string,
  input: QuoteInput,
  target?: RecordRef,
  now: () => Date = () => new Date()
): Promise<QuoteResult<Quote>> {
  const errors = quoteInputErrors(input)
  if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

  const { customer, lines } = cleanQuoteInput(input)
  const totalCents = quoteTotal(lines.map(line => priceLine(line)!.subtotalCents)).totalCents

  try {
    return await db.runTransaction(async (tx): Promise<QuoteResult<Quote>> => {
      if (target) {
        const ref = storeCollection(db, storeId, QUOTES).doc(target.id)
        const snapshot = await tx.get(ref)
        if (!snapshot.exists) return { ok: false, reason: 'notFound' }

        const [current] = parseStored([snapshot])
        if (current!.revision !== target.revision) return { ok: false, reason: 'conflict' }

        const quote: Quote = { ...current!, customer, lines, totalCents, revision: current!.revision + 1 }
        tx.set(ref, stored(quote))
        return { ok: true, value: quote }
      }

      const counterRef = storeCollection(db, storeId, COUNTERS).doc(QUOTE_COUNTER)
      const counter = await tx.get(counterRef)
      const lastNumber = counter.exists ? counter.get('lastNumber') : 0
      if (!Number.isInteger(lastNumber) || lastNumber < 0) throw new CorruptQuotesError('Quote counter is invalid.')

      const ref = storeCollection(db, storeId, QUOTES).doc()
      const quote: Quote = {
        id: ref.id,
        number: lastNumber + 1,
        createdAt: now().toISOString(),
        customer,
        lines,
        totalCents,
        revision: 1
      }
      tx.set(ref, stored(quote))
      tx.set(counterRef, { lastNumber: quote.number })
      return { ok: true, value: quote }
    }, { maxAttempts: MAX_ATTEMPTS })
  }
  catch (error) {
    // Never log the quote: it holds the customer's name, phone and email.
    console.error('[quotes] write failed:', error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error')
    return { ok: false, reason: 'saveFailed' }
  }
}
