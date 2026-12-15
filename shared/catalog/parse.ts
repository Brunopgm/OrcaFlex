import { isValidCents } from '../money'
import { PRICING_UNITS } from './types'
import { itemErrors, modelErrors } from './validation'
import type { Catalog, Item, Model, ModelItem, PricingUnit } from './types'

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const isRevision = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1

/**
 * Validates untrusted catalog data (e.g. read from storage) and returns a clean copy,
 * or null when anything is missing, invalid or inconsistent.
 */
export function parseCatalog(data: unknown): Catalog | null {
  if (!isFields(data) || !Array.isArray(data.items) || !Array.isArray(data.models)) return null

  const items: Item[] = []
  for (const raw of data.items) {
    const item = parseItem(raw)
    if (!item) return null
    items.push(item)
  }

  const itemIds = new Set(items.map(item => item.id))
  const models: Model[] = []
  for (const raw of data.models) {
    const model = parseModel(raw, itemIds)
    if (!model) return null
    models.push(model)
  }

  const unique = (ids: string[]) => new Set(ids).size === ids.length
  if (!unique(items.map(item => item.id)) || !unique(models.map(model => model.id))) return null

  // Stored data must also pass the rules every save checks (names, units, model items).
  const catalog = { items, models }
  const hasErrors = (errors: object) => Object.keys(errors).length > 0
  if (items.some(item => hasErrors(itemErrors(item, items, item.id)))) return null
  if (models.some(model => hasErrors(modelErrors(model, catalog, model.id)))) return null

  return catalog
}

function parseItem(raw: unknown): Item | null {
  if (!isFields(raw)) return null
  const { id, name, pricingUnit, priceCents, revision } = raw
  if (!isText(id) || !isText(name) || !PRICING_UNITS.includes(pricingUnit as PricingUnit)) return null
  if (typeof priceCents !== 'number' || !isValidCents(priceCents) || !isRevision(revision)) return null
  return { id, name, pricingUnit: pricingUnit as PricingUnit, priceCents, revision }
}

function parseModel(raw: unknown, itemIds: Set<string>): Model | null {
  if (!isFields(raw)) return null
  const { id, name, items, fixedPriceCents, revision } = raw
  if (!isText(id) || !isText(name) || !isRevision(revision) || !Array.isArray(items) || items.length === 0) return null
  if (fixedPriceCents !== undefined && (typeof fixedPriceCents !== 'number' || !isValidCents(fixedPriceCents))) return null

  const entries: ModelItem[] = []
  for (const entry of items) {
    if (!isFields(entry)) return null
    const { itemId, quantity } = entry
    if (typeof itemId !== 'string' || !itemIds.has(itemId) || !Number.isInteger(quantity) || (quantity as number) < 1) return null
    entries.push({ itemId, quantity: quantity as number })
  }

  return fixedPriceCents === undefined
    ? { id, name, items: entries, revision }
    : { id, name, items: entries, fixedPriceCents, revision }
}

/** Validates one item from an untrusted source (e.g. an API reply). */
export function parseItemRecord(raw: unknown): Item | null {
  return parseItem(raw)
}

/** Validates one model from an untrusted source; its items are checked for shape, not against a catalog. */
export function parseModelRecord(raw: unknown): Model | null {
  const ids = isFields(raw) && Array.isArray(raw.items)
    ? raw.items.flatMap(entry => (isFields(entry) && typeof entry.itemId === 'string' ? [entry.itemId] : []))
    : []
  return parseModel(raw, new Set(ids))
}
