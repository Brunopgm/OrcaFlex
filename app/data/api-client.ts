import type { AccessFailure } from '#shared/access/results'
import type { CatalogFailure } from '#shared/catalog/results'

// HTTP side of the data-access interfaces (docs/features/03c-screens-on-api-and-login.md):
// calls /api with the signed-in user's ID token and turns replies into repository results.

/** The parts of `fetch` the repositories use; tests pass a fake. */
export type Fetch = (url: string, init: { method: string, headers: Record<string, string>, body?: string }) =>
  Promise<{ status: number, text(): Promise<string> }>

export interface ApiClientOptions {
  fetch: Fetch
  /** The current Firebase ID token, or undefined when signed out. */
  idToken: () => Promise<string | undefined>
}

export interface ApiReply {
  status: number
  /** Parsed JSON, or undefined when the body was empty or not JSON. Untrusted. */
  body: unknown
}

export interface ApiClient {
  /** The reply, or null when the request could not be made (network down, token refresh failed). */
  request(method: string, path: string, body?: unknown): Promise<ApiReply | null>
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  return {
    async request(method, path, body) {
      try {
        const token = await options.idToken()
        if (!token) return { status: 401, body: { reason: 'unauthenticated' } }
        const headers: Record<string, string> = { authorization: `Bearer ${token}`, accept: 'application/json' }
        if (body !== undefined) headers['content-type'] = 'application/json'
        const response = await options.fetch(path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body)
        })
        const text = await response.text()
        return { status: response.status, body: parseJson(text) }
      }
      catch {
        return null
      }
    }
  }
}

function parseJson(text: string): unknown {
  if (!text) return undefined
  try {
    return JSON.parse(text)
  }
  catch {
    return undefined
  }
}

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.every(name => typeof name === 'string')

/**
 * The repository failure for an error reply. Reasons the screens know are passed on when their
 * status and fields match the API spec; anything else (badRequest, notConfigured, 5xx, network,
 * unexpected bodies) is `saveFailed`.
 */
export function failureFrom<E>(reply: ApiReply | null): CatalogFailure<E> {
  if (!reply) return { ok: false, reason: 'saveFailed' }
  if (reply.status === 401) return { ok: false, reason: 'unauthenticated' }
  const body = isFields(reply.body) ? reply.body : {}
  switch (body.reason) {
    case 'noStore':
      if (reply.status === 403) return { ok: false, reason: 'noStore' }
      break
    case 'forbidden':
      if (reply.status === 403) return { ok: false, reason: 'forbidden' }
      break
    case 'invalid':
      if (reply.status === 400 && isFields(body.errors)) return { ok: false, reason: 'invalid', errors: messages(body.errors) as E }
      break
    case 'conflict':
      if (reply.status === 409) return { ok: false, reason: 'conflict' }
      break
    case 'notFound':
      if (reply.status === 404) return { ok: false, reason: 'notFound' }
      break
    case 'inUse':
    case 'unitLocked':
      if (reply.status === 409 && isNames(body.models)) return { ok: false, reason: body.reason, models: body.models }
      break
  }
  return { ok: false, reason: 'saveFailed' }
}

/** Field errors as plain strings only (shown as text on their fields). */
function messages(errors: Fields): Record<string, string> {
  return Object.fromEntries(Object.entries(errors).filter(([, value]) => typeof value === 'string')) as Record<string, string>
}

/** Load status for a reply that did not carry the data. */
export function loadFailure(reply: ApiReply | null): 'unauthenticated' | 'serverError' | 'loadFailed' | 'noStore' {
  if (!reply) return 'loadFailed'
  if (reply.status === 401) return 'unauthenticated'
  return isNoStore(reply) ? 'noStore' : 'serverError'
}

/** Load status for the access screens, which can also be `forbidden` (wrong role). */
export function accessLoadFailure(reply: ApiReply | null): 'unauthenticated' | 'serverError' | 'loadFailed' | 'noStore' | 'forbidden' {
  if (reply?.status === 403 && isFields(reply.body) && reply.body.reason === 'forbidden') return 'forbidden'
  return loadFailure(reply)
}

function isNoStore(reply: ApiReply): boolean {
  return reply.status === 403 && isFields(reply.body) && reply.body.reason === 'noStore'
}

const ACCESS_STATUS: Record<string, number> = {
  conflict: 409,
  notFound: 404,
  lastAdmin: 409,
  unavailable: 409,
  nameTaken: 409,
  noStore: 403,
  forbidden: 403
}

/** Like `failureFrom`, for the account, team and stores-admin replies (shared/access/results.ts). */
export function accessFailureFrom<E>(reply: ApiReply | null): AccessFailure<E> {
  if (!reply) return { ok: false, reason: 'saveFailed' }
  if (reply.status === 401) return { ok: false, reason: 'unauthenticated' }
  const body = isFields(reply.body) ? reply.body : {}
  const reason = body.reason
  if (reason === 'invalid' && reply.status === 400 && isFields(body.errors)) {
    return { ok: false, reason: 'invalid', errors: messages(body.errors) as E }
  }
  if (typeof reason === 'string' && ACCESS_STATUS[reason] === reply.status) {
    return { ok: false, reason } as AccessFailure<E>
  }
  return { ok: false, reason: 'saveFailed' }
}

/** Path segment for a record id (ids come from the server, but are encoded anyway). */
export function idSegment(id: string): string {
  return encodeURIComponent(id)
}
