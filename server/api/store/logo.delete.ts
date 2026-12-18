import { withStoreAdmin } from '../../access/guards'
import { failure, toResponse } from '../../http'
import { describeError } from '../../log'
import { setHasLogo } from '../../store/firestore-profile'
import { getLogoStorage } from '../../store/logo-storage'

/** DELETE /api/store/logo → 200 StoreProfile without logo (store admins only). */
export default defineEventHandler(event =>
  withStoreAdmin(event, async (db, store) => {
    const storage = getLogoStorage()
    try {
      await storage?.remove(store.storeId)
    }
    catch (error) {
      console.error('[store-logo] removal failed:', describeError(error))
      return failure('saveFailed')
    }
    return toResponse(await setHasLogo(db, store, false))
  })
)
