import { saveQuote } from '../../quotes/firestore-quotes'
import { failure, readJsonBody, toResponse, withDb } from '../../http'
import { parseNewQuote } from '../../quotes/request'

/** POST /api/quotes → 201 Quote (number, createdAt and total set by the server). */
export default defineEventHandler(async (event) => {
  const body = parseNewQuote(await readJsonBody(event))
  return withDb(event, async (db) => {
    if (!body.ok) return failure('badRequest')
    return toResponse(await saveQuote(db, body.value), 201)
  })
})
