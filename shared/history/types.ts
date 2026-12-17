import type { Role } from '../access/types'

// Record history (docs/features/08-permissions-and-history.md, ADR 0008). Entries are written by
// the server in the same transaction as the change and never edited. Customer data is never copied
// here: a customer change is recorded by field name only.

export const HISTORY_ENTITIES = ['quote', 'item', 'model'] as const
export type HistoryEntity = typeof HISTORY_ENTITIES[number]

export const HISTORY_ACTIONS = ['created', 'updated', 'deleted'] as const
export type HistoryAction = typeof HISTORY_ACTIONS[number]

export const VALUE_FIELDS = ['name', 'pricingUnit', 'priceCents', 'fixedPriceCents', 'totalCents'] as const
export type ValueField = typeof VALUE_FIELDS[number]

export const CUSTOMER_FIELDS = ['name', 'phone', 'email'] as const
export type CustomerField = typeof CUSTOMER_FIELDS[number]

export const PART_FIELDS = ['quantity', 'widthCm', 'lengthCm'] as const
export type PartField = typeof PART_FIELDS[number]

/**
 * One change in an entry. `field`: a value of the record (null = absent). `customer`: a customer
 * field changed (no values). `partAdded`/`partRemoved`/`partChanged`: a product line of a quote or
 * an item of a model.
 */
export type HistoryChange =
  | { kind: 'field', field: ValueField, from: string | number | null, to: string | number | null }
  | { kind: 'customer', field: CustomerField }
  | { kind: 'partAdded' | 'partRemoved', name: string, quantity: number }
  | { kind: 'partChanged', name: string, field: PartField, from: number | null, to: number | null }

/** Who made a change, from the verified sign-in. Email: personal data, stored but never returned. */
export interface Actor {
  /** Normalised (trimmed, lower case). */
  email: string
  name?: string
  role: Role
}

/** An entry as the history route returns it. */
export interface HistoryEntry {
  id: string
  entity: HistoryEntity
  entityId: string
  /** Item or model name, or "Orçamento N". */
  label: string
  action: HistoryAction
  /** ISO 8601 date-time. */
  at: string
  /** The actor's Google name, or their email when the account has no name. */
  by: { name: string, role: Role }
  changes: HistoryChange[]
}

/** An entry as stored in `stores/{storeId}/history/{id}`. */
export interface StoredHistoryEntry extends Omit<HistoryEntry, 'id' | 'by'> {
  by: Actor
}

/** A record whose "Alterações" panel is open (screens only). */
export interface HistoryTarget {
  entity: HistoryEntity
  id: string
  /** e.g. "Vidro 8mm" or "Orçamento 42". */
  title: string
}
