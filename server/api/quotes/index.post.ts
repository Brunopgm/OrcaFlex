import { saveQuote } from '../../quotes/firestore-quotes'
import { failure, readJsonBody, toResponse } from '../../http'
import { withStore } from '../../access/guards'
import { parseNewQuote } from '../../quotes/request'

/** POST /api/quotes → 201 Quote (number, createdAt and total set by the server). */
export default defineEventHandler(async (event) => {
  const body = parseNewQuote(await readJsonBody(event))
  return withStore(event, async (db, { storeId }) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveQuote(db, storeId, body.value), 201)
  })
})
