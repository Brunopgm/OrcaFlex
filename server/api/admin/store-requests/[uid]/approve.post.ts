import { getRouterParam } from 'h3'
import { withPlatformAdmin } from '../../../../access/guards'
import { approveStoreRequest } from '../../../../access/firestore-stores-admin'
import { parseRecordId } from '../../../../catalog/request'
import { failure, toResponse } from '../../../../http'

/** POST /api/admin/store-requests/:uid/approve → 201 StoreSummary (the requester is its admin). */
export default defineEventHandler((event) => {
  const uid = parseRecordId(getRouterParam(event, 'uid'))
  return withPlatformAdmin(event, async (db) => {
    if (!uid.ok) return failure('badRequest')
    const { platformAdminEmail } = useRuntimeConfig(event)
    return toResponse(await approveStoreRequest(db, uid.value, event.context.user!.uid, platformAdminEmail), 201)
  })
})
