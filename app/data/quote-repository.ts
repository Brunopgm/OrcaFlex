import type { ExternalChange } from './external-change'
import type { Quote, QuoteInput } from '#shared/quotes/types'
import type { RecordRef } from './catalog-repository'
import type { QuoteResult } from '#shared/quotes/results'
import type { ReadStatus } from './versioned-store'

/**
 * Data-access interface for saved quotes. Phase 1: localStorage. Firebase phase: server/api.
 * This is the future API contract: report any change to operations or result types.
 */
export interface QuoteRepository {
  load(): Promise<QuotesLoad>
  /**
   * Creates a quote (number = highest stored + 1, createdAt = now), or updates `target`
   * (keeps id, number and createdAt). The total is always computed here from the lines.
   */
  saveQuote(input: QuoteInput, target?: RecordRef): Promise<QuoteResult<Quote>>
  /** Calls back when another tab changes the saved quotes. Returns an unsubscribe function. */
  onExternalChange(callback: (change: ExternalChange) => void): () => void
}

export interface QuotesLoad {
  status: ReadStatus
  quotes: Quote[]
}

// Result types live in shared/ so the server routes use the same contract.
export type { QuoteFailure, QuoteResult } from '#shared/quotes/results'
