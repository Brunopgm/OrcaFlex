import { withStoreAdmin } from '../../access/guards'
import { addMember } from '../../access/firestore-team'
import { parseMemberInput } from '../../access/request'
import { failure, readJsonBody, toResponse } from '../../http'

/** POST /api/team with { email, role } → 201 Member (store admins only). */
export default defineEventHandler(async (event) => {
  const body = parseMemberInput(await readJsonBody(event))
  return withStoreAdmin(event, async (db, { storeId }) => {
    if (!body.ok) return failure('badRequest')
    const { platformAdminEmail } = useRuntimeConfig(event)
    return toResponse(await addMember(db, storeId, body.value, event.context.user!.uid, platformAdminEmail), 201)
  })
})
