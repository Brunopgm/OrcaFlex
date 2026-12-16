import type { Quote, QuoteInput } from '#shared/quotes/types'
import type { RecordRef } from '~/data/catalog-repository'
import type { QuoteResult } from '~/data/quote-repository'
import type { ServerDataStatus } from '~/data/storage-status'

/**
 * Saved quotes shown on screen. Loaded from the server once, then again after each save here (or one refused as stale) and
 * whenever the tab becomes visible. `loadStatus` follows every load, like the catalog's.
 */
export function useQuotes() {
  const repository = useNuxtApp().$quoteRepository
  const quotes = useState<Quote[]>('quotes', () => [])
  const statuses = useStorageStatus()
  const loadStatus = computed<ServerDataStatus>({
    get: () => statuses.value.quotes,
    set: (value) => { statuses.value.quotes = value }
  })
  const started = useState('quotes-started', () => false)

  /** A failed reload keeps the list already on screen. */
  async function refresh() {
    const result = await repository.load()
    if (result.status === 'ok' || result.status === 'empty') quotes.value = result.quotes
    loadStatus.value = result.status
    if (result.status === 'noStore') await useAccount().lostAccess()
  }

  async function saveQuote(input: QuoteInput, target?: RecordRef): Promise<QuoteResult<Quote>> {
    const result = await repository.saveQuote(input, target)
    // A stale save also reloads the list, so the current version shows behind the dialog.
    if (result.ok || result.reason === 'conflict' || result.reason === 'notFound') await refresh()
    else if (result.reason === 'noStore') await useAccount().lostAccess()
    return result
  }

  if (!started.value) {
    started.value = true
    refresh()
    onTabVisible(refresh)
  }

  return { quotes, loadStatus, saveQuote, refresh }
}
