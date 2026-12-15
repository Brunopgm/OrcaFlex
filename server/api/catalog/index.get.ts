import { loadCatalog } from '../../catalog/firestore-catalog'
import { withDb } from '../../http'

/** GET /api/catalog → 200 { items, models }. */
export default defineEventHandler(event =>
  withDb(event, async (db) => {
    const { catalog } = await loadCatalog(db)
    return { status: 200, body: catalog }
  })
)
