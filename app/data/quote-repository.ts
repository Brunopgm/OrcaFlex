import type { Quote, QuoteInput } from '#shared/quotes/types'
import type { LoadStatus, RecordRef } from './catalog-repository'
import type { QuoteResult } from '#shared/quotes/results'

/**
 * Data-access interface for saved quotes, served by `server/api/quotes` (step 3c).
 * This is the API contract seen by the screens: report any change to operations or result types.
 */
export interface QuoteRepository {
  load(): Promise<QuotesLoad>
  /**
   * Creates a quote (the server sets its number and createdAt), or updates `target` (keeps id,
   * number and createdAt). The total is always computed by the server from the lines.
   */
  saveQuote(input: QuoteInput, target?: RecordRef): Promise<QuoteResult<Quote>>
}

export interface QuotesLoad {
  status: LoadStatus
  quotes: Quote[]
}

// Result types live in shared/ so the server routes use the same contract.
export type { QuoteFailure, QuoteResult } from '#shared/quotes/results'
