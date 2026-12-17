import type { Item, Model } from '../catalog/types'
import type { Quote, QuoteLine } from '../quotes/types'
import { CUSTOMER_FIELDS, PART_FIELDS } from './types'
import type { HistoryChange, PartField, ValueField } from './types'

// What changed between the stored record ("before", absent on create) and the saved one ("after"),
// computed on the server inside the save transaction (ADR 0008).

type Value = string | number | null

function field(changes: HistoryChange[], name: ValueField, from: Value, to: Value) {
  if (from !== to) changes.push({ kind: 'field', field: name, from, to })
}

interface Part {
  key: string
  name: string
  values: Record<PartField, number | null>
}

/** Parts matched by key: added, removed, and per-field changes of the ones in both. */
function parts(changes: HistoryChange[], before: Part[], after: Part[]) {
  const old = new Map(before.map(part => [part.key, part]))
  const current = new Set(after.map(part => part.key))
  for (const part of before) {
    if (!current.has(part.key)) changes.push({ kind: 'partRemoved', name: part.name, quantity: part.values.quantity ?? 1 })
  }
  for (const part of after) {
    const previous = old.get(part.key)
    if (!previous) {
      changes.push({ kind: 'partAdded', name: part.name, quantity: part.values.quantity ?? 1 })
      continue
    }
    for (const name of PART_FIELDS) {
      const from = previous.values[name]
      const to = part.values[name]
      if (from !== to) changes.push({ kind: 'partChanged', name: part.name, field: name, from, to })
    }
  }
}

export function itemChanges(before: Item | undefined, after: Item): HistoryChange[] {
  const changes: HistoryChange[] = []
  field(changes, 'name', before?.name ?? null, after.name)
  field(changes, 'pricingUnit', before?.pricingUnit ?? null, after.pricingUnit)
  field(changes, 'priceCents', before?.priceCents ?? null, after.priceCents)
  return changes
}

/** `items`: the catalog's items, to name the model's items (an unknown id shows as "Item removido"). */
export function modelChanges(before: Model | undefined, after: Model, items: readonly Item[]): HistoryChange[] {
  const changes: HistoryChange[] = []
  field(changes, 'name', before?.name ?? null, after.name)
  field(changes, 'fixedPriceCents', before?.fixedPriceCents ?? null, after.fixedPriceCents ?? null)
  const names = new Map(items.map(item => [item.id, item.name]))
  const toParts = (model: Model | undefined): Part[] => (model?.items ?? []).map(entry => ({
    key: entry.itemId,
    name: names.get(entry.itemId) ?? 'Item removido',
    values: { quantity: entry.quantity, widthCm: null, lengthCm: null }
  }))
  parts(changes, toParts(before), toParts(after))
  return changes
}

const linePart = (line: QuoteLine): Part => ({
  key: line.id,
  name: line.name,
  values: { quantity: line.quantity, widthCm: null, lengthCm: null }
})

/**
 * Items of the lines kept from `before` to `after` (step 9: each item has its own quantity and
 * measures), named "Product · Item". Items of added or removed lines are not listed again.
 */
function itemParts(lines: QuoteLine[], kept: Set<string>): Part[] {
  return lines.filter(line => kept.has(line.id)).flatMap(line => line.items.map(item => ({
    key: `${line.id}/${item.itemId}`,
    name: `${line.name} · ${item.name}`,
    values: { quantity: item.quantity, widthCm: item.widthCm ?? null, lengthCm: item.lengthCm ?? null }
  })))
}

/** Customer changes are recorded by field name only: their values are personal data. */
export function quoteChanges(before: Quote | undefined, after: Pick<Quote, 'customer' | 'lines' | 'totalCents'>): HistoryChange[] {
  const changes: HistoryChange[] = []
  field(changes, 'totalCents', before?.totalCents ?? null, after.totalCents)
  if (before) {
    for (const name of CUSTOMER_FIELDS) {
      if ((before.customer[name] ?? '') !== (after.customer[name] ?? '')) changes.push({ kind: 'customer', field: name })
    }
  }
  const beforeLines = before?.lines ?? []
  parts(changes, beforeLines.map(linePart), after.lines.map(linePart))
  const kept = new Set(beforeLines.map(line => line.id).filter(id => after.lines.some(line => line.id === id)))
  parts(changes, itemParts(beforeLines, kept), itemParts(after.lines, kept))
  return changes
}
