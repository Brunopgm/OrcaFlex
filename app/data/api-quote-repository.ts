import { parseQuotes } from '#shared/quotes/parse'
import type { Quote, QuoteInput } from '#shared/quotes/types'
import type { QuoteErrors } from '#shared/quotes/validation'
import { failureFrom, idSegment, loadFailure } from './api-client'
import type { ApiClient } from './api-client'
import type { QuoteRepository, QuoteResult } from './quote-repository'

/** `QuoteRepository` over `/api/quotes` (docs/features/03d-quotes-api.md). */
export function createApiQuoteRepository(client: ApiClient): QuoteRepository {
  return {
    async load() {
      const reply = await client.request('GET', '/api/quotes')
      const quotes = reply?.status === 200 ? parseQuotes(reply.body) : null
      if (!quotes) return { status: loadFailure(reply), quotes: [] }
      return { status: quotes.length ? 'ok' : 'empty', quotes }
    },

    async saveQuote(input: QuoteInput, target): Promise<QuoteResult<Quote>> {
      const body = { customer: input.customer, lines: input.lines }
      const reply = target
        ? await client.request('PUT', `/api/quotes/${idSegment(target.id)}`, { ...body, revision: target.revision })
        : await client.request('POST', '/api/quotes', body)
      if (reply && reply.status === (target ? 200 : 201)) {
        const quote = parseQuotes({ quotes: [reply.body] })?.[0]
        if (quote) return { ok: true, value: quote }
      }
      const failure = failureFrom<QuoteErrors>(reply && reply.status < 300 ? null : reply)
      // Catalog-only reasons never apply to quotes; anything unexpected is a failed save.
      return failure.reason === 'inUse' || failure.reason === 'unitLocked' ? { ok: false, reason: 'saveFailed' } : failure
    }
  }
}
