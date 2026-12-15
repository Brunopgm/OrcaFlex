import { saveItem } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse, withCatalogDb } from '../../../catalog/http'
import { parseNewItem } from '../../../catalog/request'

/** POST /api/catalog/items → 201 Item. */
export default defineEventHandler(async (event) => {
  const body = parseNewItem(await readJsonBody(event))
  return withCatalogDb(event, async (db) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveItem(db, body.value), 201)
  })
})
