import { REQUEST_STATUSES, ROLES, STORE_STATUSES } from './types'
import type { Me, Member, StoreRequest, StoresOverview, StoreSummary } from './types'

// Untrusted data (API replies, stored documents) → clean copies, or null when anything is off.
// Unknown fields are dropped.

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isText = (value: unknown): value is string => isString(value) && value.trim() !== ''
const isRevision = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1
const isDate = (value: unknown): value is string => isString(value) && !Number.isNaN(Date.parse(value))
const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => list.includes(value as T)

export function parseMe(data: unknown): Me | null {
  if (!isFields(data) || !isText(data.email) || !isString(data.name)) return null
  const base = { email: data.email, name: data.name }
  switch (data.kind) {
    case 'platformAdmin':
      return { ...base, kind: 'platformAdmin' }
    case 'member': {
      const store = data.store
      if (!isFields(store) || !isText(store.name) || !isOneOf(ROLES, store.role) || !isOneOf(STORE_STATUSES, store.status)) return null
      return { ...base, kind: 'member', store: { name: store.name, role: store.role, status: store.status } }
    }
    case 'none': {
      if (data.request === undefined) return { ...base, kind: 'none' }
      const request = data.request
      if (!isFields(request) || !isText(request.storeName) || !isOneOf(REQUEST_STATUSES, request.status)) return null
      return { ...base, kind: 'none', request: { storeName: request.storeName, status: request.status } }
    }
    default:
      return null
  }
}

export function parseMember(data: unknown): Member | null {
  if (!isFields(data) || !isText(data.email) || !isOneOf(ROLES, data.role) || !isDate(data.addedAt) || !isRevision(data.revision)) return null
  if (data.name !== undefined && !isString(data.name)) return null
  const member: Member = { email: data.email, role: data.role, addedAt: data.addedAt, revision: data.revision }
  return isText(data.name) ? { ...member, name: data.name } : member
}

export function parseMembers(data: unknown): Member[] | null {
  if (!isFields(data) || !Array.isArray(data.members)) return null
  return allOrNull(data.members.map(parseMember))
}

export function parseStoreSummary(data: unknown): StoreSummary | null {
  if (!isFields(data) || !isText(data.id) || !isText(data.name) || !isOneOf(STORE_STATUSES, data.status)) return null
  if (!isDate(data.createdAt) || !isRevision(data.revision)) return null
  if (!Array.isArray(data.adminEmails) || !data.adminEmails.every(isText)) return null
  return { id: data.id, name: data.name, status: data.status, createdAt: data.createdAt, revision: data.revision, adminEmails: [...data.adminEmails] }
}

export function parseStoreRequest(data: unknown): StoreRequest | null {
  if (!isFields(data) || !isText(data.id) || !isText(data.storeName) || !isText(data.requesterEmail)) return null
  if (!isString(data.requesterName) || !isOneOf(REQUEST_STATUSES, data.status) || !isDate(data.createdAt)) return null
  return {
    id: data.id,
    storeName: data.storeName,
    requesterEmail: data.requesterEmail,
    requesterName: data.requesterName,
    status: data.status,
    createdAt: data.createdAt
  }
}

export function parseStoresOverview(data: unknown): StoresOverview | null {
  if (!isFields(data) || !Array.isArray(data.requests) || !Array.isArray(data.stores)) return null
  const requests = allOrNull(data.requests.map(parseStoreRequest))
  const stores = allOrNull(data.stores.map(parseStoreSummary))
  return requests && stores ? { requests, stores } : null
}

function allOrNull<T>(list: (T | null)[]): T[] | null {
  return list.every(entry => entry !== null) ? list as T[] : null
}
