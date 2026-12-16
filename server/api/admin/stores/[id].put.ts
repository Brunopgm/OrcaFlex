import { getRouterParam } from 'h3'
import { withPlatformAdmin } from '../../../access/guards'
import { setStoreStatus } from '../../../access/firestore-stores-admin'
import { parseStoreStatusChange } from '../../../access/request'
import { parseRecordId } from '../../../catalog/request'
import { failure, readJsonBody, toResponse } from '../../../http'

/** PUT /api/admin/stores/:id with { status, revision } → 200 StoreSummary (suspend / reactivate). */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseStoreStatusChange(await readJsonBody(event))
  return withPlatformAdmin(event, async (db) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await setStoreStatus(db, id.value, body.value.status, body.value.revision))
  })
})
