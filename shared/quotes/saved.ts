import { matchesSearch } from '../catalog/names'
import { formatMeters } from './measures'
import { formatPhone } from './phone'
import type { Draft, Quote } from './types'

/** Newest first: numbers only grow, so the highest number is the latest quote. */
export function sortNewestFirst(quotes: readonly Quote[]): Quote[] {
  return [...quotes].sort((a, b) => b.number - a.number)
}

/**
 * One filter box for name or phone. Without spaces, dashes, brackets and a leading "+", a text
 * of only digits matches the phone digits; anything else matches the name, ignoring case and
 * accents. A blank filter keeps every quote.
 */
export function filterQuotes(quotes: readonly Quote[], text: string): Quote[] {
  const search = text.trim()
  if (search === '') return [...quotes]
  const digits = search.replace(/[\s()-]/g, '').replace(/^\+/, '')
  if (/^\d+$/.test(digits)) return quotes.filter(quote => quote.customer.phone.includes(digits))
  return quotes.filter(quote => matchesSearch(quote.customer.name, search))
}

/**
 * A saved quote as editable fields, shown as on the simulation screen. Shares no objects. Copied
 * through JSON (stored quotes are JSON data) because `structuredClone` refuses reactive proxies.
 */
export function draftFromQuote(quote: Quote): Draft {
  const { name, phone, email } = quote.customer
  return {
    customer: { name, phone: formatPhone(phone), email: email ?? '' },
    lines: quote.lines.map(({ quantity, widthCm, lengthCm, ...product }) => ({
      ...JSON.parse(JSON.stringify(product)) as typeof product,
      quantityText: String(quantity),
      widthText: widthCm === undefined ? '' : formatMeters(widthCm),
      lengthText: lengthCm === undefined ? '' : formatMeters(lengthCm)
    }))
  }
}
