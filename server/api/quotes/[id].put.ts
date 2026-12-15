import { getRouterParam } from 'h3'
import { saveQuote } from '../../quotes/firestore-quotes'
import { failure, readJsonBody, toResponse, withDb } from '../../http'
import { parseRecordId } from '../../catalog/request'
import { parseQuoteUpdate } from '../../quotes/request'

/** PUT /api/quotes/:id with { customer, lines, revision } → 200 Quote. */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseQuoteUpdate(await readJsonBody(event))
  return withDb(event, async (db) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await saveQuote(db, body.value.input, { id: id.value, revision: body.value.revision }))
  })
})
