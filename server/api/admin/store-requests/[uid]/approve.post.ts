import { getRouterParam } from 'h3'
import { withPlatformAdmin } from '../../../../access/guards'
import { approveStoreRequest } from '../../../../access/firestore-stores-admin'
import { parseApprovalCheck } from '../../../../access/request'
import { parseRecordId } from '../../../../catalog/request'
import { failure, readJsonBody, toResponse } from '../../../../http'

/**
 * POST /api/admin/store-requests/:uid/approve with { storeName, createdAt } (the request as shown
 * on Lojas) → 201 StoreSummary (the requester is its admin). `409 conflict` when the request
 * changed since it was shown.
 */
export default defineEventHandler(async (event) => {
  const uid = parseRecordId(getRouterParam(event, 'uid'))
  const seen = parseApprovalCheck(await readJsonBody(event))
  return withPlatformAdmin(event, async (db) => {
    if (!uid.ok || !seen.ok) return failure('badRequest')
    const { platformAdminEmail } = useRuntimeConfig(event)
    return toResponse(await approveStoreRequest(db, uid.value, seen.value, event.context.user!.uid, platformAdminEmail), 201)
  })
})
