import { saveItem } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse } from '../../../http'
import { withStoreAdmin } from '../../../access/guards'
import { parseNewItem } from '../../../catalog/request'

/** POST /api/catalog/items → 201 Item. Store admins only (ADR 0008). */
export default defineEventHandler(async (event) => {
  const body = parseNewItem(await readJsonBody(event))
  return withStoreAdmin(event, async (db, store) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveItem(db, store, body.value), 201)
  })
})
