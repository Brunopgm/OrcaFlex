import { createApiClient } from '~/data/api-client'
import { createApiAccountRepository } from '~/data/api-account-repository'
import { createApiCatalogRepository } from '~/data/api-catalog-repository'
import { createApiHistoryRepository } from '~/data/api-history-repository'
import { createApiQuoteRepository } from '~/data/api-quote-repository'
import { createApiStoresAdminRepository } from '~/data/api-stores-admin-repository'
import { createApiStoreProfileRepository } from '~/data/api-store-profile-repository'
import { createApiTeamRepository } from '~/data/api-team-repository'
import { createLocalDraftStore } from '~/data/draft-store'
import type { KeyValueStorage } from '~/data/versioned-store'

/** Phase-1 keys: the catalog and saved quotes now live on the server and the old copies are dropped (step 3c). */
const RETIRED_KEYS = ['orcaflex.catalog', 'orcaflex.catalog.backup', 'orcaflex.quotes', 'orcaflex.quotes.backup']

/**
 * Provides the data-access layer: the catalog, saved quotes, record history, account, team and stores through
 * `server/api` (signed in with Firebase), and the quote being built in this browser's localStorage.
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
        // Step 7 (ADR 0007): the person's account, their store's team, the platform admin's stores.
        accountRepository: createApiAccountRepository(client),
        teamRepository: createApiTeamRepository(client),
        storesAdminRepository: createApiStoresAdminRepository(client),
        // Step 8 (ADR 0008): who changed a quote, item or model, and when.
        historyRepository: createApiHistoryRepository(client),
        // Step 10: the store's identity and quote defaults for PDFs (admins edit them).
        storeProfileRepository: createApiStoreProfileRepository(client),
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
