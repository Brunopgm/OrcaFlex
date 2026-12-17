import { withStore } from '../../access/guards'
import { loadCatalog } from '../../catalog/firestore-catalog'

/** GET /api/catalog → 200 { items, models }. */
export default defineEventHandler(event =>
  withStore(event, async (db, { storeId }) => {
    const { catalog } = await loadCatalog(db, storeId)
    return { status: 200, body: catalog }
  })
)
