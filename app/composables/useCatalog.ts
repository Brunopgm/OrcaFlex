import type { Catalog, ItemInput, ModelInput } from '#shared/catalog/types'
import type { CatalogResult, RecordRef } from '~/data/catalog-repository'
import type { ServerDataStatus } from '~/data/storage-status'

/**
 * The catalog shown on screen, shared by every component. Loaded from the server once, then again
 * after each change made here (or refused as stale) and whenever the tab becomes visible (open dialogs keep their own
 * copies). `loadStatus` follows every load: `loadFailed`, `serverError` and `unauthenticated` show a banner with a retry.
 */
export function useCatalog() {
  const repository = useNuxtApp().$catalogRepository
  const catalog = useState<Catalog>('catalog', () => ({ items: [], models: [] }))
  const statuses = useStorageStatus()
  const loadStatus = computed<ServerDataStatus>({
    get: () => statuses.value.catalog,
    set: (value) => { statuses.value.catalog = value }
  })
  const started = useState('catalog-started', () => false)

  /** A failed reload keeps the lists already on screen. */
  async function refresh() {
    const result = await repository.load()
    if (result.status === 'ok' || result.status === 'empty') catalog.value = result.catalog
    loadStatus.value = result.status
    if (result.status === 'noStore') await useAccount().lostAccess()
  }

  /** Refreshes the lists after a change, and after a stale one (so the current version shows). */
  async function track<T, E>(pending: Promise<CatalogResult<T, E>>): Promise<CatalogResult<T, E>> {
    const result = await pending
    if (result.ok || result.reason === 'conflict' || result.reason === 'notFound') await refresh()
    else if (result.reason === 'noStore') await useAccount().lostAccess()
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
    onTabVisible(refresh)
  }

  return { catalog, loadStatus, actions, refresh }
}
