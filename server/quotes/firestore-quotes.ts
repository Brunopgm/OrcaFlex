import type { Firestore } from 'firebase-admin/firestore'
import { parseQuotes } from '#shared/quotes/parse'
import { priceLine, quoteTotal } from '#shared/quotes/pricing'
import type { QuoteResult } from '#shared/quotes/results'
import { cleanQuoteInput } from '#shared/quotes/saved'
import type { Quote, QuoteInput } from '#shared/quotes/types'
import { quoteInputErrors } from '#shared/quotes/validation'
import type { RecordRef } from '#shared/catalog/results'
import { quoteChanges } from '#shared/history/diff'
import { storeCollection } from '../access/collections'
import type { StoreAccess } from '../access/guards'
import { recordHistory } from '../history/firestore-history'
import { describeError } from '../log'
import { quoteDefaults } from '../store/firestore-profile'
import { addDays, brazilDate } from '#shared/store/validation'

// Saved quotes on Firestore (docs/features/03d-quotes-api.md). Quotes hold personal data:
// nothing from them is ever logged. Each store has its own quotes and quote numbers under
// `stores/{storeId}/` (ADR 0007); `storeId` comes only from the caller's access. Each quote keeps
// who created it, employees edit only their own, and every save records history (ADR 0008).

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

/** Admins edit any quote; employees only the ones they created (never one without a creator). */
function mayEdit(store: Pick<StoreAccess, 'role' | 'actor'>, quote: Quote): boolean {
  return store.role === 'admin' || quote.createdBy?.email === store.actor.email
}

/**
 * Creates a quote (number from the counter, createdAt = now, createdBy = the actor) or updates
 * `target` (keeps id, number, createdAt and createdBy). The total is always computed here from the lines.
 */
export async function saveQuote(
  db: Firestore,
  store: StoreAccess,
  input: QuoteInput,
  target?: RecordRef,
  now: () => Date = () => new Date()
): Promise<QuoteResult<Quote>> {
  const errors = quoteInputErrors(input)
  if (Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors }

  const { storeId, actor } = store
  const { customer, lines } = cleanQuoteInput(input)
  const totalCents = quoteTotal(lines.map(line => priceLine(line)!.subtotalCents)).totalCents

  try {
    return await db.runTransaction(async (tx): Promise<QuoteResult<Quote>> => {
      if (target) {
        const ref = storeCollection(db, storeId, QUOTES).doc(target.id)
        const snapshot = await tx.get(ref)
        if (!snapshot.exists) return { ok: false, reason: 'notFound' }

        const [current] = parseStored([snapshot])
        // Permission first, so a refusal does not depend on whether the caller's copy is current.
        if (!mayEdit(store, current!)) return { ok: false, reason: 'forbidden' }
        if (current!.revision !== target.revision) return { ok: false, reason: 'conflict' }

        const quote: Quote = { ...current!, customer, lines, totalCents, revision: current!.revision + 1 }
        tx.set(ref, stored(quote))
        recordHistory(tx, db, store, { entity: 'quote', entityId: quote.id, label: `Orçamento ${quote.number}`, action: 'updated', changes: quoteChanges(current, quote) }, now())
        return { ok: true, value: quote }
      }

      const counterRef = storeCollection(db, storeId, COUNTERS).doc(QUOTE_COUNTER)
      const [counter, defaults] = await Promise.all([tx.get(counterRef), quoteDefaults(tx, db, storeId)])
      const lastNumber = counter.exists ? counter.get('lastNumber') : 0
      if (!Number.isInteger(lastNumber) || lastNumber < 0) throw new CorruptQuotesError('Quote counter is invalid.')

      const ref = storeCollection(db, storeId, QUOTES).doc()
      const createdAt = now()
      const quote: Quote = {
        id: ref.id,
        number: lastNumber + 1,
        createdAt: createdAt.toISOString(),
        createdBy: actor.name ? { email: actor.email, name: actor.name } : { email: actor.email },
        customer,
        lines,
        totalCents,
        revision: 1,
        // Frozen from the store profile now (step 10), so the quote's PDF never changes later.
        validUntil: addDays(brazilDate(createdAt), defaults.validityDays)
      }
      if (defaults.defaultNotes) quote.notes = defaults.defaultNotes
      tx.set(ref, stored(quote))
      tx.set(counterRef, { lastNumber: quote.number })
      recordHistory(tx, db, store, { entity: 'quote', entityId: quote.id, label: `Orçamento ${quote.number}`, action: 'created', changes: quoteChanges(undefined, quote) }, now())
      return { ok: true, value: quote }
    }, { maxAttempts: MAX_ATTEMPTS })
  }
  catch (error) {
    // Never log the quote: it holds the customer's name, phone and email.
    console.error('[quotes] write failed:', describeError(error))
    return { ok: false, reason: 'saveFailed' }
  }
}
