import { withStoreAdmin } from '../../access/guards'
import { failure, readJsonBody, toResponse } from '../../http'
import { describeError } from '../../log'
import { setHasLogo } from '../../store/firestore-profile'
import { decodeLogo } from '../../store/logo'
import { getLogoStorage } from '../../store/logo-storage'
import { parseLogoUpload } from '../../store/request'

/** Room for a 150 KB picture in base64 plus the JSON around it. */
const MAX_LOGO_BODY = 256 * 1024

/**
 * PUT /api/store/logo with { dataUrl } (PNG/JPEG, ≤ 150 KB) → 200 StoreProfile (store admins only).
 * 400 invalid { errors: { logo } } for a wrong picture; 503 logoUnavailable while storage is not configured.
 */
export default defineEventHandler(async (event) => {
  const body = parseLogoUpload(await readJsonBody(event, MAX_LOGO_BODY))
  return withStoreAdmin(event, async (db, store) => {
    if (!body.ok) return failure('badRequest')
    const storage = getLogoStorage()
    if (!storage) return failure('logoUnavailable')
    const logo = decodeLogo(body.value)
    if (!logo.ok) return { status: 400, body: { reason: 'invalid', errors: { logo: logo.error } } }
    try {
      await storage.save(store.storeId, logo.value)
    }
    catch (error) {
      console.error('[store-logo] upload failed:', describeError(error))
      return failure('saveFailed')
    }
    return toResponse(await setHasLogo(db, store, true))
  })
})
