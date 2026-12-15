import { getRouterParam } from 'h3'
import { saveModel } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse, withCatalogDb } from '../../../catalog/http'
import { parseModelUpdate, parseRecordId } from '../../../catalog/request'

/** PUT /api/catalog/models/:id with { ...input, revision } → 200 Model. */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseModelUpdate(await readJsonBody(event))
  return withCatalogDb(event, async (db) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await saveModel(db, body.value.input, { id: id.value, revision: body.value.revision }))
  })
})
