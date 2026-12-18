import { withStoreAdmin } from '../../access/guards'
import { failure, readJsonBody, toResponse } from '../../http'
import { saveProfile } from '../../store/firestore-profile'
import { parseProfileUpdate } from '../../store/request'

/** PUT /api/store/profile with the profile fields + revision → 200 StoreProfile (store admins only). */
export default defineEventHandler(async (event) => {
  const body = parseProfileUpdate(await readJsonBody(event))
  return withStoreAdmin(event, async (db, store) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveProfile(db, store, body.value.input, body.value.revision))
  })
})
