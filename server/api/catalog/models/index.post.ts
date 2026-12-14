import { saveModel } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse, withCatalogDb } from '../../../catalog/http'
import { parseNewModel } from '../../../catalog/request'

/** POST /api/catalog/models → 201 Model. */
export default defineEventHandler(async (event) => {
  const body = parseNewModel(await readJsonBody(event))
  return withCatalogDb(event, async (db) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveModel(db, body.value), 201)
  })
})
