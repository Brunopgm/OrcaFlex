import { getRouterParam } from 'h3'
import { saveItem } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse } from '../../../http'
import { withStoreAdmin } from '../../../access/guards'
import { parseItemUpdate, parseRecordId } from '../../../catalog/request'

/** PUT /api/catalog/items/:id with { ...input, revision } → 200 Item. Store admins only (ADR 0008). */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseItemUpdate(await readJsonBody(event))
  return withStoreAdmin(event, async (db, store) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await saveItem(db, store, body.value.input, { id: id.value, revision: body.value.revision }))
  })
})
