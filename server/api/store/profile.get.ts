import { withStore } from '../../access/guards'
import { loadProfile } from '../../store/firestore-profile'
import { getLogoStorage } from '../../store/logo-storage'

/** GET /api/store/profile → 200 { profile, logoUploads } (any member: PDFs need it). */
export default defineEventHandler(event =>
  withStore(event, async (db, { storeId }) => ({
    status: 200,
    body: { profile: await loadProfile(db, storeId), logoUploads: getLogoStorage() !== null }
  }))
)
