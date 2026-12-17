import { getQuery, getRouterParam } from 'h3'
import { withStoreAdmin } from '../../access/guards'
import { removeMember } from '../../access/firestore-team'
import { parseEmailKeyParam } from '../../access/request'
import { parseRevision } from '../../catalog/request'
import { failure, toResponse } from '../../http'

/** DELETE /api/team/:emailKey?revision=N → 204 (store admins only). */
export default defineEventHandler((event) => {
  const key = parseEmailKeyParam(getRouterParam(event, 'emailKey'))
  const revision = parseRevision(getQuery(event).revision)
  return withStoreAdmin(event, async (db, { storeId }) => {
    if (!key.ok || !revision.ok) return failure('badRequest')
    return toResponse(await removeMember(db, storeId, key.value, revision.value), 204)
  })
})
