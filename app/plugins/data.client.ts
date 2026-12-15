import { createApiClient } from '~/data/api-client'
import { createApiCatalogRepository } from '~/data/api-catalog-repository'
import { createApiQuoteRepository } from '~/data/api-quote-repository'
import { createLocalDraftStore } from '~/data/draft-store'
import type { KeyValueStorage } from '~/data/versioned-store'

/** Phase-1 keys: the catalog and saved quotes now live on the server and the old copies are dropped (step 3c). */
const RETIRED_KEYS = ['orcaflex.catalog', 'orcaflex.catalog.backup', 'orcaflex.quotes', 'orcaflex.quotes.backup']

/**
 * Provides the data-access layer: the catalog and saved quotes through `server/api` (signed in
 * with Firebase), and the quote being built in this browser's localStorage.
 */
export default defineNuxtPlugin({
  name: 'data',
  dependsOn: ['firebase'],
  setup(nuxtApp) {
    const storage = browserStorage()
    for (const key of RETIRED_KEYS) {
      try {
        storage.removeItem(key)
      }
      catch {
        // Blocked storage: nothing to clean up.
      }
    }
    const client = createApiClient({
      fetch: (url, init) => window.fetch(url, init),
      idToken: async () => nuxtApp.$auth?.currentUser?.getIdToken()
    })
    return {
      provide: {
        catalogRepository: createApiCatalogRepository(client),
        quoteRepository: createApiQuoteRepository(client),
        draftStore: createLocalDraftStore({ storage })
      }
    }
  }
})

/** Reading window.localStorage itself can throw when storage is blocked; every call then fails like a full storage. */
function browserStorage(): KeyValueStorage {
  try {
    return window.localStorage
  }
  catch {
    const blocked = () => {
      throw new Error('localStorage is not available')
    }
    return { getItem: blocked, setItem: blocked, removeItem: blocked }
  }
}
