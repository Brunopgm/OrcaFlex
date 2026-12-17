import { parseHistoryReply } from '#shared/history/parse'
import { loadFailure } from './api-client'
import type { ApiClient } from './api-client'
import type { HistoryRepository } from './history-repository'

/** `HistoryRepository` over `/api/history` (docs/features/08-permissions-and-history.md). */
export function createApiHistoryRepository(client: ApiClient): HistoryRepository {
  return {
    async load(entity, id) {
      const query = new URLSearchParams({ entity, id })
      const reply = await client.request('GET', `/api/history?${query}`)
      const entries = reply?.status === 200 ? parseHistoryReply(reply.body) : null
      if (!entries) return { status: loadFailure(reply), entries: [] }
      return { status: entries.length ? 'ok' : 'empty', entries }
    }
  }
}
