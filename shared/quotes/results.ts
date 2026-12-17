// Results of quote operations: the contract shared by the data-access interface
// (app/data/quote-repository.ts) and the quotes API (server/api/quotes).

import type { CatalogFailure } from '../catalog/results'
import type { QuoteErrors } from './validation'

export type QuoteFailure = Extract<CatalogFailure<QuoteErrors>, {
  reason: 'invalid' | 'conflict' | 'notFound' | 'saveFailed' | 'unauthenticated' | 'noStore' | 'forbidden'
}>

export type QuoteResult<T> = { ok: true, value: T } | QuoteFailure
