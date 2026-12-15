import { getQuery, getRouterParam } from 'h3'
import { deleteModel } from '../../../catalog/firestore-catalog'
import { failure, toResponse, withCatalogDb } from '../../../catalog/http'
import { parseRecordId, parseRevision } from '../../../catalog/request'

/** DELETE /api/catalog/models/:id?revision=N → 204. */
export default defineEventHandler((event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const revision = parseRevision(getQuery(event).revision)
  return withCatalogDb(event, async (db) => {
    if (!id.ok || !revision.ok) return failure('badRequest')
    return toResponse(await deleteModel(db, { id: id.value, revision: revision.value }), 204)
  })
})
