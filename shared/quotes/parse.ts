import { PRICING_UNITS } from '../catalog/types'
import type { PricingUnit } from '../catalog/types'
import { priceLine, quoteTotal } from './pricing'
import { emailKey } from '../access/email'
import type { Customer, Draft, DraftLine, LineItemSnapshot, LineOrigin, LineProduct, Quote, QuoteCreator, QuoteLine } from './types'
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
    if (!isFields(raw)) return null
    const product = parseProduct(raw)
    const { id, quantityText, widthText, lengthText } = raw
    if (!product || !isText(id) || !isText(quantityText) || !isText(widthText) || !isText(lengthText)) return null
    lines.push({ ...product, id, quantityText, widthText, lengthText })
  }

  if (new Set(lines.map(line => line.id)).size !== lines.length) return null
  return { customer: { name, phone, email }, lines }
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
  const product = parseProduct(raw)
  const { id, quantity, widthCm, lengthCm } = raw
  if (!product || !isText(id) || typeof quantity !== 'number' || !optionalNumber(widthCm) || !optionalNumber(lengthCm)) return null

  const line: QuoteLine = { ...product, id, quantity }
  if (widthCm !== undefined) line.widthCm = widthCm
  if (lengthCm !== undefined) line.lengthCm = lengthCm
  return line
}

function parseProduct(raw: Fields): LineProduct | null {
  const { name, fixedPriceCents } = raw
  const origin = parseOrigin(raw.origin)
  if (!origin || !isText(name) || !optionalNumber(fixedPriceCents) || !Array.isArray(raw.items)) return null

  const items: LineItemSnapshot[] = []
  for (const rawItem of raw.items) {
    if (!isFields(rawItem)) return null
    const { itemId, name: itemName, pricingUnit, priceCents, quantity } = rawItem
    if (!isText(itemId) || !isText(itemName) || !PRICING_UNITS.includes(pricingUnit as PricingUnit)) return null
    if (typeof priceCents !== 'number' || typeof quantity !== 'number') return null
    items.push({ itemId, name: itemName, pricingUnit: pricingUnit as PricingUnit, priceCents, quantity })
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
