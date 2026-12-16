import { withPerson } from '../../access/guards'
import { requestStore } from '../../access/firestore-account'
import { parseStoreRequest } from '../../access/request'
import { failure, readJsonBody, toResponse } from '../../http'

/** POST /api/store-requests with { storeName } → 201 { storeName, status: 'pending' }. */
export default defineEventHandler(async (event) => {
  const body = parseStoreRequest(await readJsonBody(event))
  return withPerson(event, async (db, user, access) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await requestStore(db, user, access, body.value), 201)
  })
})
