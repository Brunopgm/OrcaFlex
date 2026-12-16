import { withPlatformAdmin } from '../../../access/guards'
import { loadStoresOverview } from '../../../access/firestore-stores-admin'

/** GET /api/admin/stores → 200 { requests, stores } (platform admin only; never store data). */
export default defineEventHandler(event =>
  withPlatformAdmin(event, async db => ({ status: 200, body: await loadStoresOverview(db) }))
)
