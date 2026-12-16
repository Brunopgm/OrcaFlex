import { saveModel } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse } from '../../../http'
import { withStoreAdmin } from '../../../access/guards'
import { parseNewModel } from '../../../catalog/request'

/** POST /api/catalog/models → 201 Model. Store admins only (ADR 0008). */
export default defineEventHandler(async (event) => {
  const body = parseNewModel(await readJsonBody(event))
  return withStoreAdmin(event, async (db, store) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveModel(db, store, body.value), 201)
  })
})
