import { createLocalCatalogRepository } from '~/data/local-catalog-repository'
import type { KeyValueStorage } from '~/data/versioned-store'

/** Provides the catalog repository (phase 1: this browser's localStorage). */
export default defineNuxtPlugin(() => {
  const catalogRepository = createLocalCatalogRepository({ storage: browserStorage(), events: window })
  return { provide: { catalogRepository } }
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
