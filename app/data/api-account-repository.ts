import { parseMe } from '#shared/access/parse'
import { accessFailureFrom, loadFailure, type ApiClient } from './api-client'
import type { AccountRepository } from './account-repository'

/** `AccountRepository` over `/api/me` and `/api/store-requests` (docs/features/07-stores-and-roles.md). */
export function createApiAccountRepository(client: ApiClient): AccountRepository {
  return {
    async me() {
      const reply = await client.request('GET', '/api/me')
      const me = reply?.status === 200 ? parseMe(reply.body) : null
      if (me) return { status: 'ok', me }
      const status = loadFailure(reply)
      return { status: status === 'noStore' ? 'serverError' : status }
    },

    async requestStore(storeName) {
      const reply = await client.request('POST', '/api/store-requests', { storeName })
      const body = reply?.body as { storeName?: unknown, status?: unknown } | undefined
      if (reply?.status === 201 && typeof body?.storeName === 'string' && body.status === 'pending') {
        return { ok: true, value: { storeName: body.storeName, status: 'pending' } }
      }
      return accessFailureFrom(reply && reply.status < 300 ? null : reply)
    },

    async cancelRequest() {
      const reply = await client.request('DELETE', '/api/store-requests/mine')
      if (reply?.status === 204) return { ok: true, value: undefined }
      return accessFailureFrom(reply && reply.status < 300 ? null : reply)
    }
  }
}
