import type { Quote } from '../quotes/types'
import { isSameEmail } from './email'
import type { Me } from './types'

// What a store member may change (ADR 0008). The server enforces the same rules on every request;
// these only decide which buttons the screens show.

/** Store admins change the catalog; employees only read it. */
export function canEditCatalog(me: Me | null): boolean {
  return me?.kind === 'member' && me.store.role === 'admin'
}

/** Admins edit any quote; employees only the ones they created (never one without a creator). */
export function canEditQuote(me: Me | null, quote: Pick<Quote, 'createdBy'>): boolean {
  if (me?.kind !== 'member') return false
  return me.store.role === 'admin' || isSameEmail(quote.createdBy?.email, me.email)
}

/** Who created a quote, for the list: their name, their email, or "—" for quotes saved before step 8. */
export function creatorLabel(quote: Pick<Quote, 'createdBy'>): string {
  return quote.createdBy?.name?.trim() || quote.createdBy?.email || '—'
}
