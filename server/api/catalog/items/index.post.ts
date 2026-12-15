import { saveItem } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse, withDb } from '../../../http'
import { parseNewItem } from '../../../catalog/request'

/** POST /api/catalog/items → 201 Item. */
export default defineEventHandler(async (event) => {
  const body = parseNewItem(await readJsonBody(event))
  return withDb(event, async (db) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveItem(db, body.value), 201)
  })
})
