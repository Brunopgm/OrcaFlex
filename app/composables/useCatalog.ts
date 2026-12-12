import type { Catalog } from '#shared/catalog/types'
import type { ReadStatus } from '~/data/versioned-store'

/**
 * The catalog shown on screen, shared by every component. Loaded once; refreshed after
 * each save here and whenever another tab saves (open dialogs keep their own copies).
 */
export function useCatalog() {
  const repository = useNuxtApp().$catalogRepository
  const catalog = useState<Catalog>('catalog', () => ({ items: [], models: [] }))
  const loadStatus = useState<ReadStatus | 'loading'>('catalog-load-status', () => 'loading')
  const started = useState('catalog-started', () => false)

  async function refresh() {
    catalog.value = (await repository.load()).catalog
  }

  if (!started.value) {
    started.value = true
    repository.load().then((result) => {
      catalog.value = result.catalog
      loadStatus.value = result.status
    })
    repository.onExternalChange(refresh)
  }

  return { catalog, loadStatus, repository, refresh }
}
