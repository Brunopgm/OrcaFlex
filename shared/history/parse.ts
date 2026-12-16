import { emailKey } from '../access/email'
import { ROLES } from '../access/types'
import { CUSTOMER_FIELDS, HISTORY_ACTIONS, HISTORY_ENTITIES, PART_FIELDS, VALUE_FIELDS } from './types'
import type { HistoryChange, HistoryEntry, StoredHistoryEntry } from './types'

// Untrusted history (API replies, stored documents) → clean copies, or null when anything is off.

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isText = (value: unknown): value is string => isString(value) && value.trim() !== ''
const isDate = (value: unknown): value is string => isString(value) && !Number.isNaN(Date.parse(value))
const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => list.includes(value as T)
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0
const isNullableCount = (value: unknown): value is number | null => value === null || isCount(value)

function parseChange(raw: unknown): HistoryChange | null {
  if (!isFields(raw)) return null
  switch (raw.kind) {
    case 'field': {
      const ok = (value: unknown) => value === null || isString(value) || isCount(value)
      if (!isOneOf(VALUE_FIELDS, raw.field) || !ok(raw.from) || !ok(raw.to)) return null
      return { kind: 'field', field: raw.field, from: raw.from as string | number | null, to: raw.to as string | number | null }
    }
    case 'customer':
      return isOneOf(CUSTOMER_FIELDS, raw.field) ? { kind: 'customer', field: raw.field } : null
    case 'partAdded':
    case 'partRemoved':
      return isString(raw.name) && isCount(raw.quantity) ? { kind: raw.kind, name: raw.name, quantity: raw.quantity } : null
    case 'partChanged':
      if (!isString(raw.name) || !isOneOf(PART_FIELDS, raw.field) || !isNullableCount(raw.from) || !isNullableCount(raw.to)) return null
      return { kind: 'partChanged', name: raw.name, field: raw.field, from: raw.from, to: raw.to }
    default:
      return null
  }
}

type Common = Omit<HistoryEntry, 'id' | 'by'>

function parseCommon(raw: Fields): Common | null {
  const { entity, entityId, label, action, at } = raw
  if (!isOneOf(HISTORY_ENTITIES, entity) || !isText(entityId) || !isString(label) || !isOneOf(HISTORY_ACTIONS, action) || !isDate(at)) return null
  if (!Array.isArray(raw.changes)) return null
  const changes: HistoryChange[] = []
  for (const entry of raw.changes) {
    const change = parseChange(entry)
    if (!change) return null
    changes.push(change)
  }
  return { entity, entityId, label, action, at, changes }
}

/** One entry of a `GET /api/history` reply. */
export function parseHistoryEntry(raw: unknown): HistoryEntry | null {
  if (!isFields(raw) || !isText(raw.id) || !isFields(raw.by)) return null
  const common = parseCommon(raw)
  const { name, role } = raw.by
  if (!common || !isString(name) || !isOneOf(ROLES, role)) return null
  return { id: raw.id, ...common, by: { name, role } }
}

/** A `GET /api/history` reply: `{ entries }`, or null. */
export function parseHistoryReply(data: unknown): HistoryEntry[] | null {
  if (!isFields(data) || !Array.isArray(data.entries)) return null
  const entries: HistoryEntry[] = []
  for (const raw of data.entries) {
    const entry = parseHistoryEntry(raw)
    if (!entry) return null
    entries.push(entry)
  }
  return entries
}

/** A stored entry (server side), or null. */
export function parseStoredHistoryEntry(raw: unknown): StoredHistoryEntry | null {
  if (!isFields(raw) || !isFields(raw.by)) return null
  const common = parseCommon(raw)
  const { email, name, role } = raw.by
  const key = emailKey(email)
  if (!common || !key || (name !== undefined && !isString(name)) || !isOneOf(ROLES, role)) return null
  return { ...common, by: name === undefined ? { email: key, role } : { email: key, name, role } }
}

/** What the route returns for a stored entry: the name (or the email when there is none), never the email beside it. */
export function publicHistoryEntry(id: string, stored: StoredHistoryEntry): HistoryEntry {
  const { by, ...rest } = stored
  return { id, ...rest, by: { name: by.name?.trim() || by.email, role: by.role } }
}
