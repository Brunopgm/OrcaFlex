import { getRouterParam } from 'h3'
import { withPlatformAdmin } from '../../../../access/guards'
import { rejectStoreRequest } from '../../../../access/firestore-stores-admin'
import { parseRecordId } from '../../../../catalog/request'
import { failure, toResponse } from '../../../../http'

/** POST /api/admin/store-requests/:uid/reject → 204. */
export default defineEventHandler((event) => {
  const uid = parseRecordId(getRouterParam(event, 'uid'))
  return withPlatformAdmin(event, async (db) => {
    if (!uid.ok) return failure('badRequest')
    return toResponse(await rejectStoreRequest(db, uid.value), 204)
  })
})
