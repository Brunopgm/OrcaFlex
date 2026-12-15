import { loadQuotes } from '../../quotes/firestore-quotes'
import { withDb } from '../../http'

/** GET /api/quotes → 200 { quotes }. Personal data: no login yet, dev and emulator only. */
export default defineEventHandler(event =>
  withDb(event, async db => ({ status: 200, body: { quotes: await loadQuotes(db) } }))
)
