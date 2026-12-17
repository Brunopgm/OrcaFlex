import type { Customer, LineItemSnapshot, LineOrigin, QuoteInput, QuoteLine } from '#shared/quotes/types'
import type { Parsed, Revised } from '../catalog/request'

// Strict parsing of untrusted quote bodies (docs/features/03d-quotes-api.md). Only the JSON
// shape is checked here; limits, phone, email, measurements and price caps are checked by
// the shared `quoteInputErrors`, which answers `invalid`.

const bad = { ok: false } as const

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isOptionalNumber = (value: unknown): value is number | undefined => value === undefined || isNumber(value)
const isRevision = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1
const hasOnly = (fields: Fields, allowed: readonly string[]) => Object.keys(fields).every(key => allowed.includes(key))
const isId = (value: unknown): value is string => typeof value === 'string' && value.length >= 1 && value.length <= 128

/** Upper bounds that keep a single request small; real limits are far lower. */
const MAX_LINES = 200
const MAX_ITEMS_PER_LINE = 100

function customer(value: unknown): Customer | null {
  if (!isFields(value) || !hasOnly(value, ['name', 'phone', 'email'])) return null
  const { name, phone, email } = value
  if (typeof name !== 'string' || typeof phone !== 'string') return null
  if (email !== undefined && typeof email !== 'string') return null
  return email === undefined ? { name, phone } : { name, phone, email }
}

function origin(value: unknown): LineOrigin | null {
  if (!isFields(value)) return null
  if (value.kind === 'custom' && hasOnly(value, ['kind'])) return { kind: 'custom' }
  if (value.kind === 'model' && hasOnly(value, ['kind', 'modelId']) && isId(value.modelId)) {
    return { kind: 'model', modelId: value.modelId }
  }
  return null
}

function item(value: unknown): LineItemSnapshot | null {
  // Step 9: each item carries its own measures (per-m² width and length, per-metre length).
  if (!isFields(value) || !hasOnly(value, ['itemId', 'name', 'pricingUnit', 'priceCents', 'quantity', 'widthCm', 'lengthCm'])) return null
  const { itemId, name, pricingUnit, priceCents, quantity, widthCm, lengthCm } = value
  if (!isId(itemId) || typeof name !== 'string' || typeof pricingUnit !== 'string') return null
  if (!isNumber(priceCents) || !isNumber(quantity) || !isOptionalNumber(widthCm) || !isOptionalNumber(lengthCm)) return null
  const parsed: LineItemSnapshot = { itemId, name, pricingUnit: pricingUnit as LineItemSnapshot['pricingUnit'], priceCents, quantity }
  if (widthCm !== undefined) parsed.widthCm = widthCm
  if (lengthCm !== undefined) parsed.lengthCm = lengthCm
  return parsed
}

// Line-level widthCm/lengthCm (before step 9) are refused: measures belong to each item.
const LINE_KEYS = ['id', 'origin', 'name', 'items', 'fixedPriceCents', 'quantity'] as const

function line(value: unknown): QuoteLine | null {
  if (!isFields(value) || !hasOnly(value, LINE_KEYS)) return null
  const { id, name, items, fixedPriceCents, quantity } = value
  const lineOrigin = origin(value.origin)
  if (!isId(id) || !lineOrigin || typeof name !== 'string' || !isNumber(quantity)) return null
  if (!isOptionalNumber(fixedPriceCents)) return null
  if (!Array.isArray(items) || items.length > MAX_ITEMS_PER_LINE) return null

  const snapshots: LineItemSnapshot[] = []
  for (const entry of items) {
    const snapshot = item(entry)
    if (!snapshot) return null
    snapshots.push(snapshot)
  }

  const parsed: QuoteLine = { id, origin: lineOrigin, name, items: snapshots, quantity }
  if (fixedPriceCents !== undefined) parsed.fixedPriceCents = fixedPriceCents
  return parsed
}

function quoteInput(body: Fields): QuoteInput | null {
  const parsedCustomer = customer(body.customer)
  if (!parsedCustomer || !Array.isArray(body.lines) || body.lines.length > MAX_LINES) return null

  const lines: QuoteLine[] = []
  for (const entry of body.lines) {
    const parsed = line(entry)
    if (!parsed) return null
    lines.push(parsed)
  }
  return { customer: parsedCustomer, lines }
}

export function parseNewQuote(body: unknown): Parsed<QuoteInput> {
  if (!isFields(body) || !hasOnly(body, ['customer', 'lines'])) return bad
  const input = quoteInput(body)
  return input ? { ok: true, value: input } : bad
}

export function parseQuoteUpdate(body: unknown): Parsed<Revised<QuoteInput>> {
  if (!isFields(body) || !hasOnly(body, ['customer', 'lines', 'revision']) || !isRevision(body.revision)) return bad
  const input = quoteInput(body)
  return input ? { ok: true, value: { input, revision: body.revision } } : bad
}
