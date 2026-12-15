import { saveModel } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse, withDb } from '../../../http'
import { parseNewModel } from '../../../catalog/request'

/** POST /api/catalog/models → 201 Model. */
export default defineEventHandler(async (event) => {
  const body = parseNewModel(await readJsonBody(event))
  return withDb(event, async (db) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveModel(db, body.value), 201)
  })
})
