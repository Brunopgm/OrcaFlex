import { createLocalDraftStore } from '~/data/draft-store'
import { createLocalCatalogRepository } from '~/data/local-catalog-repository'
import { createLocalQuoteRepository } from '~/data/local-quote-repository'
import type { KeyValueStorage } from '~/data/versioned-store'

/** Provides the data-access layer. Phase 1: this browser's localStorage (catalog, saved quotes, draft). */
export default defineNuxtPlugin(() => {
  const storage = browserStorage()
  return {
    provide: {
      catalogRepository: createLocalCatalogRepository({ storage, events: window }),
      quoteRepository: createLocalQuoteRepository({ storage, events: window }),
      draftStore: createLocalDraftStore({ storage })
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
