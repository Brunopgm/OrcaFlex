import { splitLogoDataUrl } from '#shared/store/logo'
import { parseStoreProfile, parseStoreProfileView } from '#shared/store/parse'
import type { StoreProfile } from '#shared/store/types'
import type { AccessResult } from '#shared/access/results'
import { accessFailureFrom, accessLoadFailure, type ApiClient, type ApiReply } from './api-client'
import type { StoreProfileRepository } from './store-profile-repository'

/** `StoreProfileRepository` over `/api/store` (docs/features/10-store-profile-and-quote-pdf.md). */
export function createApiStoreProfileRepository(client: ApiClient): StoreProfileRepository {
  function profile<E>(reply: ApiReply | null): AccessResult<StoreProfile, E> {
    const value = reply?.status === 200 ? parseStoreProfile(reply.body) : null
    if (value) return { ok: true, value }
    return accessFailureFrom<E>(reply && reply.status < 300 ? null : reply)
  }

  return {
    async load() {
      const reply = await client.request('GET', '/api/store/profile')
      const view = reply?.status === 200 ? parseStoreProfileView(reply.body) : null
      return view ? { status: 'ok', view } : { status: accessLoadFailure(reply), view: null }
    },
    save: async (input, revision) => profile(await client.request('PUT', '/api/store/profile', { ...input, revision })),
    async loadLogo() {
      const reply = await client.request('GET', '/api/store/logo')
      const body = reply?.status === 200 ? reply.body as { dataUrl?: unknown } | undefined : undefined
      // Only a PNG/JPEG data URL is ever used as an image source.
      return typeof body?.dataUrl === 'string' && splitLogoDataUrl(body.dataUrl) ? body.dataUrl : null
    },
    async uploadLogo(dataUrl) {
      const reply = await client.request('PUT', '/api/store/logo', { dataUrl })
      if (reply?.status === 503 && (reply.body as { reason?: unknown } | undefined)?.reason === 'logoUnavailable') {
        return { ok: false, reason: 'logoUnavailable' }
      }
      return profile<{ logo?: string }>(reply)
    },
    removeLogo: async () => profile(await client.request('DELETE', '/api/store/logo'))
  }
}
