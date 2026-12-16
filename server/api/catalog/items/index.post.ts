import { saveItem } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse } from '../../../http'
import { withStore } from '../../../access/guards'
import { parseNewItem } from '../../../catalog/request'

/** POST /api/catalog/items → 201 Item. */
export default defineEventHandler(async (event) => {
  const body = parseNewItem(await readJsonBody(event))
  return withStore(event, async (db, { storeId }) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveItem(db, storeId, body.value), 201)
  })
})
