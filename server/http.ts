import type { H3Event } from 'h3'
import { readRawBody, setResponseStatus } from 'h3'
import type { Firestore } from 'firebase-admin/firestore'
import { FirestoreConfigError, getDb } from './utils/firestore'
import { describeError } from './log'

// HTTP side shared by the API routes: status codes and error bodies
// (docs/features/03b-catalog-api.md, 03d-quotes-api.md).

/** Server-only reasons, added to the repository failure reasons. */
export type ServerReason = 'badRequest' | 'notConfigured' | 'methodNotAllowed' | 'unauthenticated' | 'logoUnavailable'

export interface ApiResponse {
  status: number
  body: unknown
}

export const MAX_BODY_BYTES = 64 * 1024

const STATUS: Record<string, number> = {
  badRequest: 400,
  unauthenticated: 401,
  invalid: 400,
  notFound: 404,
  conflict: 409,
  inUse: 409,
  unitLocked: 409,
  lastAdmin: 409,
  unavailable: 409,
  nameTaken: 409,
  noStore: 403,
  forbidden: 403,
  saveFailed: 500,
  notConfigured: 500,
  methodNotAllowed: 405,
  logoUnavailable: 503
}

export function failure(reason: ServerReason | 'saveFailed'): ApiResponse {
  return { status: STATUS[reason] ?? 500, body: { reason } }
}

/** Any repository result: `{ ok: true, value }` or `{ ok: false, reason, ...details }`. */
export type AnyResult = { ok: true, value: unknown } | { ok: false, reason: string }

export function toResponse(result: AnyResult, successStatus = 200): ApiResponse {
  if (result.ok) {
    return successStatus === 204 ? { status: 204, body: null } : { status: successStatus, body: result.value }
  }
  const { ok: _ok, ...body } = result
  return { status: STATUS[result.reason] ?? 500, body }
}

/** Handler for methods an API path does not support: JSON 405 instead of the app's HTML page. */
export function methodNotAllowed(event: H3Event): unknown {
  return send(event, failure('methodNotAllowed'))
}

/** Sends an `ApiResponse` from an event handler. */
export function send(event: H3Event, response: ApiResponse): unknown {
  setResponseStatus(event, response.status)
  return response.body
}

/** JSON body, or undefined when missing, larger than `maxBytes` or not JSON. */
export async function readJsonBody(event: H3Event, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const raw = await readRawBody(event, 'utf8')
  if (!raw || Buffer.byteLength(raw, 'utf8') > maxBytes) return undefined
  try {
    return JSON.parse(raw)
  }
  catch {
    return undefined
  }
}

/** Runs a handler with Firestore, mapping configuration and unexpected errors to a 500. */
export async function withDb(event: H3Event, run: (db: Firestore) => Promise<ApiResponse>): Promise<unknown> {
  let response: ApiResponse
  try {
    response = await run(getDb())
  }
  catch (error) {
    if (error instanceof FirestoreConfigError) {
      console.error('[api] not configured:', error.message)
      response = failure('notConfigured')
    }
    else {
      console.error('[api] request failed:', describeError(error))
      response = failure('saveFailed')
    }
  }
  return send(event, response)
}
