import { withStoreAdmin } from '../../access/guards'
import { loadTeam } from '../../access/firestore-team'

/** GET /api/team → 200 { members } of the caller's store (store admins only). */
export default defineEventHandler(event =>
  withStoreAdmin(event, async (db, { storeId }) => ({ status: 200, body: { members: await loadTeam(db, storeId) } }))
)
