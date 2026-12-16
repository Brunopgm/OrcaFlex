import { withPerson } from '../../access/guards'
import { cancelStoreRequest } from '../../access/firestore-account'
import { toResponse } from '../../http'

/** DELETE /api/store-requests/mine → 204: withdraws the caller's own request. */
export default defineEventHandler(event =>
  withPerson(event, async (db, user) => toResponse(await cancelStoreRequest(db, user), 204))
)
