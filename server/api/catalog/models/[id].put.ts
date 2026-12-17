import { getRouterParam } from 'h3'
import { saveModel } from '../../../catalog/firestore-catalog'
import { failure, readJsonBody, toResponse } from '../../../http'
import { withStoreAdmin } from '../../../access/guards'
import { parseModelUpdate, parseRecordId } from '../../../catalog/request'

/** PUT /api/catalog/models/:id with { ...input, revision } → 200 Model. Store admins only (ADR 0008). */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseModelUpdate(await readJsonBody(event))
  return withStoreAdmin(event, async (db, store) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await saveModel(db, store, body.value.input, { id: id.value, revision: body.value.revision }))
  })
})
