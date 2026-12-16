import { saveModel } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse } from '../../../http'
import { withStore } from '../../../access/guards'
import { parseNewModel } from '../../../catalog/request'

/** POST /api/catalog/models → 201 Model. */
export default defineEventHandler(async (event) => {
  const body = parseNewModel(await readJsonBody(event))
  return withStore(event, async (db, { storeId }) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveModel(db, storeId, body.value), 201)
  })
})
