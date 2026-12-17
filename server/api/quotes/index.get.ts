import { withStore } from '../../access/guards'
import { loadQuotes } from '../../quotes/firestore-quotes'

/** GET /api/quotes → 200 { quotes }. Only the caller's store; personal data. */
export default defineEventHandler(event =>
  withStore(event, async (db, { storeId }) => ({ status: 200, body: { quotes: await loadQuotes(db, storeId) } }))
)
