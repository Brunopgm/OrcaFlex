import { getRouterParam } from 'h3'
import { saveItem } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse, withCatalogDb } from '../../../catalog/http'
import { parseItemUpdate, parseRecordId } from '../../../catalog/request'

/** PUT /api/catalog/items/:id with { ...input, revision } → 200 Item. */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseItemUpdate(await readJsonBody(event))
  return withCatalogDb(event, async (db) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await saveItem(db, body.value.input, { id: id.value, revision: body.value.revision }))
  })
})
