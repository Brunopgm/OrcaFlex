import { loadCatalog } from '../../catalog/firestore-catalog'
import { withCatalogDb } from '../../catalog/http'

/** GET /api/catalog → 200 { items, models }. */
export default defineEventHandler(event =>
  withCatalogDb(event, async (db) => {
    const { catalog } = await loadCatalog(db)
    return { status: 200, body: catalog }
  })
)
