import type { ItemInput, ModelInput, ModelItem } from '#shared/catalog/types'

// Strict parsing of untrusted request data. Only the JSON shape is checked here;
// business rules (names, price range, quantities) stay in shared/catalog/validation.ts.

export type Parsed<T> = { ok: true, value: T } | { ok: false }

export interface Revised<T> {
  input: T
  revision: number
}

const bad = { ok: false } as const
const good = <T>(value: T): Parsed<T> => ({ ok: true, value })

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isRevision = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1
const hasOnly = (fields: Fields, allowed: readonly string[]) => Object.keys(fields).every(key => allowed.includes(key))

const RECORD_ID = /^[\w-]{1,128}$/

export function parseRecordId(value: unknown): Parsed<string> {
  return typeof value === 'string' && RECORD_ID.test(value) ? good(value) : bad
}

/** `?revision=N` from the query string. */
export function parseRevision(value: unknown): Parsed<number> {
  if (typeof value !== 'string' || !/^\d{1,15}$/.test(value)) return bad
  const revision = Number(value)
  return isRevision(revision) ? good(revision) : bad
}

function itemInput(body: Fields): ItemInput | null {
  const { name, pricingUnit, priceCents } = body
  if (typeof name !== 'string' || typeof pricingUnit !== 'string' || !isNumber(priceCents)) return null
  return { name, pricingUnit: pricingUnit as ItemInput['pricingUnit'], priceCents }
}

function modelInput(body: Fields): ModelInput | null {
  const { name, items, fixedPriceCents } = body
  if (typeof name !== 'string' || !Array.isArray(items)) return null
  if (fixedPriceCents !== undefined && !isNumber(fixedPriceCents)) return null

  const entries: ModelItem[] = []
  for (const entry of items) {
    if (!isFields(entry) || !hasOnly(entry, ['itemId', 'quantity'])) return null
    if (typeof entry.itemId !== 'string' || !isNumber(entry.quantity)) return null
    entries.push({ itemId: entry.itemId, quantity: entry.quantity })
  }

  return fixedPriceCents === undefined ? { name, items: entries } : { name, items: entries, fixedPriceCents }
}

const ITEM_KEYS = ['name', 'pricingUnit', 'priceCents'] as const
const MODEL_KEYS = ['name', 'items', 'fixedPriceCents'] as const

export function parseNewItem(body: unknown): Parsed<ItemInput> {
  if (!isFields(body) || !hasOnly(body, ITEM_KEYS)) return bad
  const input = itemInput(body)
  return input ? good(input) : bad
}

export function parseItemUpdate(body: unknown): Parsed<Revised<ItemInput>> {
  if (!isFields(body) || !hasOnly(body, [...ITEM_KEYS, 'revision']) || !isRevision(body.revision)) return bad
  const input = itemInput(body)
  return input ? good({ input, revision: body.revision }) : bad
}

export function parseNewModel(body: unknown): Parsed<ModelInput> {
  if (!isFields(body) || !hasOnly(body, MODEL_KEYS)) return bad
  const input = modelInput(body)
  return input ? good(input) : bad
}

export function parseModelUpdate(body: unknown): Parsed<Revised<ModelInput>> {
  if (!isFields(body) || !hasOnly(body, [...MODEL_KEYS, 'revision']) || !isRevision(body.revision)) return bad
  const input = modelInput(body)
  return input ? good({ input, revision: body.revision }) : bad
}
