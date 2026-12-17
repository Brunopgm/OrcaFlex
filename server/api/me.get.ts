import { withPerson } from '../access/guards'
import { loadMe } from '../access/firestore-account'

/** GET /api/me → 200 Me: who the signed-in person is to OrcaFlex (ADR 0007). */
export default defineEventHandler(event =>
  withPerson(event, async (db, user, access) => ({ status: 200, body: await loadMe(db, user, access) }))
)
