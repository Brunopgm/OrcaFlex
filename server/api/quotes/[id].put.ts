import { getRouterParam } from 'h3'
import { saveQuote } from '../../quotes/firestore-quotes'
import { failure, readJsonBody, toResponse } from '../../http'
import { withStore } from '../../access/guards'
import { parseRecordId } from '../../catalog/request'
import { parseQuoteUpdate } from '../../quotes/request'

/** PUT /api/quotes/:id with { customer, lines, revision } → 200 Quote. Employees: only quotes they created (403 forbidden). */
export default defineEventHandler(async (event) => {
  const id = parseRecordId(getRouterParam(event, 'id'))
  const body = parseQuoteUpdate(await readJsonBody(event))
  return withStore(event, async (db, store) => {
    if (!id.ok || !body.ok) return failure('badRequest')
    return toResponse(await saveQuote(db, store, body.value.input, { id: id.value, revision: body.value.revision }))
  })
})
