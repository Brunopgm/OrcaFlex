import { canEditCatalog, canEditQuote } from '#shared/access/permissions'
import type { Quote } from '#shared/quotes/types'

/**
 * What the signed-in member may change (ADR 0008), from `GET /api/me`. Only decides which buttons
 * show: the server refuses everything else on every request.
 */
export function usePermissions() {
  const { me } = useAccount()
  return {
    canEditCatalog: computed(() => canEditCatalog(me.value)),
    canEditQuote: (quote: Pick<Quote, 'createdBy'>) => canEditQuote(me.value, quote)
  }
}
