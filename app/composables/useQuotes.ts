import type { Quote, QuoteInput } from '#shared/quotes/types'
import type { RecordRef } from '~/data/catalog-repository'
import type { QuoteResult } from '~/data/quote-repository'
import type { ExternalChange } from '~/data/external-change'
import { savingBlocked, statusAfterFailure, statusAfterLoad } from '~/data/storage-status'
import type { StorageStatus } from '~/data/storage-status'

/**
 * Saved quotes shown on screen. Loaded once; refreshed after each save here and whenever
 * another tab saves. `loadStatus` follows every read, like the catalog's.
 */
export function useQuotes() {
  const repository = useNuxtApp().$quoteRepository
  const quotes = useState<Quote[]>('quotes', () => [])
  const statuses = useStorageStatus()
  const loadStatus = computed<StorageStatus>({
    get: () => statuses.value.quotes,
    set: (value) => { statuses.value.quotes = value }
  })
  const started = useState('quotes-started', () => false)

  async function refresh() {
    const result = await repository.load()
    quotes.value = result.quotes
    loadStatus.value = statusAfterLoad(loadStatus.value, result.status)
  }

  async function saveQuote(input: QuoteInput, target?: RecordRef): Promise<QuoteResult<Quote>> {
    const result = await repository.saveQuote(input, target)
    if (!result.ok) loadStatus.value = statusAfterFailure(loadStatus.value, result.reason)
    if (result.ok || result.reason === 'dataReset') await refresh()
    return result
  }

  /** Another tab's reset is shown here too, instead of the lists emptying silently. */
  async function onExternalChange(change: ExternalChange) {
    await refresh()
    if (change === 'reset' && !savingBlocked(loadStatus.value)) loadStatus.value = 'reset'
  }

  if (!started.value) {
    started.value = true
    refresh()
    repository.onExternalChange(onExternalChange)
  }

  return { quotes, loadStatus, saveQuote, refresh }
}
