import { parseStoresOverview, parseStoreSummary } from '#shared/access/parse'
import type { AccessResult } from '#shared/access/results'
import type { StoreSummary } from '#shared/access/types'
import { accessFailureFrom, accessLoadFailure, idSegment, type ApiClient, type ApiReply } from './api-client'
import type { StoresAdminRepository } from './stores-admin-repository'

/** `StoresAdminRepository` over `/api/admin` (docs/features/07-stores-and-roles.md). */
export function createApiStoresAdminRepository(client: ApiClient): StoresAdminRepository {
  function store<E>(reply: ApiReply | null, status: number): AccessResult<StoreSummary, E> {
    const value = reply?.status === status ? parseStoreSummary(reply.body) : null
    if (value) return { ok: true, value }
    return accessFailureFrom<E>(reply && reply.status < 300 ? null : reply)
  }

  return {
    async load() {
      const reply = await client.request('GET', '/api/admin/stores')
      const overview = reply?.status === 200 ? parseStoresOverview(reply.body) : null
      return overview ? { status: 'ok', overview } : { status: accessLoadFailure(reply), overview: { requests: [], stores: [] } }
    },
    approve: async ({ id, storeName, createdAt }) =>
      store(await client.request('POST', `/api/admin/store-requests/${idSegment(id)}/approve`, { storeName, createdAt }), 201),
    async reject(id) {
      const reply = await client.request('POST', `/api/admin/store-requests/${idSegment(id)}/reject`)
      if (reply?.status === 204) return { ok: true, value: undefined }
      return accessFailureFrom(reply && reply.status < 300 ? null : reply)
    },
    setStatus: async (id, status, revision) => store(await client.request('PUT', `/api/admin/stores/${idSegment(id)}`, { status, revision }), 200),
    addAdmin: async (id, email) => store(await client.request('POST', `/api/admin/stores/${idSegment(id)}/admins`, { email }), 200)
  }
}
