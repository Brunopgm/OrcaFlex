import { parseCatalog, parseItemRecord, parseModelRecord } from '#shared/catalog/parse'
import type { Catalog, ItemInput, ModelInput } from '#shared/catalog/types'
import { failureFrom, idSegment, loadFailure } from './api-client'
import type { ApiClient } from './api-client'
import type { CatalogRepository, CatalogResult, RecordRef } from './catalog-repository'

const EMPTY: Catalog = { items: [], models: [] }

/** `CatalogRepository` over `/api/catalog` (docs/features/03b-catalog-api.md). */
export function createApiCatalogRepository(client: ApiClient): CatalogRepository {
  async function save<T, E>(path: string, input: object, target: RecordRef | undefined, parse: (raw: unknown) => T | null): Promise<CatalogResult<T, E>> {
    const reply = target
      ? await client.request('PUT', `${path}/${idSegment(target.id)}`, { ...input, revision: target.revision })
      : await client.request('POST', path, input)
    if (reply && reply.status === (target ? 200 : 201)) {
      const value = parse(reply.body)
      if (value) return { ok: true, value }
    }
    return failureFrom<E>(reply && reply.status < 300 ? null : reply)
  }

  async function remove(path: string, target: RecordRef): Promise<CatalogResult<undefined>> {
    const reply = await client.request('DELETE', `${path}/${idSegment(target.id)}?revision=${target.revision}`)
    if (reply?.status === 204) return { ok: true, value: undefined }
    return failureFrom(reply && reply.status < 300 ? null : reply)
  }

  return {
    async load() {
      const reply = await client.request('GET', '/api/catalog')
      const catalog = reply?.status === 200 ? parseCatalog(reply.body) : null
      if (!catalog) return { status: loadFailure(reply), catalog: { ...EMPTY } }
      return { status: catalog.items.length || catalog.models.length ? 'ok' : 'empty', catalog }
    },
    saveItem: (input: ItemInput, target) => save('/api/catalog/items', input, target, parseItemRecord),
    deleteItem: target => remove('/api/catalog/items', target),
    saveModel: (input: ModelInput, target) => save('/api/catalog/models', input, target, parseModelRecord),
    deleteModel: target => remove('/api/catalog/models', target)
  }
}
