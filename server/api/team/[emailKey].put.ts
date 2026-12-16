import { getRouterParam } from 'h3'
import { withStoreAdmin } from '../../access/guards'
import { changeMemberRole } from '../../access/firestore-team'
import { parseEmailKeyParam, parseRoleChange } from '../../access/request'
import { failure, readJsonBody, toResponse } from '../../http'

/** PUT /api/team/:emailKey with { role, revision } → 200 Member (store admins only). */
export default defineEventHandler(async (event) => {
  const key = parseEmailKeyParam(getRouterParam(event, 'emailKey'))
  const body = parseRoleChange(await readJsonBody(event))
  return withStoreAdmin(event, async (db, { storeId }) => {
    if (!key.ok || !body.ok) return failure('badRequest')
    return toResponse(await changeMemberRole(db, storeId, key.value, body.value.role, body.value.revision))
  })
})
