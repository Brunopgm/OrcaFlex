import { getRouterParam } from 'h3'
import { withPlatformAdmin } from '../../../../access/guards'
import { addStoreAdmin } from '../../../../access/firestore-stores-admin'
import { parseAdminEmail } from '../../../../access/request'
import { parseRecordId } from '../../../../catalog/request'
import { failure, readJsonBody, toResponse } from '../../../../http'

/** POST /api/admin/stores/:id/admins with { email } → 200 StoreSummary (recovery admin). */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseAdminEmail(await readJsonBody(event))
  return withPlatformAdmin(event, async (db) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    const { platformAdminEmail } = useRuntimeConfig(event)
    return toResponse(await addStoreAdmin(db, id.value, body.value, event.context.user!.uid, platformAdminEmail))
  })
})
