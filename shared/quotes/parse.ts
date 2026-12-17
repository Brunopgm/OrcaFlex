import { PRICING_UNITS } from '../catalog/types'
import type { PricingUnit } from '../catalog/types'
import { priceLine, quoteTotal } from './pricing'
import { emailKey } from '../access/email'
import { draftItem } from './snapshot'
import type { Customer, Draft, DraftItem, DraftLine, LineItemSnapshot, LineOrigin, LineProduct, Quote, QuoteCreator, QuoteLine } from './types'
import { isValidProduct, quoteInputErrors } from './validation'

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isPositiveInteger = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1
const optionalNumber = (value: unknown): value is number | undefined => value === undefined || typeof value === 'number'

export function emptyDraft(): Draft {
  return { customer: { name: '', phone: '', email: '' }, lines: [] }
}

/**
 * Validates stored quotes (untrusted) and returns clean copies, or null when anything is
 * missing, invalid or inconsistent (including a stored total that doesn't match the lines).
 */
/** Longest store notes copied into a quote (the store profile's limit). */
const MAX_QUOTE_NOTES = 1000

export function parseQuotes(data: unknown): Quote[] | null {
  if (!isFields(data) || !Array.isArray(data.quotes)) return null

  const quotes: Quote[] = []
  for (const raw of data.quotes) {
    const quote = parseQuote(raw)
    if (!quote) return null
    quotes.push(quote)
  }

  const unique = (values: unknown[]) => new Set(values).size === values.length
  if (!unique(quotes.map(quote => quote.id)) || !unique(quotes.map(quote => quote.number))) return null
  return quotes
}

/** Validates a stored draft (untrusted): fields as typed, lines with valid snapshots. */
export function parseDraft(data: unknown): Draft | null {
  if (!isFields(data) || !isFields(data.customer) || !Array.isArray(data.lines)) return null
  const { name, phone, email } = data.customer
  if (!isText(name) || !isText(phone) || !isText(email)) return null

  const lines: DraftLine[] = []
  for (const raw of data.lines) {
    const line = isFields(raw) ? parseDraftLine(raw) : null
    if (!line) return null
    lines.push(line)
  }

  if (new Set(lines.map(line => line.id)).size !== lines.length) return null
  return { customer: { name, phone, email }, lines }
}

/**
 * A draft line as stored. Current shape (step 9): items with their own `quantityText`,
 * `widthText`, `lengthText`. Older shape: one `widthText`/`lengthText` on the line, which moves to
 * its per-m² items (the measures a per-m² item used before step 9).
 */
function parseDraftLine(raw: Fields): DraftLine | null {
  const { id, quantityText, name, fixedPriceCents } = raw
  const origin = parseOrigin(raw.origin)
  if (!isText(id) || !isText(quantityText) || !origin || !isText(name) || !optionalNumber(fixedPriceCents) || !Array.isArray(raw.items)) return null

  const legacy = 'widthText' in raw || 'lengthText' in raw
  if (legacy) {
    const { widthText, lengthText } = raw
    if (!isText(widthText) || !isText(lengthText)) return null
    const product = parseProduct(raw)
    if (!product) return null
    const items = product.items.map((item) => {
      const fields = draftItem(item)
      return item.pricingUnit === 'perSquareMeter' ? { ...fields, widthText, lengthText } : fields
    })
    return { ...withoutItems(product), id, items, quantityText }
  }

  const items: DraftItem[] = []
  for (const rawItem of raw.items) {
    if (!isFields(rawItem)) return null
    const { itemId, name: itemName, pricingUnit, priceCents, quantityText: itemQuantity, widthText, lengthText } = rawItem
    if (!isText(itemId) || !isText(itemName) || !PRICING_UNITS.includes(pricingUnit as PricingUnit) || typeof priceCents !== 'number') return null
    if (!isText(itemQuantity) || !isText(widthText) || !isText(lengthText)) return null
    items.push({ itemId, name: itemName, pricingUnit: pricingUnit as PricingUnit, priceCents, quantityText: itemQuantity, widthText, lengthText })
  }
  // The frozen part (name, prices, units) must still be a valid product; quantities are as typed.
  const check: LineProduct = { origin, name, items: items.map(({ itemId, name: n, pricingUnit, priceCents }) => ({ itemId, name: n, pricingUnit, priceCents, quantity: 1 })) }
  if (fixedPriceCents !== undefined) check.fixedPriceCents = fixedPriceCents
  if (!isValidProduct(check)) return null
  const line: DraftLine = { origin, name, id, items, quantityText }
  if (fixedPriceCents !== undefined) line.fixedPriceCents = fixedPriceCents
  return line
}

function withoutItems({ items: _items, ...rest }: LineProduct): Omit<LineProduct, 'items'> {
  return rest
}

function parseQuote(raw: unknown): Quote | null {
  if (!isFields(raw) || !isFields(raw.customer) || !Array.isArray(raw.lines)) return null
  const { id, number, createdAt, totalCents, revision } = raw
  if (!isText(id) || id === '' || !isPositiveInteger(number) || !isPositiveInteger(revision)) return null
  if (!isText(createdAt) || Number.isNaN(Date.parse(createdAt)) || typeof totalCents !== 'number') return null

  const customer = parseCustomer(raw.customer)
  if (!customer) return null

  const lines: QuoteLine[] = []
  for (const rawLine of raw.lines) {
    const line = parseLine(rawLine)
    if (!line) return null
    lines.push(line)
  }

  if (Object.keys(quoteInputErrors({ customer, lines })).length > 0) return null
  if (quoteTotal(lines.map(line => priceLine(line)!.subtotalCents)).totalCents !== totalCents) return null
  const quote: Quote = { id, number, createdAt, customer, lines, totalCents, revision }
  const { validUntil, notes } = raw
  if (validUntil !== undefined) {
    if (!isText(validUntil) || !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return null
    quote.validUntil = validUntil
  }
  if (notes !== undefined) {
    if (!isText(notes) || notes.length > MAX_QUOTE_NOTES) return null
    quote.notes = notes
  }
  if (raw.createdBy !== undefined) {
    const createdBy = parseCreator(raw.createdBy)
    if (!createdBy) return null
    quote.createdBy = createdBy
  }
  return quote
}

function parseCreator(raw: unknown): QuoteCreator | null {
  if (!isFields(raw)) return null
  const email = emailKey(raw.email)
  if (!email || (raw.name !== undefined && !isText(raw.name))) return null
  return raw.name === undefined ? { email } : { email, name: raw.name }
}

function parseCustomer(raw: Fields): Customer | null {
  const { name, phone, email } = raw
  if (!isText(name) || !isText(phone) || (email !== undefined && !isText(email))) return null
  return email === undefined ? { name, phone } : { name, phone, email }
}

function parseLine(raw: unknown): QuoteLine | null {
  if (!isFields(raw)) return null
  const { id, quantity, widthCm, lengthCm } = raw
  if (!isText(id) || typeof quantity !== 'number' || !optionalNumber(widthCm) || !optionalNumber(lengthCm)) return null

  // Saved before step 9: one width × length on the line, used by its per-m² items. Moved to those
  // items here (same total); the quote is stored in the new shape on its next save.
  const legacy = widthCm !== undefined || lengthCm !== undefined
  const rawItems = legacy && Array.isArray(raw.items)
    ? raw.items.map(item => (isFields(item) && item.pricingUnit === 'perSquareMeter' && item.widthCm === undefined && item.lengthCm === undefined
      ? { ...item, widthCm, lengthCm }
      : item))
    : raw.items
  const product = parseProduct({ ...raw, items: rawItems })
  if (!product) return null
  return { ...product, id, quantity }
}

function parseProduct(raw: Fields): LineProduct | null {
  const { name, fixedPriceCents } = raw
  const origin = parseOrigin(raw.origin)
  if (!origin || !isText(name) || !optionalNumber(fixedPriceCents) || !Array.isArray(raw.items)) return null

  const items: LineItemSnapshot[] = []
  for (const rawItem of raw.items) {
    if (!isFields(rawItem)) return null
    const { itemId, name: itemName, pricingUnit, priceCents, quantity, widthCm, lengthCm } = rawItem
    if (!isText(itemId) || !isText(itemName) || !PRICING_UNITS.includes(pricingUnit as PricingUnit)) return null
    if (typeof priceCents !== 'number' || typeof quantity !== 'number' || !optionalNumber(widthCm) || !optionalNumber(lengthCm)) return null
    const item: LineItemSnapshot = { itemId, name: itemName, pricingUnit: pricingUnit as PricingUnit, priceCents, quantity }
    if (widthCm !== undefined) item.widthCm = widthCm
    if (lengthCm !== undefined) item.lengthCm = lengthCm
    items.push(item)
  }

  const product: LineProduct = fixedPriceCents === undefined ? { origin, name, items } : { origin, name, items, fixedPriceCents }
  return isValidProduct(product) ? product : null
}

function parseOrigin(raw: unknown): LineOrigin | null {
  if (!isFields(raw)) return null
  if (raw.kind === 'custom') return { kind: 'custom' }
  if (raw.kind === 'model' && isText(raw.modelId) && raw.modelId !== '') return { kind: 'model', modelId: raw.modelId }
  return null
}
