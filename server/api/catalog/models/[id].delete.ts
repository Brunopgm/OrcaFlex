import { getQuery, getRouterParam } from 'h3'
import { deleteModel } from '../../../catalog/firestore-catalog'
import { failure, toResponse } from '../../../http'
import { withStoreAdmin } from '../../../access/guards'
import { parseRecordId, parseRevision } from '../../../catalog/request'

/** DELETE /api/catalog/models/:id?revision=N → 204. Store admins only (ADR 0008). */
export default defineEventHandler((event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const revision = parseRevision(getQuery(event).revision)
  return withStoreAdmin(event, async (db, store) => {
    if (!id.ok || !revision.ok) return failure('badRequest')
    return toResponse(await deleteModel(db, store, { id: id.value, revision: revision.value }), 204)
  })
})
