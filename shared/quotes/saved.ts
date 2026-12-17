import { matchesSearch } from '../catalog/names'
import { draftItem } from './snapshot'
import { formatPhone } from './phone'
import type { Draft, LineItemSnapshot, Quote, QuoteInput, QuoteLine } from './types'

/** Newest first: numbers only grow, so the highest number is the latest quote. */
export function sortNewestFirst(quotes: readonly Quote[]): Quote[] {
  return [...quotes].sort((a, b) => b.number - a.number)
}

/**
 * One filter box for name or phone. Without spaces, dashes, brackets and a leading "+", a text
 * of only digits matches the phone digits; anything else matches the name, ignoring case and
 * accents. A blank filter keeps every quote. Phones are stored without the country code, so a
 * leading 55 is also tried without it when typed after "+" or as a whole number (12–13 digits).
 */
export function filterQuotes(quotes: readonly Quote[], text: string): Quote[] {
  const search = text.trim()
  if (search === '') return [...quotes]
  const compact = search.replace(/[\s()-]/g, '')
  const digits = compact.replace(/^\+/, '')
  if (!/^\d+$/.test(digits)) return quotes.filter(quote => matchesSearch(quote.customer.name, search))

  const withCountry = compact.startsWith('+55') || /^55\d{10,11}$/.test(digits)
  const wanted = withCountry ? [digits, digits.slice(2)] : [digits]
  return quotes.filter(quote => wanted.some(part => part !== '' && quote.customer.phone.includes(part)))
}

/** True when saving `input` would store the same customer and lines `quote` already has. */
export function isUnchanged(input: QuoteInput, quote: Quote): boolean {
  return canonical({ customer: input.customer, lines: input.lines }) === canonical({ customer: quote.customer, lines: quote.lines })
}

/** JSON with object keys sorted, so key order never counts as a change. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, entry: unknown) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return entry
    return Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a.localeCompare(b)))
  })
}

/**
 * A saved quote as editable fields, shown as on the simulation screen. Shares no objects. Copied
 * through JSON (stored quotes are JSON data) because `structuredClone` refuses reactive proxies.
 */
export function draftFromQuote(quote: Quote): Draft {
  const { name, phone, email } = quote.customer
  return {
    customer: { name, phone: formatPhone(phone), email: email ?? '' },
    lines: quote.lines.map(({ quantity, items, ...product }) => ({
      ...JSON.parse(JSON.stringify(product)) as typeof product,
      items: (JSON.parse(JSON.stringify(items)) as typeof items).map(draftItem),
      quantityText: String(quantity)
    }))
  }
}

/** Keeps only the known fields of the (already validated) input, with names trimmed. */
export function cleanQuoteInput(input: QuoteInput): QuoteInput {
  const { name, phone, email } = input.customer
  const customer = email === undefined ? { name: name.trim(), phone } : { name: name.trim(), phone, email: email.trim() }
  const lines = input.lines.map((line): QuoteLine => {
    const clean: QuoteLine = {
      id: line.id,
      origin: line.origin.kind === 'model' ? { kind: 'model', modelId: line.origin.modelId } : { kind: 'custom' },
      name: line.name.trim(),
      items: line.items.map(({ itemId, name: itemName, pricingUnit, priceCents, quantity, widthCm, lengthCm }) => {
        const item: LineItemSnapshot = { itemId, name: itemName, pricingUnit, priceCents, quantity }
        if (widthCm !== undefined) item.widthCm = widthCm
        if (lengthCm !== undefined) item.lengthCm = lengthCm
        return item
      }),
      quantity: line.quantity
    }
    if (line.fixedPriceCents !== undefined) clean.fixedPriceCents = line.fixedPriceCents
    return clean
  })
  return { customer, lines }
}
