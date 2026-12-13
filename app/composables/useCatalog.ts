import type { Catalog, ItemInput, ModelInput } from '#shared/catalog/types'
import type { CatalogResult, RecordRef } from '~/data/catalog-repository'
import { statusAfterFailure, statusAfterLoad } from '~/data/storage-status'
import type { StorageStatus } from '~/data/storage-status'

/**
 * The catalog shown on screen, shared by every component. Loaded once; refreshed after each
 * change made here and whenever another tab saves (open dialogs keep their own copies).
 * `loadStatus` follows every read, so storage warnings stay current after the first load.
 */
export function useCatalog() {
  const repository = useNuxtApp().$catalogRepository
  const catalog = useState<Catalog>('catalog', () => ({ items: [], models: [] }))
  const statuses = useStorageStatus()
  const loadStatus = computed<StorageStatus>({
    get: () => statuses.value.catalog,
    set: (value) => { statuses.value.catalog = value }
  })
  const started = useState('catalog-started', () => false)

  async function refresh() {
    const result = await repository.load()
    catalog.value = result.catalog
    loadStatus.value = statusAfterLoad(loadStatus.value, result.status)
  }

  /** Refreshes the lists after a change, and shows storage failures in the banner. */
  async function track<T, E>(pending: Promise<CatalogResult<T, E>>): Promise<CatalogResult<T, E>> {
    const result = await pending
    if (!result.ok) loadStatus.value = statusAfterFailure(loadStatus.value, result.reason)
    if (result.ok || result.reason === 'dataReset') await refresh()
    return result
  }

  const actions = {
    saveItem: (input: ItemInput, target?: RecordRef) => track(repository.saveItem(input, target)),
    deleteItem: (target: RecordRef) => track(repository.deleteItem(target)),
    saveModel: (input: ModelInput, target?: RecordRef) => track(repository.saveModel(input, target)),
    deleteModel: (target: RecordRef) => track(repository.deleteModel(target))
  }

  if (!started.value) {
    started.value = true
    refresh()
    repository.onExternalChange(refresh)
  }

  return { catalog, loadStatus, actions, refresh }
}
